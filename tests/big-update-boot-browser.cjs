'use strict';
// Fail-fast on the exact compiled game's startup. Capture the first fatal JS
// error, rather than letting every browser test wait on an absent G.Game.
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const out=path.resolve('dist/big-update-progression-qa');fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser,page;
 const errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  page=await browser.newPage({viewport:{width:1280,height:800}});
  page.on('pageerror',e=>{errors.push(String(e.stack||e));console.error('NATIVE_BOOT_PAGEERROR='+String(e.stack||e));});
  await page.addInitScript(()=>{
   window.__pkmsvvPippiGuideQABypass=true;window.__bootErrors=[];
   addEventListener('error',e=>{if(e.message)window.__bootErrors.push({message:e.message,file:e.filename,line:e.lineno,column:e.colno,stack:e.error?.stack});});
  });
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded',timeout:25000});
  await page.waitForFunction(()=>window.__bootErrors.length>0||!!window.G?.DB?.save&&!!G.PKMSVVBigUpdateQA&&!!G.PKMSVVSignaturePlusQA,null,{timeout:20000}).catch(()=>{});
  const result=await page.evaluate(()=>({errors:window.__bootErrors,game:!!window.G?.Game,save:!!window.G?.DB?.save,moveCount:Object.keys(window.G?.Moves?.BY_ID||{}).length,signature:window.G?.PKMSVVSignaturePlusQA?.validation??null,bigUpdate:!!window.G?.PKMSVVBigUpdateQA,state:window.G?.Game?.state,bootText:document.getElementById('boot')?.textContent?.slice(0,200)}));
  fs.writeFileSync(path.join(out,'native-boot.json'),JSON.stringify({...result,pageErrors:errors},null,2));
  console.log('NATIVE_BOOT_DIAGNOSTICS='+JSON.stringify(result));
  assert.deepEqual(errors,[]);assert.deepEqual(result.errors,[]);
  assert.ok(result.game&&result.save&&result.bigUpdate,'Compiled game failed to boot');
  assert.equal(result.moveCount,process.env.PKMSVV_V4_RELEASE==='1'?365:process.env.PKMSVV_DECEMBER_MOVES_QA==='1'?281:176);assert.equal(result.signature?.ok,true,JSON.stringify(result.signature));assert.equal(result.signature.count,26);
  console.log('NATIVE_BOOT_SIGNATURE_PASS');
 }catch(e){if(page)await page.screenshot({path:path.join(out,'native-boot-failure.png'),timeout:3000}).catch(()=>{});throw e;}
 finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
