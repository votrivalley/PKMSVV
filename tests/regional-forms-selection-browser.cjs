'use strict';
// Real UI selection, deferred native start, active player stats and combat,
// actual result settlement, and unchanged normal partner on reload.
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
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVRegionalSelectionQA&&!!G.PKMSVVBoxHubUI,null,{timeout:45000});
  const before=await page.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter7Seen:true});
   s.owned={...s.owned,25:{at:1}};s.pkmsvvExploreSeals={...s.pkmsvvExploreSeals,Alola:true};
   const f=G.PKMSVV_REGIONAL_FORMS_QA.forms.find(x=>x.slug==='rattata-alola');
   const a=G.PKMSVVRegionalOwnershipQA;
   a.persistFixture({receipt:'regional:playable-qa:1',baseDex:f.baseDex,formId:f.id,shiny:false});
   a.persistFixture({receipt:'regional:playable-qa:2',baseDex:f.baseDex,formId:f.id,shiny:true});
   G.Flow.goMenu();G.PKMSVVBoxHubUI.openBox();return {formId:f.id,baseDex:f.baseDex,partner:s.partner,partnerShiny:s.partnerShiny,save:JSON.stringify(s)};
  });
  assert.equal(await page.locator('#pkmbx-regional-collection').isVisible(),false);
  if(!await page.locator('#pkmbx-regional-extra').isVisible()){
    // Desktop exposes filters directly; only compact layouts require expansion.
    await page.locator('#pkmbx-box-filter-toggle').click();
   }
   await page.locator('#pkmbx-regional-extra').waitFor({state:'visible'});
  await page.locator('#pkmbx-regional-extra').click();
  const card=page.locator('[data-regional-extra-dialog] [data-regional-owned-form="'+before.formId+'"]');
  await card.locator('[data-regional-play="shiny"]').click();
  assert.equal(await card.locator('[data-regional-play="shiny"]').getAttribute('aria-pressed'),'true');
  // Menu/Pippi/ledger initialization may legitimately commit asynchronously.
  // Test exact session-only selection atomically in one browser task and
  // independently verify the real DOM click retained the canonical identity.
  assert.deepEqual(await page.evaluate(()=>{
   const api=G.PKMSVVRegionalSelectionQA,s=G.DB.save,i=api.current();
   const before=JSON.stringify(s);api.select(i);
   return {unchanged:JSON.stringify(s)===before,partner:s.partner,shiny:s.partnerShiny};
  }),{unchanged:true,partner:before.partner,shiny:before.partnerShiny});
  await page.locator('[data-regional-cancel]').click();
  assert.equal(await page.evaluate(()=>G.PKMSVVRegionalSelectionQA.current()),null);
  await page.setViewportSize({width:844,height:390});
  await card.locator('[data-regional-play="shiny"]').scrollIntoViewIfNeeded();
  await card.locator('[data-regional-play="shiny"]').click();
  assert.equal(await page.evaluate(()=>G.PKMSVVRegionalSelectionQA.current().shiny),true);
  await page.evaluate(()=>{
   G.PKMSVVBoxHubUI.closeBox();
   if(!G.PKMSVVQuickRegion.choose(6))throw Error('Cannot enter Explore');
   window.__regionalKeep=setInterval(()=>{
    [...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();
    if(G.Game.player)G.Game.player.invuln=2000;
   },100);
  });
  await page.waitForFunction(()=>G.Game.state==='playing',null,{timeout:28000});
  const result=await page.evaluate(({formId,baseDex,partner,partnerShiny})=>{
   clearInterval(window.__regionalKeep);
   const p=G.Game.player,s=G.DB.save,ok=(v,m)=>{if(!v)throw Error(m);};
   const f=G.PKMSVVRegionalActorsQA.resolve({baseDex,formId,shiny:true});
   ok(p.dex===formId&&p.anim.dex===formId&&p.shiny===true&&p.anim.shiny===true&&p.regionalIdentity?.baseDex===baseDex,'Wrong real native player '+p.dex);
   ok(p.baseAtk===f.mon.atk&&p.baseSpd===f.mon.spd&&JSON.stringify(p.mon.types)===JSON.stringify(f.mon.types),'Wrong real form stats');
   ok(p.moves[0]?.id===G.Moves.startFor(p.mon),'Wrong regional starter');
   ok(G.PKMSVVRegionalSelectionQA.current()===null&&s.partner===partner&&s.partnerShiny===partnerShiny,'Selection persisted or replaced partner');
   ok(!G.PKMSVVSpecialPowerQA?.canActivate?.(p),'Unapproved special power active');
   // Reuse the actual native combat path, not a fake HP update.
   G.EnemyMgr.clear();G.Projectiles.clear();G.Combat.clearFields();G.Hazards.clear();
   let spot;
   for(let y=-600;y<600&&!spot;y+=48)for(let x=-600;x<600&&!spot;x+=48)
    if(G.World.isFree(x,y,120)&&G.World.isFree(x+24,y,40)&&G.World.propsInCircle(x,y,100).length===0){spot={x,y};break;}
   ok(spot,'No native combat fixture');p.x=spot.x;p.y=spot.y;p.aim=0;p.critChance=0;
   const e=G.PKMSVVRegionalEncountersQA.spawn({baseDex,formId,shiny:false},p.x+24,p.y);
   const move=['tackle','vine-whip','shadow-claw'].find(id=>G.Moves.BY_ID[id]?.kind==='melee'&&G.Types.mult(G.Moves.BY_ID[id].type,e.types)>0);
   ok(move,'Missing native QA melee');const m=G.Moves.instance(move,1);p.moves=[m];p.slots=[[m]];p.active=0;p.target=e;
   G.EnemyMgr.rebuildGrid();const hp=e.hp;G.Combat.tick(.05,p,G.Game.st.time);
   ok(e.hp<hp&&m.dealt>0,'Regional player did not inflict native damage');
   const forbidden=['owned','shiny','pused','pupg','pban','pbind','pkmStamps','pkmsvvMastery','pkmsvvDefeatedDex'];
   const noLeak=()=>forbidden.every(k=>!Object.hasOwn(s[k]||{},formId));
   ok(noLeak(),'Regional visual key leaked before settlement');
   G.Game.quit();
   ok(G.Game.state==='over'&&noLeak()&&s.partner===partner,'Result settlement leaked regional id or changed partner');
   return {formId,baseDex,shiny:true,starter:G.Moves.startFor(f.mon),damage:hp-e.hp,normalPartner:partner,selectionConsumed:true,noLeak:true,result:true};
  },before);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVRegionalSelectionQA,null,{timeout:45000});
  const after=await page.evaluate(()=>({partner:G.DB.save.partner,shiny:G.DB.save.partnerShiny,selected:G.PKMSVVRegionalSelectionQA.current()}));
  assert.deepEqual(after,{partner:before.partner,shiny:before.partnerShiny,selected:null});assert.deepEqual(errors,[]);
  result.reload=true;fs.writeFileSync(path.join(out,'regional-selection-native-report.json'),JSON.stringify(result,null,2));
  console.log('REGIONAL_SELECTION_NATIVE_QA_PASS='+JSON.stringify(result));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
