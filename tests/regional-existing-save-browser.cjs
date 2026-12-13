'use strict';
// Synthetic reproduction of the reported three regional-only captures.
// No user profile, receipts, currency history or full save is copied to GitHub.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const remote=process.env.PKMSVV_REGIONAL_REMOTE_URL||'';
 if(remote&&remote!=='https://beta.pkmsvv-web.pages.dev')throw Error('Unexpected regional test origin');
 const server=remote?null:await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{localStorage.setItem('ps.lang','vi');window.__pkmsvvPippiGuideQABypass=true;});
  await page.goto((remote||'http://127.0.0.1:'+server.port)+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVBoxHubUI&&!!G.PKMSVVRegionalSelectionQA&&!!G.PKMSVVMenuCleanQA,null,{timeout:45000});
  const forms=await page.evaluate(()=>{
   const s=G.DB.save;
   Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true,pkmsvvChapter7Seen:true});
   s.owned={25:{at:1},30:{at:2},150:{at:3},19:{at:4}};s.shiny={};s.pkmsvvExploreSeals={Kanto:true};
   delete s.pkmsvvBoxSchema;delete s.pkmsvvBox;delete s.pkmsvvSelectedInstanceId;delete s.pkmsvvTeam6;
   s.pkmsvvLegacyReady6=['b1-25-n','b1-30-n','b1-150-n'];G.PKMSVVBox.persistMigration();
   const ids=[510052,500079,500263];
   const forms=ids.map(id=>G.PKMSVV_REGIONAL_FORMS_QA.forms.find(f=>f.id===id));
   if(forms.some(f=>!f))throw Error('Missing reported forms');
   forms.forEach((f,j)=>G.PKMSVVRegionalOwnershipQA.persistFixture({receipt:'regional:existing-form-qa:'+(j+1),baseDex:f.baseDex,formId:f.id,shiny:false}));
   const rattata=G.PKMSVV_REGIONAL_FORMS_QA.forms.find(f=>f.slug==='rattata-alola');
   for(const [j,shiny] of [[4,false],[5,true]])G.PKMSVVRegionalOwnershipQA.persistFixture({receipt:'regional:existing-form-qa:'+j,baseDex:rattata.baseDex,formId:rattata.id,shiny});
   G.DB.commit(true);G.Flow.goMenu();G.PKMSVVBoxHubUI.openBox();
   return forms.map(f=>({baseDex:f.baseDex,formId:f.id,shiny:false}));
  });
  assert.doesNotMatch(await page.locator('#pkmsvv-pokebox-overlay').innerText(),/Hình thái vùng trong đội: chọn nhanh|Regional team slots: quick selection/);
  const back=async()=>{if(await page.evaluate(()=>G.PKMSVVBoxHubUI.screen())==='detail')await page.locator('[data-pokemon-detail-back="box"]').click();};
  const select=async(i,add=true)=>{
   await back();await page.locator('#pkmbx-grid [data-regional-form-id="'+i.formId+'"]').click();
   const profile=page.locator('#pkmbx-profile[data-regional-profile="'+i.formId+'"]');
   await profile.waitFor({state:'visible'});
   const expected=await page.evaluate(id=>{const f=G.PKMSVV_REGIONAL_FORMS_QA.forms.find(f=>f.id===id);return {name:G.PKMSVVRegionalActorsQA.name(f),hp:String(f.mon.hp),damage:String(f.mon.atk),speed:String(f.mon.spd),starter:G.Moves.startFor(f.mon),ability:G.PKMSVVRegionalActorsQA.defaultAbility(f),sourceAbility:f.abilities[0]};},i.formId);
   for(const stat of ['hp','damage','speed'])assert.equal(await profile.locator('[data-stat="'+stat+'"]').getAttribute('data-value'),expected[stat]);
   assert.ok((await profile.locator('.pkmbx-hero-title').innerText()).includes(expected.name));
   assert.equal(await profile.locator('[data-regional-starter]').getAttribute('data-regional-starter'),expected.starter);
   assert.equal(await profile.locator('[data-regional-ability]').getAttribute('data-regional-ability'),expected.ability);
   assert.equal(expected.sourceAbility,i.baseDex===79?'gluttony':'pickup');
   assert.equal(await profile.locator('[data-regional-national-link]').count(),1);
   const card=page.locator('[data-regional-owned-form="'+i.formId+'"]');
   await card.locator('[data-regional-play="normal"]').click();
   assert.equal(await card.locator('[data-regional-play="normal"]').getAttribute('aria-pressed'),'true');
   assert.deepEqual(await page.evaluate(()=>G.PKMSVVRegionalSelectionQA.current()),i);
   assert.equal(await page.locator('#menu-partner').getAttribute('data-pkmsvv-portrait-key'),i.formId+':false');
   if(add){await card.locator('[data-regional-team="normal"]').click();assert.equal(await card.locator('[data-regional-team="normal"]').getAttribute('aria-pressed'),'true');}
  };
  // A national entry and its regional form are separate cards; related links
  // and palette previews must not equip either Pokémon or mutate ownership.
  const ledgerBefore=await page.evaluate(()=>JSON.stringify(G.DB.save[G.PKMSVVRegionalOwnershipQA.FIELD]));
  const rattata=page.locator('#pkmbx-grid [data-dex="19"]'),alolanRattata=page.locator('#pkmbx-grid [data-regional-form-id="500019"]');
  assert.equal(await rattata.count(),1);assert.equal(await alolanRattata.count(),1);
  await rattata.click();await page.locator('#pkmbx-profile [data-regional-link="500019"]').click();
  assert.equal(await page.locator('#pkmbx-profile').getAttribute('data-regional-profile'),'500019');
  await page.locator('[data-regional-variant-view="shiny"]').click();
  assert.equal(await page.locator('#pkmbx-profile [data-regional-play="shiny"]').count(),1);
  assert.equal(await page.evaluate(()=>G.PKMSVVRegionalSelectionQA.current()),null);
  await page.locator('[data-regional-national-link="19"]').click();
  assert.equal(await page.locator('#pkmbx-profile').getAttribute('data-regional-profile'),null);
  assert.equal(await page.evaluate(()=>JSON.stringify(G.DB.save[G.PKMSVVRegionalOwnershipQA.FIELD])),ledgerBefore);
  for(const i of forms)await select(i);
  const alola=await page.evaluate(()=>{const f=G.PKMSVV_REGIONAL_FORMS_QA.forms.find(f=>f.slug==='meowth-alola');G.PKMSVVRegionalOwnershipQA.persistFixture({receipt:'regional:existing-form-qa:6',baseDex:f.baseDex,formId:f.id,shiny:false});G.PKMSVVBoxHubUI.renderBox();return f.id;});
  assert.equal(await page.locator('#pkmbx-grid [data-regional-base="52"]').count(),2);
  await back();await page.locator('#pkmbx-grid [data-regional-form-id="'+forms[0].formId+'"]').click();
  await page.locator('#pkmbx-profile [data-regional-link="'+alola+'"]').click();
  assert.equal(await page.locator('#pkmbx-profile').getAttribute('data-regional-profile'),String(alola));
  await page.locator('#pkmbx-profile [data-regional-link="'+forms[0].formId+'"]').click();
  assert.equal(await page.locator('#pkmbx-profile').getAttribute('data-regional-profile'),String(forms[0].formId));
  await back();await page.locator('#pkmbx-grid [data-regional-form-id="'+forms[2].formId+'"]').click();
  await back();
  assert.equal(await page.locator('#pkmbx-team-count').innerText(),'6/6');
  assert.equal(await page.locator('#pkmbx-six [data-regional-team-slot]').count(),3);
  assert.equal(await page.locator('[data-regional-owned-form="'+forms[2].formId+'"] [data-regional-team="normal"]').isEnabled(),true);
  const team=await page.evaluate(()=>({regional:G.PKMSVVRegionalSelectionQA.team(),arena:G.PKMSVVBoxHub.arenaReady(),owned:Object.keys(G.DB.save.owned).sort(),box:G.DB.save.pkmsvvBox.map(x=>x.dex)}));
  assert.deepEqual(team.regional,forms);assert.deepEqual(team.owned,['150','19','25','30']);
  assert.equal(team.arena.length,3);assert.ok(team.arena.every(x=>[25,30,150].includes(x.dex)));
  assert.ok(team.box.every(d=>[19,25,30,150].includes(d)));
  // Team slot now opens the exact form's full profile, not an implicit equip.
  const previous=await page.evaluate(()=>G.PKMSVVRegionalSelectionQA.current());
  await page.locator('#pkmbx-six [data-regional-team-slot="'+forms[0].formId+':0"]').click();
  assert.deepEqual(await page.evaluate(()=>G.PKMSVVRegionalSelectionQA.current()),previous);
  await page.locator('#pkmbx-profile[data-regional-profile="'+forms[0].formId+'"] [data-regional-play="normal"]').click();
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
   const f=G.PKMSVV_REGIONAL_FORMS_QA.forms.find(f=>f.id===p.dex);
   return {dex:p.dex,anim:p.anim.dex,identity:p.regionalIdentity,shiny:p.shiny,partner:s.partner,owned:Object.keys(s.owned).sort(),starter:p.moves[0]?.id,expectedStarter:G.Moves.startFor(f.mon),ability:p.abilId||'',expectedAbility:G.PKMSVVRegionalActorsQA.defaultAbility(f)};
  });
  assert.equal(actual.dex,forms[0].formId);assert.equal(actual.anim,actual.dex);assert.deepEqual(actual.identity,forms[0]);assert.equal(actual.shiny,false);
  assert.equal(actual.partner,25);assert.deepEqual(actual.owned,['150','19','25','30']);assert.equal(actual.starter,actual.expectedStarter);assert.equal(actual.ability,actual.expectedAbility);assert.deepEqual(errors,[]);
  const report={forms,teamSlots:6,regionalSlots:3,arenaNationalOnly:true,reload:true,actual};
  fs.mkdirSync('dist/release-30-qa',{recursive:true});fs.writeFileSync('dist/release-30-qa/regional-existing-save.json',JSON.stringify(report,null,2));
  console.log('REGIONAL_EXISTING_SAVE_PASS='+JSON.stringify(report));
 }finally{await browser?.close();await server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
