'use strict';
// The Christmas event is over from this update on, even on a device whose clock still says mid December.
// What a player already earned stays: gift receipts, an unclaimed mission egg, owned costumes.
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 const browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800},serviceWorkers:'block'}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));page.setDefaultTimeout(30000);
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;const now=Date.now.bind(Date),off=Date.parse('2026-12-15T12:00:00Z')-now();Date.now=()=>now()+off;});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVWinterCalendar&&!!G.PKMSVVBigUpdateQA?.winterStatus);
  const state=await page.evaluate(()=>{
   const s=G.DB.save;
   Object.assign(s,{partner:25,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true,pkmsvvChapter7Seen:true});
   s.owned={...s.owned,25:{at:1}};
   const inc=JSON.parse(JSON.stringify(G.PKMSVVBigUpdateQA.incubator?.(s)||s.pkmsvvIncubator||{}));
   if(!G.DB.commit(true))throw Error('Disposable QA save failed');
   G.Flow.goMenu();
   const before=JSON.stringify(s.pkmsvvWinterCalendar2026??null);
   return {retired:G.PKMSVV_WINTER_RETIRED,season:G.PKMSVVSeason.currentSeason()?.id||null,packet:G.PKMSVVSeason.hostPacket(5,'coop').seasonId,
    entry:!!document.getElementById('pkmsvv-winter-calendar-entry'),banner:document.querySelector('.pkmsvv-season-banner')?.textContent||null,
    eventCard:getComputedStyle(document.querySelector('.pkmsvv-v15-event')).display,
    open:G.PKMSVVWinterCalendar.open(),claim:G.PKMSVVWinterCalendar.claim(1),
    receiptsSame:before===JSON.stringify(s.pkmsvvWinterCalendar2026??null),costumes:!!G.PKMSVVWinterCostumeQA,moves:G.Moves.ALL.length,inc:!!inc};
  });
  assert.deepEqual(state,{retired:true,season:null,packet:null,entry:false,banner:null,eventCard:'none',open:false,claim:null,receiptsSame:true,costumes:true,
   moves:process.env.PKMSVV_V4_RELEASE==='1'?365:state.moves,inc:true});
  assert.doesNotMatch(await page.locator('#scr-menu').innerText(),/Giáng sinh|Noel|Christmas/i);
  await page.evaluate(()=>document.querySelector('#pkmsvv-menu-wiki').click());
  await page.waitForFunction(()=>document.querySelector('.pkmsvv-research-room')?.dataset.researchArtMode==='approved-v3');
  await page.waitForFunction(()=>document.querySelector('[data-research-backdrop]')?.disabled===false);
  const lab=await page.evaluate(()=>{document.querySelector('[data-research-backdrop]').click();
   return {theme:document.querySelector('.pkmsvv-research-room').dataset.labTheme,decor:document.querySelectorAll('.pkmsvv-lab-winter-part,.pkmsvv-lab-winter-backdrop,[data-winter-skin]').length,
    options:[...document.querySelectorAll('[data-lab-theme-option]')].map(x=>x.dataset.labThemeOption)};});
  assert.deepEqual(lab,{theme:'classic',decor:0,options:['classic','full']});
  assert.deepEqual(errors,[]);console.log('WINTER_RETIRED_PASS',JSON.stringify({state,lab}));
 }finally{await browser.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
