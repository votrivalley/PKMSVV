const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict');
(async()=>{
 const server=await startServer({root:process.env.ALPHA||require("path").resolve("dist/lan"),host:'127.0.0.1',port:0});
 const browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||"/usr/bin/google-chrome"});
 try{
 for(const action of ['timer','pageshow','boot']){
 const p=await browser.newPage({viewport:{width:1280,height:860},serviceWorkers:'block'});
 p.setDefaultTimeout(14000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(kind=>{
  window.__pkmsvvPippiGuideQABypass=true;window.__pkmsvvWinterReplayQA=true;
  const end=Date.UTC(2026,11,31,17);
  window.shift=kind==='boot'?0:kind==='timer'?-9000:-360000;
  const start=performance.now();
  Date.now=()=>Math.floor(end+window.shift+performance.now()-start);
 },action);
 await p.goto('http://127.0.0.1:'+server.port+'/game/');
 await p.waitForFunction(()=>window.G?.DB?.save&&G.PKMSVVWinterCalendar);
 await p.evaluate(()=>{Object.assign(G.DB.save,{partner:25,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true,pkmsvvChapter7Seen:true});G.Flow.goMenu()});
 if(action!=='boot'){
 await p.waitForSelector('#pkmsvv-winter-calendar-entry',{state:'attached'});
 if(action==='timer'){
 await p.evaluate(()=>G.PKMSVVWinterCalendar.open());await p.waitForSelector('#pkmsvv-winter-calendar');
 }else{
 await p.evaluate(()=>document.querySelector('#pkmsvv-menu-wiki').click());
 await p.waitForSelector('[data-winter-lab] [data-winter-skin]',{state:'attached'});
 await p.evaluate(()=>{window.shift=1;window.dispatchEvent(new Event('pageshow'))});
 }
 }
 await p.waitForFunction(()=>!G.PKMSVVSeason.currentSeason()&&!G.PKMSVVWinterCalendar.unlocked()&&!document.querySelector('#pkmsvv-winter-calendar-entry,#pkmsvv-winter-calendar,.pkmsvv-lab-winter-backdrop,[data-winter-skin],.pkmsvv-lab-winter-part')&&getComputedStyle(document.querySelector('.pkmsvv-v15-event')).display==='none');
 if(action==='pageshow')assert.equal(await p.getAttribute('.pkmsvv-research-room','data-lab-theme'),'classic');
 assert.deepEqual(errors,[]);
 console.log(action,'PASS');await p.close();
 }
 }finally{await browser.close();await server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
