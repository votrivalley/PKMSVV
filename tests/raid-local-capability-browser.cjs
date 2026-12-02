'use strict';
// Same compiled full build on two local servers, differing only in host
// capability. A static file is equivalent to the disabled marker.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const root=path.resolve('dist/lan');
 const marker=path.join(root,'game/js/ui/pkmsvv-raid-local-capability.js');
 assert.equal(fs.readFileSync(marker,'utf8'),'window.PKMSVVRaidHostCapability=null;\n');
 let disabled,enabled,browser;
 try{
  disabled=await startServer({root,host:'127.0.0.1',port:0});
  enabled=await startServer({root,host:'127.0.0.1',port:0,raidPilot:true,raidAuto:true});
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const reports=[];
  for(const [server,route,expected] of [[disabled,'/game/?pkmsvvRaidLanQA=1',null],[enabled,'/ai/game/?pkmsvvWifi=1',{protocol:1,auto:true}]]){
   const ctx=await browser.newContext({viewport:{width:1280,height:800}}),p=await ctx.newPage(),errors=[];
   p.on('pageerror',e=>errors.push(String(e)));
   await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
   await p.goto('http://127.0.0.1:'+server.port+route,{waitUntil:'domcontentloaded',timeout:40000});
   await p.waitForFunction(()=>!!window.G?.PKMSVVLegendaryRaidQA,null,{timeout:40000});
   const state=await p.evaluate(()=>({capability:window.PKMSVVRaidHostCapability,socket:!!G.PKMSVVRaidSocketQA,lan:!!G.PKMSVVRaidLanQA}));
   assert.deepEqual(state,{capability:expected,socket:false,lan:false});
   if(server===disabled){
    await p.waitForFunction(()=>!!G.DB?.save,null,{timeout:20000});
    await p.evaluate(()=>{
     const s=G.DB.save;Object.assign(s,{partner:25,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true,pkmsvvChapter10Seen:true,pkmsvvRayquazaDefeated:true});
     s.owned={...s.owned,25:{at:1}};G.DB.commit(true);G.Flow.goMenu();
    });
    await p.waitForFunction(()=>G.Game.state==='ui'&&G.DB.save?.pkmsvvPippi?.refundReviveV1===true);
    await p.locator('#pkmsvv-legendary-raid-entry').click();
    await p.locator('#pkmsvv-legendary-raid-hub[data-raid-verifying="0"] [data-raid-rewarded]:enabled').waitFor();
    assert.equal(await p.locator('[data-raid-lobby-entry]').count(),0);
    state.soloAvailable=true;
   }
   assert.deepEqual(errors,[]);reports.push({route,...state});await ctx.close();
  }
  console.log('RAID_LOCAL_CAPABILITY_BROWSER_PASS='+JSON.stringify(reports));
 }finally{await browser?.close();await enabled?.close();await disabled?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
