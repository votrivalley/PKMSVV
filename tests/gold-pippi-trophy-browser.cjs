'use strict';
// Isolated integration overlay on an exact verified Build53 archive. No public
// requests, no production saves and no claim of a complete Build54 package.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const {render}=require('../scripts/render-research-economy.cjs');
const root=path.resolve('dist/lan'),game=path.join(root,'game'),out=path.resolve('dist/gold-pippi-browser-qa');
const overlay='pkmsvv-gold-pippi-local-qa.js',asset='images/coop-lab/decor/gold_pippi_statue.gif';
const key='gold_pippi_statue',integrated=process.env.PKMSVV_DECEMBER_INTEGRATED==='1';
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 if(integrated){
  assert.ok(!fs.existsSync(path.join(game,overlay)),'Integrated trophy must not load an overlay');
  assert.ok(fs.existsSync(path.join(game,asset)),'Compiled trophy sprite missing');
  assert.deepEqual(fs.readFileSync(path.join(game,asset)),fs.readFileSync('assets/coop-lab/decor/gold_pippi_statue.gif'),'Compiled sprite bytes differ');
 }else{
  fs.writeFileSync(path.join(game,overlay),render()+'\n'+fs.readFileSync('src/pkmsvv-wiki.js','utf8'));
  fs.mkdirSync(path.dirname(path.join(game,asset)),{recursive:true});
  fs.copyFileSync('assets/coop-lab/decor/gold_pippi_statue.gif',path.join(game,asset));
 }
 const server=await startServer({root,host:'127.0.0.1',port:0});
 let browser;
 const url='http://127.0.0.1:'+server.port+'/game/';
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  for(const profile of [{name:'desktop',width:1280,height:920,touch:false},{name:'portrait',width:390,height:844,touch:true}]){
   const context=await browser.newContext({viewport:{width:profile.width,height:profile.height},hasTouch:profile.touch,serviceWorkers:'block'});
   const page=await context.newPage(),errors=[],missing=[];
   page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400&&r.url().includes('/coop-lab/'))missing.push(r.url()+' '+r.status());});
   try{
    await context.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');localStorage.setItem('pkmsvv.web.saveMode','local');});
    const ready=async()=>{
     await page.waitForFunction(()=>!!window.G?.DB?.save&&!!G.PKMSVVWiki&&!!window.PKMSVVResearchMachines&&G.Game.state==='ui',null,{timeout:45000});
     await page.waitForFunction(()=>G.DB.save?.pkmsvvPippi?.refundReviveV1===true,null,{timeout:15000});
     if(!integrated)await page.addScriptTag({url:url+overlay});
     await page.waitForFunction(()=>!!G.PKMSVVGoldenPippiEconomy?.buy);
    };
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});await ready();
    if(integrated&&profile.touch){
     const hint=await page.evaluate(()=>{const css=getComputedStyle(document.documentElement,'::after');return [css.content,css.pointerEvents];});
     if(hint[0].includes('Rotate your phone')&&hint[1]!=='none')throw Error('Rotation hint blocks portrait taps');
    }
    const seed=async(unlocked,coins)=>page.evaluate(([machineUnlocked,coopCoins])=>{
     const s=G.DB.save;if(G.DB.guest)throw Error('Expected disposable persistent profile');
     Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvCoopLab:{machineUnlocked,coopCoins},pkmsvvResearchRanks:{}});
     s.owned={...s.owned,25:{at:1}};
     if(G.DB.commit(true)!==true)throw Error('Disposable save commit failed');
     G.Flow.goMenu();G.PKMSVVWiki.open();
    },[unlocked,coins]);
    const verify=async(selector)=>page.waitForFunction(s=>{const e=document.querySelector(s);return e?.dataset.researchArtMode==='approved-v3'&&e.querySelectorAll('.pkmsvv-lab-v3-layer').length===6&&[...e.querySelectorAll('.pkmsvv-lab-v3-layer')].every(i=>i.complete&&i.naturalWidth>0);},selector,{timeout:25000});
    const action=page.locator('[data-build-equip="'+key+'"]'),rug=page.locator('[data-build-slot="gold_rug"]'),wallet=page.locator('[data-build-wallet]');
    const getState=()=>page.evaluate(()=>{const a=G.PKMSVVGoldenPippiEconomy.normal(G.DB.save);return {coins:a.coopCoins,owned:a.ownedDecor.gold_pippi_statue===true,display:a.equippedDecorBySlot.trophy==='gold_pippi_statue',ranks:JSON.stringify(G.DB.save.pkmsvvResearchRanks)};});
    const openShop=async()=>{
     await verify('.pkmsvv-research-room');assert.equal(await page.locator('[data-research-hotspot]').count(),5);
     await page.locator('[data-research-build]').click();await verify('.pkmsvv-build-stage');
     assert.equal(await page.locator('[data-build-slot]').count(),6);await rug.click();
     await page.waitForFunction(()=>{const i=document.querySelector('[data-gold-pippi-purchase] img');return i?.complete&&i.naturalWidth===48&&i.naturalHeight===53;},null,{timeout:12000});
    };
    const enabled=()=>page.waitForFunction(()=>{const b=document.querySelector('[data-build-equip="gold_pippi_statue"]');return b&&!b.disabled;},null,{timeout:15000});
    const visibleStatue=async(selector)=>{
     await verify(selector);
     await page.waitForFunction(s=>{const e=document.querySelector(s),n=e?.querySelector('[data-gold-pippi-room]'),i=n?.tagName==='IMG'?n:n?.querySelector('img');if(!i?.complete||i.naturalWidth!==48||i.naturalHeight!==53)return false;const a=e.getBoundingClientRect(),b=n.getBoundingClientRect();return b.width>0&&b.height>0&&b.x>=a.x-1&&b.right<=a.right+1&&b.bottom<=a.bottom+1&&Math.abs((b.x+b.width/2-a.x)/a.width-.5)<.06;},selector,{timeout:20000});
    };
    await seed(false,9999);await openShop();assert.equal(await action.isDisabled(),true);assert.equal((await getState()).coins,9999);
    await seed(true,9998);await openShop();assert.equal(await action.isDisabled(),true);assert.equal((await getState()).coins,9998);
    await seed(true,9999);await openShop();await enabled();
    await page.locator('.pkmsvv-build-panel').screenshot({path:path.join(out,profile.name+'-before.png')});
    await action.click();await visibleStatue('.pkmsvv-build-stage');
    assert.deepEqual(await getState(),{coins:0,owned:true,display:true,ranks:'{}'});assert.equal(await wallet.getAttribute('data-coins'),'0');
    await page.locator('.pkmsvv-build-panel').screenshot({path:path.join(out,profile.name+'-purchased.png')});
    await page.locator('.pkmsvv-build-panel [data-back="1"]').click();
    try{await visibleStatue('.pkmsvv-research-room');}catch(e){
     console.log('GOLD_PIPPI_ROOM_DIAGNOSTIC='+JSON.stringify(await page.locator('.pkmsvv-research-room').evaluate(el=>{const n=el.querySelector('[data-gold-pippi-room]'),i=n?.querySelector('img');const dims=x=>x?{width:x.getBoundingClientRect().width,height:x.getBoundingClientRect().height,display:getComputedStyle(x).display,pointerEvents:getComputedStyle(x).pointerEvents,zIndex:getComputedStyle(x).zIndex}:null;return {room:dims(el),node:dims(n),image:dims(i),asset:i?.naturalWidth,mode:el.dataset.researchArtMode,furniture:n?.dataset.furniture,save:G.DB.save.pkmsvvCoopLab};})));
     await page.locator('.pkmsvv-research-room').screenshot({path:path.join(out,profile.name+'-room-failure.png')});throw e;
    }
    await page.locator('.pkmsvv-research-room').screenshot({path:path.join(out,profile.name+'-room.png')});
    // Real click on the displayed statue must select the central rug slot.
    await page.locator('.pkmsvv-research-room [data-gold-pippi-room]').click();await verify('.pkmsvv-build-stage');
    assert.equal(await page.locator('[data-build-slot="gold_rug"].selected').count(),1);
    await enabled();await action.click();await verify('.pkmsvv-build-stage');
    await page.waitForFunction(()=>!document.querySelector('.pkmsvv-build-stage [data-gold-pippi-room]'));
    assert.deepEqual(await getState(),{coins:0,owned:true,display:false,ranks:'{}'});
    await page.reload({waitUntil:'domcontentloaded'});await ready();
    assert.deepEqual(await getState(),{coins:0,owned:true,display:false,ranks:'{}'},'Stored ownership persists through actual reload');
    await page.evaluate(()=>G.PKMSVVWiki.open());await openShop();await enabled();await action.click();await visibleStatue('.pkmsvv-build-stage');
    assert.deepEqual(await getState(),{coins:0,owned:true,display:true,ranks:'{}'});
    assert.deepEqual(missing,[]);assert.deepEqual(errors,[]);
    console.log('GOLD_PIPPI_REAL_BROWSER_PASS='+JSON.stringify({profile:profile.name,locked:true,insufficient:true,bought:true,center:true,storedReload:true,displayedAgain:true,coins:0,scope:integrated?'source-compiled Build54, no overlay':'Build53 disposable overlay; not complete Build54'}));
   }finally{await context.close();}
  }
 }finally{await browser?.close();await server.close();if(!integrated)fs.rmSync(path.join(game,overlay),{force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
