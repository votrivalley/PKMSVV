'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {WebSocket}=require('ws'),{startServer}=require('../lan-server/server.cjs');
const kind='pkmsvv-raid-state-v1';
async function fixture(enabled,fn){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'pkmsvv-raid-lan-'));
 const server=await startServer({root,port:0,host:'127.0.0.1',raidPilot:enabled}),clients=[];
 async function client(){
  const ws=new WebSocket('ws://127.0.0.1:'+server.port+'/lan/ws',{headers:{Origin:'http://127.0.0.1:'+server.port}});
  clients.push(ws);
  const pending=new Map(),messages=[];let counter=0,uid;
  const connected=new Promise((resolve,reject)=>{
   ws.once('error',reject);
   ws.on('message',buf=>{
    const m=JSON.parse(String(buf));messages.push(m);
    if(m.t==='welcome'){uid=m.uid;resolve();}
    if(m.t==='response'&&pending.has(m.rid)){pending.get(m.rid)(m);pending.delete(m.rid);}
   });
  });
  await connected;
  return {uid,ws,messages,req(action,extra={}){
   return new Promise((resolve,reject)=>{
    const rid=++counter,timer=setTimeout(()=>{pending.delete(rid);reject(Error('Request timeout: '+action));},2000);
    pending.set(rid,m=>{clearTimeout(timer);resolve(m);});
    ws.send(JSON.stringify({t:'req',rid,action,...extra}));
   });
  }};
 }
 try{await fn(client);}finally{
  for(const ws of clients)ws.terminate();
  await server.close();fs.rmSync(root,{recursive:true,force:true});
 }
}
const config={mode:'raid',raidProtocol:1,raid:{dex:150,variant:'normal'}};
test('Raid transport is off by default and does not replace normal Co-op',async()=>{
 await fixture(false,async connect=>{
  const host=await connect(),guest=await connect();
  assert.equal((await host.req('create',config)).ok,false);
  const c=await host.req('create',{mode:'coop'});assert.equal(c.ok,true);assert.equal(c.result.mode,'coop');assert.equal(c.result.raid,undefined);
  assert.equal((await guest.req('join',{id:c.result.id})).ok,true);
  host.ws.send(JSON.stringify({t:'data',to:guest.uid,data:{k:'f',t:1}}));
  await host.req('hello');await guest.req('hello');
  assert.ok(guest.messages.some(m=>m.t==='data'&&m.from===host.uid&&m.data.k==='f'));
 });
});
test('opt-in real LAN sockets lock 2–4 humans, relay scoped host HP, recover current frame and reject stale/forged state',async()=>{
 await fixture(true,async connect=>{
  const host=await connect(),guest=await connect(),g2=await connect(),g3=await connect(),outsider=await connect();
  for(const raid of [{dex:25,variant:'normal'},{dex:150,variant:'fake'},{dex:150,variant:'normal',reward:true}]){
   assert.equal((await host.req('create',{...config,raid})).ok,false);
  }
  const created=await host.req('create',{...config,visibility:'public'});assert.equal(created.ok,true);
  const room=created.result;assert.equal(room.mode,'raid');assert.equal(room.visibility,'private');assert.deepEqual(room.raid,config.raid);
  assert.equal((await outsider.req('list')).result.length,0);
  assert.equal((await host.req('open',{open:false})).ok,false);
  assert.equal((await guest.req('join',{id:room.id})).ok,false);
  for(const p of [guest,g2,g3])assert.equal((await p.req('join',{id:room.id,raidProtocol:1})).ok,true);
  assert.equal((await outsider.req('join',{id:room.id,raidProtocol:1})).ok,false);
  assert.equal((await host.req('addBot')).ok,false);
  assert.equal((await guest.req('open',{open:false})).ok,false);
  assert.equal((await host.req('open',{open:false})).ok,true);
  await host.req('hello');
  const locked=host.messages.filter(m=>m.t==='room').at(-1).room;
  assert.equal(locked.open,false);assert.equal(locked.matchSerial,1);
  assert.deepEqual(locked.raidMatch.roster,[host.uid,guest.uid,g2.uid,g3.uid]);
  assert.equal((await guest.req('update',{dex:6})).ok,false);
  assert.equal((await host.req('open',{open:true})).ok,false);
  const scope={serial:locked.matchSerial,seed:locked.raidMatch.seed};
  const frame={k:kind,room:room.id,host:host.uid,...scope,dex:150,variant:'normal',seq:1,bossId:11,hp:7680,maxHp:7680,phase:1,x:195,y:0,lock:0,elapsed:0,terminal:null};
  assert.equal((await outsider.req('raidSync',scope)).ok,false);
  assert.equal((await guest.req('raidState',{state:frame})).ok,false);
  assert.equal((await guest.req('raidSync',scope)).result,null);
  assert.equal((await host.req('raidState',{state:{...frame,reward:{dex:150},roll:0}})).ok,true);
  const first=(await guest.req('raidSync',scope)).result;
  assert.deepEqual(first,frame);
  assert.ok(guest.messages.some(m=>m.t==='data'&&m.from===host.uid&&m.data.k===kind&&m.data.seq===1));
  assert.equal((await host.req('raidState',{state:frame})).ok,false);
  for(const patch of [{room:'wrong'},{host:guest.uid},{serial:2},{seed:scope.seed+1},{bossId:12},{maxHp:9000},{dex:384},{variant:'shiny'},{hp:99999},{phase:3},{elapsed:-1},{x:99999},{terminal:'win'}]){
   assert.equal((await host.req('raidState',{state:{...frame,seq:2,...patch}})).ok,false,JSON.stringify(patch));
  }
  const phase2={...frame,seq:2,hp:4992,phase:2,lock:1.25,elapsed:25};
  assert.equal((await host.req('raidState',{state:phase2})).ok,true);
  const phase3={...phase2,seq:3,hp:2304,phase:3,elapsed:50};
  assert.equal((await host.req('raidState',{state:phase3})).ok,true);
  assert.equal((await host.req('raidState',{state:{...phase3,seq:4,hp:2400}})).ok,false);
  assert.equal((await guest.req('raidSync',{...scope,serial:2})).ok,false);
  assert.deepEqual((await g3.req('raidSync',scope)).result,phase3);
  const win={...phase3,seq:4,hp:0,lock:0,elapsed:100,terminal:'win'};
  assert.equal((await host.req('raidState',{state:win})).ok,true);
  assert.deepEqual((await guest.req('raidSync',scope)).result,win);
  assert.equal((await host.req('raidState',{state:{...win,seq:5}})).ok,false);
  assert.equal((await guest.req('finish',{matchSerial:1})).ok,false);
  assert.equal((await host.req('finish',{matchSerial:1})).ok,true);
  assert.equal((await guest.req('raidSync',scope)).ok,false);
  assert.equal((await host.req('open',{open:false})).ok,true);
  await host.req('hello');
  const next=host.messages.filter(m=>m.t==='room').at(-1).room;
  assert.equal(next.matchSerial,2);
  assert.equal((await host.req('raidState',{state:frame})).ok,false,'old match state cannot enter new match');
  // Full disconnect/rejoin is NOT yet implemented for this pilot. Any
  // active roster loss closes the room; no synthetic victory or reward.
  await guest.req('leave');await host.req('hello');
  assert.ok(host.messages.some(m=>m.t==='room-closed'&&m.reason==='raid-peer-left'));
  assert.equal((await host.req('raidSync',{serial:2,seed:next.raidMatch.seed})).ok,false);
  assert.equal((await host.req('create',{mode:'coop'})).ok,true);
 });
});

