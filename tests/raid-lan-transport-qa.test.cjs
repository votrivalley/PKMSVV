'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {WebSocket}=require('ws'),{startServer}=require('../lan-server/server.cjs');
const kind='pkmsvv-raid-state-v1';
async function fixture(enabled,fn,options={}){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'pkmsvv-raid-lan-'));
 const server=await startServer({root,port:0,host:'127.0.0.1',raidPilot:enabled,...options}),clients=[];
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
test('lobby locks only after both trainers confirm and clears readiness when a pick changes',async()=>{
 await fixture(true,async connect=>{
  const host=await connect(),guest=await connect();
  const room=(await host.req('create',{...config,raidPlay:true,raidLobby:true})).result;
  const join={id:room.id,raidProtocol:1,raidPlay:true};
  assert.equal((await guest.req('join',join)).ok,false);
  assert.equal((await guest.req('join',{...join,raidLobby:true})).ok,true);
  const sent={dex:25,shiny:false,raidKit:{move:'thunder-shock',nature:'hardy',ability:'static'}};
  assert.equal((await host.req('open',{open:false})).ok,false);
  assert.equal((await host.req('raidReady',{...sent,ready:true})).ok,true);
  assert.equal((await guest.req('raidReady',{...sent,ready:true})).ok,true);
  assert.equal((await guest.req('raidReady',{dex:37,formId:500037,shiny:true,ready:false})).ok,true);
  assert.equal((await host.req('open',{open:false})).ok,false);
  assert.equal((await guest.req('raidReady',{dex:37,formId:500037,shiny:true,ready:true})).ok,true);
  assert.equal((await host.req('open',{open:false})).ok,true);
  assert.equal((await guest.req('raidReady',{...sent,ready:false})).ok,false);
 });
});
test('four-player ready lobby rejects fifth, checks leave/rejoin and freezes the exact roster',async()=>{
 await fixture(true,async connect=>{
  const host=await connect(),a=await connect(),b=await connect(),c=await connect(),extra=await connect();
  const room=(await host.req('create',{...config,raidPlay:true,raidLobby:true})).result;
  const join={id:room.id,raidProtocol:1,raidPlay:true,raidLobby:true};
  const ready={dex:25,shiny:false,ready:true,raidKit:{move:'thunder-shock',nature:'hardy',ability:'static'}};
  for(const p of [a,b,c])assert.equal((await p.req('join',join)).ok,true);
  assert.equal((await extra.req('join',join)).ok,false);
  for(const p of [host,a,b])assert.equal((await p.req('raidReady',ready)).ok,true);
  assert.equal((await host.req('open',{open:false})).ok,false);
  assert.equal((await c.req('raidReady',ready)).ok,true);
  assert.equal((await c.req('leave')).ok,true);
  const joined=await extra.req('join',join);
  assert.equal(joined.ok,true);
  assert.equal(joined.result.members.length,4);
  assert.equal(!!joined.result.members.find(m=>m.uid===extra.uid).ready,false);
  assert.equal(joined.result.members.some(m=>m.uid===c.uid),false);
  assert.equal((await host.req('open',{open:false})).ok,false);
  assert.equal((await extra.req('raidReady',{dex:37,formId:500037,shiny:true,ready:true})).ok,true);
  assert.equal((await a.req('open',{open:false})).ok,false);
  assert.equal((await host.req('open',{open:false})).ok,true);
  await host.req('hello');
  const locked=host.messages.filter(m=>m.t==='room'&&m.room.id===room.id&&!m.room.open).at(-1).room;
  assert.deepEqual(locked.raidMatch.roster,[host.uid,a.uid,b.uid,extra.uid]);
  assert.equal((await extra.req('raidReady',ready)).ok,false);
  assert.equal((await c.req('join',join)).ok,false);
 });
});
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
  const frame={k:kind,room:room.id,host:host.uid,...scope,dex:150,variant:'normal',seq:1,bossId:11,hp:15360,maxHp:15360,phase:1,x:195,y:0,lock:0,elapsed:0,terminal:null};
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
  const phase2={...frame,seq:2,hp:9984,phase:2,lock:1.25,elapsed:25};
  assert.equal((await host.req('raidState',{state:phase2})).ok,true);
  const phase3={...phase2,seq:3,hp:4608,phase:3,elapsed:50};
  assert.equal((await host.req('raidState',{state:phase3})).ok,true);
  assert.equal((await host.req('raidState',{state:{...phase3,seq:4,hp:4800}})).ok,false);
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
  const join={id:room.id,raidProtocol:1,raidPlay:true,dex:9};
  const raidKit={move:'ice-beam',nature:'modest',ability:'rain-dish'};
  for(const invalid of [{...raidKit,damage:99},{...raidKit,move:'x'.repeat(49)},{...raidKit,nature:null}]){
   assert.equal((await guest.req('join',{...join,raidKit:invalid})).ok,false);
  }
  for(const bad of ['mega',true,{id:'dynamax',charge:100},'terastal','zmove'])assert.equal((await guest.req('join',{...join,raidKit,raidPower:bad})).ok,false);
  for(const bad of [{raidPower:'mega',raidPowerForm:'charizardmegax'},{raidPower:'gigantamax',raidPowerType:'ice'},{raidPower:'dynamax',raidPowerForm:'charizardmegax'},{raidPowerType:'ice'},{raidPower:'dynamax',raidPowerType:'ice'},{raidPower:'terastal',raidPowerType:'stellar'},{raidPower:'zmove',raidPowerType:'x'}])
   assert.equal((await guest.req('join',{...join,raidKit,...bad})).ok,false);
  assert.equal((await guest.req('join',{...join,raidKit,raidPower:'dynamax'})).ok,true);
  await host.req('open',{open:false});await host.req('hello');
  const locked=host.messages.filter(m=>m.t==='room').at(-1).room,scope={room:room.id,serial:locked.matchSerial,seed:locked.raidMatch.seed};
  assert.deepEqual(locked.members.find(m=>m.uid===guest.uid).raidKit,raidKit);
  assert.equal(locked.members.find(m=>m.uid===guest.uid).raidPower,'dynamax');
  assert.equal((await guest.req('update',{dex:6,raidKit})).ok,false);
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
  for(const change of [{ax:2},{ax:1,ay:1},{seed:scope.seed+1},{serial:2},{damage:999999},{uid:host.uid},{seq:0},{manual:1},{manual:false},{manual:'true'},{manual:true,move:'extreme-speed'},{manual:true,damage:99},{powerPress:1},{powerPress:false},{powerPress:true,charge:100},{powerPress:true,power:'dynamax'}]){
   assert.equal((await guest.req('raidInput',{input:{...input,...change}})).ok,false);
  }
  assert.equal((await guest.req('raidInput',{input})).ok,true);
  await host.req('hello');
  assert.ok(host.messages.some(m=>m.t==='data'&&m.from===guest.uid&&JSON.stringify(m.data)===JSON.stringify(input)));
  assert.equal((await guest.req('raidInput',{input})).ok,false);
  const manualInput={...input,seq:2,ax:0,ay:0,manual:true,powerPress:true};
  assert.equal((await guest.req('raidInput',{input:manualInput})).ok,true);
  await host.req('hello');
  assert.ok(host.messages.some(m=>m.t==='data'&&m.from===guest.uid&&JSON.stringify(m.data)===JSON.stringify(manualInput)));
  assert.equal((await guest.req('raidInput',{input:manualInput})).ok,false);
  assert.deepEqual((await guest.req('raidSync',scope)).result.team,team);
  const preview={id:'quick-attack',ready:true,remaining:0,index:0,total:1};
  const special={id:'dynamax',remaining:12,cooldown:0,charge:0,ready:false};
  const withPreview=[team[0],{...team[1],manual:preview,special}];
  for(const bad of [{...special,id:'gigantamax'},{...special,remaining:13},{...special,ready:true},{...special,charge:101},{...special,atk:5}]){
   assert.equal((await host.req('raidState',{state:{...frame,seq:2,team:[team[0],{...team[1],special:bad}]}})).ok,false);
  }
  assert.equal((await host.req('raidState',{state:{...frame,seq:2,team:[{...team[0],special},team[1]]}})).ok,false);
  for(const bad of [{...preview,ready:'yes'},{...preview,remaining:1},{...preview,index:1},{...preview,damage:999},{...preview,id:'a b'}]){
   assert.equal((await host.req('raidState',{state:{...frame,seq:2,team:[team[0],{...team[1],manual:bad}]}})).ok,false);
  }
  assert.equal((await guest.req('raidState',{state:{...frame,seq:2,team:withPreview}})).ok,false);
  assert.equal((await host.req('raidState',{state:{...frame,seq:2,team:withPreview}})).ok,true);
  assert.deepEqual((await guest.req('raidSync',scope)).result.team,withPreview);
  assert.equal((await host.req('raidState',{state:{...frame,seq:3,team,terminal:'quit'}})).ok,true);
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

