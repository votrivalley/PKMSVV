'use strict';
// Deterministic disposable browser coverage of every new species, not a
// claim of manually balanced full-length matches. Native actors, hazards,
// phases, four-player AI and real transactional reward path.
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const errors=[],rows=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}});page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVLegendaryRaidQA,null,{timeout:40000});
  await page.evaluate(()=>{
   const s=G.DB.save,R=G.PKMSVVLegendaryRaidRewardsQA;
   Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true,pkmsvvChapter10Seen:true,pkmsvvRayquazaDefeated:true});
   s.owned={...s.owned,25:{at:1}};s.shiny={...s.shiny};delete s[R.KEY];delete s[R.EXPANSION_KEY];for(const d of R.DEXES){delete s.owned[d];delete s.shiny[d];}
   s.pkmsvvDefeatedDex={25:true};
   // Real migrated PokéBox, plus a historical award from Build 46 whose
   // individual was missing. No forged defeat history.
   Object.assign(s,G.PKMSVVBox.migrate(s).save);
   G.DB.grant(150,'legendary-raid');
   R.writeLedger(s,{150:{normal:'a'.repeat(32),hunts:[]}});
   if(!G.DB.commit(true))throw Error('Legacy Raid repair fixture could not persist');
   G.Flow.goMenu();
  });
  await page.waitForFunction(()=>G.Game.state==='ui'&&G.DB.save?.pkmsvvPippi?.refundReviveV1===true);
  const repaired=await page.evaluate(()=>{
   const s=G.DB.save,R=G.PKMSVVLegendaryRaidRewardsQA;
   const count=s.pkmsvvBox.filter(x=>x.dex===150&&!x.shiny).length;
   const again=R.repairLocalBox();
   return {count,again,discovered:G.PKMSVVDexDefeats.unlocked(s,150),recruit:G.Gacha.pool(5,1).some(x=>x.dex===150),fakeKill:!!s.pkmsvvDefeatedDex[150]};
  });
  assert.equal(repaired.count,1);assert.equal(repaired.again?.restored,0);assert.equal(repaired.discovered,true);assert.equal(repaired.recruit,true);assert.equal(repaired.fakeKill,false);
  const initial=await page.evaluate(async()=>{const h=G.PKMSVVLegendaryRaidQA;return {ready:await h.prepareRandom(true),catalog:h.catalog()};});
  assert.equal(initial.ready,true);assert.equal(initial.catalog.length,27);assert.ok(initial.catalog.every(c=>c.normal&&c.shiny));
  for(const dex of [150,384,144,145,146,249,250,382,383,483,484,487,643,644,646,716,717,718,791,792,800,888,889,890,1024,1007,1008].filter(d=>d!==150&&d!==384)){
   for(const variant of ['normal','shiny']){
    const start=await page.evaluate(({dex,variant})=>{
     const c=G.PKMSVVLegendaryRaidCombatQA;
     if(!c.start(dex,variant,true,true,null,false,true))throw Error('Cannot start '+dex+'/'+variant);
     const st=c.status(),e=G.EnemyMgr.get(st.bossId),p=G.Game.player;
     // Disposable QA acceleration; real combat handlers stay intact.
     for(const a of [p,...G.PKMSVVRaidPartyQA.actors()]){a.maxHp=100000;a.hp=a.maxHp;a.invuln=2000;a.moves=[];a.slots=[];}
     return {dex:e.dex,shiny:e.shiny,animShiny:e.anim.shiny,type:e.atkType,hp:e.maxHp,party:st.partySize,stats:c.bossProfile(dex,variant)};
    },{dex,variant});
    assert.equal(start.dex,dex);assert.equal(start.shiny,variant==='shiny');assert.equal(start.animShiny,variant==='shiny');assert.equal(start.party,4);assert.equal(start.type,start.stats.type);assert.equal(start.hp,Math.round(start.stats.hp*1.6));
    for(const phase of [2,3]){
     const hit=await page.evaluate(()=>{const c=G.PKMSVVLegendaryRaidCombatQA,e=G.EnemyMgr.get(c.status().bossId);e.hurt(999999);return {phase:c.status().phase,hp:e.hp};});
     assert.equal(hit.phase,phase);assert.equal(hit.hp,Math.round(start.hp*(phase===2?.65:.30)));
     await page.waitForFunction(()=>G.PKMSVVLegendaryRaidCombatQA.status()?.lock===0,null,{timeout:15000});
     const signature=start.stats.signatures[phase-2].toLowerCase().replaceAll(' ','-');
     const hazards=await page.evaluate(signature=>{
      const c=G.PKMSVVLegendaryRaidCombatQA,e=G.EnemyMgr.get(c.status().bossId);
      for(let i=0;i<2;i++){G.Hazards.clear();e.bossInit();e.bossStart('beam',G.Game.player);
       const a=G.Hazards.all.filter(h=>h.pkmsvvRaidSignature===signature);
       if(a.length)return a.map(h=>({kind:h.kind,type:h.type,delay:h.delay,signature:h.pkmsvvRaidSignature}));}
      return [];
     },signature);
     assert.ok(hazards.length>=3,'no native signature '+dex+'/'+phase);
     assert.ok(hazards.every(h=>h.delay>=1.15&&h.signature===signature));
    }
    await page.evaluate(()=>{const c=G.PKMSVVLegendaryRaidCombatQA;G.EnemyMgr.get(c.status().bossId).hurt(999999);});
    await page.waitForFunction(()=>{const r=G.PKMSVVLegendaryRaidCombatQA.result();return r?.reason==='win'&&r.reward?.ok&&!r.rewardPending;},null,{timeout:15000});
    const award=await page.evaluate(()=>G.PKMSVVLegendaryRaidCombatQA.result().reward.award);
    if(variant==='normal'){assert.equal(award,null);assert.equal(await page.evaluate(()=>G.PKMSVVLegendaryRaidCombatQA.result().reward.unlocked),true);}else{assert.equal(award.dex,dex);assert.equal(award.shiny,true);}
    const collection=await page.evaluate(({dex,variant})=>{
     const s=G.DB.save,mon=G.DEX_BY[dex],raw=JSON.parse(localStorage.getItem('ps.save.'+JSON.parse(localStorage.getItem('ps.session'))));
     return {count:s.pkmsvvBox.filter(x=>x.dex===dex&&x.shiny===(variant==='shiny')).length,
      persisted:raw.pkmsvvBox.filter(x=>x.dex===dex&&x.shiny===(variant==='shiny')).length,
      discovered:G.PKMSVVDexDefeats.unlocked(s,dex),recruit:G.Gacha.pool(5,mon.gen).some(x=>x.dex===dex),fakeKill:!!s.pkmsvvDefeatedDex[dex]};
    },{dex,variant});
    const count=variant==='normal'?0:1;
     assert.deepEqual(collection,{count,persisted:count,discovered:true,recruit:true,fakeKill:false});
     assert.equal(await page.evaluate(d=>G.DB.save.pkmsvvBox.filter(x=>x.dex===d&&!x.shiny).length,dex),0);
    assert.equal(await page.locator('[data-raid-award-location]').count(),1);
    assert.equal(await page.locator('[data-raid-dex],[data-raid-variant],.pkmsvv-raid-qa-note').count(),0);
    rows.push({dex,variant,party:start.party,signatures:start.stats.signatures,award});
    await page.locator('#pkmsvv-legendary-raid-hub [data-back]').click();
    await page.locator('#pkmsvv-coop-close').click();
   }
  }
  const ledger=await page.evaluate(()=>{const s=G.DB.save,R=G.PKMSVVLegendaryRaidRewardsQA;return {keys:Object.keys(R.validateProfile(s)).map(Number),legacy:Object.keys(s[R.KEY]||{}),expanded:Object.keys(s[R.EXPANSION_KEY]||{}),won:R.DEXES.filter(d=>s.shiny[d])};});
  assert.equal(ledger.keys.length,26);assert.equal(ledger.legacy.length,1);assert.equal(ledger.expanded.length,25);assert.equal(ledger.won.length,25);assert.equal(rows.length,50);assert.deepEqual(errors,[]);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>G.DB?.save?.pkmsvvBox&&G.PKMSVVDexDefeats&&G.PKMSVVLegendaryRaidRewardsQA,null,{timeout:40000});
  const persisted=await page.evaluate(()=>{const s=G.DB.save;return {lugia:s.pkmsvvBox.filter(x=>x.dex===249).map(x=>x.shiny).sort(),recruit:G.Gacha.pool(5,2).some(x=>x.dex===249),discovered:G.PKMSVVDexDefeats.unlocked(s,249),mewtwo:s.pkmsvvBox.filter(x=>x.dex===150).length};});
  assert.deepEqual(persisted,{lugia:[true],recruit:true,discovered:true,mewtwo:1});
  console.log('EXPANDED_RAID_ROSTER_NATIVE_PASS='+JSON.stringify({rows,ledger,repaired,persisted}));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
