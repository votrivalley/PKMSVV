'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {startDiscovery,QUERY,PROTOCOL,DISCOVERY_PORT}=require('../lan-server/discovery.cjs');
test('Host advertises one local Wi-Fi discovery protocol without user IP entry',()=>{
 assert.equal(QUERY,'PKMSVV_DISCOVER_V1');
 assert.equal(PROTOCOL,'pkmsvv-lan-v1');
 assert.equal(DISCOVERY_PORT,37820);
 assert.throws(()=>startDiscovery({port:999999}),/port/);
});

test('discovery uses private interfaces even when a VPN is first and merges replies per server',async t=>{
 const os=require('node:os'),dgram=require('node:dgram'),{EventEmitter}=require('node:events');
 const ips=['26.1.2.3','192.168.0.4','172.18.0.1'];
 t.mock.method(os,'networkInterfaces',()=>({test:ips.map(address=>({address,family:'IPv4',internal:false}))}));
 const bound=[],closed=[];
 t.mock.method(dgram,'createSocket',()=>Object.assign(new EventEmitter(),{
  bind(port,ip,ready){this.ip=ip;bound.push(ip);ready();},
  setBroadcast(flag){assert.equal(flag,true);},
  close(){closed.push(this.ip);},
  send(data,port,addr){
   assert.equal(data.toString(),QUERY);assert.equal(addr,'255.255.255.255');
   const reply=Buffer.from(JSON.stringify({service:PROTOCOL,instance:'a'.repeat(36),name:'PC',port:37816}));
   this.emit('message',reply,{address:'10.10.10.10',port:1});
   this.emit('message',reply,{address:this.ip,port});
  }
 }));
 const list=await require('../lan-server/discovery.cjs').nearby({timeout:15});
 assert.deepEqual(bound,ips.slice(1));assert.deepEqual(closed,bound);
 assert.deepEqual(list,[{address:'192.168.0.4:37816',name:'PC'}]);
});
