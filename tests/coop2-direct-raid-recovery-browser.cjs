'use strict';
// Genuine RTC lab transport, synthetic authoritative Raid frames, no game save.
// Simulate transient state notifications only. Hard-close case really closes
// the original DataChannel. The actual 20-second timeout is not accelerated.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),lab=require('../tools/coop2-lab.cjs');
(async()=>{
 const directory=await lab({raidDirect:true});
 const browser=await chromium.launch({executablePath:process.env.PKMSVV_BROWSER||undefined,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
 const errors=[];
 const profile={raidProtocol:1,dex:25,shiny:false,raidKit:{move:'tackle',nature:'hardy',ability:'static'}};
 const flags={raidRandom:true,raidPlay:true,raidLobby:true};
 const req=(p,action,data={})=>p.evaluate(({action,data})=>raid.request(action,data),{action,data});
 async function page(){
  const p=await browser.newPage();
  p.on('pageerror',e=>errors.push(String(e)));
  await p.addInitScript(()=>{
   const RTC=window.RTCPeerConnection;
   window.qaPCs=[];
   window.RTCPeerConnection=class extends RTC{
    constructor(...args){super(...args);qaPCs.push(this);this.addEventListener('datachannel',e=>{this.qaDC=e.channel;});}
    createDataChannel(...args){return this.qaDC=super.createDataChannel(...args);}
   };
  });
  await p.goto(directory.url+'/?pkmsvvWifi=1');
  await p.waitForFunction(()=>!!window.G?.PKMSVVRaidDirectQA);
  await p.evaluate(()=>{window.raid=G.PKMSVVRaidDirectQA;window.raidEvents=[];raid.on(m=>raidEvents.push(m));});
  return p;
 }
 async function opened(pages){
  const [h,...guests]=pages;
  for(const p of pages)await p.evaluate(()=>{raidEvents.length=0;});
  const room=await req(h,'create',{...profile,...flags,mode:'raid',visibility:'private'});
  const code=await h.evaluate(()=>raid.code);
  assert.match(code,/^[1-9]\d{5}$/);
  for(const p of guests)await req(p,'join',{...profile,...flags,id:code});
  for(const p of pages)await req(p,'raidReady',{...profile,ready:true,raidPity:[]});
  await req(h,'open',{open:false});
  for(const p of pages)await p.waitForFunction(()=>raid.room?.open===false);
  for(let i=0;directory.rooms.size&&i<50;i++)await new Promise(r=>setTimeout(r,20));
  assert.equal(directory.rooms.size,0);
  const locked=await h.evaluate(()=>raid.room);
  const ids=await Promise.all(pages.map(p=>p.evaluate(()=>raid.uid)));
  assert.deepEqual(locked.raidMatch.roster,ids);
  for(const p of pages){
   assert.deepEqual(await p.evaluate(()=>raid.room),locked);
   assert.equal(await p.evaluate(()=>G.Social.room===null),true);
   await p.waitForFunction(n=>qaPCs.filter(pc=>pc.connectionState==='connected'&&pc.qaDC?.readyState==='open').length===n,p===h?guests.length:1);
  }
  const {serial,seed}=locked.raidMatch,scope={serial,seed};
  const frame=(seq,hp,phase,terminal=null)=>({k:'pkmsvv-raid-state-v1',room:room.id,host:ids[0],serial,seed,dex:locked.raid.dex,variant:locked.raid.variant,
   seq,bossId:1,maxHp:1000,hp,phase,x:0,y:0,lock:0,elapsed:seq,terminal,
   team:locked.members.map(m=>({uid:m.uid,dex:m.dex,shiny:m.shiny,x:0,y:0,hp:100,maxHp:100,dead:false,walking:false,aim:0}))});
  const input=seq=>({k:'pkmsvv-raid-input-v1',room:room.id,serial,seed,seq,ax:1,ay:0,manual:true});
  const state=(seq,hp,phase,terminal=null)=>req(h,'raidState',{state:frame(seq,hp,phase,terminal)});
  await state(1,1000,1);
  for(const p of guests)await p.waitForFunction(()=>raidEvents.some(e=>e.t==='data'&&e.data.seq===1));
  return {pages,h,guests,ids,room,locked,scope,input,state,admitted:directory.admission().accepted};
 }
 async function create(count){
  const pages=[];for(let i=0;i<count;i++)pages.push(await page());
  return opened(pages);
 }
 // Each guest is paired in order. The host has one RTC per guest.
 // Only the selected connection is marked temporarily disconnected.
 async function link(p,away,index=0){
  await p.evaluate(({away,index})=>{
   if(away){
    const pc=qaPCs.filter(q=>q.connectionState==='connected'&&q.qaDC?.readyState==='open')[index];
    if(!pc)throw Error('Missing live RTC peer');
    window.qaAway=pc;
    Object.defineProperty(pc,'connectionState',{configurable:true,value:'disconnected'});
   }else{
    const pc=window.qaAway;delete pc.connectionState;
    if(pc.connectionState!=='connected'||pc.qaDC?.readyState!=='open')throw Error('Original RTC lost');
   }
   window.qaAway.dispatchEvent(new Event('connectionstatechange'));
  },{away,index});
 }
 async function closed(m,timeout=25000){
  await Promise.all(m.pages.map(p=>p.waitForFunction(()=>!raid.room&&!raid.connected,null,{timeout})));
  for(const p of m.pages){
   const events=await p.evaluate(()=>raidEvents.filter(e=>e.t==='room-closed'));
   assert.equal(events.length,1);assert.equal(events[0].id,m.room.id);
   await assert.rejects(req(p,'raidSync',m.scope),/Raid room closed/);
  }
  assert.equal(directory.rooms.size,0);
  assert.equal(directory.admission().accepted,m.admitted);
 }
 async function dispose(m){for(const p of m.pages)await p.close();}
 try{
  const m=await create(4),[away,b,c]=m.guests;
  await link(m.h,true);
  await m.h.waitForFunction(uid=>raidEvents.some(e=>e.t==='raid-peer-away'&&e.uid===uid),m.ids[1]);
  // Host has already marked the guest away, but that guest has not yet
  // observed the outage. A delayed input must not move the native actor.
  assert.equal(await req(away,'raidInput',{input:m.input(1)}),true);
  assert.equal(await m.h.evaluate(uid=>raidEvents.filter(e=>e.t==='data'&&e.from===uid&&e.data.k==='pkmsvv-raid-input-v1').length,m.ids[1]),0);
  await link(away,true);
  await assert.rejects(req(away,'raidInput',{input:m.input(2)}),/Đang nối lại Raid/);
  assert.equal(await req(b,'raidInput',{input:m.input(1)}),true);
  assert.equal(await req(c,'raidInput',{input:m.input(1)}),true);
  await m.state(2,500,2);
  for(const p of [b,c])await p.waitForFunction(()=>raidEvents.some(e=>e.t==='data'&&e.data.seq===2));
  assert.equal(await away.evaluate(()=>raidEvents.some(e=>e.t==='data'&&e.data.seq===2)),false);
  assert.deepEqual(await m.h.evaluate(()=>raid.room.raidMatch.roster),m.ids);
  await link(m.h,false);await link(away,false);
  await m.h.waitForFunction(uid=>raidEvents.some(e=>e.t==='raid-peer-back'&&e.uid===uid),m.ids[1]);
  assert.equal(await away.evaluate(()=>qaPCs.length===1&&qaPCs[0]===qaAway&&raid.connected),true);
  const resumed=await req(away,'raidSync',m.scope);
  assert.equal(resumed.frame.seq,2);assert.equal(resumed.award,undefined);
  await assert.rejects(req(away,'raidInput',{input:m.input(1)}),/Invalid Raid input/);
  assert.equal(await req(away,'raidInput',{input:m.input(2)}),true);
  assert.equal(await m.h.evaluate(uid=>raidEvents.filter(e=>e.t==='data'&&e.from===uid&&e.data.k==='pkmsvv-raid-input-v1').length,m.ids[1]),1);
  const hostAward=await m.state(3,0,3,'win');
  const receipts=[hostAward.receipt];
  for(const p of m.guests){
   await p.waitForFunction(()=>raidEvents.some(e=>e.t==='data'&&e.data.terminal==='win'));
   const s=await req(p,'raidSync',m.scope);
   assert.equal(s.frame.terminal,'win');assert.match(s.award.receipt,/^[a-f0-9]{32}$/);
   assert.equal((await req(p,'raidSync',m.scope)).award.receipt,s.award.receipt);
   const events=await p.evaluate(()=>raidEvents.filter(e=>e.t==='data'&&e.data.terminal==='win'));
   assert.equal(events.length,1);assert.equal(events[0].award.receipt,s.award.receipt);
   receipts.push(s.award.receipt);
  }
  assert.equal(new Set(receipts).size,4);
  await req(m.h,'leave');await closed(m);await dispose(m);

  // Use the real, unmodified timeout. Repeated disconnect events must not
  // reset the deadline; the remaining healthy peer must also close safely.
  const expired=await create(3);
  await link(expired.h,true);await link(expired.guests[0],true);
  await expired.h.waitForTimeout(8000);
  assert.equal(await expired.h.evaluate(()=>raid.room?.open===false),true);
  for(const p of [expired.h,expired.guests[0]])await p.evaluate(()=>qaAway.dispatchEvent(new Event('connectionstatechange')));
  await expired.state(2,500,2);
  await expired.guests[1].waitForFunction(()=>raidEvents.some(e=>e.t==='data'&&e.data.seq===2));
  await closed(expired,16000);
  for(const p of expired.pages)assert.equal(await p.evaluate(()=>raidEvents.some(e=>e.award)),false);
  await dispose(expired);

  // Unlike the notification-only tests, close the actual ordered channel.
  const hard=await create(3);
  await hard.guests[0].evaluate(()=>{
   const live=qaPCs.filter(pc=>pc.connectionState==='connected'&&pc.qaDC?.readyState==='open');
   if(live.length!==1)throw Error('Expected one live RTC');
   live[0].qaDC.close();
  });
  await closed(hard);
  for(const p of hard.pages)assert.equal(await p.evaluate(()=>raidEvents.some(e=>e.award)),false);
  // Same clients can deliberately create a fresh room, but the former
  // match seed/room cannot be replayed as a new input or terminal sync.
  const fresh=await opened(hard.pages);
  assert.notEqual(fresh.room.id,hard.room.id);
  await assert.rejects(req(fresh.guests[0],'raidInput',{input:hard.input(1)}),/Invalid Raid input/);
  // Match serial restarts at 1. Force the old scope to differ even in the
  // theoretical case of a random seed collision.
  if(fresh.scope.seed!==hard.scope.seed)await assert.rejects(req(fresh.guests[0],'raidSync',hard.scope),/Wrong Raid scope/);
  await req(fresh.h,'leave');await closed(fresh);await dispose(fresh);
  assert.deepEqual(errors,[]);
  console.log('COOP2_RAID_RECOVERY_EDGE_PASS='+JSON.stringify({fourPeers:true,realRTC:true,simulatedDisconnect:true,asymmetricDelayedInputRejected:true,otherPeersContinue:true,originalChannel:true,uniqueReceipts:4,timeoutSeconds:20,deadlineNotExtended:true,actualDataChannelClose:true,noAwardOnFailure:true,freshRoom:true,staleInputRejected:true,nativeCombat:false,physicalDevices:false}));
 }finally{await browser.close();directory.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