test('play pilot relays only scoped input from real guests and validates native team snapshots',async()=>{
 await fixture(true,async connect=>{
  const host=await connect(),guest=await connect(),outsider=await connect();
  const room=(await host.req('create',{...config,raidPlay:true})).result;
  assert.equal(room.raidPlay,true);
  assert.equal((await guest.req('join',{id:room.id,raidProtocol:1})).ok,false);
  assert.equal((await guest.req('join',{id:room.id,raidProtocol:1,raidPlay:true,dex:9})).ok,true);
  await host.req('open',{open:false});await host.req('hello');
  const locked=host.messages.filter(m=>m.t==='room').at(-1).room,scope={room:room.id,serial:locked.matchSerial,seed:locked.raidMatch.seed};
  const input={k:'pkmsvv-raid-input-v1',...scope,seq:1,ax:1,ay:0};
  assert.equal((await guest.req('raidInput',{input})).ok,false,'no boss frame yet');
  const frame={k:kind,...scope,host:host.uid,dex:150,variant:'normal',seq:1,bossId:1,hp:5760,maxHp:5760,phase:1,x:195,y:0,lock:0,elapsed:0,terminal:null};
  const team=locked.members.map(m=>({uid:m.uid,dex:m.dex,shiny:m.shiny,x:0,y:100,hp:100,maxHp:100,dead:false,walking:false,aim:0}));
  for(const bad of [undefined,[team[0],team[0]],[team[0],{...team[1],dex:25}],[team[0],{...team[1],hp:101}]]){
   assert.equal((await host.req('raidState',{state:{...frame,team:bad}})).ok,false);
  }
  assert.equal((await host.req('raidState',{state:{...frame,team}})).ok,true);
  assert.equal((await host.req('raidInput',{input})).ok,false);
  assert.equal((await outsider.req('raidInput',{input})).ok,false);
  for(const change of [{ax:2},{ax:1,ay:1},{seed:scope.seed+1},{serial:2},{damage:999999},{uid:host.uid},{seq:0}]){
   assert.equal((await guest.req('raidInput',{input:{...input,...change}})).ok,false);
  }
  assert.equal((await guest.req('raidInput',{input})).ok,true);
  await host.req('hello');
  assert.ok(host.messages.some(m=>m.t==='data'&&m.from===guest.uid&&JSON.stringify(m.data)===JSON.stringify(input)));
  assert.equal((await guest.req('raidInput',{input})).ok,false);
  assert.equal((await guest.req('raidInput',{input:{...input,seq:2,ax:0,ay:0}})).ok,true);
  assert.deepEqual((await guest.req('raidSync',scope)).result.team,team);
  assert.equal((await host.req('raidState',{state:{...frame,seq:2,team,terminal:'quit'}})).ok,true);
  assert.equal((await guest.req('raidInput',{input:{...input,seq:3}})).ok,false);
 });
});

