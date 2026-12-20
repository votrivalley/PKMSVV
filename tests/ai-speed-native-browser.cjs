'use strict';
// Genuine compiled rooms and native local tournaments, no fake mode flags.
// Disposable profiles; test timing/toggle, not rewards or win rates.
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const portrait=process.env.PKMSVV_PORTRAIT_QA==='1';
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const rows=[];
  for(const mode of ['explore','arena','champion','coop','berry','berryeasy','fossil_lab','royale','eggrush','raid']){
   const context=await browser.newContext(portrait?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}:{viewport:{width:844,height:480}}),p=await context.newPage(),errors=[];
   p.on('pageerror',e=>errors.push(String(e)));
   try{
    await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');});
    await p.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>G.DB?.save&&G.PKMSVVRuntimeControlsQA&&typeof G.Game?.battleSpeed==='function'&&G.PKMSVVQuickRegion&&G.LanBus,null,{timeout:35000});
    await p.evaluate(async mode=>{
     const s=G.DB.save;Object.assign(s,{partner:25,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter6Seen:true,pkmsvvChapter7Seen:true,pkmsvvChapter8IntroSeen:true,pkmsvvChapter10Done:true,pkmsvvChapter10Seen:true,pkmsvvRayquazaDefeated:true});
     s.owned={...s.owned,25:{at:1}};s.arenas={...s.arenas,pkmChampion:{seals:{Kanto:true}}};G.DB.commit(true);G.Flow.goMenu();
     if(mode==='explore'){if(!G.PKMSVVQuickRegion.choose(0))throw Error('Explore start rejected');}
     else if(mode==='arena'){if(!G.PKMSVVArenaSolo.start())throw Error('AI Arena start rejected');}
     else if(mode==='champion'){if(!G.PKMSVVChampionArena.start())throw Error('Champion start rejected');}
     else if(mode==='raid'){G.PKMSVVLegendaryRaidQA.open();}
     else{await G.Social.createRoom(mode,'private');for(const dex of [1,4,7])await G.LanBus.request('addBot',{dex});G.LobbyUI.open();}
     window.__speedKeep=setInterval(()=>{
      [...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();
      if(G.Game?.player)G.Game.player.invuln=1000;
      if(G.UI?.isOpen?.('scr-levelup'))try{G.RunUI.pick(0);}catch(_){}
     },100);
    },mode);
    if(mode==='raid'){
     const hub=p.locator('#pkmsvv-legendary-raid-hub');
     await hub.locator('[data-raid-dex="150"]').click();
     await hub.locator('[data-raid-party="team"]:not([disabled])').click();
     await hub.locator('[data-raid-practice]:not([disabled])').click();
    }else if(!['explore','arena','champion'].includes(mode))await p.locator('#lobby-start').click();
    await p.waitForFunction(()=>G.Game.state==='playing'&&!G.PKMSVVBerry?.choosing&&G.PKMSVVRuntimeControlsQA.canSpeed(),null,{timeout:28000});
    if(portrait)assert.equal(await p.locator('#rotate').isVisible(),false,mode);
    const before=await p.evaluate(()=>({speed:G.Game.battleSpeedMultiplier,scope:G.PKMSVVRuntimeControlsQA.speedScope()}));
    assert.equal(before.speed,1,mode);
    // The native HUD toggle must be visible and drive the authorized clock.
    await p.locator('#pkmsvv-speed-button:visible').click();
    await p.waitForFunction(()=>G.Game.battleSpeedMultiplier===1.5,null,{timeout:4000});
    const sample=await p.evaluate(async()=>{
     const from=G.Game.st.time,real=performance.now();
     await new Promise(r=>setTimeout(r,900));
     return {simulation:G.Game.st.time-from,wall:(performance.now()-real)/1000,speed:G.Game.battleSpeedMultiplier};
    });
    assert.equal(sample.speed,1.5,mode);
    assert.ok(sample.simulation>0,mode+' actual game clock must advance');
    // For ordinary survival the simulation should run near 1.5x at normal
    // framerate. A loaded CI renderer can run below real time; check the
    // native value without claiming a hardware FPS benchmark.
    await p.locator('#pkmsvv-speed-button:visible').click();
    await p.waitForFunction(()=>G.Game.battleSpeedMultiplier===2,null,{timeout:4000});
    await p.locator('#pkmsvv-speed-button:visible').click();
    await p.waitForFunction(()=>G.Game.battleSpeedMultiplier===1,null,{timeout:4000});
    await p.evaluate(()=>{clearInterval(window.__speedKeep);G.Game.toUI();});
    assert.equal(await p.evaluate(()=>G.Game.battleSpeed(1.5)),false,'cannot accelerate from UI');
    assert.deepEqual(errors,[],mode);rows.push({mode,scope:before.scope,...sample});
   }finally{await context.close();}
  }
  console.log('AI_BATTLE_SPEED_NATIVE_PASS='+JSON.stringify(rows));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
