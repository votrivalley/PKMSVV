'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const out=path.resolve('dist/big-update-progression-qa/engine-p0');fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{
   window.__pkmsvvPippiGuideQABypass=true;
   window.__p0Pad={connected:true,id:'QA Xbox controller',index:0,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
   Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>window.__p0PadActive?[window.__p0Pad]:[]});
  });
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVEngineP0&&!!G.Sprites?.trimScene,null,{timeout:45000});
  // Start from a completed disposable profile, not a Settings overlay
  // forcibly opened while asynchronous first-run story owns keyboard focus.
  await page.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{partner:25,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true});
   s.owned={...s.owned,25:{at:1}};
   if(G.DB.commit(true)!==true)throw Error('Cannot seed disposable Settings profile');
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>G.DB?.save?.partner===25&&G.UI?.isOpen('scr-menu')&&!!G.PKMSVVEngineP0,null,{timeout:40000});
  await page.locator('#btn-settings').click();
  await page.locator('#set-tabs [data-t="gfx"]').click();
  const input=page.locator('[data-p0-opacity-role="self"]');await input.waitFor();
  for(const [role,v] of [['self','35'],['ally','45'],['enemy','25']]){
   const el=page.locator('[data-p0-opacity-role="'+role+'"]');
   await el.fill(v);await el.dispatchEvent('input');
  }
  assert.deepEqual(await page.evaluate(()=>G.PKMSVVEngineP0.values),{self:35,ally:45,enemy:25});
  // A real keyboard input changes the slider, not a direct state write.
  await input.scrollIntoViewIfNeeded();await input.focus();
  const focus=await input.evaluate(el=>({focused:document.activeElement===el,active:document.activeElement?.outerHTML?.slice(0,300),inert:!!el.closest('[inert]'),visible:el.getClientRects().length>0,tabIndex:el.tabIndex,screens:[...document.querySelectorAll('.scr:not(.hidden)')].map(x=>x.id)}));
  console.log('ENGINE_P0_RANGE_FOCUS='+JSON.stringify(focus));
  await page.keyboard.press('ArrowRight');
  const right=await page.evaluate(()=>G.PKMSVVEngineP0.values.self);
  await page.keyboard.press('ArrowLeft');
  const left=await page.evaluate(()=>G.PKMSVVEngineP0.values.self);
  // Run independent canvas assertions even if keyboard fails; then report
  // both results and fail this test. Restore the known fixture via real input.
  const keyboard={focused:focus.focused,right,left};
  await input.fill('35');
  await page.locator('[data-p0-opacity-role="enemy"]').focus();
  await page.keyboard.press('Home');
  keyboard.hostileFloor=await page.evaluate(()=>G.PKMSVVEngineP0.values.enemy);
  await page.keyboard.press('End');
  keyboard.hostileMax=await page.evaluate(()=>G.PKMSVVEngineP0.values.enemy);
  await page.locator('[data-p0-opacity-role="enemy"]').fill('25');
  // Native gamepad polling with an emulated standard Xbox device; no direct
  // opacity setter in this fixture. Real hardware is still a manual QA item.
  const pad=await page.evaluate(()=>{
   G.Settings.set('gamepad',true);window.__p0PadActive=true;
   G.Pad.poll(1/60);
   const el=document.querySelector('[data-p0-opacity-role="ally"]');
   const selected=G.Pad.focusElement(el);
   const tap=i=>{
    window.__p0Pad.buttons[i]={pressed:true,value:1};G.Pad.poll(1/60);
    window.__p0Pad.buttons[i]={pressed:false,value:0};G.Pad.poll(1/60);
    return G.PKMSVVEngineP0.values.ally;
   };
   const right=tap(15),left=tap(14);
   window.__p0PadActive=false;G.Pad.poll(1/60);
   return {selected,right,left};
  });
  await page.locator('[data-p0-opacity-role="ally"]').fill('45');
  await page.screenshot({path:path.join(out,'opacity-settings.png')});
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.PKMSVVEngineP0&&!!G.DB?.save);
  assert.deepEqual(await page.evaluate(()=>G.PKMSVVEngineP0.values),{self:35,ally:45,enemy:25});
  const data=await page.evaluate(async()=>{
   // Use actual sprite sheets with artificially aged cache timestamps (not game clock).
   const ids=[25,1,4,7,10,13,16,19,21,23];
   await G.Sprites.preload(ids,8000);
   const handles=ids.map(d=>G.Sprites.sheet(d,'Idle'));
   if(handles.some(h=>!h?.ready))throw Error('Native sprite fixture did not load');
   for(const h of handles)h.at=Date.now()-21000;
   const before=G.Sprites.cacheStats();
   const trim=G.Sprites.trimScene('qa-fixture',[{dex:25}]),after=G.Sprites.cacheStats();
   const kept=G.Sprites.sheet(25,'Idle')===handles[0],reloaded=G.Sprites.sheet(1,'Idle')!==handles[1];
   const retainedImage=handles[1].img.naturalWidth>0;
   await G.Sprites.preload([1],8000);
   // Actual decoded sheets under a deliberately tiny soft-byte budget.
   const oldPressure=G.Sprites.sheet(1,'Idle'),activePressure=G.Sprites.sheet(25,'Idle'),recentPressure=G.Sprites.sheet(4,'Idle');
   oldPressure.at=activePressure.at=Date.now()-11000;
   const pressure=G.Sprites.trimPressure([{dex:25}],0);
   const pressureKept=G.Sprites.sheet(25,'Idle')===activePressure;
   const pressureRecent=G.Sprites.sheet(4,'Idle')===recentPressure;
   const pressureExternal=oldPressure.img.naturalWidth>0;
   const pressureReloaded=G.Sprites.sheet(1,'Idle')!==oldPressure;
   await G.Sprites.preload([1],8000);
   // Check real drawing path without mutating live simulation or save.
   const ctx=document.createElement('canvas').getContext('2d'),draws=[];
   const orig=G.VFX.draw;G.VFX.draw=function(c,shape,pal,x,y,o){draws.push(o.alpha);return orig.apply(this,arguments);};
   const old=G.Projectiles.all().slice();
   const spawned=G.Projectiles.spawn({friendly:false,x:15,y:15,life:2,t:0});
   try{G.Projectiles.draw(ctx);}finally{G.Projectiles.remove(spawned);G.VFX.draw=orig;}
   const api=G.PKMSVVEngineP0;
   const surface=document.createElement('canvas');surface.width=256;surface.height=192;
   const c=surface.getContext('2d');
   function pixels(){const bytes=c.getImageData(0,0,256,192).data;let count=0,alpha=0;for(let i=3;i<bytes.length;i+=4)if(bytes[i]){count++;alpha+=bytes[i];}return {count,alpha};}
   function render(kind,role,amount){
    api.set(role,amount);G.FX.clear();c.clearRect(0,0,256,192);
    api.withRole(role,()=>{
     if(kind==='beam')G.FX.beam(48,80,0,110,10,'#fff',{pal:'electric'});
     if(kind==='slash')G.FX.slash(90,90,0,46,2,'#fff',{pal:'fire'});
     if(kind==='particle')G.FX.px(80,60,'#fff',{size:3});
     if(kind==='sprite')G.FX.sp('impact','normal',80,60,{life:1});
     if(kind==='warning')G.FX.ring(110,90,30,50,'#ff0000',1,4);
    });
    G.FX.draw(c);return pixels();
   }
   const samples=[];
   for(const kind of ['beam','slash','particle','sprite','warning']){
    const full=render(kind,'self',100),hidden=render(kind,'self',0);
    samples.push({kind,full,hidden});
   }
   const enemyFull=render('beam','enemy',100),enemyReduced=render('beam','enemy',25);
   const allyFull=render('slash','ally',100),allyReduced=render('slash','ally',45);
   // Native hazard timing and ground warnings: test the actual add/update/draw
   // paths well outside the disposable player's position, without networking.
   // At t=0 the warning does not blink, making equality deterministic.
   function hazard(kind,amount){
    const offset=32768;
    const h={kind:kind==='beam'?'beam':'zone',x:offset+48,y:offset+100,
      r:30,angle:0,len:135,w:18,delay:.5,dmg:1,type:'normal',color:'#ff4444'};
    if(kind==='pillar')h.vis='pillar';
    api.set('enemy',amount);G.Hazards.clear();G.FX.clear();
    const obj=G.Hazards.add(h,true);
    const events=[],originalBeam=G.FX.beam,originalBurst=G.FX.burst;
    G.FX.beam=function(...args){events.push(['beam',api.activeRole]);return originalBeam.apply(this,args);};
    G.FX.burst=function(...args){events.push(['burst',api.activeRole]);return originalBurst.apply(this,args);};
    c.clearRect(0,0,256,192);
    let warning,impact,hitBefore,hitAfter,cleared;
    try{
     c.save();c.translate(-offset,-offset);
     try{G.Hazards.draw(c);}finally{c.restore();}
     warning=pixels();hitBefore=obj.hit;
     G.Hazards.update(.5);
     hitAfter=obj.hit;
     c.clearRect(0,0,256,192);c.save();c.translate(-offset,-offset);
     try{G.FX.draw(c);}finally{c.restore();}
     impact=pixels();
     G.Hazards.update(.31);cleared=G.Hazards.count===0;
    }finally{
     G.FX.beam=originalBeam;G.FX.burst=originalBurst;
     G.Hazards.clear();G.FX.clear();
    }
    return {warning,impact,events,hitBefore,hitAfter,cleared,roleAfter:api.activeRole};
   }
   const hazards=['beam','zone','pillar'].map(kind=>({kind,full:hazard(kind,100),reduced:hazard(kind,25)}));
   G.FX.clear();api.set('self',35);api.set('ally',45);api.set('enemy',25);
   return {before,trim,after,kept,reloaded,retainedImage,pressure,pressureKept,pressureRecent,pressureExternal,pressureReloaded,draws,oldCount:old.length,newCount:G.Projectiles.count,vfx:G.VFX.cacheStats(),samples,enemyFull,enemyReduced,allyFull,allyReduced,hazards};
  });
  assert.ok(data.trim.dropped>=1);assert.ok(data.after.sheets<data.before.sheets);assert.equal(data.kept,true);assert.equal(data.reloaded,true);assert.equal(data.retainedImage,true);
  assert.ok(data.pressure.dropped>=1);assert.ok(data.pressure.after<data.pressure.before);assert.ok(data.pressure.after>data.pressure.budget);assert.equal(data.pressureKept,true);assert.equal(data.pressureRecent,true);assert.equal(data.pressureExternal,true);assert.equal(data.pressureReloaded,true);
  assert.ok(data.draws.includes(.25));assert.equal(data.oldCount,data.newCount);assert.ok(data.vfx.entries<=data.vfx.cap);
  for(const row of data.samples){assert.ok(row.full.count>0,row.kind);if(row.kind==='warning')assert.deepEqual(row.hidden,row.full);else assert.equal(row.hidden.count,0,row.kind);}
  for(const [full,reduced] of [[data.enemyFull,data.enemyReduced],[data.allyFull,data.allyReduced]])assert.ok(reduced.alpha>0&&reduced.alpha<full.alpha);
  for(const {kind,full,reduced} of data.hazards){
   assert.ok(full.warning.count>0,kind);
   assert.deepEqual(reduced.warning,full.warning,'Danger telegraph changed '+kind);
   for(const row of [full,reduced]){
    assert.equal(row.hitBefore,false);assert.equal(row.hitAfter,true);assert.equal(row.cleared,true);assert.equal(row.roleAfter,null);
    assert.ok(row.events.length>0);assert.ok(row.events.every(e=>e[1]==='enemy'),'Missing hostile visual role '+kind);
    assert.ok(row.impact.count>0,'Invisible impact '+kind);
   }
   if(kind==='beam')assert.ok(reduced.impact.alpha<full.impact.alpha,'Beam impact did not fade');
  }
  assert.deepEqual(errors,[]);
  data.keyboard=keyboard;data.pad=pad;
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(data,null,2));
  console.log('ENGINE_P0_RENDER_AND_KEYBOARD='+JSON.stringify(data));
  assert.deepEqual(keyboard,{focused:true,right:40,left:35,hostileFloor:25,hostileMax:100});
  assert.deepEqual(pad,{selected:true,right:50,left:45});
  console.log('ENGINE_P0_NATIVE_PASS='+JSON.stringify(data));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
