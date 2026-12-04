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
   await page.addInitScript(()=>{
    window.__pkmsvvPippiGuideQABypass=true;
    const Native=window.WebSocket;
    window.WebSocket=class extends Native{
     constructor(...args){
      if(window.__raidOffline)throw Error('QA network unavailable');
      super(...args);if(String(args[0]).includes('/lan/ws'))window.__raidSocket=this;
     }
    };
   });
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
  await guest.waitForFunction(()=>G.PKMSVVRaidLanQA.status().seq>0&&G.PKMSVVRaidPartyQA.actors().length===1,null,{timeout:15000});
  const initial=await host.evaluate(()=>{
   const r=G.PKMSVVLegendaryRaidCombatQA.status(),e=G.EnemyMgr.get(r.bossId),hero=G.Game.player,peer=G.PKMSVVRaidPartyQA.actors()[0];
   // Isolate rescue timing from random boss casts, NOT the native Player
   // hurt/revive, game loop, peer input or terminal path. Disposable QA only.
   e.update=()=>{};G.Hazards.clear();G.Projectiles.clear();
   for(const p of [hero,peer]){p.maxHp=100000;p.hp=p.maxHp;p.moves=[];p.slots=[];p.invuln=0;}
   hero.x=0;hero.y=100;peer.x=120;peer.y=100;
   window.__rescueHero=hero;window.__rescuePeer=peer;window.__rescueBoss=e;
   hero.hurt(999999,null,true);
   return {uid:hero.uid,peer:peer.uid,bossId:e.id,seconds:r.seconds};
  });
  await guest.waitForFunction(uid=>{
   const p=G.PKMSVVRaidPartyQA.actors().find(p=>p.uid===uid);
   return p?.dead===true&&p.hp===0&&G.Game.state==='playing';
  },initial.uid,{timeout:10000});
  await host.waitForFunction(q=>G.PKMSVVLegendaryRaidCombatQA.status()?.seconds>q.seconds+.75,initial,{timeout:10000});
  assert.equal(await host.evaluate(()=>G.Game.player.dead&&G.Game.player.reviveT===0),true,'distant teammate cannot rescue');
  await host.evaluate(()=>{const p=window.__rescuePeer,h=window.__rescueHero;p.x=h.x+30;p.y=h.y;});
  await host.waitForFunction(()=>G.Game.player.dead&&G.Game.player.reviveT>.4,null,{timeout:10000});
  await guest.waitForFunction(uid=>G.PKMSVVRaidPartyQA.actors().some(p=>p.uid===uid&&p.dead&&p.reviveT>0),initial.uid,{timeout:10000});
  const progress=await host.evaluate(()=>{const p=window.__rescuePeer,h=window.__rescueHero;const prior=h.reviveT;p.x=h.x+120;p.y=h.y;return prior;});
  await host.waitForFunction(prior=>G.Game.player.dead&&G.Game.player.reviveT<prior-.12,progress,{timeout:10000});
  await host.evaluate(()=>{const p=window.__rescuePeer,h=window.__rescueHero;p.x=h.x+30;p.y=h.y;});
  await host.waitForFunction(()=>!G.Game.player.dead&&G.Game.player===window.__rescueHero&&G.Game.player.hp>=50000,null,{timeout:15000});
  await guest.waitForFunction(uid=>G.PKMSVVRaidPartyQA.actors().some(p=>p.uid===uid&&!p.dead&&p.hp>=50000&&p.anim.cur!=='Faint'),initial.uid,{timeout:10000});
  // Reverse roles: a guest is downed. Only the native Host may revive it.
  await host.evaluate(()=>{
   const p=window.__rescuePeer,h=window.__rescueHero;p.x=h.x+25;p.y=h.y;p.invuln=0;p.hurt(999999,null,true);
  });
  await guest.waitForFunction(()=>G.Game.player.dead&&G.Game.state==='playing'&&G.Game.player.hp===0,null,{timeout:10000});
  const refused=await guest.evaluate(()=>{
   const p=G.Game.player;p.revive(1);p.heal(99999);return p.dead&&p.hp===0;
  });
  assert.equal(refused,true);
  await host.waitForFunction(()=>!window.__rescuePeer.dead&&window.__rescuePeer.hp>=50000,null,{timeout:15000});
  await guest.waitForFunction(()=>!G.Game.player.dead&&G.Game.player.hp>=50000&&G.Game.player.anim.cur!=='Faint',null,{timeout:10000});
  await guest.screenshot({path:path.join(out,'raid-lan-rescue.png')});
  const revived=await host.evaluate(()=>({host:G.Game.player.hp,guest:window.__rescuePeer.hp,seconds:G.PKMSVVLegendaryRaidCombatQA.status().seconds,bossId:G.PKMSVVLegendaryRaidCombatQA.status().bossId}));
  assert.equal(revived.bossId,initial.bossId);
  assert.deepEqual(await Promise.all(pages.map(p=>p.evaluate(()=>JSON.stringify(G.DB.save)))),pre);
  // Team wipe must settle once as lost, not Survival or local win.
  await host.evaluate(()=>{
   for(const p of [window.__rescueHero,window.__rescuePeer]){p.invuln=0;p.hurt(999999,null,true);}
  });
  for(const page of pages)await page.waitForFunction(()=>G.PKMSVVRaidLanQA.status().terminal==='lost'&&!G.PKMSVVLegendaryRaidCombatQA.active,null,{timeout:15000});
  const results=await Promise.all(pages.map(p=>p.evaluate(()=>({reason:G.PKMSVVLegendaryRaidCombatQA.result()?.reason,reward:G.PKMSVVLegendaryRaidCombatQA.result()?.reward,actors:G.PKMSVVRaidPartyQA.actors().length,enemies:G.EnemyMgr.all().length,save:JSON.stringify(G.DB.save)}))));
  for(const [i,r] of results.entries()){assert.equal(r.reason,'lost');assert.equal(r.reward,null);assert.equal(r.actors,0);assert.equal(r.enemies,0);assert.equal(r.save,pre[i]);}
  await host.evaluate(()=>G.PKMSVVRaidLanQA.leave());
  await guest.waitForFunction(()=>G.PKMSVVRaidLanQA.status().room===null);
  for(const [i,page] of pages.entries())await page.evaluate(clears=>{
   G.PKMSVVLegendaryRaidQA.close();
   const s=G.DB.save;s.owned[150]={at:1};delete s.shiny[150];
   s.pkmsvvLegendaryRaidV1={150:{normal:null,hunts:Array.from({length:clears},(_,i)=>({id:(i+1).toString(16).padStart(32,'0'),won:false}))}};
   G.DB.commit(true);
  },i===0?14:0);
  const shinyRoom=await host.evaluate(()=>G.PKMSVVRaidLanQA.create(150,'shiny',true));
  await guest.evaluate(id=>G.PKMSVVRaidLanQA.join(id),shinyRoom);
  await host.evaluate(()=>G.PKMSVVRaidLanQA.lock());
  for(const page of pages)await page.waitForFunction(()=>G.PKMSVVRaidLanQA.status().seq>0&&G.PKMSVVLegendaryRaidCombatQA.active);
  await host.evaluate(()=>{
   const e=G.EnemyMgr.get(G.PKMSVVLegendaryRaidCombatQA.status().bossId);
   G.Hazards.clear();G.Projectiles.clear();
   for(const p of [G.Game.player,...G.PKMSVVRaidPartyQA.actors()]){
    p.moves=[];p.slots=[];p.maxHp=100000;p.hp=p.maxHp;
   }
   // Keep the native update running so phase-transition locks expire.
   e.bossStart=()=>{};
  });
  await guest.evaluate(()=>{
   window.__raidCommit=G.DB.commit;G.DB.commit=()=>false;
   window.__raidOffline=true;window.__raidSocket.close();
  });
  await host.waitForFunction(()=>G.PKMSVVRaidLanQA.status().away.length===1);
  for(let phase=1;phase<=3;phase++){
   await host.evaluate(()=>G.EnemyMgr.get(G.PKMSVVLegendaryRaidCombatQA.status().bossId).hurt(999999));
   if(phase<3)await host.waitForFunction(()=>G.PKMSVVLegendaryRaidCombatQA.status()?.lock===0,null,{timeout:8000});
  }
  await host.waitForFunction(()=>G.PKMSVVLegendaryRaidCombatQA.result()?.reward?.guaranteed===true);
  assert.equal(await guest.evaluate(()=>G.DB.save.pkmsvvLegendaryRaidV1[150].hunts.length),0);
  await guest.evaluate(()=>{window.__raidOffline=false;});
  await guest.locator('[data-raid-retry]').waitFor({timeout:12000});
  assert.equal(await guest.evaluate(()=>G.DB.save.pkmsvvLegendaryRaidV1[150].hunts.length),0,'failed write rolls back Shiny progress');
  await guest.evaluate(()=>{G.DB.commit=window.__raidCommit;});
  assert.equal(await guest.evaluate(()=>G.PKMSVVRaidLanQA.sync()),true);
  const retry=guest.locator('[data-raid-retry]');
  assert.equal(await retry.isEnabled(),true,'pending reward is independent of asset decoding');
  await retry.focus();assert.equal(await retry.evaluate(b=>document.activeElement===b),true);
  await guest.keyboard.press('Enter');
  try{await guest.waitForFunction(()=>G.PKMSVVLegendaryRaidCombatQA.result()?.reward?.clears===1);}
  catch(e){console.error('RAID_RETRY_DIAGNOSTIC='+JSON.stringify(await guest.evaluate(()=>({result:G.PKMSVVLegendaryRaidCombatQA.result(),state:G.Game.state,focused:document.activeElement?.outerHTML?.slice(0,300),verifying:document.querySelector('#pkmsvv-legendary-raid-hub')?.dataset.raidVerifying,clears:G.DB.save.pkmsvvLegendaryRaidV1?.[150]?.hunts.length}))));throw e;}
  assert.equal(await guest.evaluate(()=>G.PKMSVVLegendaryRaidCombatQA.retryAward()),false);
  assert.equal(await guest.evaluate(()=>G.PKMSVVRaidLanQA.sync()),true);
  const awards=await Promise.all(pages.map(p=>p.evaluate(()=>{
   const {reward}=G.PKMSVVLegendaryRaidCombatQA.result();
   const hunts=G.DB.save.pkmsvvLegendaryRaidV1[150].hunts;
   return {clears:hunts.length,id:hunts.at(-1).id,guaranteed:reward.guaranteed};
  })));
  assert.deepEqual(awards.map(({clears,guaranteed})=>[clears,guaranteed]),[[15,true],[1,false]]);
  assert.notEqual(awards[0].id,awards[1].id);
  assert.deepEqual(errors,[]);
  const report={initial,progress,revived,results:results.map(({save,...r})=>r),awards:awards.map(({id,...a})=>a)};
  fs.writeFileSync(path.join(out,'raid-lan-rescue-report.json'),JSON.stringify(report,null,2));
  console.log('RAID_LAN_RESCUE_NATIVE_PASS='+JSON.stringify(report));
  await host.evaluate(()=>G.PKMSVVRaidLanQA.leave());
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
