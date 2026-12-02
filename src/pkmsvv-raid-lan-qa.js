/* POSTGAME-07b. QA-only native Host / read-only guest Raid view over
 * real local WebSockets. Intentionally no native guest hits, remote player
 * simulation, hazards, persistence, or live reconnect yet. No lobby UI. */
(function(){
 'use strict';
 const bus=G.PKMSVVRaidSocketQA,combat=G.PKMSVVLegendaryRaidCombatQA;
 if(!bus||!combat)return;
 const KIND='pkmsvv-raid-state-v1';
 let room=null,session=null,timer=null,flight=false,error=null,ready=false,generation=0;
 const current=()=>room?.mode==='raid'&&room.open===false&&room.raidMatch;
 function same(r,s){return !!r&&!!s&&r.id===s.room&&r.host===s.host&&r.matchSerial===s.serial&&r.raidMatch?.seed===s.seed&&r.raid?.dex===s.dex&&r.raid?.variant===s.variant;}
 function gate(dex,variant){return combat.canStart(dex,variant,false,false);}
 async function verify(dex,variant){await G.PKMSVVLegendaryRaidQA.verify(dex);if(!gate(dex,variant))throw Error('Raid asset or postgame gate rejected');}
 function ownMember(){const save=G.DB.save;return {raidProtocol:1,dex:save.partner,shiny:!!save.partnerShiny&&!!G.DB.ownsShiny?.(save.partner)};}
 function stop(){
  generation++;if(timer!==null)clearInterval(timer);timer=null;flight=false;
  room=null;session=null;ready=false;
  if(combat.active)G.Game.quit();
 }
 async function leave(){
  if(!room&&!session)return false;
  stop();await bus.request('leave').catch(()=>{});return true;
 }
 function fail(reason){error=String(reason?.message||reason);void leave();}
 function validate(d,s){
  if(!d||d.k!==KIND||d.room!==s.room||d.host!==s.host||d.serial!==s.serial||d.seed!==s.seed||d.dex!==s.dex||d.variant!==s.variant||
     !Number.isSafeInteger(d.seq)||d.seq<=s.seq||d.seq>1e7||!Number.isSafeInteger(d.bossId)||d.bossId<1||
     !Number.isSafeInteger(d.maxHp)||d.maxHp<1||d.maxHp>100000||
     !Number.isFinite(d.hp)||d.hp<0||d.hp>d.maxHp||![1,2,3].includes(d.phase)||
     !Number.isFinite(d.lock)||d.lock<0||d.lock>1.25||!Number.isFinite(d.elapsed)||d.elapsed<0||d.elapsed>480||
     !Number.isFinite(d.x)||Math.abs(d.x)>2000||!Number.isFinite(d.y)||Math.abs(d.y)>2000||
     ![null,'win','lost','quit','timeout'].includes(d.terminal)||s.terminal)return false;
  const prev=s.frame;
  if(prev&&(d.bossId!==prev.bossId||d.maxHp!==prev.maxHp||d.phase<prev.phase||d.hp>prev.hp||d.elapsed<prev.elapsed))return false;
  return true;
 }
 function consume(from,d){
  const s=session;if(!s||s.isHost||from!==s.host||!same(room,s)||!current()||!validate(d,s))return false;
  const ok=s.seq===0?(!d.terminal&&combat.startLanView(d)):combat.applyLanView(d);
  if(!ok){fail('Native Raid guest view refused host state');return false;}
  s.seq=d.seq;s.frame={...d};s.terminal=d.terminal;return true;
 }
 async function publish(){
  const s=session;if(!s?.isHost||!same(room,s)||!current()||s.terminal||flight)return false;
  const data=combat.lanSnapshot();if(!data)return false;
  const stamp=generation;flight=true;
  try{
   const frame={k:KIND,room:s.room,host:s.host,serial:s.serial,seed:s.seed,seq:s.seq+1,...data};
   if(!validate(frame,s))throw Error('Native host snapshot invalid');
   await bus.request('raidState',{state:frame});
   if(generation!==stamp||session!==s)return false;
   s.seq=frame.seq;s.frame=frame;s.terminal=frame.terminal;
   if(s.terminal&&timer!==null){clearInterval(timer);timer=null;}
   return true;
  }catch(err){if(generation===stamp)fail(err);return false;}
  finally{if(generation===stamp)flight=false;}
 }
 function locked(){
  if(!ready||!current()||session)return;
  const match=room.raidMatch,ids=match.roster;
  if(!Array.isArray(ids)||ids.length<2||ids.length>4||!ids.includes(bus.uid)||!ids.includes(room.host)||
     !Number.isSafeInteger(room.matchSerial)||room.matchSerial!==match.serial||!Number.isSafeInteger(match.seed)){
   fail('Invalid frozen Raid room');return;
  }
  session={room:room.id,host:room.host,serial:room.matchSerial,seed:match.seed,dex:room.raid.dex,variant:room.raid.variant,isHost:room.host===bus.uid,seq:0,frame:null,terminal:null};
  if(session.isHost){
   if(!combat.start(session.dex,session.variant,false,false)){fail('Native Raid host did not start');return;}
   timer=setInterval(()=>void publish(),150);void publish();
  }
 }
 bus.on(m=>{
  if(m.t==='room'&&room&&m.room?.id===room.id&&m.room.host===room.host){
   if(m.room.matchSerial<room.matchSerial)return;
   if(session&&(!same(m.room,session)||m.room.open)){fail('Raid room scope changed');return;}
   room=m.room;locked();
  }else if(m.t==='data'&&m.data?.k===KIND)consume(m.from,m.data);
  else if((m.t==='room-closed'&&room&&m.id===room.id)||m.t==='disconnected'){
   if(room||session){error='Raid link closed';stop();}
  }
 });
 async function create(dex,variant){
  if(room||session||combat.active)throw Error('Raid busy');
  error=null;await verify(dex,variant);await bus.connect();
  room=await bus.request('create',{mode:'raid',visibility:'private',raid:{dex,variant},...ownMember()});
  ready=true;return room.id;
 }
 async function join(id){
  if(room||session||combat.active)throw Error('Raid busy');
  error=null;await bus.connect();
  room=await bus.request('join',{id,...ownMember()});
  try{
   if(room.mode!=='raid'||!room.open)throw Error('Not an open Raid room');
   await verify(room.raid.dex,room.raid.variant);ready=true;locked();return true;
  }catch(err){await leave();throw err;}
 }
 async function lock(){
  if(!ready||room?.host!==bus.uid||!room.open)throw Error('Only Raid Host can start');
  await bus.request('open',{open:false});return true;
 }
 async function sync(){
  const s=session;if(!s||s.isHost||!current()||!same(room,s))return false;
  const frame=await bus.request('raidSync',{serial:s.serial,seed:s.seed});
  if(session!==s||!frame)return false;
  if(frame.seq===s.seq)return true;
  return consume(s.host,frame);
 }
 function status(){return {room:room?.id||null,roster:room?.members?.map(m=>m.uid)||[],locked:!!current(),isHost:session?.isHost??null,seq:session?.seq||0,frame:session?.frame&&{...session.frame},terminal:session?.terminal||null,error};}
 G.PKMSVVRaidLanQA=Object.freeze({create,join,lock,sync,leave,status});
})();
