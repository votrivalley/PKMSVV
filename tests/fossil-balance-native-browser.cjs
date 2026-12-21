'use strict';
// Real native Co-op rooms and orb collection in the compiled game. No changes
// to live profiles or to the award formula during the test.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const reports=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  for(const mode of ['fossil_lab','coop']){
   const context=await browser.newContext({hasTouch:true,viewport:{width:844,height:390}}),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');});
   await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVFossilExpedition?.nativeReady&&!!G.LanBus,null,{timeout:40000});
   await page.evaluate(async mode=>{
    const s=G.DB.save;
    const dex=mode==='fossil_lab'?10:25;
    Object.assign(s,{starter:25,partner:dex,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true});
    s.owned[dex]=s.owned[dex]||{at:1};G.MenuUI.open();
    await G.Social.createRoom(mode,'private');await G.LanBus.request('addBot',{dex:25});G.LobbyUI.open();
   },mode);
   await page.locator('#lobby-start').click();
   await page.waitForFunction(()=>G.Game?.state==='playing'&&G.Coop.active&&G.Coop.isHost,null,{timeout:25000});
   await page.evaluate(()=>{[...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(b=>/Không dùng Berry|No Berry/.test(b.textContent))?.click();});
   await page.waitForFunction(()=>!G.PKMSVVBerry?.choosing&&G.Coop.players().length===2&&G.LanAI.activeBots().length===1,null,{timeout:18000});
   const state=await page.evaluate(()=>{
    const pl=G.Game.player,players=G.Coop.players(),n=players.length;
    const base=((pl.xpMul+G.Coop.mates.filter(m=>m.connected).reduce((sum,m)=>sum+(m.xpMul||1),0))/n)/pl.xpMul/(1+.6*(n-1));
    return {mode:G.Social.room.mode,active:G.PKMSVVFossilExpedition.active,base,factor:G.Coop.xpFactor(),spawnFactor:G.Coop.scaleRate(n)/(1+.75*(n-1)),level:G.PKMSVVFossilExpedition.balanceLevel(),n};
   });
   const expected=mode==='fossil_lab'?3:1;
   assert.equal(state.mode,mode);assert.equal(state.active,mode==='fossil_lab');assert.equal(state.n,2);
   assert.ok(Math.abs(state.factor/state.base-expected)<1e-6,'exact mode-only XP multiplier: '+JSON.stringify(state));
   const C=require('../src/pkmsvv-fossil-expedition-core.cjs');
   assert.ok(Math.abs(state.spawnFactor-(mode==='fossil_lab'?C.difficulty(state.level).spawn:1))<1e-6,'actual native spawn-rate multiplier');
   if(mode==='fossil_lab'){
    const {guide,wipe}=require('./fossil-revival-browser-helper.cjs');
    await guide(page);
    await wipe([page],true);
    assert.ok(state.level<=10,'fresh party starts at early in-run level');
    const curve=await page.evaluate(()=>{
     const api=G.PKMSVVFossilExpedition,players=[G.Game.player,...G.Coop.puppets()].filter(p=>p&&!p.dead),levels=players.map(p=>p.level);
     const rates=[];
     try{for(const level of [5,17,25]){players.forEach(p=>p.level=level);rates.push({level:api.balanceLevel(),rate:G.Coop.scaleRate(2)/1.75});}}
     finally{players.forEach((p,i)=>p.level=levels[i]);}
     return rates;
    });
    for(const row of curve)assert.ok(Math.abs(row.rate-C.difficulty(row.level).spawn)<1e-6);
    assert.ok(curve[0].rate<curve[1].rate&&curve[1].rate<curve[2].rate,'real engine spawn pressure rises smoothly to existing ceiling');
   }
   await page.waitForFunction(()=>G.EnemyMgr.all().some(e=>!e.dead&&!e.boss&&!e.remote),null,{timeout:20000});
   const ordinary=await page.evaluate(()=>G.EnemyMgr.all().filter(e=>!e.dead&&!e.boss&&!e.remote).map(e=>!!e._pkmsvvFossilMobTuned));
   assert.ok(ordinary.length>0);assert.ok(ordinary.every(v=>v===(mode==='fossil_lab')),'native ordinary spawn hooks remain mode-local');
   await page.evaluate(()=>{
    const p=G.Game.player,value=2.125;
    // Record actual native gainXp invocation and result for a distinctive
    // fractional orb, not the synthetic change of an XP counter.
    const proto=G.Player.prototype,original=proto.gainXp;
    window.__fossilXPProbe=null;
    proto.gainXp=function(amount){
     const before={xp:this.xp,level:this.level,next:this.xpNext},factor=G.Coop.xpFactor(),mul=this.xpMul;
     const result=original.call(this,amount);
     if(this===p&&Math.abs(amount-value*factor)<1e-8){
      let gained=this.xp-before.xp;
      if(this.level>before.level){gained+=before.next;for(let level=before.level+1;level<this.level;level++)gained+=G.Player.xpFor(level);}
      window.__fossilXPProbe={amount,factor,mul,gained,value,levels:result};proto.gainXp=original;
     }
     return result;
    };
    G.Pickups.drop('xp',p.x,p.y,value);
   });
   await page.waitForFunction(()=>!!window.__fossilXPProbe,null,{timeout:12000});
   const probe=await page.evaluate(()=>window.__fossilXPProbe);
   assert.ok(Math.abs(probe.amount-probe.value*state.factor)<1e-6,'one native pickup award');
   assert.ok(Math.abs(probe.gained-probe.value*state.factor*probe.mul)<1e-6,'actual native received XP');
   let supply=null;
   if(mode==='fossil_lab'){
    const nextLevel=await page.evaluate(()=>{
     const p=G.Game.player,level=p.level+1;
     const amount=(p.xpNext-p.xp+1)/(G.Coop.xpFactor()*p.xpMul);
     G.Pickups.drop('xp',p.x,p.y,amount);
     return level;
    });
    await page.waitForFunction(level=>G.Game.player.level===level&&
     G.Coop.puppets().some(p=>p.lanBot&&p.level===level),nextLevel,{timeout:10000});
    await page.waitForFunction(()=>G.UI.isOpen('scr-levelup'),null,{timeout:8000});
    // The native picker ignores early input during its opening animation.
    await page.waitForFunction(()=>{if(!G.UI.isOpen('scr-levelup'))return true;G.RunUI.pick(0);return false;},null,{timeout:8000,polling:120});
    await page.waitForFunction(()=>G.Game.state==='playing'&&!G.UI.isOpen('scr-levelup'),null,{timeout:8000});
    console.log('FOSSIL_SHARED_BOT_LEVEL_PASS',nextLevel);
    // Use a disposable eligible-level fixture only for evolution; XP itself
    // has already been verified via real native pickup above.
    await page.evaluate(()=>{
     const p=G.Game.player;
     if(p.dex!==10)throw Error('Expected Caterpie fixture, got '+p.dex);
     p.level=7;p.xp=0;p.xpNext=G.Player.xpFor(7);p.invuln=1000;
     window.__fossilSupportKeeper=setInterval(()=>{
      const pl=G.Game?.player;if(pl&&!pl.dead)pl.invuln=1000;
      if(G.UI?.isOpen?.('scr-levelup'))try{G.RunUI.pick(0);}catch(_){}
     },120);
    });
    const mineUntil=async target=>{
     for(let i=0;i<35;i++){
      const n=await page.evaluate(()=>G.PKMSVVFossilExpedition.session.collected);
      if(n>=target)return;
      await page.evaluate(()=>{
       const api=G.PKMSVVFossilExpedition,site=api.session.sites.find(s=>!s.done);
       if(site&&G.Game.state==='playing'){const p=G.Game.player;p.x=site.x;p.y=site.y;api.perform();}
      });
      await page.waitForTimeout(650);
     }
     throw Error('Native mining did not reach '+target);
    };
    await mineUntil(1);
    await page.waitForFunction(()=>G.PKMSVVFossilExpedition.session.supplies.includes(1)&&!!G.Game.player.item,null,{timeout:12000});
    const first=await page.evaluate(()=>G.Game.player.item);
    assert.equal(await page.evaluate(()=>G.Coop.fossilSupply(1)),false,'no repeated first-site supply');
    await mineUntil(2);
    await page.waitForFunction(()=>!!document.querySelector('.pkmsvv-evo:not(.pkmsvv-evo-skill) .pkmsvv-evo-option:not(:disabled)'),null,{timeout:10000});
    await page.locator('.pkmsvv-evo:not(.pkmsvv-evo-skill) .pkmsvv-evo-option:not(:disabled)').first().click();
    await page.waitForFunction(()=>G.Game.player.dex===11,null,{timeout:10000});
    if(await page.locator('.pkmsvv-evo-skill .pkmsvv-evo-skip').count())await page.locator('.pkmsvv-evo-skill .pkmsvv-evo-skip').click();
    await page.waitForFunction(()=>G.Game.state==='playing',null,{timeout:10000});
    await mineUntil(3);
    await page.waitForFunction(()=>G.PKMSVVFossilExpedition.session.supplies.includes(3),null,{timeout:12000});
    supply=await page.evaluate(()=>({first: G.Items.BY[G.Game.player.item]?.id||null,stage:G.PKMSVVFossilExpedition.session.supplies.slice(),dex:G.Game.player.dex,secondChoice:G.UI.isOpen('scr-item'),duplicate:G.Coop.fossilSupply(3)}));
    assert.deepEqual(supply.stage,[1,3]);assert.equal(supply.dex,11);assert.equal(supply.secondChoice,true);assert.equal(supply.duplicate,false);assert.equal(supply.first,first);
    await page.evaluate(()=>clearInterval(window.__fossilSupportKeeper));
   }
   assert.deepEqual(errors,[]);
   reports.push({...state,multiplier:expected,...probe,supply});
   await context.close();
  }
  fs.mkdirSync('dist/fossil-balance-qa',{recursive:true});fs.writeFileSync('dist/fossil-balance-qa/report.json',JSON.stringify(reports,null,2));
  console.log('FOSSIL_BALANCE_NATIVE_PASS='+JSON.stringify(reports));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
