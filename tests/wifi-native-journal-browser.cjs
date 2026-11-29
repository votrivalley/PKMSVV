'use strict';
// Actual native two-client battle with the negotiated QA frame journal.
// Duplicate a real native guest damage frame and attempt the raw bypass.
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {replaceThroughUI}=require('./wifi-native-repair-helper.cjs');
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
   await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;window.WebSocket=function(){throw Error('No external room server allowed');};
    const RTC=window.RTCPeerConnection;window.__wifiPCs=[];
    window.RTCPeerConnection=class extends RTC{constructor(...args){super(...args);window.__wifiPCs.push(this);}};
    const send=RTCDataChannel.prototype.send;
    window.__journalWire={hit:null,duplicate:0,raw:0};
    RTCDataChannel.prototype.send=function(text){
     let m;try{m=JSON.parse(text);}catch(_){}
     const ev=m?.t==='resume-packet'&&m.packet?.t==='resume-data'?m.packet.data?.ev:null;
     if(window.__journalHold&&m?.t==='resume-packet'){
      if(ev?.some(e=>e[0]==='h'&&e[1]===window.__journalTarget&&e[2]===173))window.__journalHeldHit=true;
      return;
     }
     if(!window.__journalWire.hit&&window.__journalTarget&&ev?.some(e=>e[0]==='h'&&e[1]===window.__journalTarget&&e[2]===137)){
      window.__journalWire.hit=JSON.parse(text);send.call(this,text);send.call(this,text);window.__journalWire.duplicate++;
      send.call(this,JSON.stringify({t:'data',data:m.packet.data}));window.__journalWire.raw++;return;
     }
     return send.call(this,text);
    };});
   await p.goto('http://127.0.0.1:'+sites[i].port+'/game/?pkmsvvWifi=1&pkmsvvWifiResume=1',{waitUntil:'domcontentloaded',timeout:40000});
   await p.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVCoopRiftResync&&!!G.LanBus.resumeStatus,null,{timeout:40000});
   await p.evaluate(()=>{
    const s=G.DB.save;Object.assign(s,{partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true});
    s.owned={...s.owned,25:{at:1}};if(G.DB.commit(true)!==true)throw Error('Fixture save');
    G.MenuUI.open();
    window.__riftKeep=setInterval(()=>{
     [...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();
     const p=G.Game?.player;if(p&&!p.dead){p.invuln=2000;if(!window.__journalKeepMoves){p.moves=[];p.slots=[];}}
     if(!G.LanBus.resumeFrozen&&G.UI?.isOpen?.('scr-levelup'))try{G.RunUI.pick(0);}catch(_){}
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
  const scope=await Promise.all(pages.map(p=>p.evaluate(()=>{
   const r=G.Social.room,peer=r.members.find(m=>m.uid!==G.Social.uid&&!m.bot).uid;
   if(!r.resumeFrames||!G.LanBus.resumeStatus(peer))throw Error('Native journal not negotiated');
   return {id:r.id,serial:r.matchSerial,peer,uid:G.Social.uid};
  })));
  assert.equal(scope[0].id,id);assert.equal(scope[1].id,id);assert.equal(scope[0].serial,1);assert.equal(scope[1].serial,1);
  const actual=await host.evaluate(()=>{
   G.Game.player.moves=[];G.Game.player.slots=[];
   G.Rift.debugArena('electric');
   const a=G.Rift.arena,e=a&&G.EnemyMgr.get(a.bossId);
   if(!e||e.remote||!e.legend||e.dead)throw Error('Missing live native boss');
   window.__journalBoss=e;window.__journalBossHits=0;window.__journalReplayedHits=0;
   const hurt=e.hurt;
   e.hurt=function(d,...args){if(d===137)window.__journalBossHits++;if(d===173)window.__journalReplayedHits++;return hurt.call(this,d,...args);};
   return {id:e.id,dex:e.dex,hp:Math.ceil(e.hp),maxHp:e.maxHp,tx:a.tx,ty:a.ty};
  });
  await guest.waitForFunction(q=>{
   const a=G.Rift.arena,e=G.EnemyMgr.get(q.id);
   return a?.bossId===q.id&&a.tx===q.tx&&a.ty===q.ty&&e?.remote===true&&e.dex===q.dex&&e.hp===q.hp;
  },actual,{timeout:15000});
  await guest.evaluate(q=>{
   const e=G.EnemyMgr.get(q.id);window.__journalGuestBoss=e;
   window.__journalTarget=q.id;
   e.hurt(137,'#fff',0,0,0); // actual remote hit path, not a fabricated result
  },actual);
  await host.waitForFunction(({peer,id,hp})=>{
   const e=G.EnemyMgr.get(id),s=G.LanBus.resumeStatus(peer);
   return window.__journalBossHits===1&&e===window.__journalBoss&&e.hp<hp&&s.rawRejected>=1;
  },{peer:scope[0].peer,id:actual.id,hp:actual.hp},{timeout:10000});
  await guest.waitForFunction(peer=>{
   const wire=window.__journalWire,s=G.LanBus.resumeStatus(peer);
   return wire.duplicate===1&&wire.raw===1&&s.acked>=wire.hit.packet.seq;
  },scope[1].peer,{timeout:10000});
  const hostHP=await host.evaluate(()=>Math.ceil(window.__journalBoss.hp));
  await guest.waitForFunction(({id,hp})=>G.EnemyMgr.get(id)===window.__journalGuestBoss&&G.EnemyMgr.get(id).hp===hp,{id:actual.id,hp:hostHP},{timeout:10000});
  const report=await Promise.all(pages.map((p,i)=>p.evaluate(peer=>({
   status:G.LanBus.resumeStatus(peer),sameBoss:G.EnemyMgr.get(G.Rift.arena.bossId)===(G.Coop.isHost?window.__journalBoss:window.__journalGuestBoss),
   hits:window.__journalBossHits||0,wire:{duplicate:window.__journalWire.duplicate,raw:window.__journalWire.raw},hp:Math.ceil(G.EnemyMgr.get(G.Rift.arena.bossId).hp),
   serial:G.Social.room.matchSerial
  }),scope[i].peer)));
  assert.equal(report[0].hits,1);assert.equal(report[0].status.rawRejected,1);assert.equal(report[1].wire.duplicate,1);
  assert.equal(report[1].wire.raw,1);assert.ok(hostHP<actual.hp);assert.equal(report[0].hp,report[1].hp);
  for(const row of report){assert.equal(row.sameBoss,true);assert.equal(row.serial,1);assert.equal(row.status.failed,null);assert.equal(row.status.generation,0);}
  console.log('WIFI_NATIVE_JOURNAL_DAMAGE_ONCE_PASS='+JSON.stringify({actual,report}));
  // A real native damage event is queued but intentionally not delivered
  // before closing the original RTC connections. Replay must apply it once.
  for(const page of pages)await page.evaluate(()=>{window.__journalKeepMoves=true;});
  await guest.evaluate(()=>{window.__journalHold=true;window.__journalGuestBoss.hurt(173,'#fff',0,0,0);});
  await guest.waitForFunction(()=>window.__journalHeldHit===true,null,{timeout:10000});
  assert.equal(await host.evaluate(()=>window.__journalReplayedHits),0);
  assert.equal(await host.evaluate(()=>Math.ceil(window.__journalBoss.hp)),hostHP);
  const recovery=await replaceThroughUI(pages,scope.map(s=>s.peer));
  const newHP=await host.evaluate(()=>Math.ceil(window.__journalBoss.hp));
  assert.equal(newHP,hostHP-173);assert.equal(await host.evaluate(()=>window.__journalBossHits),1);
  assert.equal(await host.evaluate(()=>window.__journalReplayedHits),1);
  await guest.waitForFunction(({id,hp})=>G.EnemyMgr.get(id)===window.__journalGuestBoss&&G.EnemyMgr.get(id).hp===hp,{id:actual.id,hp:newHP},{timeout:10000});
  assert.equal(await host.evaluate(()=>G.EnemyMgr.get(G.Rift.arena.bossId)===window.__journalBoss),true);
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(OUT,'wifi-native-journal.json'),JSON.stringify({actual,report,recovery,newHP},null,2));
  console.log('WIFI_NATIVE_CLOSED_LINK_RIFT_PASS='+JSON.stringify({actual,recovery,newHP}));
 }finally{await browser.close();for(const site of sites)await site.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
