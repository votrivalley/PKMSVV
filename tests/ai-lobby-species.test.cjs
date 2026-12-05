'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),os=require('node:os'),path=require('node:path');
const {WebSocket}=require('ws'),{startServer}=require('../lan-server/server.cjs');
test('Offline AI species changes preserve UID, slot count, human and closed-match protection',async()=>{
 const G={DEX_BY:{25:{dex:25,name:'Pikachu'},133:{dex:133,name:'Eevee'}}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/lan/solo-ai-bus.js'),'utf8'),{G,console,Math,Number,Set});
 const bus=G.LanBus;await bus.request('hello',{name:'Trainer'});await bus.request('create',{mode:'coop',dex:25});
 let room=await bus.request('addBot',{dex:25});const bot=room.members.find(x=>x.bot),human=JSON.stringify(room.members[0]);
 room=await bus.request('setBot',{uid:bot.uid,dex:133});assert.equal(room.members.length,2);assert.equal(room.members[1].uid,bot.uid);assert.equal(room.members[1].dex,133);assert.equal(JSON.stringify(room.members[0]),human);
 for(const data of [{uid:room.host,dex:133},{uid:bot.uid,dex:999999},{uid:bot.uid,dex:'133'}])await assert.rejects(bus.request('setBot',data));
 await bus.request('open',{open:false});await assert.rejects(bus.request('setBot',{uid:bot.uid,dex:25}));
});
test('Real LAN Host changes only its own open-room bot; guests, invalid targets and active games fail closed',async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'pkmsvv-ai-picker-'));fs.writeFileSync(path.join(root,'index.html'),'QA');const server=await startServer({root,host:'127.0.0.1',port:0});const sockets=[];
 const open=()=>new Promise((resolve,reject)=>{const ws=new WebSocket('ws://127.0.0.1:'+server.port+'/lan/ws',{headers:{Origin:'http://127.0.0.1:'+server.port}});sockets.push(ws);let id=0;const pending=new Map();ws.on('message',b=>{const m=JSON.parse(String(b));if(m.t==='response'){pending.get(m.rid)?.(m);pending.delete(m.rid);}});ws.once('error',reject);ws.once('open',()=>resolve({req:(action,data={})=>new Promise((res,rej)=>{const rid=++id,t=setTimeout(()=>rej(Error('LAN reply timeout')),2000);pending.set(rid,m=>{clearTimeout(t);res(m);});ws.send(JSON.stringify({t:'req',rid,action,...data}));})}));});
 try{const host=await open(),guest=await open();await host.req('hello',{name:'Host'});await guest.req('hello',{name:'Guest'});const created=await host.req('create',{mode:'coop',dex:25});assert.equal(created.ok,true);await guest.req('join',{id:created.result.id,dex:25});const added=await host.req('addBot',{dex:25});const bot=added.result.members.find(x=>x.bot);assert.ok(bot);
 assert.equal((await guest.req('setBot',{uid:bot.uid,dex:133})).ok,false);for(const data of [{uid:created.result.host,dex:133},{uid:bot.uid,dex:999999},{uid:bot.uid,dex:'133'}])assert.equal((await host.req('setBot',data)).ok,false);
 const changed=await host.req('setBot',{uid:bot.uid,dex:133});assert.equal(changed.ok,true);assert.equal(changed.result.members.length,3);assert.equal(changed.result.members.find(x=>x.uid===bot.uid).dex,133);assert.match(changed.result.members.find(x=>x.uid===bot.uid).name,/Eevee/);
 assert.equal((await host.req('open',{open:false})).ok,true);assert.equal((await host.req('setBot',{uid:bot.uid,dex:25})).ok,false);
 }finally{for(const ws of sockets)ws.terminate();await server.close();fs.rmSync(root,{recursive:true,force:true});}
});

