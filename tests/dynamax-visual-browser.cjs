'use strict';
// Verify actual Build53 player draw alpha before and after the SAME shared
// presentation module that is installed in the source build. No deployment.
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const out=path.resolve('dist/dynamax-visual-qa');fs.mkdirSync(out,{recursive:true});
 const integrated=process.env.PKMSVV_DECEMBER_INTEGRATED==='1';
 const overlay=path.resolve('dist/lan/game/pkmsvv-dynamax-visual-local-qa.js');
 if(integrated)assert.ok(!fs.existsSync(overlay),'Integrated Dynamax must not load an overlay');
 else fs.copyFileSync(path.resolve('src/pkmsvv-dynamax-visual.js'),overlay);
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const rows=[];
  for(const profile of [{name:'desktop',viewport:{width:1280,height:920}},{name:'portrait',viewport:{width:390,height:844},hasTouch:true,isMobile:true}]){
   const context=await browser.newContext({viewport:profile.viewport,hasTouch:!!profile.hasTouch,isMobile:!!profile.isMobile}),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   try{
    await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
    const url='http://127.0.0.1:'+server.port+'/game/';
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVSpecialPowerQA&&G.Game.state==='ui',null,{timeout:45000});
    await page.waitForFunction(()=>G.DB.save?.pkmsvvPippi?.refundReviveV1===true,null,{timeout:15000});
    await page.evaluate(async()=>{
     const s=G.DB.save;Object.assign(s,{partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter7Seen:true,pkmsvvPowerItems:{...s.pkmsvvPowerItems,dynamax:true},pkmsvvPowerLoadout:{...s.pkmsvvPowerLoadout,25:'mega'}});
     s.owned={...s.owned,25:{at:1}};
     if(!await G.PKMSVVSpecialPowerQA.equip('dynamax',25))throw Error('Native equip transaction failed');
     if(G.PKMSVVSpecialPowerQA.selected(s,25)!=='dynamax')throw Error('Wrong equipped power');
     G.Flow.goMenu();if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot enter Explore');
     window.__dmaxKeep=setInterval(()=>{[...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();if(G.Game.player)G.Game.player.invuln=2000;},100);
    });
    await page.waitForFunction(()=>G.Game.state==='playing',null,{timeout:28000});
    const before=await page.evaluate(integrated=>{
     clearInterval(window.__dmaxKeep);
     const p=G.Game.player,api=G.PKMSVVSpecialPowerQA;
     if(api.state(p)?.id!=='dynamax')throw Error('Not a Dynamax actor');
     if(integrated&&!G.PKMSVVDynamaxVisual)throw Error('Compiled Dynamax module missing');
     const proto=G.Sprites.Animator.prototype,native=proto.draw;
     window.__dmaxDrawCapture=null;
     proto.draw=function(ctx,x,y,opts,...args){if(window.__dmaxDrawCapture&&x===p.x&&y===p.y)window.__dmaxDrawCapture.push({alpha:opts?.alpha??1,flash:!!opts?.flash,scale:this.scale});return native.call(this,ctx,x,y,opts,...args);};
     window.__dmaxSample=()=>{
      const c=document.createElement('canvas');c.width=1024;c.height=1024;const ctx=c.getContext('2d');
      const saved={invuln:p.invuln,flash:p.flash},rows=[];
      try{
       for(const t of [.21,.17,.12,.08,.03,0]){
        p.invuln=t;p.flash=.1;
        ctx.setTransform(1,0,0,1,512-p.x,600-p.y);window.__dmaxDrawCapture=[];
        const hp=p.hp,scale=p.anim.scale,anim=p.anim,bodyH=p.bodyH;
        if(integrated){
         const draw=ctx.drawImage;ctx.drawImage=function(...args){window.__dmaxDrawCapture.push({canvasAlpha:this.globalAlpha,canvas:true});return draw.apply(this,args);};
         try{p.draw(ctx);}finally{ctx.drawImage=draw;}
        }else p.draw(ctx);
        if(p.invuln!==t||p.hp!==hp||p.anim!==anim||p.anim.scale!==scale||p.bodyH!==bodyH||p.flash!==.1)throw Error('Draw mutated gameplay state');
        if(!window.__dmaxDrawCapture.length)throw Error('Native sprite did not draw');
        const captured=window.__dmaxDrawCapture;
        if(integrated){const first=captured.findIndex(r=>Object.hasOwn(r,'alpha'));const drawn=first>=0?captured.slice(first+1).find(r=>r.canvas):null;
         if(!drawn)throw Error('No actual canvas sprite draw');rows.push({...captured[first],alpha:drawn.canvasAlpha});
        }else rows.push(captured[0]);
       }
      }finally{p.invuln=saved.invuln;p.flash=saved.flash;window.__dmaxDrawCapture=null;}
      return rows;
     };
     const equipped=window.__dmaxSample();const base={scale:p.anim.scale,hp:p.maxHp,atk:p.atkMul,r:p.r,bodyH:p.bodyH};
     p._megaEnergy=100;if(!api.activate(p))throw Error('Native Dynamax activation failed');
     const active=window.__dmaxSample();
     const transformed={scale:p.anim.scale,hp:p.maxHp,atk:p.atkMul,r:p.r,bodyH:p.bodyH};
     return {equipped,active,base,transformed};
    },integrated);
    // The B53 renderer is known to contain invulnerability blink; demonstrate
    // it on the actual equipped actor, not just a constructed unit fixture.
    if(integrated){
     // Already-installed Animator wrapper receives the original alpha;
     // the capture above sits outside it and cannot observe normalized alpha.
     // Intercept the actual canvas draw instead, at the native alpha boundary.
     const stable=await page.evaluate(()=>[.21,.17,.12,.08,.03,0].map(t=>{
      const p=G.Game.player,old=p.invuln;p.invuln=t;
      try{return G.PKMSVVDynamaxVisual.stableAlpha(p,.45);}finally{p.invuln=old;}
     }));
     assert.deepEqual(stable,[1,1,1,1,1,.45]);
     for(const group of [before.equipped,before.active])assert.ok(group.every(x=>x.alpha===1&&x.flash),JSON.stringify(group));
    }else{
     assert.ok(before.equipped.some(x=>x.alpha===.45)&&before.equipped.some(x=>x.alpha===1),JSON.stringify(before.equipped));
     assert.ok(before.active.some(x=>x.alpha===.45)&&before.active.some(x=>x.alpha===1),JSON.stringify(before.active));
    }
    assert.ok(Math.abs(before.transformed.scale/before.base.scale-1.8)<1e-8);
    assert.equal(before.transformed.hp,before.base.hp*2);
    assert.ok(Math.abs(before.transformed.atk/before.base.atk-1.4)<1e-8);
    assert.equal(before.transformed.r,before.base.r);
    if(!integrated)await page.addScriptTag({url:url+'pkmsvv-dynamax-visual-local-qa.js'});
    const after=await page.evaluate(()=>{
     const p=G.Game.player,api=G.PKMSVVSpecialPowerQA;
     const active=window.__dmaxSample(),hp=p.hp,atk=p.atkMul;
     p.invuln=.25;p.hurt(1);const immune=p.hp===hp;
     api.stop(p);
     const equipped=window.__dmaxSample();
     return {active,equipped,immune,restored:{scale:p.anim.scale,hp:p.maxHp,atk:p.atkMul,r:p.r,bodyH:p.bodyH},attackBeforeStop:atk};
    });
    for(const group of [after.equipped,after.active])assert.ok(group.every(x=>x.alpha===1&&x.flash),JSON.stringify(group));
    assert.equal(after.immune,true);assert.ok(Math.abs(after.restored.scale-before.base.scale)<1e-8);assert.equal(after.restored.hp,before.base.hp);assert.ok(Math.abs(after.restored.atk-before.base.atk)<1e-8);assert.equal(after.restored.r,before.base.r);
    assert.deepEqual(errors,[]);
    const row={profile:profile.name,before,after};rows.push(row);
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(rows,null,2));
    console.log('DYNAMAX_NATIVE_VISUAL_PASS='+JSON.stringify({profile:profile.name,scope:integrated?'source-compiled Build54, no overlay':'Build53 overlay',before:[...new Set(before.active.map(x=>x.alpha))],after:[...new Set(after.active.map(x=>x.alpha))],equipped:true,immune:true,restored:true}));
   }finally{await context.close();}
  }
  assert.equal(rows.length,2);
 }finally{await browser?.close();await server.close();if(!integrated)fs.rmSync(overlay,{force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
