'use strict';
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const out=path.resolve('dist/december-season-qa');fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0,raidPilot:true});
 let browser;const errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const pages=[];
  for(const dex of [25,9]){
   const context=await browser.newContext({viewport:{width:1280,height:800}}),page=await context.newPage();pages.push(page);
   page.on('pageerror',e=>errors.push(String(e)));
   await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
   await page.goto('http://127.0.0.1:'+server.port+'/game/?pkmsvvRaidLanQA=1',{waitUntil:'domcontentloaded',timeout:40000});
   await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVRaidLanQA,null,{timeout:40000});
   await page.evaluate(dex=>{
    const s=G.DB.save;Object.assign(s,{partner:dex,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true,pkmsvvChapter10Seen:true,pkmsvvRayquazaDefeated:true});
    s.owned={...s.owned,25:{at:1},[dex]:{at:1}};G.DB.commit(true);G.Flow.goMenu();
   },dex);
   await page.waitForFunction(()=>G.Game.state==='ui'&&G.DB.save?.pkmsvvPippi?.refundReviveV1===true,null,{timeout:10000});
  }
  const [host,guest]=pages,pre=await Promise.all(pages.map(p=>p.evaluate(()=>JSON.stringify(G.DB.save))));
  const id=await host.evaluate(()=>G.PKMSVVRaidLanQA.create(150,'normal',true));
  assert.equal(await guest.evaluate(id=>G.PKMSVVRaidLanQA.join(id),id),true);
  await host.evaluate(()=>G.PKMSVVRaidLanQA.lock());
  await host.waitForFunction(()=>G.PKMSVVRaidLanQA.status().seq>0&&G.PKMSVVRaidPartyQA.actors().length===1,null,{timeout:15000});
  const initial=await host.evaluate(()=>{
   const peer=G.PKMSVVRaidPartyQA.actors()[0],hero=G.Game.player,boss=G.EnemyMgr.get(G.PKMSVVLegendaryRaidCombatQA.status().bossId);
   // Temporary health buffers for this disposable QA scene only.
   hero.maxHp=100000;hero.hp=hero.maxHp;hero.moves=[];hero.slots=[];
   peer.maxHp=100000;peer.hp=peer.maxHp;
   return {uid:peer.uid,dex:peer.dex,native:peer instanceof G.Player,x:peer.x,y:peer.y,bossId:boss.id,maxHp:boss.maxHp};
  });
  assert.equal(initial.native,true);assert.equal(initial.dex,9);assert.equal(initial.maxHp,5760);
  await guest.waitForFunction(()=>G.PKMSVVRaidLanQA.status().seq>0&&G.Game.player?.dex===9&&G.PKMSVVRaidPartyQA.actors().length===1,null,{timeout:15000});
  await guest.bringToFront();
  await guest.keyboard.down('d');
  try{
   await host.waitForFunction(q=>{
    const p=G.PKMSVVRaidPartyQA.actors().find(p=>p.uid===q.uid);
    return p&&Math.hypot(p.x-q.x,p.y-q.y)>5&&G.PKMSVVRaidPartyQA.info()[0]?.inputSeq>0;
   },initial,{timeout:12000});
  }finally{await guest.keyboard.up('d');}
  await host.waitForFunction(()=>G.PKMSVVLegendaryRaidCombatQA.liveSkillStats().some(r=>r.peer&&r.total>0&&r.moves.some(m=>m.id==='water-gun'&&m.hits>0)),null,{timeout:25000});
  const hit=await host.evaluate(()=>({skills:G.PKMSVVLegendaryRaidCombatQA.liveSkillStats(),peer:G.PKMSVVRaidPartyQA.info()[0],state:G.PKMSVVLegendaryRaidCombatQA.lanSnapshot()}));
  assert.ok(hit.state.hp<initial.maxHp);
  const attributed=hit.skills.find(r=>r.peer);assert.equal(attributed.uid,initial.uid);assert.ok(attributed.total>0);
  // Local replica must follow authoritative roster, not advance its own HP.
  await guest.waitForFunction(uid=>{
   const s=G.PKMSVVRaidLanQA.status(),p=G.Game.player,a=s.frame?.team?.find(x=>x.uid===uid);
   return a&&p.uid===uid&&Math.hypot(p.x-a.x,p.y-a.y)<1&&p.hp===a.hp;
  },initial.uid,{timeout:10000});
  // A native Host hazard remains visible for a real warning interval.
  // Pause only this disposable fixture's native hazard countdown while
  // checking exact geometry and non-colliding guest replicas.
  const warning=await host.evaluate(()=>{
   const p=G.PKMSVVRaidPartyQA.actors()[0];p.invuln=0;G.Hazards.clear();
   const prior=G.Hazards.update;window.__raidHazardTick=prior;G.Hazards.update=()=>{};
   const h=G.Hazards.add({kind:'zone',x:p.x,y:p.y,r:36,delay:1.4,dmg:20,type:'dragon',color:'#bfa3ff'});
   window.__raidWarning=h;
   const shot=G.Projectiles.spawn({x:p.x,y:p.y,vx:0,vy:0,r:6,life:30,friendly:true,color:'#fff',mtype:'water',dmg:0});
   window.__raidWarningShot=shot;
   return {x:h.x,y:h.y,r:h.r,delay:h.delay,shotId:shot.id};
  });
  await guest.waitForFunction(q=>G.Hazards.all.some(h=>h.pkmsvvRaidVisual&&h.kind==='zone'&&h.x===q.x&&h.y===q.y&&h.r===q.r&&h.delay===q.delay&&!h.hit)&&G.Projectiles.all().some(p=>p.pkmsvvRaidVisual&&p.id===q.shotId&&p.dmg===0),warning,{timeout:10000});
  const visual=await guest.evaluate(q=>{
   const p=G.Game.player,h=G.Hazards.all.find(h=>h.pkmsvvRaidVisual&&h.x===q.x&&h.y===q.y),shot=G.Projectiles.all().find(p=>p.id===q.shotId);
   const before=p.hp,ht=h.t,st=shot.t;
   G.Hazards.update(5);G.Projectiles.update(5,p,G.EnemyMgr.all());G.Combat.resolve(5,p,0);
   return {hp:before,after:p.hp,hazardFrozen:h.t===ht,shotFrozen:shot.t===st};
  },warning);
  assert.equal(visual.after,visual.hp);assert.equal(visual.hazardFrozen,true);assert.equal(visual.shotFrozen,true);
  const impact=await host.evaluate(()=>{
   const p=G.PKMSVVRaidPartyQA.actors()[0],h=window.__raidWarning;
   const before=p.hp;p.invuln=0;
   // Hit is resolved by the actual Host native hazard function.
   h.x=p.x;h.y=p.y;
   G.Hazards.update=window.__raidHazardTick;G.Hazards.update(1.41);
   G.Projectiles.remove(window.__raidWarningShot);
   return {before,hp:p.hp};
  });
  assert.ok(impact.hp<impact.before);
  await guest.waitForFunction(hp=>G.Game.player.hp<=hp,impact.hp,{timeout:10000});
  await guest.waitForFunction(q=>!G.Hazards.all.some(h=>h.pkmsvvRaidVisual&&h.x===q.x&&h.y===q.y)&&!G.Projectiles.all().some(p=>p.id===q.shotId),warning,{timeout:10000});
  await guest.screenshot({path:path.join(out,'raid-lan-play-guest.png')});
  assert.deepEqual(await Promise.all(pages.map(p=>p.evaluate(()=>JSON.stringify(G.DB.save)))),pre);
  await host.evaluate(()=>G.Game.quit());
  for(const p of pages)await p.waitForFunction(()=>G.PKMSVVRaidLanQA.status().terminal==='quit'&&!G.PKMSVVLegendaryRaidCombatQA.active,null,{timeout:15000});
  for(const p of pages){
   const result=await p.evaluate(()=>({result:G.PKMSVVLegendaryRaidCombatQA.result(),actors:G.PKMSVVRaidPartyQA.actors().length,enemies:G.EnemyMgr.all().length}));
   assert.equal(result.result.reward,null);assert.equal(result.actors,0);assert.equal(result.enemies,0);
  }
  assert.deepEqual(await Promise.all(pages.map(p=>p.evaluate(()=>JSON.stringify(G.DB.save)))),pre);
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,'raid-lan-play-report.json'),JSON.stringify({initial,hit,warning,visual,impact},null,2));
  console.log('RAID_LAN_PLAY_NATIVE_PASS='+JSON.stringify({initial,hit,warning,visual,impact}));
  await host.evaluate(()=>G.PKMSVVRaidLanQA.leave());
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