async function until(fn,ms=2500){
 const end=Date.now()+ms;while(Date.now()<end){const value=fn();if(value)return value;await new Promise(r=>setTimeout(r,15));}throw Error('Timed out waiting for Raid reconnect event');
}
async function recoverRoom(connect,selection={dex:9}){
 const host=await connect(),guest=await connect();
 const room=(await host.req('create',{...config,raidPlay:true})).result;
 const joined=await guest.req('join',{id:room.id,raidProtocol:1,raidPlay:true,raidResume:true,...selection});
 assert.equal(joined.ok,true);const token=joined.result.raidResumeToken;
 assert.match(token,/^[0-9a-f]{64}$/);
 await host.req('open',{open:false});await host.req('hello');
 const locked=host.messages.filter(m=>m.t==='room').at(-1).room;
 assert.equal(JSON.stringify(host.messages).includes(token),false,'resume secret never broadcast');
 const scope={serial:locked.matchSerial,seed:locked.raidMatch.seed};
 const team=locked.members.map(m=>({uid:m.uid,dex:m.dex,shiny:m.shiny,...(m.formId?{formId:m.formId}: {}),x:0,y:100,hp:100,maxHp:100,dead:false,walking:false,aim:0}));
 const frame={k:kind,room:room.id,host:host.uid,...scope,dex:150,variant:'normal',seq:1,bossId:1,hp:5760,maxHp:5760,phase:1,x:195,y:0,lock:0,elapsed:0,terminal:null,team};
 assert.equal((await host.req('raidState',{state:frame})).ok,true);
 const input={k:'pkmsvv-raid-input-v1',room:room.id,...scope,seq:1,ax:1,ay:0};
 assert.equal((await guest.req('raidInput',{input})).ok,true);
 return {host,guest,room,frame,scope,input,token,credential:{id:room.id,uid:guest.uid,token,...scope}};
}
test('regional visual identity stays paired with its national dex and Shiny flag after reconnect',async()=>{
 await fixture(true,async connect=>{
  const pick={dex:37,formId:500037,shiny:true};
  const {host,guest,frame,credential}=await recoverRoom(connect,pick);
  for(const change of [{formId:undefined},{formId:500026},{dex:500037},{shiny:false}]){
   const team=[frame.team[0],{...frame.team[1],...change}];
   assert.equal((await host.req('raidState',{state:{...frame,seq:2,team}})).ok,false);
  }
  guest.ws.terminate();
  await until(()=>host.messages.some(m=>m.t==='raid-peer-away'&&m.uid===guest.uid));
  const replacement=await connect(),res=await replacement.req('raidResume',credential);
  assert.equal(res.ok,true);
  assert.deepEqual(res.result.frame,frame);
  const {dex,formId,shiny}=res.result.room.members.find(m=>m.uid===guest.uid);
  assert.deepEqual({dex,formId,shiny},pick);
 });
});
test('confirmed playable win issues one private draw per slot and returns it unchanged on reconnect',async()=>{
 await fixture(true,async connect=>{
  const {host,guest,frame,scope,credential}=await recoverRoom(connect);
  assert.deepEqual((await guest.req('raidSync',scope)).result,frame);
  guest.ws.terminate();
  await until(()=>host.messages.some(m=>m.t==='raid-peer-away'&&m.uid===guest.uid));
  const win={...frame,seq:2,phase:3,hp:0,elapsed:5,terminal:'win'};
  const wipe=win.team.map(p=>({...p,dead:true,hp:0}));
  assert.equal((await host.req('raidState',{state:{...win,team:wipe}})).ok,false);
  const reply=await host.req('raidState',{state:win});
  assert.equal(reply.ok,true);
  const hostAward=reply.result;assert.match(hostAward.receipt,/^[a-f0-9]{32}$/);
  const replacement=await connect(),restored=await replacement.req('raidResume',credential);
  assert.equal(restored.ok,true);assert.deepEqual(restored.result.frame,win);
  const guestAward=restored.result.award;assert.match(guestAward.receipt,/^[a-f0-9]{32}$/);
  assert.notEqual(guestAward.receipt,hostAward.receipt);
  for(const award of [hostAward,guestAward])assert.ok(award.roll>=0&&award.roll<1);
  assert.deepEqual((await replacement.req('raidSync',scope)).result,{frame:win,award:guestAward});
  assert.deepEqual((await host.req('raidSync',scope)).result,{frame:win,award:hostAward});
  assert.equal((await host.req('raidState',{state:{...win,seq:3}})).ok,false);
  assert.equal(JSON.stringify(host.messages).includes(guestAward.receipt),false);
  assert.equal(JSON.stringify(replacement.messages).includes(hostAward.receipt),false);
 });
});
test('real replacement socket restores authenticated frozen Raid member, phase, input sequence and terminal only once',async()=>{
 await fixture(true,async connect=>{
  const {host,guest,room,frame,scope,input,credential}=await recoverRoom(connect);
  const attacker=await connect();
  assert.equal((await attacker.req('raidResume',credential)).ok,false,'cannot replace active member');
  guest.ws.terminate();
  await until(()=>host.messages.some(m=>m.t==='raid-peer-away'&&m.uid===guest.uid));
  assert.equal((await attacker.req('join',{id:room.id,raidProtocol:1,raidPlay:true})).ok,false);
  for(const bad of [{token:'0'.repeat(64)},{serial:2},{seed:scope.seed+1},{uid:host.uid}]){
   assert.equal((await attacker.req('raidResume',{...credential,...bad})).ok,false);
  }
  const phase2={...frame,seq:2,phase:2,hp:3744,elapsed:25};
  assert.equal((await host.req('raidState',{state:phase2})).ok,true);
  assert.equal((await host.req('finish',{matchSerial:1})).ok,false,'frozen member still reserved');
  const replacement=await connect(),restored=await replacement.req('raidResume',credential);
  assert.equal(restored.ok,true);assert.equal(restored.result.uid,guest.uid);assert.equal(restored.result.inputSeq,1);
  assert.deepEqual(restored.result.frame,phase2);
  assert.deepEqual(restored.result.room.raidMatch.roster,[host.uid,guest.uid]);
  assert.equal((await attacker.req('raidResume',credential)).ok,false,'cannot replay occupied ticket');
  assert.equal((await replacement.req('raidInput',{input})).ok,false,'input sequence did not reset');
  assert.equal((await replacement.req('raidInput',{input:{...input,seq:2}})).ok,true);
  await until(()=>host.messages.some(m=>m.t==='data'&&m.from===guest.uid&&m.data.seq===2&&m.data.k===input.k));
  replacement.ws.terminate();
  await until(()=>host.messages.filter(m=>m.t==='raid-peer-away'&&m.uid===guest.uid).length===2);
  const terminal={...phase2,seq:3,terminal:'quit'};
  assert.equal((await host.req('raidState',{state:terminal})).ok,true);
  const final=await connect(),replay=await final.req('raidResume',credential);
  assert.equal(replay.ok,true);assert.deepEqual(replay.result.frame,terminal);assert.equal(replay.result.inputSeq,2);
  assert.equal((await final.req('raidInput',{input:{...input,seq:3}})).ok,false);
  assert.equal((await host.req('finish',{matchSerial:1})).ok,true);
  assert.equal((await host.req('open',{open:false})).ok,true);
  assert.equal((await attacker.req('raidResume',credential)).ok,false,'prior match ticket/scope cannot reopen old frame');
 });
});
test('expired Raid reservation aborts the room and cannot be recovered',async()=>{
 await fixture(true,async connect=>{
  const {host,guest,credential}=await recoverRoom(connect);
  guest.ws.terminate();
  await until(()=>host.messages.some(m=>m.t==='room-closed'&&m.reason==='raid-resume-expired'));
  const replacement=await connect();
  assert.equal((await replacement.req('raidResume',credential)).ok,false);
  assert.equal((await host.req('create',{mode:'coop'})).ok,true);
 },{raidResumeGraceMs:350});
});

