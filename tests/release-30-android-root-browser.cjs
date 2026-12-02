'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('mobile/www'),host:'127.0.0.1',port:0});let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true}),errors=[],capability=[];
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('response',r=>{if(r.url().includes('pkmsvv-raid-local-capability.js'))capability.push({path:new URL(r.url()).pathname,status:r.status()});});
  await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
  await p.goto('http://127.0.0.1:'+server.port+'/',{waitUntil:'domcontentloaded',timeout:40000});
  await p.waitForFunction(()=>!!window.G?.PKMSVVLegendaryRaidQA&&!!G.DB?.save,null,{timeout:40000});
  assert.deepEqual(capability,[{path:'/js/ui/pkmsvv-raid-local-capability.js',status:200}]);
  assert.deepEqual(await p.evaluate(()=>({android:window.PKMSVV_ANDROID_LOCAL_LAN,capability:window.PKMSVVRaidHostCapability,socket:!!G.PKMSVVRaidSocketQA,lan:!!G.PKMSVVRaidLanQA})),{android:true,capability:null,socket:false,lan:false});
  await p.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{partner:25,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true,pkmsvvChapter10Seen:true,pkmsvvRayquazaDefeated:true});
   s.owned={...s.owned,25:{at:1}};G.DB.commit(true);G.Flow.goMenu();
  });
  await p.waitForFunction(()=>G.Game.state==='ui'&&G.DB.save?.pkmsvvPippi?.refundReviveV1===true);
  await p.locator('#pkmsvv-legendary-raid-entry').tap();
  await p.locator('#pkmsvv-legendary-raid-hub[data-raid-verifying="0"] [data-raid-rewarded]:enabled').waitFor();
  assert.equal(await p.locator('[data-raid-lobby-entry]').count(),0);
  assert.deepEqual(errors,[]);
  console.log('ANDROID_30_ROOT_RAID_PASS='+JSON.stringify({capability,solo:true,lan:false,viewport:'844x390',browserOnly:true}));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
