'use strict';
// Synthetic reproduction of the reported three regional-only captures.
// No user profile, receipts, currency history or full save is copied to GitHub.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{localStorage.setItem('ps.lang','vi');window.__pkmsvvPippiGuideQABypass=true;});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVBoxHubUI&&!!G.PKMSVVRegionalSelectionQA&&!!G.PKMSVVMenuCleanQA,null,{timeout:45000});
  const forms=await page.evaluate(()=>{
   const s=G.DB.save;
   Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true,pkmsvvChapter7Seen:true});
   s.owned={25:{at:1},30:{at:2},150:{at:3}};s.shiny={};s.pkmsvvExploreSeals={Kanto:true};
   delete s.pkmsvvBoxSchema;delete s.pkmsvvBox;delete s.pkmsvvSelectedInstanceId;delete s.pkmsvvTeam6;
   s.pkmsvvLegacyReady6=['b1-25-n','b1-30-n','b1-150-n'];G.PKMSVVBox.persistMigration();
   const ids=[510052,500079,500263];
   const forms=ids.map(id=>G.PKMSVV_REGIONAL_FORMS_QA.forms.find(f=>f.id===id));
   if(forms.some(f=>!f))throw Error('Missing reported forms');
   forms.forEach((f,j)=>G.PKMSVVRegionalOwnershipQA.persistFixture({receipt:'regional:existing-form-qa:'+(j+1),baseDex:f.baseDex,formId:f.id,shiny:false}));
   G.DB.commit(true);G.Flow.goMenu();G.PKMSVVBoxHubUI.openBox();
   return forms.map(f=>({baseDex:f.baseDex,formId:f.id,shiny:false}));
  });
  const select=async(i,add=true)=>{
   await page.locator('#pkmbx-grid [data-regional-base="'+i.baseDex+'"]').click();
   const card=page.locator('[data-regional-owned-form="'+i.formId+'"]');
   await card.locator('[data-regional-play="normal"]').click();
   assert.equal(await card.locator('[data-regional-play="normal"]').getAttribute('aria-pressed'),'true');
   assert.deepEqual(await page.evaluate(()=>G.PKMSVVRegionalSelectionQA.current()),i);
   assert.equal(await page.locator('#menu-partner').getAttribute('data-pkmsvv-portrait-key'),i.formId+':false');
   if(add){await card.locator('[data-regional-team="normal"]').click();assert.equal(await card.locator('[data-regional-team="normal"]').getAttribute('aria-pressed'),'true');}
  };
  for(const i of forms)await select(i);
  assert.equal(await page.locator('#pkmbx-team-count').innerText(),'6/6');
  assert.equal(await page.locator('#pkmbx-six [data-regional-team-slot]').count(),3);
  assert.equal(await page.locator('[data-regional-owned-form="'+forms[2].formId+'"] [data-regional-team="normal"]').isEnabled(),true);
  const team=await page.evaluate(()=>({regional:G.PKMSVVRegionalSelectionQA.team(),arena:G.PKMSVVBoxHub.arenaReady(),owned:Object.keys(G.DB.save.owned).sort(),box:G.DB.save.pkmsvvBox.map(x=>x.dex)}));
  assert.deepEqual(team.regional,forms);assert.deepEqual(team.owned,['150','25','30']);
  assert.equal(team.arena.length,3);assert.ok(team.arena.every(x=>[25,30,150].includes(x.dex)));
  assert.ok(team.box.every(d=>[25,30,150].includes(d)));
  // Direct click on the existing six-slot team equips the exact form.
  await page.locator('#pkmbx-six [data-regional-team-slot="'+forms[0].formId+':0"]').click();
  assert.deepEqual(await page.evaluate(()=>G.PKMSVVRegionalSelectionQA.current()),forms[0]);
  await page.evaluate(()=>G.PKMSVVBoxHubUI.closeBox());
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVRegionalSelectionQA&&!!G.PKMSVVMenuCleanQA,null,{timeout:45000});
  assert.deepEqual(await page.evaluate(()=>G.PKMSVVRegionalSelectionQA.team()),forms);
  assert.deepEqual(await page.evaluate(()=>G.PKMSVVRegionalSelectionQA.current()),forms[0]);
  await page.evaluate(()=>{
   G.Flow.goMenu();
   if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot enter Explore');
   window.__regionalExistingKeep=setInterval(()=>{
    [...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();
    if(G.Game.player)G.Game.player.invuln=2000;
   },100);
  });
  await page.waitForFunction(()=>G.Game.state==='playing',null,{timeout:28000});
  const actual=await page.evaluate(()=>{
   clearInterval(window.__regionalExistingKeep);
   const p=G.Game.player,s=G.DB.save;
   return {dex:p.dex,anim:p.anim.dex,identity:p.regionalIdentity,shiny:p.shiny,partner:s.partner,owned:Object.keys(s.owned).sort()};
  });
  assert.equal(actual.dex,forms[0].formId);assert.equal(actual.anim,actual.dex);assert.deepEqual(actual.identity,forms[0]);assert.equal(actual.shiny,false);
  assert.equal(actual.partner,25);assert.deepEqual(actual.owned,['150','25','30']);assert.deepEqual(errors,[]);
  const report={forms,teamSlots:6,regionalSlots:3,arenaNationalOnly:true,reload:true,actual};
  fs.mkdirSync('dist/release-30-qa',{recursive:true});fs.writeFileSync('dist/release-30-qa/regional-existing-save.json',JSON.stringify(report,null,2));
  console.log('REGIONAL_EXISTING_SAVE_PASS='+JSON.stringify(report));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