test('Raid rescue progress is bounded and only belongs to a downed frozen actor',async()=>{
 await fixture(true,async connect=>{
  const {host,guest,frame,scope}=await recoverRoom(connect);
  const down={...frame.team[1],dead:true,hp:0,reviveT:1.25};
  const next={...frame,seq:2,team:[{...frame.team[0],reviveT:0},down]};
  for(const bad of [-1,3.01,'2',null]){
   assert.equal((await host.req('raidState',{state:{...next,team:[next.team[0],{...down,reviveT:bad}]}})).ok,false);
  }
  assert.equal((await host.req('raidState',{state:{...next,team:[{...next.team[0],reviveT:1},down]}})).ok,false);
  assert.equal((await guest.req('raidState',{state:next})).ok,false);
  assert.equal((await host.req('raidState',{state:next})).ok,true);
  assert.deepEqual((await guest.req('raidSync',scope)).result.team,next.team);
 });
});

test('typed power frozen roster, bounded Host-only snapshot and scoped boolean press',async()=>{
 await fixture(true,async connect=>{
  const host=await connect(),guest=await connect();
  const room=(await host.req('create',{...config,raidPlay:true,raidPower:'zmove',raidPowerType:'electric'})).result;
  assert.equal(room.members.find(m=>m.uid===host.uid).raidPowerType,'electric');
  assert.equal((await guest.req('join',{id:room.id,raidProtocol:1,raidPlay:true,dex:9,raidPower:'terastal',raidPowerType:'ice'})).ok,true);
  await host.req('open',{open:false});await host.req('hello');
  const locked=host.messages.filter(m=>m.t==='room').at(-1).room,scope={room:room.id,serial:locked.matchSerial,seed:locked.raidMatch.seed};
  assert.equal(locked.members.find(m=>m.uid===guest.uid).raidPowerType,'ice');
  const frame={k:kind,...scope,host:host.uid,dex:150,variant:'normal',seq:1,bossId:1,hp:5760,maxHp:5760,phase:1,x:195,y:0,lock:0,elapsed:0,terminal:null};
  const team=locked.members.map(m=>({uid:m.uid,dex:m.dex,shiny:m.shiny,x:0,y:100,hp:100,maxHp:100,dead:false,walking:false,aim:0,
   special:{id:m.raidPower,remaining:m.raidPower==='zmove'?15:30,cooldown:0,charge:0,ready:false}}));
  assert.equal((await host.req('raidState',{state:{...frame,team:[team[0],{...team[1],special:{...team[1].special,id:'zmove'}}]}})).ok,false);
  assert.equal((await host.req('raidState',{state:{...frame,team}})).ok,true);
  assert.deepEqual((await guest.req('raidSync',scope)).result.team,team);
  const input={k:'pkmsvv-raid-input-v1',...scope,seq:1,ax:0,ay:0,powerPress:true};
  assert.equal((await guest.req('raidInput',{input:{...input,raidPowerType:'water'}})).ok,false);
  assert.equal((await guest.req('raidInput',{input})).ok,true);
  assert.equal((await guest.req('raidInput',{input})).ok,false);
  const z={id:77,x:1,y:2,vx:0,vy:0,r:18,t:.2,life:2.4,orb:false,oa:0,friendly:true,color:'#ffd23f',type:'electric',move:'z-power-electric',zRoll:true};
  const visuals={anim:'Idle',dir:0,hazards:[],projectiles:[z]};
  assert.equal((await host.req('raidState',{state:{...frame,seq:2,team,visuals:{...visuals,projectiles:[{...z,friendly:false}]}}})).ok,false);
  assert.equal((await host.req('raidState',{state:{...frame,seq:2,team,visuals}})).ok,true);
  assert.deepEqual((await guest.req('raidSync',scope)).result.visuals.projectiles,[z]);
 });
});

