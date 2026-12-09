'use strict';
// Exact compiled native Combat + Player.cast + Weather; controlled elapsed
// gameplay seconds, disposable profile. Count actual call sites, not a fake
// weather adapter. Never run with a player's real save.
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVQuickRegion&&!!G.Weather?.isActive,null,{timeout:40000});
  await page.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{partner:25,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true});
   s.owned={...s.owned,25:{at:1}};G.Flow.goMenu();if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot enter QA exploration');
   window.__weatherKeep=setInterval(()=>{
    [...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();
    const p=G.Game?.player;if(p&&!p.dead){p.hp=p.maxHp;p.invuln=2000;p.moves=[];p.slots=[];}
    if(G.UI?.isOpen?.('scr-levelup'))G.RunUI.pick(0);
   },100);
  });
  await page.waitForFunction(()=>G.Game.state==='playing'&&G.Game.player?.dex===25,null,{timeout:30000});
  const report=await page.evaluate(()=>{
   clearInterval(window.__weatherKeep);
   const p=G.Game.player,W=G.Weather,logs={notices:[],sounds:[],rings:0};
   G.EnemyMgr.clear();G.Projectiles.clear();G.Combat.clearFields();G.Hazards.clear();W.clear();
   const say=G.Spawner.say,sfx=G.Audio.sfx,ring=G.FX.ring;
   G.Spawner.say=function(...a){logs.notices.push(String(a[0]));return say.apply(this,a);};
   G.Audio.sfx=function(...a){logs.sounds.push(a[0]);return sfx.apply(this,a);};
   G.FX.ring=function(...a){logs.rings++;return ring.apply(this,a);};
   const check=(condition,msg)=>{if(!condition)throw Error(msg+': '+JSON.stringify({logs,weather:W.current}));};
   const counts=()=>({notices:logs.notices.length,biome:logs.sounds.filter(x=>x==='biome').length,shot:logs.sounds.filter(x=>x==='shot').length,rings:logs.rings});
   const cast=id=>{
    const m=G.Moves.instance(id);m.t=0;p.moves=[m];p.slots=[[m]];p.active=0;
    G.Combat.tick(.01,p,0);
    check(m.t>0,id+' did not execute native automatic cast');return m;
   };
   const advance=seconds=>W.update(seconds,1,null);
   try{
    cast('sunny-day');check(W.isActive('sun'),'No sun from native cast');const first=counts();
    check(first.notices===1&&first.biome===1&&first.shot===0&&first.rings>=1,'First transition feedback');
    cast('sunny-day');check(JSON.stringify(counts())===JSON.stringify(first),'Same-frame duplicate emitted feedback');
    advance(3.1);check(W.mult('fire')>1.49&&W.mult('water')<.51,'Sun buff not fully active');
    for(let i=0;i<12;i++){
     advance(4);cast('sunny-day');
     check(W.current?.kind==='sun'&&W.mult('fire')>1.49&&W.mult('water')<.51,'Refresh weakened active sun');
     check(W.current.dur===20&&W.current.left>=19.99,'Refresh did not renew nominal weather duration');
     check(JSON.stringify(counts())===JSON.stringify(first),'Repeated Sunny Day spammed feedback');
    }
    const refreshed={...counts(),fire:W.mult('fire'),water:W.mult('water'),left:W.current.left};
    W.onEvent(['wx','sun',20]);check(JSON.stringify(counts())===JSON.stringify(first),'Same-kind network event emitted feedback');
    advance(20.1);check(!W.isActive('sun')&&W.current===null&&W.mult('fire')===1,'Weather failed to expire');
    cast('sunny-day');advance(3.1);check(counts().notices===2&&counts().biome===2,'New episode did not announce');
    cast('rain-dance');advance(3.1);check(W.current.kind==='rain'&&W.mult('water')>1.49&&W.mult('fire')<.51,'Real rain transition failed');
    const rain=counts();check(rain.notices===3&&rain.biome===3&&rain.shot===0,'True change feedback incorrect');
    cast('rain-dance');check(JSON.stringify(counts())===JSON.stringify(rain),'Rain refresh spammed');
    cast('sandstorm');advance(3.1);const sand=counts();check(W.current.kind==='sand'&&W.mult('rock')>1.29&&sand.notices===4&&sand.biome===4,'Sandstorm transition failed');
    cast('sandstorm');check(JSON.stringify(counts())===JSON.stringify(sand),'Sandstorm refresh spammed');
    W.clear();cast('sunny-day');check(counts().notices===5&&W.isActive('sun'),'Clear did not reset notification episode');
    return {first,refreshed,rain,sand,final:counts(),expiry:true,networkRefreshQuiet:true,realCombat:true};
   }finally{G.Spawner.say=say;G.Audio.sfx=sfx;G.FX.ring=ring;W.clear();p.moves=[];p.slots=[];}
  });
  assert.deepEqual(errors,[]);console.log('NATIVE_WEATHER_REFRESH_PASS='+JSON.stringify(report));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
