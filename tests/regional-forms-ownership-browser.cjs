'use strict';
// QA capture receipts only; actual native local save, merge and reload.
// Does NOT prove that a real Explore encounter can be captured or selected.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 const out=path.resolve('dist/roster59-qa');fs.mkdirSync(out,{recursive:true});
 let browser;const errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}});page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;window.WebSocket=function(){throw Error('No online service');};});
  const url='http://127.0.0.1:'+server.port+'/game/';
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVRegionalOwnershipQA,null,{timeout:45000});
  const report=await page.evaluate(()=>{
   const api=G.PKMSVVRegionalOwnershipQA,s=G.DB.save,forms=G.PKMSVV_REGIONAL_FORMS_QA.forms;
   const clone=x=>JSON.parse(JSON.stringify(x)),ok=(x,msg)=>{if(!x)throw Error(msg);};
   const field=api.FIELD;
   // Persist a valid partner before exercising the actual post-reload menu.
   Object.assign(s,{partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter7Seen:true});
   s.owned={...s.owned,25:{at:1}};
   const protectedFields=['owned','shiny','partner','partnerShiny','pkmsvvBox','pkmsvvBoxSchema','pkmsvvSelectedInstanceId','pkmsvvTeam6','pkmsvvMastery','pkmsvvIncubator','coins','tickets','bag','pupg','pkmsvvDefeatedDex'];
   const protect=x=>JSON.stringify(protectedFields.map(k=>[k,x[k]]));
   const before=protect(s),old=clone(s);
   ok(!Object.hasOwn(s,field)&&G.DB.mode==='local','Expected clean QA local save');
   const f=slug=>forms.find(x=>x.slug===slug);
   const event=(slug,n,shiny=false)=>{const x=f(slug);return {receipt:'regional:native-qa:'+n,baseDex:x.baseDex,formId:x.id,shiny};};
   const e=event('meowth-alola',1),other=event('meowth-galar',2),variant=event('meowth-alola',3,true);
   const first=api.persistFixture(e);ok(first.unlocked&&first.changed,'First fixture receipt');
   const afterFirst=JSON.stringify(s);ok(api.persistFixture(e).replay&&JSON.stringify(s)===afterFirst,'Replay touched native save');
   const second=api.persistFixture(other),third=api.persistFixture(variant);ok(second.unlocked&&third.unlocked,'Separate form or Shiny lost');
   const failEvent=event('rattata-alola',4),beforeFailure=JSON.stringify(s),commit=G.DB.commit;
   try{
    G.DB.commit=()=>false;let failed=false;try{api.persistFixture(failEvent)}catch(_){failed=true}
    ok(failed&&JSON.stringify(s)===beforeFailure,'Failed save left ownership receipt');
   }finally{G.DB.commit=commit;}
   const owned=api.owned(s[field]);ok(owned.length===2&&owned.some(x=>x.formId===e.formId&&x.normal&&x.shiny),'Wrong form grouping');
   ok(protect(s)===before,'Protected national ownership/progression changed');
   const a=clone(old),b=clone(old);
   a.updated=1;b.updated=2;
   a[field]=api.grant(undefined,e).ledger;b[field]=api.grant(undefined,other).ledger;
   const merged=G.DB.merge(a,b);
   ok(api.owned(merged[field]).length===2,'Native merge lost one form');
   const legacy=clone(old);legacy.updated=3;
   ok(api.owned(G.DB.merge(a,legacy)[field]).length===1,'Newer legacy snapshot lost form receipt');
   const conflict=clone(b);conflict[field]=api.grant(undefined,{...other,receipt:e.receipt}).ledger;
   let refused=false;try{G.DB.merge(a,conflict)}catch(err){refused=/conflicting capture receipt/.test(err.message);}
   ok(refused,'Native merge did not reject conflicting receipt');
   return {field,owned,receipts:s[field].entries.length,protected:before,replay:true,rollback:true,nativeMerge:true,legacyMerge:true,conflict:true};
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVRegionalOwnershipQA,null,{timeout:45000});
  const after=await page.evaluate(()=>{const a=G.PKMSVVRegionalOwnershipQA,s=G.DB.save;return {owned:a.owned(s[a.FIELD]),receipts:s[a.FIELD]?.entries.length};});
  assert.deepEqual(after.owned,report.owned);assert.equal(after.receipts,3);
  // Open the actual Box after reload. A distinct read-only collection must
  // not inflate ordinary species slots, duplicate counts or Ready6.
  await page.evaluate(()=>{G.MenuUI.open();G.PKMSVVBoxHubUI.openBox();});
  const collection=page.locator('#pkmbx-regional-collection');
  await collection.waitFor({state:'hidden',timeout:10000});
  assert.equal(await collection.locator('[data-regional-owned-form]').count(),0,'Pikachu must not display Meowth forms');
  assert.equal(await page.locator('#pkmbx-profile > #pkmbx-regional-collection').count(),1,'owned regional forms belong to the profile on the right');
  assert.equal(await page.evaluate(()=>{const h=document.querySelector('#pkmbx-profile .pkmbx-hub-hero'),r=document.querySelector('#pkmbx-regional-collection');return h?.nextElementSibling===r&&(!G.PKMSVVSpecialPowerQA||r.nextElementSibling?.matches('[data-box-power]'));}),true,'regional collection follows portrait and precedes power');
  assert.equal(await page.locator('.pkmbx-hub-left #pkmbx-regional-collection').count(),0,'regional collection cannot consume national-grid height');
  assert.equal(await page.locator('#pkmbx-regional-extra').isVisible(),false);
  const regional=page.locator('#pkmbx-grid [data-regional-base="52"]');
  assert.equal(await regional.count(),2,'independent owned form cards');
  assert.equal(await page.locator('#pkmbx-grid [data-dex="52"]').count(),0,'no phantom national ownership');
  const gen=page.locator('#pkmbx-box-gen');
  if(!await gen.isVisible())await page.locator('#pkmbx-box-filter-toggle').click();
  for(const n of ['7','8']){
   await gen.selectOption(n);
   assert.equal(await regional.count(),1,'owned regional form matches introduction Gen '+n);
   assert.equal(await page.locator('#pkmbx-grid [data-dex="25"]').count(),0);
  }
  await gen.selectOption('9');assert.equal(await regional.count(),0,'no wrong-generation forms');
  await gen.selectOption('0');
  const galar=after.owned.find(x=>!x.shiny),alola=after.owned.find(x=>x.shiny);
  const beforeUI=await page.evaluate(()=>JSON.stringify(G.DB.save));
  await page.locator('#pkmbx-grid [data-regional-form-id="'+alola.formId+'"]').click();
  const profile=page.locator('#pkmbx-profile');
  assert.equal(await profile.getAttribute('data-regional-profile'),String(alola.formId));
  assert.equal(await profile.locator('[data-regional-variant-view="shiny"]').isEnabled(),true);
  await profile.locator('[data-regional-variant-view="shiny"]').click();
  assert.equal(await profile.locator('[data-regional-play="shiny"]').count(),1);
  await page.setViewportSize({width:844,height:390});
  await profile.locator('[data-regional-link="'+galar.formId+'"]').click();
  assert.equal(await profile.getAttribute('data-regional-profile'),String(galar.formId));
  assert.equal(await profile.locator('[data-regional-variant-view="shiny"]').isDisabled(),true);
  assert.equal(await profile.locator('[data-regional-stats]').count(),1);
  assert.equal(await profile.locator('[data-regional-skills]').count(),1);
  assert.equal(await page.evaluate(()=>JSON.stringify(G.DB.save)),beforeUI);
  // Native grant of the original adds a third independent card, no alias.
  await page.evaluate(()=>{G.DB.grant(52,'qa');G.DB.commit(true);G.PKMSVVBoxHubUI.closeBox();G.PKMSVVBoxHubUI.openBox();});
  assert.equal(await page.locator('#pkmbx-grid [data-dex="52"]').count(),1);
  assert.equal(await regional.count(),2);
  await page.locator('#pkmbx-grid [data-dex="52"]').click();
  assert.equal(await collection.locator('[data-regional-link]').count(),2);
  await collection.locator('[data-regional-link="'+alola.formId+'"]').click();
  assert.equal(await profile.getAttribute('data-regional-profile'),String(alola.formId));
  await profile.locator('[data-regional-national-link="52"]').click();
  assert.equal(await profile.getAttribute('data-regional-profile'),null);
  await page.locator('#pkmbx-grid [data-dex="25"]').first().click();assert.equal(await collection.isVisible(),false);
  await page.locator('#pkmbx-grid [data-dex="52"]').first().click();assert.equal(await collection.isVisible(),true);
  // Reveal the already-discovered base for this UI fixture only. Never
  // implicitly mark a base species discovered merely from a regional receipt.
  await page.evaluate(()=>{G.DB.save.pkmsvvDefeatedDex={...G.DB.save.pkmsvvDefeatedDex,52:true};G.PKMSVVBoxHubUI.openDex();});
  const search=page.locator('#pkmbx-dex-search');await search.fill('Meowth');
  const form=page.locator('[data-regional-forms="52"]');
  await form.waitFor({state:'visible',timeout:10000});
  const stable=await page.evaluate(()=>JSON.stringify(G.DB.save));
  await form.locator('[data-regional-select]').selectOption(String(alola.formId));
  assert.equal(await form.locator('[data-regional-ownership]').getAttribute('data-regional-ownership'),'owned');
  await form.locator('[data-regional-variant="shiny"]').click();
  assert.equal(await form.locator('[data-regional-ownership]').getAttribute('data-regional-ownership'),'owned');
  await form.locator('[data-regional-select]').selectOption(String(galar.formId));
  assert.equal(await form.locator('[data-regional-ownership]').getAttribute('data-regional-ownership'),'owned');
  assert.equal(await form.locator('[data-regional-variant="shiny"]').isDisabled(),true);
  assert.equal(await page.evaluate(()=>JSON.stringify(G.DB.save)),stable);
  assert.deepEqual(errors,[]);
  const {protected:discard,...summary}=report;summary.reload=true;summary.protectedUnchanged=true;
  summary.boxUI={forms:2,normalShinyGrouped:true,mobile:true,readOnly:true};summary.dexUI={ownership:true,missingShinyLocked:true,readOnly:true};
  fs.writeFileSync(path.join(out,'regional-ownership-qa-report.json'),JSON.stringify(summary,null,2));
  console.log('REGIONAL_OWNERSHIP_NATIVE_QA_PASS='+JSON.stringify(summary));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