test('frozen transformations use known owners and never arbitrary sprite ids',async()=>{
 await fixture(true,async connect=>{
  const host=await connect(),guest=await connect();
  const created=await host.req('create',{...config,raidPlay:true,dex:6,raidPower:'mega',raidPowerForm:'charizardmegax'});
  assert.equal(created.ok,true);const room=created.result;
  assert.equal(room.members.find(m=>m.uid===host.uid).raidPowerForm,'charizardmegax');
  for(const bad of [{dex:9,raidPower:'mega',raidPowerForm:'charizardmegax'},{dex:6,raidPower:'mega',raidPowerForm:10006},{dex:1,raidPower:'gigantamax'},{dex:25,raidPower:'gigantamax',raidPowerForm:'charizardmegax'}])
   assert.equal((await guest.req('join',{id:room.id,raidProtocol:1,raidPlay:true,...bad})).ok,false);
  assert.equal((await guest.req('join',{id:room.id,raidProtocol:1,raidPlay:true,dex:25,raidPower:'gigantamax'})).ok,true);
  await host.req('open',{open:false});await host.req('hello');
  const locked=host.messages.filter(m=>m.t==='room').at(-1).room,scope={room:room.id,serial:locked.matchSerial,seed:locked.raidMatch.seed};
  const frame={k:kind,...scope,host:host.uid,dex:150,variant:'normal',seq:1,bossId:1,hp:5760,maxHp:5760,phase:1,x:195,y:0,lock:0,elapsed:0,terminal:null};
  const team=locked.members.map(m=>({uid:m.uid,dex:m.dex,shiny:m.shiny,x:0,y:100,hp:100,maxHp:100,dead:false,walking:false,aim:0,special:{id:m.raidPower,remaining:0,cooldown:m.raidPower==='mega'?200:80,charge:0,ready:false}}));
  assert.equal((await host.req('raidState',{state:{...frame,team}})).ok,true);
  assert.deepEqual((await guest.req('raidSync',scope)).result.team,team);
  for(const special of [{id:'mega',remaining:0,cooldown:201,charge:0,ready:false},{id:'mega',remaining:1,cooldown:0,charge:0,ready:false,spriteId:99999}]){
   assert.equal((await host.req('raidState',{state:{...frame,seq:2,team:[{...team[0],special},team[1]]}})).ok,false);
  }
 });
});

