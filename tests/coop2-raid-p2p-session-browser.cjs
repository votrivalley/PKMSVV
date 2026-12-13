'use strict';
// Actual ordered RTC channels established by six-digit code, then the
// isolated Raid RPC adapter. Synthetic frames; NOT native Raid combat.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),lab=require('../tools/coop2-lab.cjs');
(async()=>{
 const directory=await lab(),browser=await chromium.launch({executablePath:process.env.PKMSVV_BROWSER||undefined});
 const pages=[],errors=[];
 const profile={raidProtocol:1,dex:25,shiny:false,raidKit:{move:'tackle',nature:'hardy',ability:'static'}};
 const flags={raidRandom:true,raidPlay:true,raidLobby:true};
 try{
  for(let i=0;i<4;i++){
   const p=await browser.newPage({viewport:i%2?{width:720,height:720}:{width:844,height:390}});
   pages.push(p);p.on('pageerror',e=>errors.push(String(e)));
   await p.goto(directory.url+'/?pkmsvvWifi=1');
  }
  const [h,...guests]=pages;
  await h.click('#create');await h.waitForFunction(()=>G.SimplePair.code);
  const code=await h.evaluate(()=>G.SimplePair.code);
  for(const p of guests){
   await p.evaluate(c=>G.SimplePair.join(c,'coop'),code);
   await p.waitForSelector('#coop2-ready');await p.click('#coop2-ready');
  }
  await h.waitForFunction(()=>G.Social.room.members.length===4&&G.Social.room.members.slice(1).every(m=>m.ready));
  await h.click('#lobby-start');await Promise.all(pages.map(p=>p.waitForFunction(()=>G.Social.room?.open===false)));
  for(let i=0;directory.rooms.size&&i<50;i++)await new Promise(r=>setTimeout(r,20));
  assert.equal(directory.rooms.size,0);
  const admitted=directory.admission().accepted;
  const ids=await Promise.all(pages.map(p=>p.evaluate(()=>G.LanBus.uid)));
  for(const p of pages){
   await p.addScriptTag({url:directory.url+'/raid-authority-lab.js'});
   await p.addScriptTag({url:directory.url+'/raid-session-lab.js'});
   await p.evaluate(()=>{
    window.raidEvents=[];window.raid=PKMSVVRaidSessionLab.attach(G.LanBus,G.Social.room);
    raid.on(m=>raidEvents.push(m));
   });
  }
  const req=(p,action,data={})=>p.evaluate(({action,data})=>raid.request(action,data),{action,data});
  const r=await req(h,'create',{...profile,...flags,mode:'raid',visibility:'private'});
  await assert.rejects(req(h,'open',{open:false}),/not ready/);
  await assert.rejects(req(guests[0],'join',{...profile,...flags,id:r.id,uid:ids[1]}),/Invalid Raid member/);
  for(const p of guests)await req(p,'join',{...profile,...flags,id:r.id});
  await assert.rejects(req(guests[0],'open',{open:false}),/not Host/);
  await assert.rejects(req(h,'open',{open:false}),/not ready/);
  for(const p of pages)await req(p,'raidReady',{...profile,ready:true,raidPity:[]});
  await req(guests[2],'raidReady',{...profile,dex:4,ready:false,raidPity:[]});
  await assert.rejects(req(h,'open',{open:false}),/not ready/);
  await req(guests[2],'raidReady',{...profile,dex:4,ready:true,raidPity:[]});
  assert.equal(await req(h,'open',{open:false}),true);
  for(const p of pages)await p.waitForFunction(()=>raidEvents.some(e=>e.t==='room'&&e.room.open===false));
  const locked=await h.evaluate(()=>raidEvents.filter(e=>e.t==='room').at(-1).room);
  assert.equal(locked.raidMatch.roster.length,4);assert.equal(locked.matchSerial,1);
  assert.deepEqual(locked.raidMatch.roster,ids);
  for(const p of pages)assert.deepEqual(await p.evaluate(()=>raidEvents.filter(e=>e.t==='room').at(-1).room),locked);
  const {seed,serial}=locked.raidMatch;
  const frame=(seq,hp,phase,terminal=null)=>({
   k:'pkmsvv-raid-state-v1',room:r.id,host:ids[0],serial,seed,dex:locked.raid.dex,variant:locked.raid.variant,
   seq,bossId:1,maxHp:1000,hp,phase,x:0,y:0,lock:0,elapsed:seq,terminal,
   team:locked.members.map(m=>({uid:m.uid,dex:m.dex,shiny:m.shiny,x:0,y:0,hp:100,maxHp:100,dead:false,walking:false,aim:0}))
  });
  const input={k:'pkmsvv-raid-input-v1',room:r.id,serial,seed,seq:1,ax:1,ay:0,manual:true};
  await assert.rejects(req(guests[0],'raidInput',{input}),/Invalid Raid input/);
  await assert.rejects(req(guests[0],'raidState',{state:frame(1,1000,1)}),/Invalid Raid frame/);
  assert.equal(await req(h,'raidState',{state:{...frame(1,1000,1),save:{coins:999},award:{receipt:'fake'}}}),true);
  for(const p of guests)await p.waitForFunction(()=>raidEvents.some(e=>e.t==='data'&&e.data.seq===1));
  for(const p of guests)assert.equal(await p.evaluate(()=>raidEvents.filter(e=>e.t==='data').at(-1).data.save),undefined);
  await assert.rejects(req(guests[0],'raidInput',{input:{...input,damage:999}}),/Invalid Raid input/);
  await assert.rejects(req(guests[0],'raidInput',{input:{...input,seed:seed+1}}),/Invalid Raid input/);
  assert.equal(await req(guests[0],'raidInput',{input}),true);
  await assert.rejects(req(guests[0],'raidInput',{input}),/Invalid Raid input/);
  const accepted=await h.evaluate(()=>raidEvents.filter(e=>e.t==='data'&&e.data.k==='pkmsvv-raid-input-v1'));
  assert.equal(accepted.length,1);assert.equal(accepted[0].from,ids[1]);
  // Request identity comes from the authenticated channel, never a field
  // inside the input. A forged actor identity is refused.
  await assert.rejects(req(guests[1],'raidInput',{input:{...input,uid:ids[1]}}),/Invalid Raid input/);
  assert.equal(await req(guests[1],'raidInput',{input}),true);
  assert.equal(await h.evaluate(()=>raidEvents.filter(e=>e.t==='data'&&e.data.k==='pkmsvv-raid-input-v1').at(-1).from),ids[2]);
  await assert.rejects(req(h,'raidState',{state:frame(2,500,1)}),/Invalid Raid frame/);
  await req(h,'raidState',{state:frame(2,500,2)});
  const award=await req(h,'raidState',{state:frame(3,0,3,'win')});
  assert.match(award.receipt,/^[a-f0-9]{32}$/);assert.equal(award.roll,undefined);
  for(const p of guests)await p.waitForFunction(()=>raidEvents.some(e=>e.t==='data'&&e.data.terminal==='win'));
  const receipts=[award.receipt];
  for(const p of guests){
   const s=await req(p,'raidSync',{serial,seed});
   const terminal=await p.evaluate(()=>raidEvents.filter(e=>e.t==='data'&&e.data.terminal==='win'));
   assert.equal(terminal.length,1);assert.equal(terminal[0].award.receipt,s.award.receipt);
   assert.equal(s.frame.hp,0);assert.equal(s.award.roll,undefined);
   assert.match(s.award.receipt,/^[a-f0-9]{32}$/);
   assert.equal((await req(p,'raidSync',{serial,seed})).award.receipt,s.award.receipt);
   assert.equal(await p.evaluate(()=>raidEvents.some(e=>e.t==='room'&&JSON.stringify(e.room).includes('receipt'))),false);
   receipts.push(s.award.receipt);
  }
  assert.equal(new Set(receipts).size,4);
  await assert.rejects(req(h,'raidState',{state:frame(4,0,3,'win')}),/Invalid Raid frame/);
  await assert.rejects(req(guests[0],'raidSync',{serial:serial+1,seed}),/Wrong Raid scope/);
  assert.equal(directory.rooms.size,0);assert.equal(directory.admission().accepted,admitted);
  await h.evaluate(()=>G.Social.leaveRoom());
  await Promise.all(pages.map(p=>p.waitForFunction(()=>!raid.connected&&!G.Social.room)));
  for(const p of pages){
   const closes=await p.evaluate(()=>raidEvents.filter(e=>e.t==='room-closed'));
   assert.equal(closes.length,1);assert.equal(closes[0].id,r.id);
  }
  await assert.rejects(req(guests[0],'raidSync',{serial,seed}),/closed/);
  assert.deepEqual(errors,[]);
  console.log('COOP2_RAID_P2P_RPC_LAB_PASS='+JSON.stringify({peers:4,realRTC:true,codePairing:true,syntheticRaidFrames:true,hostOnly:true,readyGate:true,scopedInputs:true,channelIdentity:true,privateUniqueReceipts:4,replayRejected:true,directoryReleased:true,carrierClose:true,scopedClose:true,nativeCombat:false,physicalDevices:false}));
 }finally{await browser.close();directory.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
