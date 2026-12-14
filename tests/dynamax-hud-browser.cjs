'use strict';
// Source-compiled hotfix QA. Mewtwo fixture mirrors the reported loadout,
// not the owner's full personal save. Never run against a deployed URL.
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const out=path.resolve('dist/dynamax-hud-qa');fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  for(const profile of [{name:'desktop',viewport:{width:1280,height:720}},{name:'portrait',viewport:{width:390,height:844},hasTouch:true,isMobile:true},{name:'square',viewport:{width:720,height:720},hasTouch:true,isMobile:true}]){
   const context=await browser.newContext({viewport:profile.viewport,hasTouch:!!profile.hasTouch,isMobile:!!profile.isMobile}),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   try{
    await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
    await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVSpecialPowerQA&&!!G.PKMSVVDynamaxVisual&&G.Game.state==='ui',null,{timeout:45000});
    await page.waitForFunction(()=>G.DB.save?.pkmsvvPippi?.refundReviveV1===true,null,{timeout:15000});
    await page.evaluate(()=>{
     const s=G.DB.save;Object.assign(s,{partner:150,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter7Seen:true,pkmsvvPowerItems:{...s.pkmsvvPowerItems,dynamax:true},pkmsvvPowerLoadout:{...s.pkmsvvPowerLoadout,150:'dynamax'}});
     s.owned={...s.owned,150:{at:1}};
     if(G.PKMSVVSpecialPowerQA.selected(s,150)!=='dynamax')throw Error('Saved power not recognized');
     G.Flow.goMenu();if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot enter Explore');
     window.__dmaxKeep=setInterval(()=>{[...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();if(G.Game.player){G.Game.player.invuln=2000;G.Game.player._megaEnergy=0;}},100);
    });
    await page.waitForFunction(()=>G.Game.state==='playing'&&G.Game.player?.dex===150,null,{timeout:28000});
    const hud=page.locator('#pkmsvv-special-power-button');
    await hud.waitFor({state:'visible',timeout:10000});
    await page.waitForFunction(()=>document.querySelector('#pkmsvv-special-power-button .pkmsvv-mega-btn__label')?.textContent==='0%');
    const layout=await hud.evaluate(b=>{const r=b.getBoundingClientRect(),c=getComputedStyle(b);return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height,position:c.position,kind:b.dataset.powerKind,label:b.textContent,disabled:b.disabled,viewport:[innerWidth,innerHeight]};});
    assert.equal(layout.position,'fixed');assert.equal(layout.kind,'dynamax');assert.match(layout.label,/DMAX/);assert.equal(layout.disabled,true);
    assert.ok(layout.width>=44&&layout.height>=44&&layout.left>=0&&layout.top>=0&&layout.right<=layout.viewport[0]+1&&layout.bottom<=layout.viewport[1]+1,JSON.stringify(layout));
    await page.screenshot({path:path.join(out,profile.name+'-charging.png')});
    await page.evaluate(()=>{clearInterval(window.__dmaxKeep);G.Game.player._megaEnergy=100;});
    await page.waitForFunction(()=>{const b=document.getElementById('pkmsvv-special-power-button');return b&&!b.disabled&&b.querySelector('.pkmsvv-mega-btn__label')?.textContent==='100%';});
    const base=await page.evaluate(()=>{const p=G.Game.player;return {hp:p.maxHp,atk:p.atkMul,scale:p.anim.scale,r:p.r};});
    await hud.click({timeout:10000});
    await page.waitForFunction(()=>G.Game.player?._pkmsvvSpecialPowerActive==='dynamax');
    const sample=await page.evaluate(()=>{
     const p=G.Game.player,api=G.PKMSVVSpecialPowerQA;
     const c=document.createElement('canvas');c.width=c.height=1024;const ctx=c.getContext('2d'),rows=[];
     const animator=G.Sprites.Animator.prototype,native=animator.draw;
     let current=null,inside=false;
     animator.draw=function(context,x,y,opts,...args){if(context!==ctx||x!==p.x||y!==p.y)return native.call(this,context,x,y,opts,...args);inside=true;try{return native.call(this,context,x,y,opts,...args);}finally{inside=false;}};
     const realDraw=ctx.drawImage;ctx.drawImage=function(...args){if(inside)current.push(this.globalAlpha);return realDraw.apply(this,args);};
     const saved={invuln:p.invuln,flash:p.flash};
     try{
      for(const t of [.21,.17,.12,.08,.03,0]){p.invuln=t;p.flash=.1;current=[];ctx.setTransform(1,0,0,1,512-p.x,600-p.y);p.draw(ctx);rows.push(current);if(p.invuln!==t||p.flash!==.1)throw Error('Draw mutated combat timers');}
     }finally{p.invuln=saved.invuln;p.flash=saved.flash;animator.draw=native;ctx.drawImage=realDraw;}
     return {rows,hp:p.maxHp,atk:p.atkMul,scale:p.anim.scale,r:p.r,remaining:api.state(p)?.remaining};
    });
    assert.ok(sample.rows.every(r=>r.length===1&&r[0]===1),JSON.stringify(sample.rows));
    assert.equal(sample.hp,base.hp*2);assert.ok(Math.abs(sample.atk/base.atk-1.4)<1e-8);assert.ok(Math.abs(sample.scale/base.scale-1.8)<1e-8);assert.equal(sample.r,base.r);
    assert.ok(sample.remaining>0&&sample.remaining<=12);
    await page.screenshot({path:path.join(out,profile.name+'-active.png')});
    const restored=await page.evaluate(()=>{const p=G.Game.player,api=G.PKMSVVSpecialPowerQA;api.tick(p,api.state(p).remaining);return {hp:p.maxHp,atk:p.atkMul,scale:p.anim.scale,active:!!p._pkmsvvSpecialPowerActive,cooldown:api.state(p).cooldown};});
    assert.equal(restored.active,false);assert.equal(restored.hp,base.hp);assert.ok(Math.abs(restored.atk-base.atk)<1e-8);assert.ok(Math.abs(restored.scale-base.scale)<1e-8);assert.equal(restored.cooldown,80);
    await page.waitForFunction(()=>document.querySelector('#pkmsvv-special-power-button .pkmsvv-mega-btn__label')?.textContent?.endsWith('s'));
    await page.screenshot({path:path.join(out,profile.name+'-cooldown.png')});
    assert.deepEqual(errors,[]);
    console.log('DYNAMAX_Mewtwo_HUD_PASS='+JSON.stringify({profile:profile.name,layout,sample,restored}));
   }finally{await context.close();}
  }
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
