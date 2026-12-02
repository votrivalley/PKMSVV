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
  for(const viewport of [{width:1280,height:800},{width:844,height:390}]){
   const context=await browser.newContext({viewport}),page=await context.newPage();pages.push(page);
   page.on('pageerror',e=>errors.push(String(e)));
   await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
   await page.goto('http://127.0.0.1:'+server.port+'/game/?pkmsvvRaidLanQA=1',{waitUntil:'domcontentloaded',timeout:40000});
   await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVRaidLanQA,null,{timeout:40000});
   await page.evaluate(()=>{
    const s=G.DB.save;Object.assign(s,{partner:25,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true,pkmsvvChapter10Seen:true,pkmsvvRayquazaDefeated:true});
    s.owned={...s.owned,25:{at:1}};G.DB.commit(true);G.Flow.goMenu();
   });
   await page.waitForFunction(()=>G.Game.state==='ui'&&G.DB.save?.pkmsvvPippi?.refundReviveV1===true,null,{timeout:10000});
  }
  const [host,guest]=pages,pre=await Promise.all(pages.map(p=>p.evaluate(()=>JSON.stringify(G.DB.save))));
  const id=await host.evaluate(()=>G.PKMSVVRaidLanQA.create(150,'normal'));
  assert.equal(await guest.evaluate(id=>G.PKMSVVRaidLanQA.join(id),id),true);
  await host.evaluate(()=>G.PKMSVVRaidLanQA.lock());
  await host.waitForFunction(()=>G.PKMSVVRaidLanQA.status().seq>0&&G.PKMSVVLegendaryRaidCombatQA.active,null,{timeout:10000});
  const native=await host.evaluate(()=>{
   const r=G.PKMSVVLegendaryRaidCombatQA.status(),e=G.EnemyMgr.get(r.bossId),p=G.Game.player;
   p.maxHp=100000;p.hp=p.maxHp;p.invuln=1000;p.x=e.x-80;p.y=e.y;
   window.__nativeRaidBoss=e;
   return {id:e.id,dex:e.dex,maxHp:e.maxHp,native:e instanceof G.Enemy,remote:!!e.remote};
  });
  assert.equal(native.native,true);assert.equal(native.remote,false);
  await guest.waitForFunction(q=>{const r=G.PKMSVVLegendaryRaidCombatQA.status(),e=G.EnemyMgr.get(q.id);return r?.bossId===q.id&&e?.remote&&e.pkmsvvRaidMirror&&e.maxHp===q.maxHp;},native,{timeout:15000});
  const mirror=await guest.evaluate(id=>{
   const e=G.EnemyMgr.get(id),hp=e.hp;window.__mirrorRaidBoss=e;
   e.hurt(999999);e.applyBurn(8);e.die();
   return {native:e instanceof G.Enemy,hp,after:e.hp,dead:!!e.dead};
  },native.id);
  assert.equal(mirror.native,true);assert.equal(mirror.after,mirror.hp);assert.equal(mirror.dead,false);
  // Normal native auto-combat on Host, not a synthetic state packet.
  await host.waitForFunction(()=>G.PKMSVVLegendaryRaidCombatQA.liveSkillStats()[0]?.total>0,null,{timeout:25000});
  const hit=await host.evaluate(()=>{const p=G.Game.player;p.moves=[];p.slots=[];return {hp:window.__nativeRaidBoss.hp,skills:G.PKMSVVLegendaryRaidCombatQA.liveSkillStats()};});
  assert.ok(hit.hp<native.maxHp);
  await guest.waitForFunction(({id,hp})=>G.EnemyMgr.get(id)===window.__mirrorRaidBoss&&G.EnemyMgr.get(id).hp<=hp,{id:native.id,hp:hit.hp},{timeout:15000});
  await guest.screenshot({path:path.join(out,'raid-lan-native-guest.png')});
  const phases=[];
  for(const phase of [2,3]){
   // Compress only the QA transition time via the genuine Host hurt path.
   await host.evaluate(()=>window.__nativeRaidBoss.hurt(999999));
   const state=await host.evaluate(()=>G.PKMSVVLegendaryRaidCombatQA.lanSnapshot());
   assert.equal(state.phase,phase);
   await guest.waitForFunction(q=>{
    const r=G.PKMSVVLegendaryRaidCombatQA.status(),e=G.EnemyMgr.get(q.bossId);
    return e===window.__mirrorRaidBoss&&r?.phase===q.phase&&e.hp===q.hp;
   },state,{timeout:15000});
   assert.equal(await guest.evaluate(()=>G.PKMSVVRaidLanQA.sync()),true);
   phases.push(state);
   await host.waitForFunction(()=>G.PKMSVVLegendaryRaidCombatQA.status()?.lock===0,null,{timeout:10000});
  }
  await host.evaluate(()=>window.__nativeRaidBoss.hurt(999999));
  for(const page of pages)await page.waitForFunction(()=>G.PKMSVVRaidLanQA.status().terminal==='win'&&G.PKMSVVLegendaryRaidCombatQA.result()?.reason==='win'&&!G.PKMSVVLegendaryRaidCombatQA.active,null,{timeout:15000});
  const results=await Promise.all(pages.map(p=>p.evaluate(()=>({result:G.PKMSVVLegendaryRaidCombatQA.result(),state:G.PKMSVVRaidLanQA.status(),save:JSON.stringify(G.DB.save),enemies:G.EnemyMgr.all().length}))));
  for(const [i,r] of results.entries()){
   assert.equal(r.result.reward,null);assert.equal(r.result.rewardedMode,false);assert.equal(r.save,pre[i]);assert.equal(r.enemies,0);assert.equal(r.state.frame.hp,0);assert.equal(r.state.error,null);
  }
  assert.equal(results[0].state.frame.bossId,results[1].state.frame.bossId);
  await host.evaluate(()=>G.PKMSVVRaidLanQA.leave());
  await guest.waitForFunction(()=>!G.PKMSVVRaidLanQA.status().room,null,{timeout:10000});
  assert.deepEqual(errors,[]);
  const report={native,mirror,hit,phases,results:results.map(({save,...r})=>r)};
  fs.writeFileSync(path.join(out,'raid-lan-native-report.json'),JSON.stringify(report,null,2));console.log('RAID_LAN_NATIVE_VIEW_PASS='+JSON.stringify(report));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
