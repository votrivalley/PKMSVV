'use strict';
// Genuine normal Tyranitar pack, real compiled browser and native input.
// Disposable save and seeded energy; actual 30s weather/Mega timers.
// Only cooldown is advanced in a controlled step after natural expiry.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const out=path.resolve('dist/mega-weather-native-qa');fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser,page;const errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  page=await browser.newPage({viewport:{width:1280,height:800}});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
  const url='http://127.0.0.1:'+server.port+'/game/';
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVQuickRegion?.choose&&G.PKMSVV_MEGA_WEATHER_BATTLE_QA===true,null,{timeout:40000});
  await page.evaluate(()=>{
   const s=G.DB.save;
   Object.assign(s,{partner:248,starter:248,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true,pkmsvvChapter7Seen:true});
   s.owned={...s.owned,248:{at:1}};
   s.megaStones={...s.megaStones};delete s.megaStones.tyranitarite;
   s.pkmsvvPowerLoadout={...s.pkmsvvPowerLoadout,248:'mega'};
   if(G.DB.commit(true)!==true)throw Error('Disposable QA save failed');
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>G.DB?.save?.partner===248&&G.UI?.isOpen('scr-menu'),null,{timeout:40000});
  await page.evaluate(()=>{
   if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot enter solo');
   window.__weatherKeep=setInterval(()=>{
    [...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();
    const p=G.Game?.player;
    if(p&&!p.dead){p.hp=p.maxHp;p.invuln=2000;p.moves=[];p.slots=[];}
    if(G.Game?.state==='playing'){G.EnemyMgr.clear();G.Projectiles.clear();G.Hazards.clear();}
    if(G.Game?.state==='levelup'&&G.UI?.isOpen?.('scr-levelup'))G.RunUI.pick(0);
   },100);
  });
  await page.waitForFunction(()=>G.Game?.state==='playing'&&G.Game.player?.dex===248,null,{timeout:30000});
  const initial=await page.evaluate(async()=>{
   const p=G.Game.player,api=G.PKMSVVMegaPhase3;
   const f=G.PKMSVV_MEGA_CATALOG.find(x=>x.key==='tyranitarmega');
   if(!f||!api.weatherPilotBattle(f,p)||api.formFor(p)?.key!==f.key)throw Error('Actual Tyranitar pack not eligible for QA');
   p._megaEnergy=100;p._megaCooldownRemaining=0;G.Weather.clear();
   await G.Sprites.preload([10248],8000);
   const sheets=['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint'].map(k=>{
    const h=G.Sprites.sheet(10248,k),m=G.Sprites.animMeta(10248,k);
    return {action:k,ready:!!h?.ready,width:h?.img?.naturalWidth||0,height:h?.img?.naturalHeight||0,rows:m?.r,frameHeight:m?.h};
   });
   api.sync();
   const locked={ready:api.isBattleReady(f),eligible:api.eligible(),activate:api.activate(p),button:document.querySelector('#pkmsvv-mega-champion-btn').disabled};
   const s=G.DB.save;s.megaStones.tyranitarite=1;api.sync();
   return {sheets,locked,unlocked:api.isBattleReady(f),buttonReady:!document.querySelector('#pkmsvv-mega-champion-btn').disabled,atk:p.baseAtk,cd:p.cdMul,types:[...p.mon.types],owner:JSON.stringify({stones:s.megaStones,forms:s.megaForms,loadout:s.pkmsvvPowerLoadout})};
  });
  assert.deepEqual(initial.locked,{ready:false,eligible:false,activate:false,button:true});
  assert.equal(initial.unlocked,true);assert.equal(initial.buttonReady,true);
  for(const h of initial.sheets)assert.ok(h.ready&&h.width>0&&h.rows>=8&&h.height>=h.rows*h.frameHeight,h.action);
  await page.keyboard.press('5',{delay:100});
  await page.waitForFunction(()=>G.Game.player._megaActive&&G.Game.player.anim.dex===10248&&G.Weather.current?.kind==='sand',null,{timeout:10000});
  await page.waitForFunction(()=>G.Weather.mult('rock')>1.29,null,{timeout:10000});
  const active=await page.evaluate(()=>{const p=G.Game.player,w=G.Weather.current;return {dex:p.dex,anim:p.anim.dex,weather:w.kind,duration:w.dur,remaining:w.left,rock:G.Weather.mult('rock'),fire:G.Weather.mult('fire'),safe:!G.Weather.hurts(p.mon.types),cd:p.cdMul,types:p.mon.types};});
  assert.equal(active.dex,248);assert.equal(active.anim,10248);assert.equal(active.weather,'sand');assert.equal(active.duration,30);
  assert.ok(active.rock>1.29&&active.rock<=1.3);assert.equal(active.fire,1);assert.equal(active.safe,true);assert.ok(Math.abs(active.cd/initial.cd-.7)<1e-8);assert.deepEqual(active.types,initial.types);
  await page.screenshot({path:path.join(out,'tyranitar-sand-active.png')});
  // True native expiry: do not accelerate the clock or force weather end.
  await page.waitForFunction(()=>!G.Game.player._megaActive&&!G.Weather.current&&G.Game.player._megaCooldownRemaining>0,null,{timeout:60000});
  const expired=await page.evaluate(()=>{const p=G.Game.player,api=G.PKMSVVMegaPhase3;p._megaEnergy=100;const r={anim:p.anim.dex,atk:p.baseAtk,cd:p.cdMul,cooldown:p._megaCooldownRemaining,weather:G.Weather.current,blocked:!api.eligible()};api.tick(p,200);return {...r,reusable:api.eligible()};});
  assert.equal(expired.anim,248);assert.equal(expired.atk,initial.atk);assert.ok(Math.abs(expired.cd-initial.cd)<1e-8);assert.ok(expired.cooldown>195&&expired.cooldown<=200);assert.equal(expired.weather,null);assert.equal(expired.blocked,true);assert.equal(expired.reusable,true);
  await page.keyboard.press('5',{delay:100});
  await page.waitForFunction(()=>G.Game.player._megaActive&&G.Weather.current?.kind==='sand',null,{timeout:10000});
  const again=await page.evaluate(()=>{const p=G.Game.player,s=G.DB.save;return {anim:p.anim.dex,duration:G.Weather.current.dur,owner:JSON.stringify({stones:s.megaStones,forms:s.megaForms,loadout:s.pkmsvvPowerLoadout})};});
  assert.equal(again.anim,10248);assert.equal(again.duration,30);assert.equal(again.owner,initial.owner);assert.deepEqual(errors,[]);
  delete initial.owner;delete again.owner;
  const report={initial,active,expired,again,fixture:'normal SpriteCollab pack; disposable save/charge; real 30s expiry; controlled 200s cooldown step; no live Co-op or Shiny claim'};
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log('MEGA_WEATHER_NATIVE_PASS='+JSON.stringify(report));
 }catch(e){fs.writeFileSync(path.join(out,'failure.json'),JSON.stringify({error:String(e),errors},null,2));await page?.screenshot({path:path.join(out,'failure.png'),timeout:5000}).catch(()=>{});throw e;}
 finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
