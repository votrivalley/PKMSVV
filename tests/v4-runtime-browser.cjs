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
  const preview=await page.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true});
   s.owned={...s.owned,25:{at:1}};
   if(G.PKMSVVBox?.validBox?.(s)){
    for(const it of G.PKMSVVBox.listLegacy(s))if(!s.pkmsvvBox.some(x=>x.dex===it.dex&&x.shiny===it.shiny))s.pkmsvvBox.push(it);
    s.pkmsvvSelectedInstanceId=s.pkmsvvBox.find(x=>x.dex===25&&!x.shiny)?.id;
   }
   const item=G.PKMSVVBoxHub.active(s);
   // Existing legacy saves intentionally require the normal migration path.
   if(!item)return {legacy:true,readOnly:true};
   const before=JSON.stringify(s),rank=G.PKMSVVBoxHub.rankOverview(s,item).rank,p=document.createElement('div');
   p.style.cssText='position:fixed;top:12px;left:12px;width:420px;z-index:400000;background:#183643;padding:8px';
   p.id='v4-qa-preview';document.body.append(p);
   const mounted=G.PKMSVVV4BoxPreview.mount(p,item,s,rank),status=G.PKMSVVV4BoxPreview.status(s,item,rank);
   return {mounted,status,readOnly:before===JSON.stringify(s),tasks:p.querySelectorAll('[data-v4-task]').length};
  });
  assert.equal(preview.readOnly,true);
  if(!preview.legacy){assert.equal(preview.mounted,true);assert.equal(preview.tasks,3);assert.equal(preview.status.level,0);await page.screenshot({path:path.join(out,'prestige-preview.png')});}
  // Unit fixture independently proves the migrated case; do not claim the
  // actual Box panel was tested if the engine boots a legacy save.
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'prestige-preview-report.json'),JSON.stringify(preview,null,2));
  console.log('V4_PRESTIGE_PREVIEW_PASS='+JSON.stringify(preview));
  await context.close();
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