test('Raid upgrade ranks are bounded, frozen and never allow raw stats, economy or retired revives',async()=>{
 await fixture(true,async connect=>{
  const host=await connect(),guest=await connect();
  const room=(await host.req('create',{...config,raidPlay:true,raidLobby:true,dex:25})).result;
  const join={id:room.id,raidProtocol:1,raidPlay:true,raidLobby:true,dex:9};
  const rank={pokemon:{hp:10,atk:7,cd:2,moves:1},global:{power:3,vital:8,area:5,duration:4,opening:1}};
  for(const bad of [null,[],{pokemon:{hp:11},global:{}},{pokemon:{atk:1.1},global:{}},{pokemon:{atk:'1'},global:{}},{pokemon:{hp:-1},global:{}},{pokemon:{},global:{revive:1}},{pokemon:{},global:{swift:1}},{pokemon:{},global:{power:11}},{pokemon:{atkMul:50},global:{}},{...rank,coins:1000},JSON.parse('{"pokemon":{"__proto__":1},"global":{}}')])
   assert.equal((await guest.req('join',{...join,raidUpgrades:bad})).ok,false);
  assert.equal((await guest.req('join',{...join,raidUpgrades:rank})).ok,true);
  const sent={dex:9,shiny:false,ready:true,raidKit:{move:'ice-beam',nature:'modest',ability:'rain-dish'}};
  assert.equal((await guest.req('raidReady',{...sent,raidUpgrades:{pokemon:{hp:99},global:{}}})).ok,false);
  assert.equal((await guest.req('raidReady',{dex:37,formId:500037,shiny:false,ready:true,raidUpgrades:rank})).ok,false);
  assert.equal((await host.req('raidReady',{dex:25,shiny:false,ready:true,raidKit:{move:'thunder-shock',nature:'hardy',ability:'static'},raidUpgrades:{pokemon:{hp:1},global:{power:1}}})).ok,true);
  assert.equal((await guest.req('raidReady',{...sent,raidUpgrades:rank})).ok,true);
  assert.equal((await host.req('open',{open:false})).ok,true);
  await host.req('hello');const locked=host.messages.filter(m=>m.t==='room'&&!m.room.open).at(-1).room;
  assert.deepEqual(locked.members.find(m=>m.uid===guest.uid).raidUpgrades,rank);
  assert.deepEqual(locked.members.find(m=>m.uid===host.uid).raidUpgrades,{pokemon:{hp:1},global:{power:1}});
  assert.equal((await guest.req('raidReady',{...sent,raidUpgrades:{pokemon:{},global:{}}})).ok,false);
 });
});

