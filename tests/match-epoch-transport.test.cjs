'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm');
const {WebSocket}=require('ws'),{startServer}=require('../lan-server/server.cjs');
async function check(host,guest){
 const room=await host.request('create',{mode:'coop',dex:25});
 if(guest)await guest.request('join',{id:room.id,dex:1});
 await host.request('open',{open:false});
 if(guest)await assert.rejects(guest.request('finish',{matchSerial:1}));
 await assert.rejects(host.request('finish',{}));
 await assert.rejects(host.request('finish',{matchSerial:0}));
 await host.request('open',{open:true});
 // List is not the proof. Finish must explicitly echo the actual serial.
 const done=await host.request('finish',{matchSerial:1});
 assert.equal(done.matchSerial,1);assert.equal(done.finishedSerial,1);assert.equal(done.open,true);
 const duplicate=await host.request('finish',{matchSerial:1});assert.equal(duplicate.finishedSerial,1);
 await host.request('open',{open:false});
 await assert.rejects(host.request('finish',{matchSerial:1}));
 const newDone=await host.request('finish',{matchSerial:2});
 assert.equal(newDone.matchSerial,2);assert.equal(newDone.finishedSerial,2);assert.equal(newDone.open,true);
}
test('real LAN server binds finish to original Host and exact match serial',async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'pkmsvv-epoch-')),server=await startServer({root,host:'127.0.0.1',port:0});
 const clients=[];
 async function connect(){
  const ws=new WebSocket('ws://127.0.0.1:'+server.port+'/lan/ws',{origin:'http://127.0.0.1:'+server.port});clients.push(ws);
  let rid=0,pending=new Map(),snap=null;
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('LAN welcome timeout')),5000);
   ws.on('error',reject);
   ws.on('message',buf=>{const m=JSON.parse(String(buf));
    if(m.t==='welcome'){clearTimeout(timer);resolve();}
    if(m.t==='room')snap=m.room;
    if(m.t==='response'){const p=pending.get(m.rid);if(p){pending.delete(m.rid);clearTimeout(p.timer);m.ok?p.resolve(m.result):p.reject(Error(m.error));}}
   });
  });
  return {request(action,data={}){return new Promise((resolve,reject)=>{
   const n=++rid,timer=setTimeout(()=>{pending.delete(n);reject(Error('LAN request timeout '+action));},5000);
   pending.set(n,{resolve,reject,timer});ws.send(JSON.stringify({t:'req',rid:n,action,...data}));
  });},snapshot:()=>snap};
 }
 try{const h=await connect(),g=await connect();await check(h,g);}finally{for(const ws of clients)ws.terminate();await server.close();fs.rmSync(root,{recursive:true,force:true});}
});
test('offline AI bus keeps epoch protection and never marks plain open as finish',async()=>{
 const G={DEX_BY:{25:{name:'Pikachu'},1:{name:'Bulbasaur'}}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/lan/solo-ai-bus.js'),'utf8'),{G,console});
 const h=G.LanBus,events=[];h.on(e=>{if(e.t==='room')events.push(e.room);});
 await check(h);
 const secondLocked=events.find(r=>r.matchSerial===2&&r.open===false);
 assert.equal(secondLocked.finishedSerial,0);
 assert.ok(events.some(r=>r.matchSerial===1&&r.open===true&&r.finishedSerial===0),'plain open marker absent');
 assert.equal(events.at(-1).finishedSerial,2);
});

test('Social room state and pending finish promise are scoped to exact epoch',async()=>{
 const handlers=[],requests=[];
 const G={LanBus:{uid:'host',on(fn){handlers.push(fn)},request(action,data){
  assert.equal(action,'finish');
  return new Promise((resolve,reject)=>requests.push({data,resolve,reject}));
 }}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/lan/social-lan.js'),'utf8'),{G,console});
 const emit=room=>handlers.forEach(fn=>fn({t:'room',room}));
 const snapshot=(serial,open,finishedSerial=0)=>({id:'test-room',host:'host',mode:'coop',open,matchSerial:serial,finishedSerial,members:[]});
 emit(snapshot(1,false));
 const old=G.Social.finishMatch();
 assert.equal(requests[0].data.matchSerial,1);
 assert.equal(G.Social.finishMatch(),old);
 emit(snapshot(2,false));
 // No setPlaying reset here: independent scope must make a new request.
 const current=G.Social.finishMatch();
 assert.notEqual(current,old);assert.equal(requests[1].data.matchSerial,2);
 requests[0].resolve(snapshot(1,true,1));assert.equal(await old,false);
 assert.equal(G.Social.room.matchSerial,2);assert.equal(G.Social.room.open,false);
 emit(snapshot(1,true,1));assert.equal(G.Social.room.matchSerial,2);
 requests[1].resolve(snapshot(2,true,2));
 assert.equal((await current).finishedSerial,2);assert.equal(G.Social.room.open,true);
 emit(snapshot(2,false,0));assert.equal(G.Social.room.open,true);assert.equal(G.Social.room.finishedSerial,2);
 assert.equal(G.Social.finishMatch(),current);
 emit(snapshot(3,false));const third=G.Social.finishMatch();requests[2].reject(Error('transport failed'));
 await assert.rejects(third);const retry=G.Social.finishMatch();assert.notEqual(retry,third);
 requests[3].resolve(snapshot(3,true,3));assert.equal((await retry).finishedSerial,3);
});
