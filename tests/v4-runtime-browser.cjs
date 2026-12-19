'use strict';
// Exact runtime inventory; read-only alpha preview over a disposable save.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const baseIds=require('../scripts/v4-catalog-delta.cjs').currentIds(),wave={profiles:require('../scripts/install-december-moves-qa.cjs').alphaProfiles()};
const ids=[...baseIds,...wave.profiles.map(p=>p.id)].sort();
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
   const moves=G.Moves.ALL.map(x=>x.id).sort(),alphaIds=[...G.PKMSVVDecemberMovesQA.v4Ids].sort(),tmIds=Object.keys(G.TM_MOVES).sort(),species=Object.keys(G.DEX_BY).map(Number).filter(x=>x>=1&&x<=1025).sort((a,b)=>a-b);
   const matrix=species.map(dex=>({dex,learnable:[...new Set(G.TM_OF(dex)||[])].sort()}));
   const tmSet=new Set(tmIds),moveSet=new Set(moves);
   const unknownTMs=tmIds.filter(id=>!moveSet.has(id)),unknownLearnability=matrix.flatMap(r=>r.learnable.filter(id=>!tmSet.has(id)||!moveSet.has(id)).map(id=>({dex:r.dex,id})));
   return {moves,alphaIds,tmIds,species:species.length,matrix,unknownTMs,unknownLearnability};
  });
  assert.deepEqual(snapshot.moves,ids);assert.deepEqual(snapshot.alphaIds,wave.profiles.map(p=>p.id).sort());assert.equal(snapshot.species,1025);assert.ok(snapshot.tmIds.length>0);
  assert.equal(new Set(snapshot.tmIds).size,snapshot.tmIds.length);
  const out=path.resolve('dist/v4-audit');fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'runtime-tm-ids.json'),JSON.stringify(snapshot.tmIds,null,2));
  fs.writeFileSync(path.join(out,'runtime-tm-matrix.json'),JSON.stringify(snapshot,null,2));
  // Keep unexpected old registry gaps visible, not silently discard them.
  console.log('V4_RUNTIME_CATALOG='+JSON.stringify({skills:snapshot.moves.length,alphaSkills:snapshot.alphaIds.length,tm:snapshot.tmIds.length,species:snapshot.species,learnabilityPairs:snapshot.matrix.reduce((n,x)=>n+x.learnable.length,0),unknownTMs:snapshot.unknownTMs,unknownLearnability:snapshot.unknownLearnability.length}));

  const registered=await page.evaluate(expected=>{
   const G0=G,api=G0.PKMSVVDecemberMovesQA,old=G0.Coop.active,results=[];
   const setCoop=Object.getOwnPropertyDescriptor(G0.Coop,'active');
   for(const p of expected){
    const d=G0.Moves.BY_ID[p.id],dex=p.only?.[0]||25,mon=G0.DEX_BY[dex];
    const ranks=Array.from({length:5},(_,i)=>{const m=G0.Moves.instance(p.id,i+1);return {id:m.id,dmg:m.dmg,cd:m.cd};});
    // Type-scoped pool uses a real dex plus explicit type for a deterministic
    // eligibility probe; combat execution is a separate native test.
    const eligible=G0.Moves.poolFor({...mon,dex,types:[p.type]}).includes(p.id);
    const forbidden=p.only?G0.Moves.poolFor({...G0.DEX_BY[1],dex:1,types:[p.type]}).includes(p.id):false;
    results.push({id:p.id,alpha:d.pkmsvvV4Alpha===true,kind:d.kind,cat:d.cat,ranks,eligible,forbidden,only:d.only||null});
   }
   return {count:api.v4Ids.length,results};
  },wave.profiles);
  assert.equal(registered.count,84);
  for(const row of registered.results){
   const p=wave.profiles.find(x=>x.id===row.id);assert.ok(row.alpha&&row.eligible&&!row.forbidden,row.id);
   assert.equal(row.kind,p.kind);assert.equal(row.cat,p.cat);assert.deepEqual(row.only,p.only);
   assert.equal(row.ranks.length,5);assert.ok(row.ranks.every(r=>r.id===row.id&&(p.support===true?r.dmg===0:r.dmg>0)&&r.cd>0),row.id);
  }
  fs.writeFileSync(path.join(out,'v4-skill-registry.json'),JSON.stringify(registered,null,2));
  console.log('V4_ALPHA_SKILL_REGISTRY_PASS='+JSON.stringify({count:registered.count,ranks:registered.results.length*5}));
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
  const normal=await page.locator('#pkmbx-profile [data-v4-prestige]').evaluate(el=>({id:el.dataset.v4Prestige,text:el.textContent,tasks:el.querySelectorAll('[data-v4-task]').length,position:el.parentElement.matches('.pkmbx-rank-overview')&&el.previousElementSibling?.matches('.pkmbx-rank-next')}));
  assert.equal(normal.id,fixture.normal);assert.match(normal.text,/7\/100/);assert.equal(normal.tasks,3);assert.equal(normal.position,true);
  assert.doesNotMatch(normal.text,/Alpha|Chiêu mới|New 4.0 moves/);
  assert.equal(await page.locator('#pkmbx-profile [data-box-tab="rank"],#pkmbx-rank-direct,[data-v4-moves]').count(),0);
  assert.equal(await page.locator('#pkmbx-profile #pkmbx-rank-shortcut').count(),1);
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
  // New page keeps the read-only PokéBox guard intact. Inspect a real player
  // before and after the native Explore hook, without fabricating its stats.
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>G.DB?.save&&G.PKMSVVV4PrestigeStore&&G.Game.state==='ui');
  await page.evaluate(()=>{
   const raw=JSON.parse(JSON.stringify(G.DB.save));
   Object.assign(raw,{starter:25,partner:25,partnerShiny:false,owned:{25:{at:1}},pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true});
   const s=G.PKMSVVBox.migrate(raw).save;
   Object.defineProperty(G.DB,'save',{value:s,writable:true,configurable:true});
   const it=G.PKMSVVBoxHub.active(s);it.rank=5;
   if(!G.PKMSVVBoxHub.valid(s))throw Error('Invalid rank fixture');
   s.pkmsvvV4Prestige={[it.id]:{...G.PKMSVVPrestigeV4.create(it.id),level:100}};
   const api=G.PKMSVVV4PrestigeStore;
   const read=p=>[p.maxHp,p.hp,p.atkFor(G.Moves.instance('tackle',1))];
   G.PKMSVVV4PrestigeStore={...api,beginExplore(save,p){
    window.initialStats=read(p);api.beginExplore(save,p);window.boostedStats=read(p);
   }};
   G.Flow.goMenu();
   if(!G.PKMSVVQuickRegion.choose(0))throw Error('Explore rejected');
  });
  await page.locator('.pkmsvv-berry-clock').locator('..').locator('[data-back]').click();
  await page.waitForFunction(()=>G.Game.state==='playing');
  const [initial,boosted,hp]=await page.evaluate(()=>[window.initialStats,window.boostedStats,G.Game.player.maxHp]);
  assert.equal(boosted[0],Math.round(initial[0]*1.5));assert.equal(hp,boosted[0]);
  assert.ok(initial[2]>0&&Math.abs(boosted[2]/initial[2]-1.5)<.0001);
  assert.deepEqual(errors,[]);console.log('V4_EXPLORE_STATS_PASS',initial,boosted);
  await context.close();
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