test('random Raid chooses once when all ready; no client-selected boss, no mixed protocol or pre-start reveal',async()=>{
 const {randomRaidEncounter}=require('../lan-server/server.cjs');
 const pick=(rolls,pity=[])=>{let i=0;return randomRaidEncounter(pity,()=>rolls[i++]);};
 assert.deepEqual(pick([0,.05]),{dex:150,variant:'normal'});
 assert.deepEqual(pick([.06,.049]),{dex:384,variant:'shiny'});
 assert.deepEqual(pick([.06,.99],[384]),{dex:384,variant:'shiny'});
 const dexes=[150,384,144,145,146,249,250,382,383,483,484,487,643,644,646,716,717,718,791,792,800,888,889,890,1024,1007,1008];for(const [i,dex] of dexes.entries())assert.deepEqual(pick([(i+.5)/dexes.length,.99]),{dex,variant:'normal'});
 assert.deepEqual(pick([0,.99],[384]),{dex:150,variant:'normal'});
 await fixture(true,async connect=>{
  const host=await connect(),guest=await connect();
  const random={mode:'raid',raidProtocol:1,raidPlay:true,raidLobby:true,raidRandom:true};
  assert.equal((await host.req('create',{...random,raid:{dex:150,variant:'shiny'}})).ok,false);
  const created=await host.req('create',random);assert.equal(created.ok,true);
  const room=created.result;assert.equal(room.raid,null);assert.equal(room.raidMatch,null);
  const join={id:room.id,raidProtocol:1,raidPlay:true,raidLobby:true};
  assert.equal((await guest.req('join',join)).ok,false);
  const joined=await guest.req('join',{...join,raidRandom:true});assert.equal(joined.ok,true);assert.equal(joined.result.raid,null);
  const ready={dex:25,shiny:false,ready:true,raidKit:{move:'thunder-shock',nature:'hardy',ability:'static'}};
  assert.equal((await host.req('raidReady',{...ready,raidPity:[999]})).ok,false);
  assert.equal((await host.req('raidReady',{...ready,raidPity:dexes})).ok,true);
  assert.equal((await host.req('open',{open:false})).ok,false);
  assert.equal((await guest.req('raidReady',{...ready,raidPity:[]})).ok,true);
  assert.equal((await host.req('open',{open:false})).ok,true);
  const snapshot=async p=>{for(let i=0;i<60;i++){const m=p.messages.findLast(m=>m.t==='room'&&!m.room.open);if(m)return m.room;await new Promise(r=>setTimeout(r,10));}throw Error('No frozen random room');};
  const [a,b]=await Promise.all([snapshot(host),snapshot(guest)]);
  assert.deepEqual(a.raid,b.raid);assert.equal(a.raid.variant,'shiny');assert.ok(dexes.includes(a.raid.dex));assert.deepEqual(a.raidMatch,b.raidMatch);
  assert.equal((await guest.req('open',{open:false})).ok,false);
  assert.equal((await host.req('raidReady',{...ready,raidPity:[]})).ok,false);
 });
});
