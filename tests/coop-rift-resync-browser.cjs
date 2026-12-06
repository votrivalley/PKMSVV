'use strict';
// Two native independent origins and genuine local WebRTC. Deliberately drop
// only original Rift entry/spawn events; the host continues the real fight.
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const OUT=path.resolve('dist/big-update-progression-qa');fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const sites=await Promise.all([0,1].map(()=>startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0})));
 const browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
 const errors=[];
 try{
  const pages=[];
  for(let i=0;i<2;i++){
   const c=await browser.newContext({viewport:i?{width:844,height:390}:{width:1280,height:800}}),p=await c.newPage();pages.push(p);
   p.on('pageerror',e=>errors.push(String(e)));
   await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;window.WebSocket=function(){throw Error('No external room server allowed');};});
   await p.goto('http://127.0.0.1:'+sites[i].port+'/game/?pkmsvvWifi=1',{waitUntil:'domcontentloaded',timeout:40000});
   await p.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVCoopRiftResync,null,{timeout:40000});
   await p.evaluate(()=>{
    const s=G.DB.save;Object.assign(s,{partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true});
    s.owned={...s.owned,25:{at:1}};if(G.DB.commit(true)!==true)throw Error('Fixture save');
    G.MenuUI.open();
    window.__riftKeep=setInterval(()=>{
     [...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();
     const p=G.Game?.player;if(p&&!p.dead){p.invuln=2000;p.moves=[];p.slots=[];}
     if(G.UI?.isOpen?.('scr-levelup'))try{G.RunUI.pick(0);}catch(_){}
    },100);
   });
  }
  const [host,guest]=pages;
  const id=await host.evaluate(async()=>{await G.Social.createRoom('coop','private');G.LobbyUI.open();return G.Social.room.id;});
  const offer=await host.evaluate(()=>G.LanBus.invitation()),answer=await guest.evaluate(s=>G.LanBus.answer(s),offer);
  await host.evaluate(s=>G.LanBus.accept(s),answer);
  await guest.evaluate(async id=>{const r=await G.Social.joinRoom(id);if(!r.ok)throw Error(r.error);G.LobbyUI.open();},id);
  await host.click('#lobby-start');
  await Promise.all(pages.map(p=>p.waitForFunction(()=>G.Game.state==='playing'&&G.Coop.active&&!!G.PKMSVVCoopRiftResync.status(),null,{timeout:30000})));
  const before=await Promise.all(pages.map(p=>p.evaluate(()=>({riftWins:G.DB.save.stats.riftWins||0,bonds:G.Game.player.bonds,serial:G.Social.room.matchSerial}))));
  const actual=await host.evaluate(()=>{
   G.Game.player.moves=[];G.Game.player.slots=[];
   const send=G.Net.send,peer=G.Social.room.members.find(m=>m.uid!==G.Social.uid).uid;
   window.__riftDrop={arena:0,ne:0,old:null,peer,holdClock:false,heldClock:0};
   G.Net.send=function(to,msg){
    if(to===peer&&msg?.k==='f'&&msg.pkmsvvRiftSync?.fight){
     if(!window.__riftDrop.old)window.__riftDrop.old=JSON.parse(JSON.stringify(msg));
     const ev=(msg.ev||[]).filter(x=>{if(['arena','ne'].includes(x[0])){window.__riftDrop[x[0]]++;return false;}return true;});
     if(window.__riftDrop.holdClock){window.__riftDrop.heldClock++;return send.call(this,to,{...msg,ev,pkmsvvRiftSync:{...msg.pkmsvvRiftSync,fight:null}});}
     return send.call(this,to,{...msg,ev});
    }
    return send.call(this,to,msg);
   };
   G.Rift.debugArena('electric');
   const a=G.Rift.arena,e=a&&G.EnemyMgr.get(a.bossId);
   if(!e||e.remote||!e.legend||e.dead||!G.PKMSVVRiftRoster.isAllowed(e.dex,-1)||e.dex!==a.dex)throw Error('Missing real Rare/Epic host Rift boss');
   window.__riftHostBoss=e;
   return {id:e.id,dex:e.dex,maxHp:Math.ceil(e.maxHp),hp:Math.ceil(e.hp),tx:a.tx,ty:a.ty};
  });
  await guest.waitForFunction(q=>{
   const a=G.Rift.arena,e=G.EnemyMgr.get(q.id),s=G.PKMSVVCoopRiftResync.status();
   return a?.bossId===q.id&&a.tx===q.tx&&a.ty===q.ty&&e?.remote===true&&e.dex===q.dex&&e.hp===q.hp&&s?.entries===1&&s.bosses===1;
  },actual,{timeout:15000});
  const repaired=await guest.evaluate(q=>{
   const e=G.EnemyMgr.get(q.id);window.__riftRepairedBoss=e;
   return {id:e.id,dex:e.dex,hp:e.hp,maxHp:e.maxHp,remote:e.remote,status:G.PKMSVVCoopRiftResync.status()};
  },actual);
  assert.equal(repaired.maxHp,actual.maxHp);
  const hurt=await host.evaluate(()=>{
   const e=window.__riftHostBoss,before=e.hp;e.hurt(137,'#fff',0,0,0);
   if(e.dead||e.hp>=before||e!==G.EnemyMgr.get(e.id))throw Error('Native boss HP did not decrease');
   return Math.ceil(e.hp);
  });
  await guest.waitForFunction(({id,hurt})=>G.EnemyMgr.get(id)===window.__riftRepairedBoss&&G.EnemyMgr.get(id).hp===hurt,{id:actual.id,hurt},{timeout:12000});
  // Real WebRTC transport with selected authoritative fight snapshots
  // withheld; other native frame data still flows. Only the opt-in P0
  // clock hook should limit the guest's display lead.
  let clock=null;
  if(await guest.evaluate(()=>!!G.PKMSVVEngineP0)){
   const start=await host.evaluate(()=>{window.__riftDrop.holdClock=true;return G.Rift.arena.t;});
   const first=await guest.evaluate(()=>G.PKMSVVCoopRiftResync.status().hostElapsed);
   await host.waitForFunction(t=>G.Rift.arena?.t>t+1.4,start,{timeout:12000});
   const stalled=await guest.evaluate(()=>({t:G.Rift.arena.t,confirmed:G.PKMSVVCoopRiftResync.status().hostElapsed}));
   const held=await host.evaluate(()=>({t:G.Rift.arena.t,packets:window.__riftDrop.heldClock}));
   assert.ok(held.packets>0);assert.ok(stalled.t<=stalled.confirmed+.50001);
   assert.ok(stalled.confirmed>=first&&stalled.confirmed<held.t-.6,JSON.stringify({stalled,held}));
   await host.evaluate(()=>{window.__riftDrop.holdClock=false;});
   await guest.waitForFunction(t=>G.PKMSVVCoopRiftResync.status().hostElapsed>t+.5,stalled.confirmed,{timeout:12000});
   const resumed=await guest.evaluate(()=>({t:G.Rift.arena.t,confirmed:G.PKMSVVCoopRiftResync.status().hostElapsed}));
   assert.ok(resumed.t>=resumed.confirmed&&resumed.t<=resumed.confirmed+.50001);
   clock={start,first,stalled,held,resumed};
  }
  const dropped=await host.evaluate(()=>{
   const d=window.__riftDrop;if(!d.old)throw Error('Missing real host frame');
   // Replay the real previously captured old frame through the actual link.
   G.LanBus.send(d.peer,d.old);return {arena:d.arena,ne:d.ne,oldSeq:d.old.pkmsvvRiftSync.seq};
  });
  assert.ok(dropped.arena>=1&&dropped.ne>=1);
  await guest.waitForFunction(()=>G.PKMSVVCoopRiftResync.status()?.rejected>=1,null,{timeout:10000});
  const after=await Promise.all(pages.map(p=>p.evaluate(q=>{
   const a=G.Rift.arena,e=G.EnemyMgr.get(q.id);
   return {id:e.id,dex:e.dex,hp:Math.ceil(e.hp),sameActor:G.Coop.isHost?e===window.__riftHostBoss:e===window.__riftRepairedBoss,phase:a.phase,
    riftWins:G.DB.save.stats.riftWins||0,bonds:G.Game.player.bonds,serial:G.Social.room.matchSerial,status:G.PKMSVVCoopRiftResync.status()};
  },actual)));
  for(let i=0;i<2;i++){
   assert.equal(after[i].hp,hurt);assert.equal(after[i].sameActor,true);assert.equal(after[i].phase,'fight');
   assert.equal(after[i].riftWins,before[i].riftWins);assert.equal(after[i].bonds,before[i].bonds);assert.equal(after[i].serial,before[i].serial);
  }
  assert.equal(after[1].status.entries,1);assert.equal(after[1].status.bosses,1);assert.deepEqual(errors,[]);
  await guest.screenshot({path:path.join(OUT,'rift-guest-recovered.png')});
  const report={actual,repaired,hurt,dropped,before,after,clock};
  fs.writeFileSync(path.join(OUT,'rift-resync.json'),JSON.stringify(report,null,2));
  console.log('NATIVE_COOP_RIFT_RESYNC_PASS='+JSON.stringify(report));
 }finally{await browser.close();for(const site of sites)await site.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
