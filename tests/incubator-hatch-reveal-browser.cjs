'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const site=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const reports=[];
  for(const q of [{route:'/game/',width:1280,height:800,lang:'vi',input:'keyboard'},{route:'/ai/game/',width:390,height:844,lang:'en',input:'pad'},{route:'/game/',width:844,height:390,lang:'vi',input:'touch'}]){
   const context=await browser.newContext({viewport:{width:q.width,height:q.height},hasTouch:q.input!=='keyboard',serviceWorkers:'block'});
   const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));
   await p.addInitScript(lang=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang',lang);
    window.hatchPad={connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[window.hatchPad],configurable:true});},q.lang);
   await p.goto('http://127.0.0.1:'+site.port+q.route,{waitUntil:'domcontentloaded',timeout:45000});
   await p.waitForFunction(()=>G.DB?.save&&G.PKMSVVBigUpdateQA?.hatchAll&&G.PKMSVVModalNavQA,null,{timeout:45000});
   const fixture=await p.evaluate(()=>{
    const s=G.DB.save,api=G.PKMSVVBigUpdateQA;
    Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true});
    s.owned={...s.owned,25:{at:1}};
    const ordinary=G.DEX.find(m=>m.rarity<5&&!api.isEggOnly(m.dex)&&!s.owned[m.dex]&&G.SPRITE_META?.[m.dex]?.a?.Idle&&G.SPRITE_META?.[m.dex]?.a?.Walk&&!G.PKMSVVFossils?.isFossilDex?.(m.dex));
    const legend=G.DEX.find(m=>m.rarity===5&&!s.owned[m.dex]&&G.SPRITE_META?.[m.dex]?.a?.Idle&&G.SPRITE_META?.[m.dex]?.a?.Walk&&G.Sprites.hasShiny(m.dex));
    if(!ordinary||!legend)throw Error('No valid hatch fixtures');
    s.pkmsvvDefeatedDex={...s.pkmsvvDefeatedDex,[ordinary.dex]:true,[legend.dex]:true};
    s.pkmsvvIncubator={serial:3,active:'egg-1',eggs:{'egg-1':{dex:ordinary.dex,kills:500,region:0,from:'region-boss',shiny:false},'egg-2':{dex:legend.dex,kills:500,region:0,from:'rift',shiny:true},'egg-3':{dex:ordinary.dex,kills:5,region:0,from:'rift',shiny:false}},hatched:{}};
    if(!G.DB.commit(true))throw Error('Fixture commit failed');G.Flow.goMenu();G.PKMSVVWiki.open();
    return {ordinary:ordinary.dex,legend:legend.dex};
   });
   await p.locator('[data-research-hotspot="support"]').click();await p.locator('[data-support-station-tab="incubator"]').click();
   const panel=p.locator('[data-recruit-egg-panel]'),dialog=p.locator('#pkmsvv-egg-hatch-reveal');
   await panel.locator('[data-hatch-all]').click();await dialog.waitFor({state:'visible'});
   const state=()=>p.evaluate(()=>{const s=G.DB.save;return {receipts:s.pkmsvvIncubator.hatched,remaining:s.pkmsvvIncubator.eggs,boxes:s.pkmsvvBox?.length,shiny:s.shiny};});
   const committed=await state();assert.deepEqual(committed.receipts,{'egg-1':fixture.ordinary,'egg-2':fixture.legend});assert.equal(committed.remaining['egg-3'].kills,5);assert.ok(committed.shiny[fixture.legend]);
   if(q.input==='keyboard'){
    await p.waitForFunction(()=>document.querySelector('#pkmsvv-egg-hatch-reveal')?.dataset.stage==='reveal',null,{timeout:5000});
    await p.keyboard.press('Space');
   }else if(q.input==='pad'){
    await p.evaluate(()=>{const nav=G.PKMSVVModalNavQA,map=G.PKMSVVPadOrb?.bindings?.()||{};const i=Number.isInteger(map.back)?map.back:1;
     nav.pollModal();window.hatchPad.buttons[i]={pressed:true,value:1};nav.pollModal();window.hatchPad.buttons[i]={pressed:false,value:0};nav.pollModal();});
   }else await dialog.locator('[data-hatch-skip]').click();
   await dialog.locator('[data-hatch-done]').waitFor();assert.equal(await dialog.locator('[data-hatch-result]').count(),2);
   assert.equal(await dialog.locator('[data-hatch-result="egg-2"]').getAttribute('data-shiny'),'true');
   assert.equal(await dialog.locator('[data-hatch-result="egg-2"]').getAttribute('data-rare'),'true');
   await p.waitForFunction(()=>[...document.querySelectorAll('#pkmsvv-egg-hatch-reveal [data-hatch-portrait]')].every(c=>c.dataset.hatchSpriteReady==='true'),null,{timeout:10000});
   assert.deepEqual(await state(),committed);
   if(q.input==='keyboard')await p.keyboard.press('Enter');
   else if(q.input==='pad')await p.evaluate(()=>{const nav=G.PKMSVVModalNavQA,map=G.PKMSVVPadOrb?.bindings?.()||{};const i=Number.isInteger(map.confirm)?map.confirm:0;
    window.hatchPad.buttons[i]={pressed:true,value:1};nav.pollModal();window.hatchPad.buttons[i]={pressed:false,value:0};nav.pollModal();});
   else await dialog.locator('[data-hatch-done]').click();
   await dialog.waitFor({state:'detached'});assert.equal(await panel.locator('[data-hatch-all]').count(),0);
   await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>G.DB?.save?.pkmsvvIncubator?.hatched?.['egg-2'],null,{timeout:45000});
   assert.deepEqual(await state(),committed);assert.deepEqual(errors,[]);
   reports.push({...q,fixture,allHatched:true,skip:true,realSprites:true,persisted:true});await context.close();
  }
  console.log('INCUBATOR_HATCH_REVEAL_PASS='+JSON.stringify(reports));
 }finally{await browser?.close();await site.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
