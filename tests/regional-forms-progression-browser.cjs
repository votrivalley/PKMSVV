'use strict';
// Actual native evolution dialog, shard consumption, native HP/skill/identity
// transition and native result save. Wait real game time, no public test clock.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 const out=path.resolve('dist/roster59-qa');fs.mkdirSync(out,{recursive:true});
 let browser;const errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:844,height:390}});page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;window.WebSocket=function(){throw Error('No online service');};});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVRegionalProgressionQA&&!!G.PKMSVVRegionalSelectionQA,null,{timeout:45000});
  await page.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter7Seen:true});
   s.owned={...s.owned,25:{at:1}};s.pkmsvvExploreSeals={...s.pkmsvvExploreSeals,Alola:true};
   G.PKMSVVRegionalOwnershipQA.persistFixture({receipt:'regional:evolution-qa:1',baseDex:37,formId:500037,shiny:true});
   G.Flow.goMenu();G.PKMSVVRegionalSelectionQA.select({baseDex:37,formId:500037,shiny:true});
   if(!G.PKMSVVQuickRegion.choose(6))throw Error('Cannot enter Alola');
   window.__regionalProgressKeep=setInterval(()=>{
    [...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();
    if(G.Game.player){G.Game.player.invuln=2000;G.EnemyMgr.clear();G.Pickups.clear();}
   },100);
  });
  await page.waitForFunction(()=>G.Game.state==='playing',null,{timeout:28000});
  const before=await page.evaluate(()=>{
   const p=G.Game.player,s=G.DB.save,api=G.PKMSVVRegionalProgressionQA,evo=G.PKMSVVEvo;
   if(p.dex!==500037||!p.shiny||!api.context(p))throw Error('Wrong native regional actor');
   const r=api.routes(p)[0];if(!r||evo.eligible(p,0,r))throw Error('Item evolution before shard');
   p.hp=p.maxHp*.6;p.pkmEvoShards=1;
   if(!evo.eligible(p,0,r))throw Error('Valid ice-stone evolution not available');
   return {moves:p.moves.map(m=>({id:m.id,lvl:m.lvl})),fraction:p.hp/p.maxHp,level:p.level,partner:s.partner,national:JSON.stringify(s.pkmsvvMastery||{}),owned:JSON.stringify(s.pkmsvvRegionalOwnershipQA)};
  });
  await page.locator('.pkmsvv-evo:not(.pkmsvv-evo-skill) .pkmsvv-evo-option').click({timeout:15000});
  await page.locator('.pkmsvv-evo-skill .pkmsvv-evo-skip').click({timeout:15000}).catch(async()=>{if(await page.locator('.pkmsvv-evo-skill').count())throw Error('Cannot close skill swap');});
  await page.waitForFunction(()=>G.Game.state==='playing'&&G.Game.player.dex===500038,null,{timeout:15000});
  const evolved=await page.evaluate(before=>{
   const p=G.Game.player,s=G.DB.save,ok=(x,m)=>{if(!x)throw Error(m);};
   ok(p.dex===500038&&p.mon.dex===500038&&p.anim.dex===500038&&p.shiny&&p.anim.shiny&&p.regionalIdentity?.baseDex===38&&p.regionalIdentity?.formId===500038,'Wrong evolved form or Shiny');
   ok(p.pkmEvoShards===0&&p.level===before.level&&JSON.stringify(p.moves.map(m=>({id:m.id,lvl:m.lvl})))===JSON.stringify(before.moves),'Shard, level or moves changed');
   ok(Math.abs(p.hp/p.maxHp-before.fraction)<.03,'HP ratio changed');
   ok(s.partner===before.partner&&JSON.stringify(s.pkmsvvRegionalOwnershipQA)===before.owned&&!s.owned?.[38]&&!s.owned?.[500038],'Unapproved permanent unlock');
   return {formId:p.dex,shiny:p.shiny,shards:p.pkmEvoShards,level:p.level,moves:p.moves.map(m=>m.id),hpFraction:p.hp/p.maxHp};
  },before);
  // Wait for real engine clock. Keep fixture enemies/pickups out to avoid
  // random level-up overlays or unrelated encounter grants.
  await page.waitForFunction(()=>G.Game.state==='playing'&&G.Game.st.time>=61,null,{timeout:100000});
  const result=await page.evaluate(before=>{
   clearInterval(window.__regionalProgressKeep);
   const p=G.Game.player,s=G.DB.save,api=G.PKMSVVRegionalProgressionQA;
   const time=G.Game.st.time;G.Game.quit();
   const r=api.summary(s,500037),other=api.summary(s,500038);
   const keys=['owned','shiny','pused','pupg','pban','pbind','pkmStamps','pkmsvvMastery','pkmsvvDefeatedDex'];
   if(G.Game.state!=='over'||r.points<1||other.points!==0||s.partner!==before.partner||JSON.stringify(s.pkmsvvMastery||{})!==before.national||
    keys.some(k=>Object.hasOwn(s[k]||{},500037)||Object.hasOwn(s[k]||{},500038)))throw Error('Regional settlement mismatch '+JSON.stringify({r,other,time,state:G.Game.state}));
   if(api.settle(s,p,time,false)!==null)throw Error('Duplicate settlement');
   return {time,starter:500037,final:500038,points:r.points,noLeak:true,duplicateRejected:true,partner:s.partner};
  },before);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVRegionalProgressionQA,null,{timeout:45000});
  assert.equal(await page.evaluate(()=>G.PKMSVVRegionalProgressionQA.summary(G.DB.save,500037).points),result.points);
  assert.deepEqual(errors,[]);
  const report={evolved,...result,reload:true,ui:true};fs.writeFileSync(path.join(out,'regional-progression-native.json'),JSON.stringify(report,null,2));console.log('REGIONAL_PROGRESSION_NATIVE_QA_PASS='+JSON.stringify(report));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
