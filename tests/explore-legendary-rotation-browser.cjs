'use strict';
// Disposable native build only. Advance the QA clock and choose a deterministic
// random draw; never grant the target's Dex entry or the final-clear receipt.
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const site=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');});
  const ready=()=>page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVQuickRegion&&!!G.PKMSVVDexDefeats,null,{timeout:45000});
  await page.goto('http://127.0.0.1:'+site.port+'/game/',{waitUntil:'domcontentloaded'});await ready();
  const pool=await page.evaluate(()=>{
   const s=G.DB.save,q=G.PKMSVVQuickRegion;
   Object.assign(s,{partner:25,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter6Seen:true,pkmsvvChapter7Seen:true,pkmsvvChapter8IntroSeen:true});
   s.owned={...s.owned,25:{at:1}};s.pkmsvvExploreSeals=Object.fromEntries(['Kanto','Johto','Hoenn','Sinnoh','Unova','Kalos'].map(x=>[x,true]));
   const legends=q.timedBossPool(6,5),epics=q.timedBossPool(6,4);
   if(!legends.includes(802)||!legends.includes(791)||!legends.includes(800)||!epics.length)throw Error('Actual Alola catalogue incomplete '+JSON.stringify({legends,epics}));
   // Seed only OTHER prior discoveries to make the target draw reproducible.
   s.pkmsvvDefeatedDex={25:true,...Object.fromEntries(legends.filter(id=>![791,800,802].includes(id)).map(id=>[id,true]))};
   if(s.pkmsvvExploreFinals?.Alola)throw Error('Fresh fixture already cleared Alola');
   if(G.PKMSVVDexDefeats.unlocked(s,802)||G.PKMSVVDexDefeats.canRecruit(s,802))throw Error('Marshadow must start locked');
   if(!G.DB.commit(true))throw Error('Fixture commit failed');
   return {legends,epics};
  });
  async function enter(){
   await page.evaluate(()=>{
    G.Flow.goMenu();
    if(!G.PKMSVVQuickRegion.choose(6))throw Error('Cannot enter unlocked Alola');
    window.__rotationKeep=setInterval(()=>{
     [...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();
     if(G.Game.player)G.Game.player.invuln=2000;
     if(G.UI.isOpen('scr-levelup'))G.RunUI.pick(0);
     if(G.UI.isOpen('scr-item'))(document.querySelector('#item-cards .pkmsvv-held-action.is-old')||document.querySelector('#item-cards .card'))?.click();
     if(G.UI.isOpen('scr-bond'))G.RunUI.pickBond(0);
     if(G.PKMSVVForgetSkill?.current?.())G.PKMSVVForgetSkill.selectSlot(0);
     document.querySelector('.pkmsvv-evo:not([hidden]) .pkmsvv-evo-skip')?.click();
    },100);
   });
   await page.waitForFunction(()=>G.Game.state==='playing'&&G.PKMSVVQuickRegion.selectedRegion===6,null,{timeout:30000});
  }
  async function checkpoint(legend){
   return page.evaluate(legend=>{
    const q=G.PKMSVVQuickRegion,s=G.DB.save,p=G.Game.player;
    p.invuln=2000;p.moves=[];p.slots=[];G.EnemyMgr.clear();G.Projectiles.clear();G.Hazards.clear();
    G.Game.debugTime(902);
    const old=Math.random,rolls=[legend?.2999:.30,.999999];
    Math.random=()=>rolls.length?rolls.shift():old();
    try{q.updateRegionBoss();}finally{Math.random=old;}
    const b=q.regionalBoss;
    if(!b||b.dead||!b.pkmsvvExploreBoss||b.anim?.dex!==b.dex||q.nationalGen(b.dex)!==7)throw Error('Invalid checkpoint actor '+JSON.stringify({dex:b?.dex,sprite:b?.anim?.dex}));
    const result={dex:b.dex,rarity:G.DEX_BY[b.dex].rarity,unlockedBefore:G.PKMSVVDexDefeats.unlocked(s,b.dex)};
    b.hurt(b.hp+(b.shield||0)+999999,'#fff',0,0,0);
    if(!b.dead||b.hp>0)throw Error('Checkpoint lethal hit failed');
    G.EnemyMgr.update(0,[p]);q.updateRegionBoss();
    return {...result,badge:s.pkmsvvExploreSeals?.Alola===true,finalCleared:q.finalCleared(6),unlocked:G.PKMSVVDexDefeats.unlocked(s,b.dex),recruit:G.PKMSVVDexDefeats.canRecruit(s,b.dex),pool:G.Gacha.pool(result.rarity,7).some(m=>m.dex===b.dex)};
   },legend);
  }
  async function final(expected){
   // A native item/level/bond choice can open between a waitForFunction
   // resolving and the next evaluate, so drive the clock and inspect
   // spawn readiness in the same callback. Never invent an actor or
   // bypass the region's pause, badge, Rift or Judgment guards.
   await page.waitForFunction(()=>{
    const q=G.PKMSVVQuickRegion,p=G.Game.player;
    if(!q.active||q.selectedRegion!==6||!q.regionalBoss?.dead||!p||p.dead||p.hp<=0)return false;
    if(G.Game.state!=='playing'||G.Rift?.inArena||G.Judgment?.active)return false;
    if(q.finalBoss)return true;
    q.updateRegionBoss();
    if(G.Game.state!=='playing'||G.Rift?.inArena||G.Judgment?.active)return false;
    G.Game.debugTime(Math.max(1803,Number(G.Game.st?.time??G.Game.time)||0));
    q.updateRegionBoss();
    return !!q.finalBoss;
   },null,{timeout:15000,polling:100}).catch(async error=>{
    console.error('NATIVE_EXPLORE_FINAL_WAIT_FAILED='+JSON.stringify(await page.evaluate(()=>{
     const q=G.PKMSVVQuickRegion,p=G.Game.player;
     return {state:G.Game.state,time:G.Game.st?.time??G.Game.time,region:q.selectedRegion,starting:q.starting,checkpoint:q.regionalBoss?.dex,checkpointDead:q.regionalBoss?.dead,badge:G.DB.save.pkmsvvExploreSeals?.Alola,final:q.finalBoss?.dex,rift:!!G.Rift?.inArena,judgment:!!G.Judgment?.active,playerHP:p?.hp,visible:[...document.querySelectorAll('.scr:not(.hidden)')].map(e=>e.id)};
    })));
    throw error;
   });
   const result=await page.evaluate(expected=>{
    const q=G.PKMSVVQuickRegion,s=G.DB.save,p=G.Game.player;
    const b=q.finalBoss;
    if(!b||b.dex!==expected||b.anim?.dex!==expected||b.dead||!b.pkmsvvExploreFinal)throw Error('Unexpected final '+JSON.stringify({expected,dex:b?.dex,sprite:b?.anim?.dex}));
    const before=q.finalCleared(6);
    b.hurt(b.hp+(b.shield||0)+999999,'#fff',0,0,0);
    if(!b.dead||b.hp>0)throw Error('Final lethal hit failed');
    G.EnemyMgr.update(0,[p]);q.updateRegionBoss();
    return {dex:b.dex,before,unlocked:G.PKMSVVDexDefeats.unlocked(s,b.dex)};
   },expected);
   await page.waitForFunction(()=>G.DB.save.pkmsvvExploreFinals?.Alola===true&&!G.PKMSVVQuickRegion.active,null,{timeout:20000});
   await page.evaluate(()=>clearInterval(window.__rotationKeep));return result;
  }
  await enter();const marshadow=await checkpoint(true);
  assert.equal(marshadow.dex,802);assert.equal(marshadow.rarity,5);assert.equal(marshadow.unlockedBefore,false);assert.equal(marshadow.badge,true);assert.equal(marshadow.finalCleared,false);assert.equal(marshadow.unlocked,true);assert.equal(marshadow.recruit,true);assert.equal(marshadow.pool,true);
  const first=await final(800);assert.equal(first.before,false);assert.equal(first.unlocked,true);
  await page.reload({waitUntil:'domcontentloaded'});await ready();
  assert.equal(await page.evaluate(()=>G.PKMSVVQuickRegion.finalCleared(6)&&G.PKMSVVDexDefeats.canRecruit(G.DB.save,802)&&G.Gacha.pool(5,7).some(m=>m.dex===802)),true,'Marshadow/first clear lost on reload');
  await enter();const epic=await checkpoint(false);assert.equal(epic.rarity,4);assert.equal(epic.finalCleared,true);
  const replay=await final(791);assert.equal(replay.before,true);assert.equal(replay.unlocked,true);
  await page.reload({waitUntil:'domcontentloaded'});await ready();
  assert.equal(await page.evaluate(()=>G.PKMSVVQuickRegion.finalCleared(6)&&[791,800,802].every(id=>G.PKMSVVDexDefeats.canRecruit(G.DB.save,id))),true);
  assert.deepEqual(errors,[]);
  console.log('NATIVE_EXPLORE_LEGENDARY_ROTATION_PASS='+JSON.stringify({pool,marshadow,first,epic,replay,reloaded:true}));
 }finally{await browser?.close();await site.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
