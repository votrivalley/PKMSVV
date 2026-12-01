'use strict';
// Native repeated-run / Rift exit regression. Disposable profiles, real
// rendering and engine transitions, controlled failed Rift exits. This is
// a short transition stress test, NOT a 30-minute soak or VRAM benchmark.
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const out=path.resolve('dist/big-update-progression-qa/engine-p0');fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const rows=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  for(const mobile of [false,true]){
   const context=await browser.newContext({viewport:mobile?{width:844,height:390}:{width:1280,height:800},hasTouch:mobile,isMobile:mobile});
   const page=await context.newPage(),errors=[],serious=[];
   page.on('pageerror',e=>errors.push(String(e)));
   page.on('console',m=>{if(m.type()==='error'&&/\[Game\]|TypeError|ReferenceError|RangeError|Uncaught|game error/i.test(m.text()))serious.push(m.text());});
   try{
    await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
    await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVEngineP0&&!!G.Sprites?.trimScene,null,{timeout:40000});
    await page.evaluate(()=>{
     const s=G.DB.save;Object.assign(s,{partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true,pkmsvvChapter7Seen:true});
     s.owned={...s.owned,25:{at:1}};
     if(G.DB.commit(true)!==true)throw Error('Disposable save fixture');
     window.__p0Keeper=setInterval(()=>{
      [...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();
      const p=G.Game?.player;if(p&&!p.dead){p.hp=p.maxHp;p.invuln=2000;p.moves=[];p.slots=[];}
      if(G.Game?.state==='levelup'&&G.UI?.isOpen?.('scr-levelup'))try{G.RunUI.pick(0);}catch(_){}
     },100);
    });
    if(mobile){
     await page.evaluate(()=>G.SettingsUI.open('gfx'));
     const reset=page.locator('[data-p0-opacity-reset]');await reset.scrollIntoViewIfNeeded();await reset.tap();
     const slider=page.locator('[data-p0-opacity-role="ally"]');await slider.scrollIntoViewIfNeeded();
     const b=await slider.boundingBox();assert.ok(b&&b.width>20);
     await page.touchscreen.tap(b.x+b.width*.35,b.y+b.height/2);
     const v=await page.evaluate(()=>G.PKMSVVEngineP0.values.ally);
     assert.ok(v<100&&v>=0,'Real touch failed to change opacity');
     await page.locator('#set-close').tap();
    }
    for(let run=0;run<2;run++){
     await page.evaluate(()=>{
      G.Flow.goMenu();
      if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot start repeated Explore');
     });
     await page.waitForFunction(()=>G.Game.state==='playing'&&G.PKMSVVQuickRegion.active&&G.Game.player?.dex===25,null,{timeout:30000});
     const start=await page.evaluate(()=>{
      const p=G.Game.player,prior=window.__p0LastPlayer;window.__p0LastPlayer=p;
      return {fresh:p!==prior,time:G.Game.st.time,stats:G.Sprites.cacheStats()};
     });
     assert.equal(start.fresh,true);assert.ok(start.time<8,JSON.stringify(start));assert.equal(start.stats.lastTrim?.reason,'run-start');
     // Exercise the compiled 3DS Canvas adapters with isolated visual field
     // records owned by the actual native player; no damage, casts or save writes.
     // All families retain visible art for an unknown solo owner and 0%
     // hides only the explicitly self-owned decorative pixels.
     let portOpacity=null;
     if(!mobile&&run===0){
      portOpacity=await page.evaluate(()=>{
       const p=G.Game.player,api=G.PKMSVVEngineP0,prev=api.values;
       const c=document.createElement('canvas');c.width=256;c.height=192;
       const ctx=c.getContext('2d'),unknown={x:p.x,y:p.y,r:p.r};
       const kinds=['tremor','wave','vortex','quake','cross','storm','leap','charge','stun'];
       const prefix=k=>k==='leap'?'pkmsvv3ds5-':k==='charge'?'pkmsvv3ds8-':k==='stun'?'pkmsvv3ds10-':'pkmsvv3ds-';
       function render(k,owner,amount){
        api.set('self',amount);
        ctx.clearRect(0,0,256,192);ctx.save();
        const f={kind:prefix(k)+k,owner,m:{kind:k,type:'water'},col:'#fff',x:96,y:96,r:30,w:48,t:.4,life:1,at:.8,delay:.45,ca:1,sa:0};
        if(k==='charge')ctx.translate(96-owner.x,96-owner.y);
        try{
         if(!G.PKMSVV3DSCombatFX.isPortField(f))throw Error('Missing compiled field '+k);
         G.PKMSVV3DSCombatFX.draw(ctx,f,.5);
        }finally{ctx.restore();}
        const bytes=ctx.getImageData(0,0,256,192).data;
        let count=0,alpha=0;for(let i=3;i<bytes.length;i+=4)if(bytes[i]){count++;alpha+=bytes[i];}
        return {count,alpha};
       }
       try{return kinds.map(k=>({kind:k,full:render(k,p,100),hidden:render(k,p,0),unknown:render(k,unknown,0)}));}
       finally{api.set('self',prev.self);}
      });
      for(const r of portOpacity){
       assert.ok(r.full.count>0,'No baseline 3DS pixels '+r.kind);
       assert.equal(r.hidden.count,0,'Self-owned 3DS pixels remain '+r.kind);
       assert.deepEqual(r.unknown,r.full,'Unknown owner must remain visible '+r.kind);
      }
      console.log('ENGINE_P0_PORT_OPACITY_PASS='+JSON.stringify(portOpacity));
     }
     const exits=[];
     for(const type of ['electric','fire']){
      const entry=await page.evaluate(async type=>{
       const p=G.Game.player;p.moves=[];p.slots=[];
       G.Rift.debugArena(type);
       const a=G.Rift.arena,e=a&&G.EnemyMgr.get(a.bossId);
       if(!a||!e||e.dead||!e.legend)throw Error('Real Rift boss not created');
       await G.Sprites.preload([e.anim?.dex||e.dex],3500,!!e.shiny);
       return {id:e.id,dex:e.dex,phase:a.phase,maxHp:e.maxHp};
      },type);
      assert.equal(entry.phase,'fight');assert.ok(entry.maxHp>0);
      const exit=await page.evaluate(id=>{
       const p=G.Game.player,e=G.EnemyMgr.get(id),old=G.Sprites.cacheStats();
       if(!e||!G.Rift.inArena)throw Error('Rift disappeared unexpectedly');
       // Exercise the actual lost-event and native arena finish path.
       // No reward/grant is simulated. The main game clock is not advanced.
       const h=G.Sprites.sheet(e.anim?.dex||e.dex,'Idle',!!e.shiny);if(h?.ready)h.at=Date.now()-21000;
       G.Rift.onEvent(['al']);G.Rift.update(1.3,p,G.Game.st.time);
       return {inArena:G.Rift.inArena,old,now:G.Sprites.cacheStats(),bossRemoved:G.EnemyMgr.get(id)!==e,player:p===G.Game.player};
      },entry.id);
      assert.equal(exit.inArena,false);assert.equal(exit.bossRemoved,true);assert.equal(exit.player,true);assert.equal(exit.now.lastTrim?.reason,'rift-exit');
      exits.push({entry,exit});
      const clock=await page.evaluate(()=>G.Game.st.time);
      await page.waitForFunction(t=>G.Game.state==='playing'&&G.Game.st.time>t+.3,clock,{timeout:10000});
     }
     const ended=await page.evaluate(()=>{
      G.Game.quit();G.Flow.goMenu();
      return {state:G.Game.state,stats:G.Sprites.cacheStats(),projectiles:G.Projectiles.count,fields:G.Combat.fieldCount,vfx:G.VFX.cacheStats()};
     });
     assert.equal(ended.state,'ui');assert.equal(ended.stats.lastTrim?.reason,'menu');assert.equal(ended.projectiles,0);assert.equal(ended.fields,0);
     assert.ok(ended.vfx.entries<=ended.vfx.cap);
     const trim=ended.stats.lastTrim;
     assert.ok(trim.after<=Math.max(trim.budget,trim.unavoidable),'Menu retains too many settled inactive sheets: '+JSON.stringify(trim));
     rows.push({mobile,run,start,portOpacity,exits,ended});
     assert.deepEqual(errors,[]);assert.deepEqual(serious,[]);
    }
   }finally{await page.evaluate(()=>clearInterval(window.__p0Keeper)).catch(()=>{});await context.close();}
  }
  fs.writeFileSync(path.join(out,'repeat-rift-runs.json'),JSON.stringify(rows,null,2));
  console.log('ENGINE_P0_REPEAT_RIFT_PASS='+JSON.stringify({runs:rows.length,rifts:rows.reduce((n,r)=>n+r.exits.length,0),contexts:['desktop','touch landscape'],rows:rows.map(r=>({mobile:r.mobile,run:r.run,start:r.start.stats.sheets,end:r.ended.stats.sheets,evicted:r.ended.stats.evicted,menuTrim:r.ended.stats.lastTrim}))}));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
