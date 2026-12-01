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
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'legendary-raid-catalog.json'),JSON.stringify(gate,null,2));console.log('LEGENDARY_RAID_HUB_PASS='+JSON.stringify(gate));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
