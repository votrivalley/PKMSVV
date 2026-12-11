'use strict';
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const out=path.resolve('dist/december-season-qa');fs.mkdirSync(out,{recursive:true});
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVLegendaryRaidQA,null,{timeout:40000});
  const gate=await page.evaluate(async()=>{
   const s=G.DB.save,a=G.PKMSVVLegendaryRaidQA;
   Object.assign(s,{partner:25,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvRayquazaDefeated:true,pkmsvvChapter10Done:false});
   s.owned={...s.owned,25:{at:1}};delete s.owned[150];delete s.owned[384];s.shiny={...s.shiny};delete s.shiny[150];delete s.shiny[384];
   s.pkmsvvDefeatedDex={...s.pkmsvvDefeatedDex,19:true};s.pkmsvvIncubator={serial:1,active:'egg-1',eggs:{'egg-1':{dex:19,kills:100,region:0,from:'region-boss'}},hatched:{}};G.Flow.goMenu();
   const before={open:await a.open(),entry:!!document.getElementById('pkmsvv-legendary-raid-entry'),catalog:a.catalog().length};
   s.pkmsvvChapter10Done=true;s.pkmsvvChapter10Seen=true;s.owned[150]={at:1};G.Flow.goMenu();
   const assets={};for(const dex of a.PILOT)assets[dex]=await a.verify(dex);
   return {before,assets,after:a.catalog()};
  });
  assert.deepEqual(gate.before,{open:false,entry:false,catalog:0});
  console.log('RAID_ASSET_GATE='+JSON.stringify(gate.assets));
  assert.deepEqual(gate.assets,Object.fromEntries([150,384,144,145,146,249,250,382,383,483,484,487,643,644,646,716,717,718,791,792,800,888,889,890,1024,1007,1008].map(d=>[d,{normal:true,shiny:true}])));assert.equal(gate.after.length,27);
  assert.equal(gate.after.find(c=>c.dex===150).hunt,true);assert.equal(gate.after.find(c=>c.dex===384).hunt,false);
  const before=await page.evaluate(()=>JSON.stringify(G.DB.save));
  assert.equal(await page.locator('#pkmsvv-legendary-raid-entry').count(),0);
  await page.evaluate(()=>G.PKMSVVLegendaryRaidQA.open());
  const root=page.locator('#pkmsvv-legendary-raid-hub');await root.locator('[data-raid-variant="shiny"]:not([disabled])').waitFor();
  await root.locator('[data-raid-variant="shiny"]').click();
  const preview=root.locator('[data-raid-preview="shiny"]');
  await preview.waitFor({state:'visible'});assert.equal(await root.locator('[data-raid-variant="shiny"]').getAttribute('aria-pressed'),'true');
  await page.waitForFunction(()=>{const c=document.querySelector('[data-raid-preview="shiny"]');if(!c)return false;const b=c.getBoundingClientRect(),p=c.closest('.pkmsvv-raid-panel').getBoundingClientRect();return b.bottom>Math.max(0,p.top)&&b.top<Math.min(innerHeight,p.bottom)&&b.right>0&&b.left<innerWidth;});
  try{await page.waitForFunction(()=>{const c=document.querySelector('[data-raid-preview="shiny"]');if(!c)return false;const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return d.some((v,i)=>i%4===3&&v>0);});}
  catch(e){console.error('RAID_PREVIEW_DIAGNOSTIC='+JSON.stringify(await page.evaluate(()=>{const c=document.querySelector('[data-raid-preview="shiny"]'),p=c?.closest('.pkmsvv-raid-panel');return {preview:!!c,rect:c?.getBoundingClientRect().toJSON(),scroll:p?.scrollTop,viewport:[innerWidth,innerHeight],verify:document.querySelector('#pkmsvv-legendary-raid-hub')?.dataset.raidVerifying};})));throw e;}
  await page.screenshot({path:path.join(out,'legendary-raid-hunter-preview.png')});
  await root.locator('[data-raid-dex="384"]').click();assert.equal(await root.locator('[data-raid-variant="shiny"]').isDisabled(),true);
  assert.equal(await root.locator('[data-raid-preview="normal"]').count(),1);
  await page.setViewportSize({width:844,height:390});await page.screenshot({path:path.join(out,'legendary-raid-mobile-preview.png')});
  await page.keyboard.press('Escape');assert.equal(await root.count(),0);
  assert.equal(await page.evaluate(()=>JSON.stringify(G.DB.save)),before,'read-only preview cannot mutate save');
  await page.setViewportSize({width:1280,height:800});
  const results=[];
  // Native EnemyMgr kill accounting must not unlock account slot #4
  // at the exact 49 -> 50 threshold inside isolated Raid practice.
  await page.evaluate(()=>{
   G.DB.save.stats.totalKills=49;G.DB.save.pkmsvvSkillMarks={};
   const drop=G.Shop.dropFromEnemy;
   G.Shop.dropFromEnemy=(enemy,random)=>drop(enemy,enemy?.pkmsvvRaidPractice?()=>0:random);
  });
  for(const [dex,variant,outcome] of [[150,'normal','win'],[150,'shiny','win'],[150,'shiny','quit'],[384,'normal','win'],[384,'shiny','win'],[384,'shiny','quit']]){
   if(dex===384)await page.evaluate(()=>{G.DB.save.owned[384]={at:1};});
   assert.equal(await page.locator('#pkmsvv-legendary-raid-entry').count(),0);
  await page.evaluate(()=>G.PKMSVVLegendaryRaidQA.open());
   const hub=page.locator('#pkmsvv-legendary-raid-hub');
   await hub.locator('[data-raid-dex="'+dex+'"]').click();
   await hub.locator('[data-raid-variant="'+variant+'"]:not([disabled])').click();
   const pre=await page.evaluate(()=>JSON.stringify(G.DB.save));
   await hub.locator('[data-raid-practice]:not([disabled])').click();
   await page.waitForFunction(()=>G.Game.state==='playing'&&G.PKMSVVLegendaryRaidCombatQA?.status()?.bossId,null,{timeout:10000});
   const initial=await page.evaluate(()=>{
    const a=G.PKMSVVLegendaryRaidCombatQA,s=a.status(),e=G.EnemyMgr.get(s.bossId),p=G.Game.player;
    // Disposable synthetic health buffer; actual actor/hit routines intact.
    p.maxHp=100000;p.hp=p.maxHp;p.moves=[];p.slots=[];
    const orbBefore=JSON.stringify(G.DB.save);const orbReady=G.Orbs.ready(p),orbEligible=G.Orbs.eligible(p),orbGot=G.Orbs.got(p,'focus');G.Orbs.update(.1,p);
    return {state:s,dex:e.dex,type:e.atkType,biome:G.World.biome,expectedBiome:G.Tiles.arenaBiome(e.atkType),hp:e.hp,shiny:e.shiny,animShiny:e.anim.shiny,region:G.PKMSVVQuickRegion.active,orbs:{ready:orbReady,eligible:orbEligible,got:orbGot,queued:(p.orbs||[]).length,unchanged:orbBefore===JSON.stringify(G.DB.save)}};
   });
   const expectedHp=dex===150?(variant==='normal'?9600:14400):(variant==='normal'?12000:18000);
   assert.equal(initial.dex,dex);assert.equal(initial.type,dex===150?'psychic':'dragon');assert.equal(initial.biome,initial.expectedBiome);
   assert.equal(initial.hp,expectedHp);assert.equal(initial.shiny,variant==='shiny');assert.equal(initial.animShiny,variant==='shiny');assert.equal(initial.region,false);assert.deepEqual(initial.orbs,{ready:false,eligible:false,got:false,queued:0,unchanged:true});
   const hit=async()=>page.evaluate(()=>{const a=G.PKMSVVLegendaryRaidCombatQA,s=a.status(),e=G.EnemyMgr.get(s.bossId);e.hurt(999999);return {phase:a.status().phase,hp:e.hp,dead:e.dead};});
   const p2=await hit();assert.equal(p2.phase,2);assert.equal(p2.hp,Math.round(initial.hp*.65));assert.equal(p2.dead,false);
   const blocked=await hit();assert.deepEqual(blocked,p2);
   await page.waitForFunction(()=>G.PKMSVVLegendaryRaidCombatQA.status()?.lock===0,null,{timeout:10000});
   const species=dex===150?'mewtwo':'rayquaza';
   if(dex===384){
    const meteor=await page.evaluate(()=>{
     const a=G.PKMSVVLegendaryRaidCombatQA,e=G.EnemyMgr.get(a.status().bossId),p=G.Game.player;
     G.Hazards.clear();e.bossInit();e.bossStart('beam',p);
     return G.Hazards.all.map(h=>({kind:h.kind,type:h.type,signature:h.pkmsvvRaidSignature,delay:h.delay}));
    });
    assert.equal(meteor.length,variant==='shiny'?5:3);
    assert.ok(meteor.every(h=>h.kind==='zone'&&h.type==='dragon'&&h.signature==='draco-meteor'&&h.delay>=1.2));
   }
   await page.screenshot({path:path.join(out,'raid-'+species+'-'+variant+'-phase2.png')});
   const p3=await hit();assert.equal(p3.phase,3);assert.equal(p3.hp,Math.round(initial.hp*.30));assert.equal(p3.dead,false);
   await page.waitForFunction(()=>G.PKMSVVLegendaryRaidCombatQA.status()?.lock===0,null,{timeout:10000});
   const cast=await page.evaluate(()=>{const a=G.PKMSVVLegendaryRaidCombatQA,e=G.EnemyMgr.get(a.status().bossId);G.Hazards.clear();e.bossInit();e.bossStart('beam',G.Game.player);return G.Hazards.all.map(h=>({kind:h.kind,type:h.type,signature:h.pkmsvvRaidSignature,delay:h.delay}));});
   const hazards=cast.length;assert.ok(hazards>0);
   if(dex===384){
    assert.equal(hazards,variant==='shiny'?5:3);
    assert.ok(cast.every(h=>h.kind==='beam'&&h.type==='dragon'&&h.signature==='dragon-ascent'&&h.delay>=1.15));
   }
   await page.screenshot({path:path.join(out,'raid-'+species+'-'+variant+'-phase3.png')});
   if(outcome==='win'){
    await page.evaluate(()=>{const a=G.PKMSVVLegendaryRaidCombatQA,e=G.EnemyMgr.get(a.status().bossId);e.hurt(999999);});
    await hub.locator('[data-raid-result="win"]').waitFor({timeout:10000});
   }else{
    await page.evaluate(()=>G.Game.quit());
    await hub.locator('[data-raid-result="quit"]').waitFor({timeout:10000});
   }
   const result=await page.evaluate(()=>({result:G.PKMSVVLegendaryRaidCombatQA.result(),active:G.PKMSVVLegendaryRaidCombatQA.active,save:JSON.stringify(G.DB.save),bosses:G.EnemyMgr.all().length}));
   assert.equal(result.active,false);assert.equal(result.bosses,0);const p0=JSON.parse(pre),p1=JSON.parse(result.save),diff=[...new Set([...Object.keys(p0),...Object.keys(p1)])].filter(k=>JSON.stringify(p0[k])!==JSON.stringify(p1[k])).map(k=>({key:k,before:p0[k],after:p1[k]}));
   if(diff.length){fs.writeFileSync(path.join(out,'raid-save-mutation.json'),JSON.stringify({variant,outcome,diff},null,2));}
   assert.deepEqual(diff,[],'practice must not change save or grant Shiny');
   assert.equal(await page.evaluate(()=>G.Orbs.ready(G.Game.player)),true,'ordinary Orb eligibility restored after Raid');
   results.push({initial,p2,p3,hazards,cast,result:result.result});
   assert.equal(result.result.reason,outcome);
   await page.keyboard.press('Escape');assert.equal(await hub.count(),0);
  }
  // Rewarded route: first ordinary Mewtwo ownership, then guaranteed
  // Shiny on fixture's 15th clear. Use actual actor combat and native grant,
  // not direct calls to settle. No live user profile is involved.
  const openRewarded=async (variant,dex=150)=>{
   assert.equal(await page.locator('#pkmsvv-legendary-raid-entry').count(),0);
  await page.evaluate(()=>G.PKMSVVLegendaryRaidQA.open());
   const hub=page.locator('#pkmsvv-legendary-raid-hub');
   await hub.locator('[data-raid-dex="'+dex+'"]').click();
   await hub.locator('[data-raid-variant="'+variant+'"]:not([disabled])').click();
   await hub.locator('[data-raid-rewarded]:not([disabled])').click();
   await page.waitForFunction(()=>G.Game.state==='playing'&&G.PKMSVVLegendaryRaidCombatQA.status()?.bossId,null,{timeout:10000});
   await page.evaluate(()=>{const p=G.Game.player;p.maxHp=100000;p.hp=p.maxHp;p.moves=[];p.slots=[];});
  };
  const win=async()=>{
   for(let phase=1;phase<=3;phase++){
    await page.evaluate(()=>{const a=G.PKMSVVLegendaryRaidCombatQA,e=G.EnemyMgr.get(a.status().bossId);e.hurt(999999);});
    if(phase<3)await page.waitForFunction(()=>G.PKMSVVLegendaryRaidCombatQA.status()?.lock===0,null,{timeout:10000});
   }
   await page.locator('[data-raid-result="win"]').waitFor({timeout:10000});
  };
  await page.evaluate(()=>{const s=G.DB.save;delete s.owned[150];delete s.shiny[150];delete s.pkmsvvLegendaryRaidV1;G.DB.commit(true);G.Flow.goMenu();});
  await openRewarded('normal');await win();
  const normal=await page.evaluate(()=>({result:G.PKMSVVLegendaryRaidCombatQA.result(),owned:G.DB.save.owned[150],shiny:G.DB.save.shiny[150]||null,ledger:G.DB.save.pkmsvvLegendaryRaidV1}));
  assert.equal(normal.result.reward.eggProgress,1);assert.equal(await page.evaluate(()=>G.DB.save.pkmsvvIncubator.eggs['egg-1'].kills),101);
  assert.equal(normal.owned,undefined);assert.equal(normal.shiny,null);assert.equal(normal.result.reward.award,null);assert.equal(normal.result.reward.unlocked,true);assert.equal(await page.evaluate(()=>G.PKMSVVDexDefeats.unlocked(G.DB.save,150)),true);assert.match(normal.ledger[150].normal,/^[a-f0-9]{32}$/);
  await page.locator('[data-raid-variant="normal"]').click();assert.equal(await page.locator('[data-raid-rewarded]').isDisabled(),true);
  await page.keyboard.press('Escape');
  // Controlled QA fixture of 14 legitimate-shaped unsuccessful receipts,
  // with existing ownership; actual fifteenth battle is still required.
  await page.evaluate(()=>{G.DB.save.pkmsvvLegendaryRaidV1[150].hunts=Array.from({length:14},(_,i)=>({id:(i+1).toString(16).padStart(32,'0'),won:false}));G.DB.commit(true);});
  await openRewarded('shiny');
  // Fail the next native storage write without changing RNG or the actor.
  await page.evaluate(()=>{window.__raidCommit=G.DB.commit;G.DB.commit=()=>false;});
  await win();
  const failed=await page.evaluate(()=>({result:G.PKMSVVLegendaryRaidCombatQA.result(),shiny:!!G.DB.save.shiny[150],clears:G.DB.save.pkmsvvLegendaryRaidV1[150].hunts.length}));
  assert.equal(await page.evaluate(()=>G.DB.save.pkmsvvIncubator.eggs['egg-1'].kills),101,'failed save cannot advance the egg');
  assert.equal(failed.result.rewardPending,true);assert.equal(failed.shiny,false);assert.equal(failed.clears,14);
  await page.evaluate(()=>{G.DB.commit=window.__raidCommit;delete window.__raidCommit;});
  await page.locator('[data-raid-retry]').click();
  await page.waitForFunction(()=>G.PKMSVVLegendaryRaidCombatQA.result()?.reward?.award?.shiny===true,null,{timeout:10000});
  const shiny=await page.evaluate(()=>({result:G.PKMSVVLegendaryRaidCombatQA.result(),shiny:G.DB.save.shiny[150],ledger:G.DB.save.pkmsvvLegendaryRaidV1,retry:G.PKMSVVLegendaryRaidCombatQA.retryAward()}));
  assert.equal(shiny.result.reward.eggProgress,1);assert.equal(await page.evaluate(()=>G.DB.save.pkmsvvIncubator.eggs['egg-1'].kills),102);
  assert.equal(shiny.shiny.from,'legendary-raid');assert.equal(shiny.result.reward.guaranteed,true);assert.equal(shiny.ledger[150].hunts.length,15);assert.equal(shiny.ledger[150].hunts.at(-1).won,true);assert.equal(shiny.retry,false);
  await page.screenshot({path:path.join(out,'raid-mewtwo-shiny-reward.png')});
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVLegendaryRaidRewardsQA,null,{timeout:40000});
  const reload=await page.evaluate(()=>({owned:G.DB.save.owned[150],shiny:G.DB.save.shiny[150],ledger:G.DB.save.pkmsvvLegendaryRaidV1,progress:G.PKMSVVLegendaryRaidRewardsQA.progress(G.DB.save,150)}));
  assert.equal(await page.evaluate(()=>G.DB.save.pkmsvvIncubator.eggs['egg-1'].kills),102,'Raid incubation persisted through reload');
  assert.equal(reload.owned.from,'legendary-raid');assert.equal(reload.shiny.from,'legendary-raid');assert.deepEqual(reload.ledger,shiny.ledger);assert.equal(reload.progress.collected,true);
  // Rayquaza must grant only Rayquaza, preserve Mewtwo history and
  // unlock only Rayquaza Shiny. Clear fixture's preexisting Normal.
  await page.evaluate(()=>{delete G.DB.save.owned[384];delete G.DB.save.shiny[384];G.DB.commit(true);G.Flow.goMenu();});
  await openRewarded('normal',384);await win();
  const ray=await page.evaluate(()=>({result:G.PKMSVVLegendaryRaidCombatQA.result(),owned:G.DB.save.owned[384],ledger:G.DB.save.pkmsvvLegendaryRaidV1,progress:G.PKMSVVLegendaryRaidRewardsQA.progress(G.DB.save,384)}));
  assert.equal(ray.owned,undefined);assert.equal(ray.result.reward.award,null);assert.equal(ray.result.reward.unlocked,true);assert.equal(ray.progress.clears,0);
  assert.deepEqual(ray.ledger[150],shiny.ledger[150]);assert.match(ray.ledger[384].normal,/^[a-f0-9]{32}$/);
  // A finished battle can render its QA result before the bounded
  // asynchronous sprite verification finishes. Keep the real gate and
  // assert eligibility after the UI explicitly signals verification done.
  await page.locator('#pkmsvv-legendary-raid-hub[data-raid-verifying="0"]').waitFor({timeout:20000});
  const rayAssets=await page.evaluate(()=>G.PKMSVVLegendaryRaidQA.catalog().find(c=>c.dex===384));
  assert.equal(rayAssets?.normal,true,'Rayquaza normal assets must still verify');
  assert.equal(rayAssets?.shiny,true,'Rayquaza shiny assets must still verify');
  assert.equal(rayAssets?.hunt,true,'Normal reward must unlock Rayquaza Shiny Hunter');
  assert.equal(await page.locator('[data-raid-dex="384"]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('[data-raid-variant="shiny"]').isDisabled(),false);
  await page.screenshot({path:path.join(out,'raid-rayquaza-normal-reward.png')});await page.keyboard.press('Escape');
  const beforeQuit=await page.evaluate(()=>JSON.stringify(G.DB.save));
  await openRewarded('shiny',384);await page.evaluate(()=>G.Game.quit());
  await page.locator('[data-raid-result="quit"]').waitFor({timeout:10000});
  assert.equal(await page.evaluate(()=>JSON.stringify(G.DB.save)),beforeQuit,'abandoned rewarded Rayquaza Shiny cannot progress pity');
  await page.screenshot({path:path.join(out,'raid-rayquaza-shiny-quit.png')});
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVLegendaryRaidRewardsQA,null,{timeout:40000});
  const rayReload=await page.evaluate(()=>({ledger:G.DB.save.pkmsvvLegendaryRaidV1,owned:G.DB.save.owned[384],shiny:G.DB.save.shiny[384]||null}));
  assert.equal(rayReload.owned,undefined);assert.equal(rayReload.shiny,null);assert.deepEqual(rayReload.ledger,ray.ledger);
  assert.deepEqual(errors,[]);const report={gate,results,normal,failed,shiny,reload,ray,rayReload};fs.writeFileSync(path.join(out,'legendary-raid-catalog.json'),JSON.stringify(report,null,2));console.log('LEGENDARY_RAID_HUB_AND_PRACTICE_PASS='+JSON.stringify(report));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
