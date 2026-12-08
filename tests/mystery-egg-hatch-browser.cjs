'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const gacha=fs.readFileSync(path.resolve('vendor/pokesurvivor/js/systems/gacha.js'),'utf8');
 assert.match(gacha,/const RATES = \[\[1, 45\.7\], \[2, 30\], \[3, 17\], \[4, 6\.5\], \[5, 0\.8\]\];/);
 assert.match(gacha,/const PITY_5 = 150;/);
 const site=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800},serviceWorkers:'block'}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');});
  await page.goto('http://127.0.0.1:'+site.port+'/game/',{waitUntil:'domcontentloaded',timeout:60000});
  const ready=()=>page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVBigUpdateQA?.eligibleDex&&!!G.PKMSVVDexDefeats&&!!G.PKMSVVBox2&&!!G.Gacha?.pool,null,{timeout:45000});
  await ready();
  const fixture=await page.evaluate(()=>{
   const s=G.DB.save,api=G.PKMSVVBigUpdateQA,dexApi=G.PKMSVVDexDefeats;
   if(G.DB.guest)throw Error('Fixture requires persistent profile');
   Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true});
   s.owned={...s.owned,25:{at:1}};s.pkmsvvDefeatedDex={...s.pkmsvvDefeatedDex,25:true};
   const inc={serial:0,active:null,eggs:{},hatched:{}};
   const pool=api.eligibleDex(s,0,inc),legend=G.DEX.find(m=>m.rarity===5&&m.gen>=2&&m.gen<=9&&pool.includes(m.dex)&&!s.owned[m.dex]&&!dexApi.unlocked(s,m.dex)&&G.Sprites.hasShiny(m.dex)&&!G.PKMSVVFossils?.isFossilDex?.(m.dex));
   if(!legend)throw Error('No locked sprite-ready cross-gen Legendary in actual Kanto egg pool');
   const ordinary=pool.find(d=>G.DEX_BY[d].rarity<5&&!api.isEggOnly(d));
   if(!ordinary||api.pickReward(s,[ordinary,legend.dex],0,()=>.015999)!==legend.dex||api.pickReward(s,[ordinary,legend.dex],0,()=>.016)!==ordinary)throw Error('Legendary boundary mismatch');
   s.pkmsvvIncubator={serial:1,active:null,eggs:{'egg-1':{dex:legend.dex,kills:500,region:0,from:'region-boss',shiny:true}},hatched:{}};
   if(!G.DB.commit(true))throw Error('Fixture save failed');
   if(dexApi.unlocked(s,legend.dex)||dexApi.canRecruit(s,legend.dex))throw Error('Egg revealed before hatch');
   G.Flow.goMenu();G.PKMSVVWiki.open();
   return {dex:legend.dex,gen:legend.gen,legendRate:api.LEGEND_RATE,shinyRate:api.SHINY_RATE};
  });
  assert.equal(fixture.legendRate,.016);assert.equal(fixture.shinyRate,.009);
  await page.locator('[data-research-hotspot="support"]').click();await page.locator('[data-support-station-tab="incubator"]').click();
  const panel=page.locator('[data-recruit-egg-panel]');assert.match(await panel.locator('[data-egg-odds]').textContent(),/1,6%.*0,9%/);
  await panel.locator('[data-recruit-egg="egg-1"]').click();
  await page.waitForFunction(d=>G.DB.save.pkmsvvIncubator.hatched['egg-1']===d,fixture.dex,{timeout:10000});
  const read=()=>page.evaluate(({dex,gen})=>{const s=G.DB.save;return {owned:!!s.owned[dex],shiny:!!s.shiny?.[dex],dex:G.PKMSVVDexDefeats.unlocked(s,dex),recruit:G.PKMSVVDexDefeats.canRecruit(s,dex),inPool:G.Gacha.pool(5,gen).some(m=>m.dex===dex),receipt:s.pkmsvvIncubator.hatched['egg-1'],noFakeDefeat:s.pkmsvvDefeatedDex?.[dex]!==true,queueRemoved:!s.pkmsvvIncubator.eggs['egg-1']};},fixture);
  const expected={owned:true,shiny:true,dex:true,recruit:true,inPool:true,receipt:fixture.dex,noFakeDefeat:true,queueRemoved:true};
  assert.deepEqual(await read(),expected);
  await page.reload({waitUntil:'domcontentloaded'});await ready();assert.deepEqual(await read(),expected);
  assert.deepEqual(errors,[]);
  console.log('MYSTERY_EGG_HATCH_DEX_PASS='+JSON.stringify({fixture,...expected}));
 }finally{await browser?.close();await site.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
