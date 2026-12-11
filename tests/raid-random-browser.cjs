'use strict';
// Disposable native random Raid, two actual browser clients, common Co-op menu.
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0,raidPilot:true,raidAuto:true});
 let browser;const errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const pages=[];
  for(const host of [true,false]){
   const ctx=await browser.newContext({viewport:{width:1280,height:800}}),p=await ctx.newPage();pages.push(p);
   p.on('pageerror',e=>errors.push(String(e)));
   await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
   await p.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVRaidLanQA,null,{timeout:45000});
   await p.evaluate(host=>{
    const s=G.DB.save,R=G.PKMSVVLegendaryRaidRewardsQA;
    Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true,pkmsvvChapter10Seen:true,pkmsvvRayquazaDefeated:true});
    s.owned={...s.owned,25:{at:1},...(host?Object.fromEntries(R.DEXES.map(d=>[d,{at:1}])):{})};s.shiny={};delete s[R.KEY];delete s[R.EXPANSION_KEY];
    s.pkmsvvDefeatedDex={...s.pkmsvvDefeatedDex,19:true};
    s.pkmsvvIncubator={level:3,serial:2,active:'egg-1',extra:['egg-2'],eggs:{'egg-1':{dex:19,kills:100,region:0,from:'region-boss'},'egg-2':{dex:175,kills:200,goal:1000,region:9,from:'mission-baby'}},hatched:{}};
    if(host){const ledger={};for(const [i,dex] of R.DEXES.entries())ledger[dex]={normal:null,hunts:Array.from({length:14},(_,j)=>({id:(1+i*14+j).toString(16).padStart(32,'0'),won:false}))};R.writeLedger(s,ledger);}
    G.DB.commit(true);G.Flow.goMenu();
   },host);
   await p.waitForFunction(()=>G.Game.state==='ui'&&G.DB.save?.pkmsvvPippi?.refundReviveV1===true);
   await p.locator('#scr-menu [data-go="multiplayer"]:visible,#scr-menu [data-go="online"]:visible,#pkmsvv-coop-lan-entry:visible,#pkmsvv-full-lan-entry:visible').first().click();
   await p.locator('[data-raid-coop-entry]').click();
   assert.equal(await p.locator('[data-raid-coop-entry]').getAttribute('aria-pressed'),'true');
  }
  const [host,guest]=pages,ctl=(p,id)=>p.locator('[data-raid-lobby-control="'+id+'"]');
  await host.locator('[data-role="host"]').click();await ctl(host,'share').waitFor();
  assert.equal(await host.evaluate(()=>G.PKMSVVRaidLanQA.lobby().raid),null);
  const code=await ctl(host,'share').inputValue();
  await guest.locator('[data-role="join"]').click();
  await ctl(guest,'code').waitFor();await ctl(guest,'code').fill(code);await ctl(guest,'join').click();await ctl(guest,'pick').waitFor();
  for(const p of pages){assert.equal(await p.locator('[data-raid-dex],[data-raid-variant],[data-raid-practice],[data-raid-rewarded]').count(),0);assert.equal(await p.evaluate(()=>G.PKMSVVRaidLanQA.lobby().raid),null);}
  assert.equal(await ctl(host,'start').isDisabled(),true);
  for(const p of pages)await ctl(p,'ready').click();
  await ctl(host,'start').click();
  await Promise.all(pages.map(p=>p.waitForFunction(()=>G.Game.state==='playing'&&G.PKMSVVRaidLanQA.status().seq>0,null,{timeout:30000})));
  const seen=await Promise.all(pages.map(p=>p.evaluate(()=>{const s=G.PKMSVVLegendaryRaidCombatQA.status(),e=G.EnemyMgr.get(s.bossId);return {dex:s.dex,variant:s.variant,random:s.random,shiny:e.shiny,actor:e.dex};})));
  assert.deepEqual(seen[0],seen[1]);assert.equal(seen[0].variant,'shiny');assert.equal(seen[0].shiny,true);assert.equal(seen[0].random,true);
  const dex=seen[0].dex;
  // Drive actual phase/death handlers, not reward functions or direct save grants.
  await host.evaluate(()=>{const p=G.Game.player;p.maxHp=100000;p.hp=p.maxHp;p.invuln=2000;p.moves=[];p.slots=[];for(const a of G.PKMSVVRaidPartyQA.actors()){a.maxHp=100000;a.hp=a.maxHp;a.invuln=2000;}});
  for(let i=0;i<3;i++){
   await host.evaluate(()=>{const s=G.PKMSVVLegendaryRaidCombatQA.status();G.EnemyMgr.get(s.bossId).hurt(999999);});
   if(i<2)await host.waitForFunction(()=>G.PKMSVVLegendaryRaidCombatQA.status()?.lock===0,null,{timeout:15000});
  }
  await Promise.all(pages.map(p=>p.waitForFunction(()=>{const r=G.PKMSVVLegendaryRaidCombatQA.result();return r?.reason==='win'&&!r.awaitingAward&&!r.rewardPending&&r.reward?.ok===true;},null,{timeout:25000})));
  const awards=await Promise.all(pages.map(p=>p.evaluate(d=>{const R=G.PKMSVVLegendaryRaidRewardsQA,s=G.DB.save,r=G.PKMSVVLegendaryRaidCombatQA.result();return {award:r.reward.award,owned:!!s.owned[d],shiny:!!s.shiny[d],clears:R.progress(s,d).clears,eggProgress:r.reward.eggProgress,kills:Object.values(s.pkmsvvIncubator.eggs).map(e=>e.kills)};},dex)));
  assert.equal(awards[0].shiny,true);assert.equal(awards[0].award.shiny,true);assert.equal(awards[0].clears,15);
  assert.equal(awards[1].owned,true);assert.equal(awards[1].shiny,true);assert.equal(awards[1].award.shiny,true);assert.equal(await guest.evaluate(d=>G.DB.save.pkmsvvBox.filter(x=>x.dex===d&&!x.shiny).length,dex),0);
  for(const award of awards){assert.equal(award.eggProgress,2);assert.deepEqual(award.kills,[101,201]);}
  for(const p of pages){assert.equal(await p.locator('[data-raid-dex],[data-raid-variant],.pkmsvv-raid-qa-note').count(),0);await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>!!G.DB?.save,null,{timeout:40000});assert.deepEqual(await p.evaluate(()=>Object.values(G.DB.save.pkmsvvIncubator.eggs).map(e=>e.kills)),[101,201]);}
  assert.deepEqual(errors,[]);
  console.log('RANDOM_RAID_NATIVE_PASS='+JSON.stringify({seen,awards,shared:true,random:true,shinyFirstAllowed:true,noSecondRoll:true}));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
