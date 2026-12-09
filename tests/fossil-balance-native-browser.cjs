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
   const context=await browser.newContext({viewport:{width:844,height:390}}),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');});
   await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVFossilExpedition?.nativeReady&&!!G.LanBus,null,{timeout:40000});
   await page.evaluate(async mode=>{
    const s=G.DB.save;
    Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true});
    s.owned[25]=s.owned[25]||{at:1};G.MenuUI.open();
    await G.Social.createRoom(mode,'private');await G.LanBus.request('addBot',{dex:25});G.LobbyUI.open();
   },mode);
   await page.locator('#lobby-start').click();
   await page.waitForFunction(()=>G.Game?.state==='playing'&&G.Coop.active&&G.Coop.isHost,null,{timeout:25000});
   await page.evaluate(()=>{[...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(b=>/Không dùng Berry|No Berry/.test(b.textContent))?.click();});
   await page.waitForFunction(()=>!G.PKMSVVBerry?.choosing&&G.Coop.players().length===2&&G.LanAI.activeBots().length===1,null,{timeout:18000});
   const state=await page.evaluate(()=>{
    const pl=G.Game.player,players=G.Coop.players(),n=players.length;
    const base=(players.reduce((sum,p)=>sum+(p.xpMul||1),0)/n)/(pl.xpMul||1)/(1+.6*(n-1));
    return {mode:G.Social.room.mode,active:G.PKMSVVFossilExpedition.active,base,factor:G.Coop.xpFactor(),spawnFactor:G.Coop.scaleRate(n)/(1+.75*(n-1)),n};
   });
   const expected=mode==='fossil_lab'?1.5:1;
   assert.equal(state.mode,mode);assert.equal(state.active,mode==='fossil_lab');assert.equal(state.n,2);
   assert.ok(Math.abs(state.factor/state.base-expected)<1e-6,'exact mode-only XP multiplier: '+JSON.stringify(state));
   assert.ok(Math.abs(state.spawnFactor-(mode==='fossil_lab'?.7:1))<1e-6,'actual native spawn-rate multiplier');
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
   assert.deepEqual(errors,[]);
   reports.push({...state,multiplier:expected,...probe});
   await context.close();
  }
  fs.mkdirSync('dist/fossil-balance-qa',{recursive:true});fs.writeFileSync('dist/fossil-balance-qa/report.json',JSON.stringify(reports,null,2));
  console.log('FOSSIL_BALANCE_NATIVE_PASS='+JSON.stringify(reports));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