test('raid visuals relay bounded native-only geometry; strips hit power and rejects malformed frames',async()=>{
 await fixture(true,async connect=>{
  const host=await connect(),guest=await connect();
  const room=(await host.req('create',config)).result;
  await guest.req('join',{id:room.id,raidProtocol:1});
  await host.req('open',{open:false});await host.req('hello');
  const locked=host.messages.filter(m=>m.t==='room').at(-1).room,scope={serial:locked.matchSerial,seed:locked.raidMatch.seed};
  const frame={k:kind,room:room.id,host:host.uid,...scope,dex:150,variant:'normal',seq:1,bossId:1,hp:4800,maxHp:4800,phase:1,x:195,y:0,lock:0,elapsed:0,terminal:null};
  const hazard={id:1,kind:'zone',x:100,y:50,t:.2,delay:1.4,hit:false,color:'#bfa3ff',type:'psychic',vis:null,r:50};
  const shot={id:2,x:80,y:50,vx:200,vy:0,r:6,t:.1,life:1,orb:false,oa:0,friendly:true,color:'#fff',type:'water',move:'water-gun'};
  const visuals={anim:'Charge',dir:3,hazards:[hazard],projectiles:[shot]};
  for(const bad of [{...visuals,dir:8},{...visuals,hazards:[{...hazard,t:2,hit:false}]},{...visuals,hazards:[hazard,hazard]},{...visuals,hazards:[{...hazard,r:99999}]},{...visuals,projectiles:[{...shot,life:0}]},{...visuals,projectiles:Array(129).fill(shot)}]){
   assert.equal((await host.req('raidState',{state:{...frame,visuals:bad}})).ok,false);
  }
  assert.equal((await guest.req('raidState',{state:{...frame,visuals}})).ok,false);
  assert.equal((await host.req('raidState',{state:{...frame,visuals:{...visuals,hazards:[{...hazard,dmg:99999,pct:1}],projectiles:[{...shot,dmg:99999,owner:{secret:'ignored'}}]}}})).ok,true);
  const got=(await guest.req('raidSync',scope)).result;
  assert.deepEqual(got.visuals,visuals);
  const cleared={...frame,seq:2,elapsed:1.5,visuals:{...visuals,hazards:[],projectiles:[]}};
  assert.equal((await host.req('raidState',{state:cleared})).ok,true);
  assert.deepEqual((await guest.req('raidSync',scope)).result.visuals,cleared.visuals);
 });
});
