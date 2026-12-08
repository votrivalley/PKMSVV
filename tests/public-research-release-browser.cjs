'use strict';
// Candidate runs on exact public origin via the real local artifact. Repeat
// on live Beta and public Web. All browser profiles are disposable.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const production='https://pkmsvv-web.pages.dev',beta='https://beta.pkmsvv-web.pages.dev';
(async()=>{
 const remote=process.env.PKMSVV_RESEARCH_REMOTE_URL||'';
 assert.ok(!remote||remote===beta||(remote===production&&process.env.PKMSVV_PUBLIC_WEB_APPROVED==='1'),'Unexpected Research QA origin');
 const server=remote?null:await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 const target=remote||production,slots=[['center','fossil'],['shelf_left','support'],['shelf_right','mega'],['garden','berry'],['trophy','companion']];
 const reports=[];let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  for(const profile of [{lang:'vi',route:'/game/',width:1280,height:920,touch:false},{lang:'en',route:'/ai/game/',width:844,height:390,touch:true}]){
   const context=await browser.newContext({viewport:{width:profile.width,height:profile.height},hasTouch:profile.touch,serviceWorkers:'block'});
   const errors=[],missing=[];
   try{
    if(server)await context.route(production+'/**',async route=>{
     const url=new URL(route.request().url());
     const response=await route.fetch({url:'http://127.0.0.1:'+server.port+url.pathname+url.search});
     await route.fulfill({response});
    });
    await context.addInitScript(lang=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang',lang);localStorage.setItem('pkmsvv.web.saveMode','local');},profile.lang);
    const p=await context.newPage();p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400&&r.url().includes('/coop-lab/'))missing.push({url:r.url(),status:r.status()});});
    const ready=()=>p.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVWiki&&!!window.PKMSVVStationSkinEconomy&&!!window.PKMSVVResearchMachines,null,{timeout:45000});
    await p.goto(target+profile.route,{waitUntil:'domcontentloaded',timeout:60000});await ready();
    assert.equal(await p.evaluate(()=>location.origin),target);
    const read=()=>p.evaluate(()=>JSON.stringify({coins:G.DB.save.coins,tickets:G.DB.save.tickets,lab:G.DB.save.pkmsvvCoopLab,ranks:G.DB.save.pkmsvvResearchRanks,global:G.DB.save.globalUpgrades}));
    await p.evaluate(()=>{
     const s=G.DB.save;if(G.DB.guest)throw Error('Expected disposable persistent profile');
     Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvCoopLab:{machineUnlocked:false,coopCoins:0},pkmsvvResearchRanks:{}});
     s.owned={...s.owned,25:{at:1}};if(G.DB.commit(true)!==true)throw Error('Fixture commit failed');
     G.Flow.goMenu();G.PKMSVVWiki.open();
    });
    const verify=async(sel)=>{
     await p.waitForFunction(s=>{const e=document.querySelector(s);return e?.dataset.researchArtMode==='approved-v3'&&e.querySelectorAll('.pkmsvv-lab-v3-layer').length===6&&[...e.querySelectorAll('.pkmsvv-lab-v3-layer')].every(i=>i.complete&&i.naturalWidth>0);},sel,{timeout:25000});
     const data=await p.locator(sel).evaluate(e=>({layers:[...e.querySelectorAll('.pkmsvv-lab-v3-layer')].map(i=>i.dataset.labLayer).sort(),bg:getComputedStyle(e).backgroundImage}));
     assert.deepEqual(data.layers,['berry','companion','crest','fossil','mega','support']);assert.match(data.bg,/research-v3\/backdrop\.png/);
    };
    await verify('.pkmsvv-research-room');assert.equal(await p.locator('[data-research-hotspot]').count(),5);
    const before=await read();await p.locator('[data-research-build]').click();await verify('.pkmsvv-build-stage');
    assert.equal(await p.locator('[data-build-slot]').count(),5);assert.equal(await p.locator('[data-build-equip]').count(),0);
    for(const [slot,station] of slots){
     await p.locator('[data-build-slot="'+slot+'"]').click();
     assert.equal(await p.locator('[data-skin-item]').count(),2);
     assert.ok(await p.locator('[data-research-upgrade]').count()>0);
     assert.equal(await p.locator('[data-research-upgrade]:not(:disabled)').count(),0);
     assert.equal(await p.locator('[data-skin-transaction]:not(:disabled)').count(),0);
     await p.locator('[data-build-preview="'+station+'_advanced"]').click();
     await p.waitForFunction(id=>{const s=document.querySelector('.pkmsvv-build-stage');const img=s?.querySelector('[data-lab-layer="'+id+'"]');return s?.dataset.researchArtMode==='approved-v3'&&img?.dataset.labSkin===id+'_advanced'&&img.complete&&img.naturalWidth>0;},station,{timeout:25000});
    }
    assert.equal(await read(),before,'Preview must never mutate wallet or save');
    await p.locator('[data-build-preview-reset]').click();await p.waitForFunction(()=>document.querySelectorAll('.pkmsvv-build-stage [data-lab-skin="default"]').length===6);
    await verify('.pkmsvv-build-stage');assert.equal(await read(),before);
    // Exact report: 370 shared coins, no Fossil mission clear, upgrades cost 80.
    // Test both desktop and touch without changing the restoration unlock.
    {
     await p.evaluate(()=>{const s=G.DB.save;s.pkmsvvCoopLab={...s.pkmsvvCoopLab,machineUnlocked:false,coopCoins:370};if(G.DB.commit(true)!==true)throw Error('Fixture wallet failed');G.PKMSVVWiki.construction();});
     await verify('.pkmsvv-build-stage');
     const wallet=p.locator('[data-build-wallet]');
     assert.equal(await wallet.getAttribute('data-coins'),'370');
     await p.locator('[data-build-slot="center"]').click();
     const vital=p.locator('[data-research-upgrade="vital"]');
     assert.equal(await vital.isEnabled(),true);assert.match(await vital.textContent(),/80/);
     await vital.click();await p.waitForFunction(()=>G.DB.save.pkmsvvResearchRanks?.vital===1&&G.DB.save.pkmsvvCoopLab?.coopCoins===290);
     assert.equal(await wallet.getAttribute('data-coins'),'290');
     await p.locator('[data-research-upgrade="guard"]').click();await p.waitForFunction(()=>G.DB.save.pkmsvvResearchRanks?.guard===1&&G.DB.save.pkmsvvCoopLab?.coopCoins===210);
     assert.equal(await wallet.getAttribute('data-coins'),'210');
     await p.locator('[data-build-slot="shelf_left"]').click();assert.equal(await wallet.getAttribute('data-coins'),'210');
     await p.locator('[data-incubator-level="1"]').click();await p.waitForFunction(()=>G.DB.save.pkmsvvIncubator?.level===2&&G.DB.save.pkmsvvCoopLab?.coopCoins===90);
     assert.equal(await wallet.getAttribute('data-coins'),'90');
     await p.locator('[data-build-slot="center"]').click();assert.equal(await vital.isDisabled(),true);
     assert.equal(await p.evaluate(()=>G.DB.save.pkmsvvCoopLab.machineUnlocked),false);
     await p.reload({waitUntil:'domcontentloaded'});await ready();
     await p.waitForFunction(()=>G.DB.save.pkmsvvResearchRanks?.vital===1&&G.DB.save.pkmsvvResearchRanks?.guard===1&&G.DB.save.pkmsvvIncubator?.level===2&&G.DB.save.pkmsvvCoopLab?.coopCoins===90);
     await p.evaluate(()=>G.PKMSVVWiki.construction());assert.equal(await wallet.getAttribute('data-coins'),'90');
    }
    if(!profile.touch){
     await p.evaluate(()=>{const s=G.DB.save;s.pkmsvvCoopLab={...s.pkmsvvCoopLab,machineUnlocked:true,coopCoins:240};if(G.DB.commit(true)!==true)throw Error('Fixture unlock failed');G.PKMSVVWiki.construction();});
     await verify('.pkmsvv-build-stage');await p.locator('[data-build-slot="shelf_right"]').click();
     const coins=await p.evaluate(()=>G.DB.save.coins),upgrade=p.locator('[data-research-upgrade="power"]');
     assert.equal(await upgrade.isEnabled(),true);assert.match(await upgrade.textContent(),/80/);
     await upgrade.click();
     await p.waitForFunction(()=>G.DB.save.pkmsvvResearchRanks?.power===1&&G.DB.save.pkmsvvCoopLab?.coopCoins===160&&document.querySelector('.pkmsvv-build-stage [data-lab-layer="mega"]')?.dataset.labSkin==='mega_advanced',null,{timeout:20000});
     assert.equal(await p.evaluate(()=>G.DB.save.coins),coins);
     await p.reload({waitUntil:'domcontentloaded'});await ready();
     await p.waitForFunction(()=>G.DB.save.pkmsvvResearchRanks?.power===1&&G.DB.save.pkmsvvCoopLab?.coopCoins===160);
     await p.evaluate(()=>G.PKMSVVWiki.open());await verify('.pkmsvv-research-room');
     assert.equal(await p.locator('.pkmsvv-research-room [data-lab-layer="mega"]').getAttribute('data-lab-skin'),'mega_advanced');
    }
    assert.deepEqual(missing,[]);assert.deepEqual(errors,[]);
    reports.push({...profile,origin:target,interceptedCandidate:!!server,allSixLayers:true,fiveStations:true,freePreviews:true,lockedResearch:true,sharedWalletWithoutFossil:true,realUpgrade:true});
   }finally{await context.close();}
  }
  fs.mkdirSync('dist/release-30-qa',{recursive:true});fs.writeFileSync('dist/release-30-qa/research-public-browser.json',JSON.stringify(reports,null,2));
  console.log('PUBLIC_RESEARCH_RELEASE_BROWSER_PASS='+JSON.stringify(reports));
 }finally{await browser?.close();await server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
