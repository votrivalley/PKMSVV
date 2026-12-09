'use strict';
// Disposable native Solo Arena. Berry can defer player creation; count real
// Enemy.hurt/die paths (not fabricated kills or a direct incubator grant).
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVArenaSolo&&!!G.PKMSVVBigUpdateQA,null,{timeout:45000});
  await page.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{partner:25,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter6Seen:true,pkmsvvChapter7Seen:true,pkmsvvChapter8IntroSeen:true});
   s.owned={...s.owned,25:{at:1}};s.arenas={...s.arenas,pkmChampion:{seals:{Kanto:true}}};s.arenaGacha={points:0,pity:0,pulls:0,championPaid:{Kanto:true},trophyPaid:{}};
   s.pkmsvvDefeatedDex={...s.pkmsvvDefeatedDex,19:true};
   s.pkmsvvIncubator={level:3,serial:2,active:'egg-1',extra:['egg-2'],eggs:{'egg-1':{dex:19,kills:100,region:0,from:'region-boss'},'egg-2':{dex:175,kills:200,goal:1000,region:9,from:'mission-baby'}},hatched:{}};
   if(!G.DB.commit(true))throw Error('Arena fixture save failed');
   G.Flow.goMenu();
   if(!G.PKMSVVArenaSolo.start(()=>0))throw Error('Native Solo rejected');
   window.__incArenaKeep=setInterval(()=>{
    [...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();
    if(G.UI?.isOpen?.('scr-levelup'))G.RunUI.pick(0);
    if(G.UI?.isOpen?.('scr-bond'))G.RunUI.pickBond(0);
    if(G.UI?.isOpen?.('scr-item'))(document.querySelector('#item-cards .pkmsvv-held-action.is-old')||document.querySelector('#item-cards .card'))?.click();
    document.querySelector('.pkmsvv-evo:not([hidden]) .pkmsvv-evo-skip')?.click();
   },60);
  });
  await page.waitForFunction(()=>G.Game.state==='playing'&&G.PKMSVVArenaSolo.stage==='prep'&&!G.PKMSVVBerry?.choosing,null,{timeout:30000});
  // Let the actual arena's first playing update initialize its run snapshot.
  await page.waitForFunction(()=>G.Game.st.time>0,null,{timeout:12000});
  const result=await page.evaluate(()=>{
   clearInterval(window.__incArenaKeep);
   const solo=G.PKMSVVArenaSolo,p=G.Game.player;
   p.invuln=2000;p.moves=[];p.slots=[];G.EnemyMgr.clear();G.Projectiles.clear();G.Hazards.clear();G.Combat.clearFields();
   const e=new G.Enemy({dex:19,hp:1,spd:0,dmg:1,xp:0,behavior:'chase'},p.x+30,p.y,{hp:1,spd:1,dmg:1});
   G.EnemyMgr.add(e);G.EnemyMgr.rebuildGrid();e.hurt(10,'#fff');
   if(!e.dead)throw Error('Prep actor survived');
   solo.update(solo.prepTotal-30);solo.update(20);solo.update(10);solo.update(3);
   if(solo.stage!=='fight')throw Error('Native Solo stage '+solo.stage);
   const foe=G.EnemyMgr.all().find(a=>a.pkmsvvArenaSolo&&!a.dead);
   if(!foe)throw Error('Native rival absent');foe.hurt(999999);
   if(!foe.dead)throw Error('Native rival survived');
   solo.update(.01);
   return {active:solo.active,state:G.Game.state,kills:Object.values(G.DB.save.pkmsvvIncubator.eggs).map(e=>e.kills),points:G.PKMSVVMegaGacha.balance(G.DB.save)};
  });
  assert.equal(result.active,false);assert.deepEqual(result.kills,[102,202]);assert.equal(result.points,30);
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!!G.DB?.save,null,{timeout:40000});
  assert.deepEqual(await page.evaluate(()=>Object.values(G.DB.save.pkmsvvIncubator.eggs).map(e=>e.kills)),[102,202]);
  assert.equal(await page.evaluate(()=>G.PKMSVVMegaGacha.balance(G.DB.save)),30);
  assert.deepEqual(errors,[]);console.log('INCUBATOR_NATIVE_SOLO_PASS='+JSON.stringify(result));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
