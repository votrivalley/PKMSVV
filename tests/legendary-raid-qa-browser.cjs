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
   s.owned={...s.owned,25:{at:1}};delete s.owned[150];delete s.owned[384];s.shiny={...s.shiny};delete s.shiny[150];delete s.shiny[384];G.Flow.goMenu();
   const before={open:await a.open(),entry:!!document.getElementById('pkmsvv-legendary-raid-entry'),catalog:a.catalog().length};
   s.pkmsvvChapter10Done=true;s.pkmsvvChapter10Seen=true;s.owned[150]={at:1};G.Flow.goMenu();
   const assets={};for(const dex of a.PILOT)assets[dex]=await a.verify(dex);
   return {before,assets,after:a.catalog()};
  });
  assert.deepEqual(gate.before,{open:false,entry:false,catalog:0});
  console.log('RAID_ASSET_GATE='+JSON.stringify(gate.assets));
  assert.deepEqual(gate.assets,{'150':{normal:true,shiny:true},'384':{normal:true,shiny:true}});
  assert.equal(gate.after.find(c=>c.dex===150).hunt,true);assert.equal(gate.after.find(c=>c.dex===384).hunt,false);
  const before=await page.evaluate(()=>JSON.stringify(G.DB.save));
  await page.locator('#pkmsvv-legendary-raid-entry').click();
  const root=page.locator('#pkmsvv-legendary-raid-hub');await root.locator('[data-raid-variant="shiny"]:not([disabled])').waitFor();
  await root.locator('[data-raid-variant="shiny"]').click();
  await page.waitForFunction(()=>{const c=document.querySelector('[data-raid-preview="shiny"]');if(!c)return false;const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return d.some((v,i)=>i%4===3&&v>0);});
  await page.screenshot({path:path.join(out,'legendary-raid-hunter-preview.png')});
  await root.locator('[data-raid-dex="384"]').click();assert.equal(await root.locator('[data-raid-variant="shiny"]').isDisabled(),true);
  assert.equal(await root.locator('[data-raid-preview="normal"]').count(),1);
  await page.setViewportSize({width:844,height:390});await page.screenshot({path:path.join(out,'legendary-raid-mobile-preview.png')});
  await page.keyboard.press('Escape');assert.equal(await root.count(),0);
  assert.equal(await page.evaluate(()=>JSON.stringify(G.DB.save)),before,'read-only preview cannot mutate save');
  await page.setViewportSize({width:1280,height:800});
  const results=[];
  for(const [variant,outcome] of [['normal','win'],['shiny','win'],['shiny','quit']]){
   await page.locator('#pkmsvv-legendary-raid-entry').click();
   const hub=page.locator('#pkmsvv-legendary-raid-hub');
   await hub.locator('[data-raid-variant="'+variant+'"]:not([disabled])').click();
   const pre=await page.evaluate(()=>JSON.stringify(G.DB.save));
   await hub.locator('[data-raid-practice]:not([disabled])').click();
   await page.waitForFunction(()=>G.Game.state==='playing'&&G.PKMSVVLegendaryRaidCombatQA?.status()?.bossId,null,{timeout:10000});
   const initial=await page.evaluate(()=>{
    const a=G.PKMSVVLegendaryRaidCombatQA,s=a.status(),e=G.EnemyMgr.get(s.bossId),p=G.Game.player;
    // Disposable synthetic health buffer; actual actor/hit routines intact.
    p.maxHp=100000;p.hp=p.maxHp;p.moves=[];p.slots=[];
    const orbBefore=JSON.stringify(G.DB.save);const orbReady=G.Orbs.ready(p),orbEligible=G.Orbs.eligible(p),orbGot=G.Orbs.got(p,'focus');G.Orbs.update(.1,p);
    return {state:s,dex:e.dex,hp:e.hp,shiny:e.shiny,animShiny:e.anim.shiny,region:G.PKMSVVQuickRegion.active,orbs:{ready:orbReady,eligible:orbEligible,got:orbGot,queued:(p.orbs||[]).length,unchanged:orbBefore===JSON.stringify(G.DB.save)}};
   });
   assert.equal(initial.dex,150);assert.equal(initial.hp,variant==='normal'?4800:7200);assert.equal(initial.shiny,variant==='shiny');assert.equal(initial.animShiny,variant==='shiny');assert.equal(initial.region,false);assert.deepEqual(initial.orbs,{ready:false,eligible:false,got:false,queued:0,unchanged:true});
   const hit=async()=>page.evaluate(()=>{const a=G.PKMSVVLegendaryRaidCombatQA,s=a.status(),e=G.EnemyMgr.get(s.bossId);e.hurt(999999);return {phase:a.status().phase,hp:e.hp,dead:e.dead};});
   const p2=await hit();assert.equal(p2.phase,2);assert.equal(p2.hp,Math.round(initial.hp*.65));assert.equal(p2.dead,false);
   const blocked=await hit();assert.deepEqual(blocked,p2);
   await page.waitForFunction(()=>G.PKMSVVLegendaryRaidCombatQA.status()?.lock===0,null,{timeout:10000});
   await page.screenshot({path:path.join(out,'raid-mewtwo-'+variant+'-phase2.png')});
   const p3=await hit();assert.equal(p3.phase,3);assert.equal(p3.hp,Math.round(initial.hp*.30));assert.equal(p3.dead,false);
   await page.waitForFunction(()=>G.PKMSVVLegendaryRaidCombatQA.status()?.lock===0,null,{timeout:10000});
   const hazards=await page.evaluate(()=>{const a=G.PKMSVVLegendaryRaidCombatQA,e=G.EnemyMgr.get(a.status().bossId);G.Hazards.clear();e.bossInit();e.bossStart('beam',G.Game.player);return G.Hazards.all.length;});
   assert.ok(hazards>0);
   await page.screenshot({path:path.join(out,'raid-mewtwo-'+variant+'-phase3.png')});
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
   results.push({initial,p2,p3,hazards,result:result.result});
   assert.equal(result.result.reason,outcome);
   await page.keyboard.press('Escape');assert.equal(await hub.count(),0);
  }
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'legendary-raid-catalog.json'),JSON.stringify({gate,results},null,2));console.log('LEGENDARY_RAID_HUB_AND_PRACTICE_PASS='+JSON.stringify({gate,results}));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
