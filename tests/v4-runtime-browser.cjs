'use strict';
// Exact runtime inventory; read-only alpha preview over a disposable save.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const ids=require('../scripts/v4-catalog-delta.cjs').currentIds();
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const context=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>G.DB?.save&&G.PKMSVVV4BoxPreview&&G.PKMSVVBoxHub&&G.TM_MOVES&&G.TM_OF,null,{timeout:60000});
  const snapshot=await page.evaluate(()=>{
   const moves=G.Moves.ALL.map(x=>x.id).sort(),tmIds=Object.keys(G.TM_MOVES).sort(),species=Object.keys(G.DEX_BY).map(Number).filter(x=>x>=1&&x<=1025).sort((a,b)=>a-b);
   const matrix=species.map(dex=>({dex,learnable:[...new Set(G.TM_OF(dex)||[])].sort()}));
   const tmSet=new Set(tmIds),moveSet=new Set(moves);
   const unknownTMs=tmIds.filter(id=>!moveSet.has(id)),unknownLearnability=matrix.flatMap(r=>r.learnable.filter(id=>!tmSet.has(id)||!moveSet.has(id)).map(id=>({dex:r.dex,id})));
   return {moves,tmIds,species:species.length,matrix,unknownTMs,unknownLearnability};
  });
  assert.deepEqual(snapshot.moves,ids);assert.equal(snapshot.species,1025);assert.ok(snapshot.tmIds.length>0);
  assert.equal(new Set(snapshot.tmIds).size,snapshot.tmIds.length);
  const out=path.resolve('dist/v4-audit');fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'runtime-tm-ids.json'),JSON.stringify(snapshot.tmIds,null,2));
  fs.writeFileSync(path.join(out,'runtime-tm-matrix.json'),JSON.stringify(snapshot,null,2));
  // Keep unexpected old registry gaps visible, not silently discard them.
  console.log('V4_RUNTIME_CATALOG='+JSON.stringify({skills:snapshot.moves.length,tm:snapshot.tmIds.length,species:snapshot.species,learnabilityPairs:snapshot.matrix.reduce((n,x)=>n+x.learnable.length,0),unknownTMs:snapshot.unknownTMs,unknownLearnability:snapshot.unknownLearnability.length}));
  // Use the same genuine migration fixture as the existing native PokéBox
  // browser QA, then navigate the actual collection and variant controls.
  const fixture=await page.evaluate(()=>{
   const raw=JSON.parse(JSON.stringify(G.DB.save));
   Object.assign(raw,{starter:25,partner:25,partnerShiny:false,owned:{25:{at:1}},shiny:{25:{at:1}},pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true});
   for(const key of ['pkmsvvBoxSchema','pkmsvvBox','pkmsvvSelectedInstanceId','pkmsvvTeam6','pkmsvvLegacyReady6','pkmsvvV4Prestige'])delete raw[key];
   const s=G.PKMSVVBox.migrate(raw).save;
   const normal=s.pkmsvvBox.find(x=>x.dex===25&&!x.shiny),shiny=s.pkmsvvBox.find(x=>x.dex===25&&x.shiny);
   if(!normal||!shiny||!G.PKMSVVBox.validBox(s))throw Error('Expected real Normal and Shiny instances');
   const core=G.PKMSVVPrestigeV4;
   s.pkmsvvV4Prestige={[normal.id]:{...core.create(normal.id),level:7}};
   Object.defineProperty(G.DB,'save',{value:s,writable:true,configurable:true});
   G.Flow.goMenu();
   return {normal:normal.id,shiny:shiny.id};
  });
  await page.waitForFunction(()=>G.Game?.state==='ui'&&!!document.querySelector('#scr-menu'),null,{timeout:15000});
  const before=await page.evaluate(()=>{G.DB.commit=()=>{throw Error('Prestige preview must not write a save');};return JSON.stringify(G.DB.save);});
  await page.evaluate(()=>G.PKMSVVBoxHubUI.openBox());
  await page.locator('#pkmbx-grid .pkmbx-hub-slot[data-dex="25"]').first().click();
  await page.waitForFunction(id=>document.querySelector('#pkmbx-profile [data-v4-prestige]')?.dataset.v4Prestige===id,fixture.normal);
  const normal=await page.locator('#pkmbx-profile [data-v4-prestige]').evaluate(el=>({id:el.dataset.v4Prestige,text:el.textContent,tasks:el.querySelectorAll('[data-v4-task]').length,position:el.previousElementSibling?.hasAttribute('data-box-power')}));
  assert.equal(normal.id,fixture.normal);assert.match(normal.text,/7\/100/);assert.equal(normal.tasks,3);assert.equal(normal.position,true);
  await page.screenshot({path:path.join(out,'prestige-normal.png')});
  await page.locator('#pkmbx-profile [data-box-variant="shiny"]').click();
  await page.waitForFunction(id=>document.querySelector('#pkmbx-profile [data-v4-prestige]')?.dataset.v4Prestige===id,fixture.shiny);
  const shiny=await page.locator('#pkmbx-profile [data-v4-prestige]').evaluate(el=>({id:el.dataset.v4Prestige,text:el.textContent,tasks:el.querySelectorAll('[data-v4-task]').length}));
  assert.equal(shiny.id,fixture.shiny);assert.match(shiny.text,/0\/100/);assert.equal(shiny.tasks,3);
  await page.screenshot({path:path.join(out,'prestige-shiny.png')});
  const after=await page.evaluate(()=>JSON.stringify(G.DB.save));assert.equal(after,before,'actual PokéBox navigation is read-only');
  assert.deepEqual(errors,[]);const preview={normal,shiny,readOnly:true,actualPokebox:true};
  fs.writeFileSync(path.join(out,'prestige-preview-report.json'),JSON.stringify(preview,null,2));
  console.log('V4_PRESTIGE_PREVIEW_PASS='+JSON.stringify(preview));
  await context.close();
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
