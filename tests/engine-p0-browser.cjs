'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const out=path.resolve('dist/big-update-progression-qa/engine-p0');fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVEngineP0&&!!G.Sprites?.trimScene,null,{timeout:45000});
  await page.evaluate(()=>G.SettingsUI.open('gfx'));
  const input=page.locator('[data-p0-opacity-role="self"]');await input.waitFor();
  for(const [role,v] of [['self','35'],['ally','45'],['enemy','25']]){
   const el=page.locator('[data-p0-opacity-role="'+role+'"]');
   await el.fill(v);await el.dispatchEvent('input');
  }
  assert.deepEqual(await page.evaluate(()=>G.PKMSVVEngineP0.values),{self:35,ally:45,enemy:25});
  await page.screenshot({path:path.join(out,'opacity-settings.png')});
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.PKMSVVEngineP0&&!!G.DB?.save);
  assert.deepEqual(await page.evaluate(()=>G.PKMSVVEngineP0.values),{self:35,ally:45,enemy:25});
  const data=await page.evaluate(async()=>{
   // Use actual sprite sheets with artificially aged cache timestamps (not game clock).
   const ids=[25,1,4,7,10,13,16,19,21,23];
   await G.Sprites.preload(ids,8000);
   const handles=ids.map(d=>G.Sprites.sheet(d,'Idle'));
   if(handles.some(h=>!h?.ready))throw Error('Native sprite fixture did not load');
   for(const h of handles)h.at=Date.now()-21000;
   const before=G.Sprites.cacheStats();
   const trim=G.Sprites.trimScene('qa-fixture',[{dex:25}]),after=G.Sprites.cacheStats();
   const kept=G.Sprites.sheet(25,'Idle')===handles[0],reloaded=G.Sprites.sheet(1,'Idle')!==handles[1];
   const retainedImage=handles[1].img.naturalWidth>0;
   await G.Sprites.preload([1],8000);
   // Check real drawing path without mutating live simulation or save.
   const ctx=document.createElement('canvas').getContext('2d'),draws=[];
   const orig=G.VFX.draw;G.VFX.draw=function(c,shape,pal,x,y,o){draws.push(o.alpha);return orig.apply(this,arguments);};
   const old=G.Projectiles.all().slice();
   const spawned=G.Projectiles.spawn({friendly:false,x:15,y:15,life:2,t:0});
   try{G.Projectiles.draw(ctx);}finally{G.Projectiles.remove(spawned);G.VFX.draw=orig;}
   return {before,trim,after,kept,reloaded,retainedImage,draws,oldCount:old.length,newCount:G.Projectiles.count,vfx:G.VFX.cacheStats()};
  });
  assert.ok(data.trim.dropped>=1);assert.ok(data.after.sheets<data.before.sheets);assert.equal(data.kept,true);assert.equal(data.reloaded,true);assert.equal(data.retainedImage,true);
  assert.ok(data.draws.includes(.25));assert.equal(data.oldCount,data.newCount);assert.ok(data.vfx.entries<=data.vfx.cap);
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(data,null,2));
  console.log('ENGINE_P0_NATIVE_PASS='+JSON.stringify(data));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
