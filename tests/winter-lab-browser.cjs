'use strict';
// Real compiled research room. Compare geometry with and without decorations,
// validate the full scene and real hit targets on desktop and narrow screens.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const out=path.resolve('dist/december-season-qa');fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const reports=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const sizes=[[1280,920],[844,390],[667,375],[640,360],[568,320],[390,844]];
  for(const [width,height] of sizes){
   const context=await browser.newContext({viewport:{width,height},hasTouch:width<900,isMobile:width<900});
   const page=await context.newPage(),errors=[],failed=[];
   page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400&&r.url().includes('/winter-2026/'))failed.push(r.url());});
   try{
    await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;window.__pkmsvvWinterReplayQA=true;const now=Date.now.bind(Date);window.__winterLabDate=Date.parse('2026-12-15T12:00:00Z');Date.now=()=>window.__winterLabDate;});
    await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVWinterLab&&!!window.PKMSVVStationSkinEconomy,null,{timeout:40000});
    await page.evaluate(()=>{
     const s=G.DB.save;Object.assign(s,{partner:25,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true,pkmsvvChapter7Seen:true});
     s.owned={...s.owned,25:{at:1}};
     if(G.DB.commit(true)!==true)throw Error('Disposable QA save failed');
     G.Flow.goMenu();document.querySelector('#pkmsvv-menu-wiki').click();
    });
    const room=page.locator('.pkmsvv-research-room');
    await page.waitForFunction(()=>{const e=document.querySelector('.pkmsvv-research-room');return e?.dataset.researchArtMode==='approved-v3'&&e.dataset.winterLab==='winter-lights-2026'&&e.querySelectorAll('.pkmsvv-lab-v3-layer').length===6&&e.querySelectorAll('[data-winter-skin]').length===5&&e.querySelectorAll('.pkmsvv-lab-winter-part').length===10&&e.querySelectorAll('.pkmsvv-lab-winter-backdrop').length===1&&[...e.querySelectorAll('.pkmsvv-lab-v3-layer,.pkmsvv-lab-winter-part,.pkmsvv-lab-winter-backdrop')].every(i=>i.complete&&i.naturalWidth>0);},null,{timeout:25000});
    const geometry=await room.evaluate(async e=>{
     const api=G.PKMSVVWinterLab,m=await fetch('images/coop-lab/research-v3/manifest.json').then(r=>r.json());
     const bound=n=>{const b=n.getBoundingClientRect();return {left:b.left,top:b.top,right:b.right,bottom:b.bottom,width:b.width,height:b.height};};
     const snapshot=()=>({room:bound(e),panel:bound(e.closest('.pkmsvv-research-panel')),header:bound(e.closest('.pkmsvv-research-panel').querySelector('.pkmsvv-pc-header')),hotspots:[...e.querySelectorAll('[data-research-hotspot]')].map(b=>{
      const t=bound(b),tag=bound(b.querySelector('.pkmsvv-research-hotspot-tag')),copy=bound(b.querySelector('.pkmsvv-research-tag-copy'));
      const hit=document.elementFromPoint(t.left+t.width/2,t.top+t.height/2)?.closest('[data-research-hotspot]')===b;
      return {id:b.dataset.researchHotspot,rect:t,label:tag,text:copy,hit};
     }),sprites:[...e.querySelectorAll('.pkmsvv-lab-v3-layer')].map(i=>({id:i.dataset.labLayer,skin:i.dataset.labSkin,src:i.getAttribute('src'),winter:i.dataset.winterSkin||null,rect:bound(i)}))});
     api.layout(e);const beforeSave=JSON.stringify(G.DB.save),decorated=snapshot();
     const skinsReady=[...e.querySelectorAll('[data-winter-skin]')].every(n=>{const p=m.layers.find(x=>x.id===n.dataset.winterSkin);return p&&n.complete&&n.naturalWidth===p.w&&n.naturalHeight===p.h;});
     const parts=[...e.querySelectorAll('.pkmsvv-lab-winter-part')].map(n=>({id:n.dataset.winterPart,rect:bound(n),pointer:getComputedStyle(n).pointerEvents,visible:getComputedStyle(n).visibility==='visible',placement:n.dataset.winterPlacement,aria:n.getAttribute('aria-hidden'),ready:n.complete&&n.naturalWidth>0}));
     const plate=e.querySelector('.pkmsvv-lab-winter-backdrop');
     const plateInfo={rect:bound(plate),ready:plate.complete&&plate.naturalWidth===1500&&plate.naturalHeight===1049,pointer:getComputedStyle(plate).pointerEvents,z:getComputedStyle(plate).zIndex,aria:plate.getAttribute('aria-hidden'),first:e.firstElementChild===plate,underSkins:[...e.querySelectorAll('.pkmsvv-lab-v3-layer')].every(n=>Number(getComputedStyle(n).zIndex)>Number(getComputedStyle(plate).zIndex))};
     window.__winterLabDate=Date.parse('2027-01-01T00:00:00+07:00');
     window.dispatchEvent(new Event('pageshow'));
     if(e.dataset.labTheme!=='classic'||e.querySelector('[data-winter-skin],.pkmsvv-lab-winter-part,.pkmsvv-lab-winter-backdrop'))throw Error('Lab did not revert automatically at midnight');
     if(document.querySelector('#pkmsvv-winter-calendar-entry'))throw Error('Expired calendar still mounted');
     const inactive=api.apply(e,m),off=e.querySelectorAll('.pkmsvv-lab-winter-part').length,plateOff=e.querySelectorAll('.pkmsvv-lab-winter-backdrop').length,classic=snapshot();
     window.__winterLabDate=Date.parse('2026-12-15T12:00:00Z');
     G.Settings.set('quality','low');api.apply(e,m);api.apply(e,m);
     const lowCount=e.querySelectorAll('.pkmsvv-lab-winter-part').length;
     const lowSkins=e.querySelectorAll('[data-winter-skin]').length;
     return {decorated,classic,parts,plateInfo,plateOff,skinsReady,lowSkins,lowPlateCount:e.querySelectorAll('.pkmsvv-lab-winter-backdrop').length,inactive,off,lowCount,saveSame:beforeSave===JSON.stringify(G.DB.save)};
    });
    // Preserve useful diagnostics even if the first viewport fails.
    fs.writeFileSync(path.join(out,'research-winter-geometry-'+width+'x'+height+'.json'),JSON.stringify(geometry,null,2));
    console.log('WINTER_LAB_GEOMETRY='+JSON.stringify({width,height,room:geometry.decorated.room,hotspots:geometry.decorated.hotspots,parts:geometry.parts.map(p=>({id:p.id,rect:p.rect,visible:p.visible,placement:p.placement}))}));
    const g=geometry.decorated,inside=(a,b)=>a.left>=b.left-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1;
    const layoutOnly=state=>({...state,sprites:state.sprites.map(({src,winter,...rest})=>rest)});
    assert.deepEqual(layoutOnly(g),layoutOnly(geometry.classic),'Event skin must never change station geometry, selected ownership or hitbox');
    assert.equal(geometry.skinsReady,true);assert.equal(geometry.lowSkins,5);
    for(const skin of g.sprites){
     const old=geometry.classic.sprites.find(x=>x.id===skin.id);assert.equal(old.winter,null);
     if(skin.id==='crest'){assert.equal(skin.src,old.src);continue;}
     assert.equal(skin.winter,skin.id);assert.ok(skin.src.endsWith('/'+skin.id+'-winter-2026.png'));assert.notEqual(skin.src,old.src);
    }
    assert.ok(g.room.left>=0&&g.room.right<=width+1,'Horizontal room crop');
    assert.ok(g.room.top>=g.header.bottom-1&&g.room.bottom<=Math.min(height,g.panel.bottom)+1,'Room crop '+JSON.stringify(g));
    assert.ok(Math.abs(g.room.width/g.room.height-1500/1049)<.045,'Room aspect ratio');
    assert.equal(g.hotspots.length,5);
    for(const h of g.hotspots){
     assert.ok(h.hit&&h.rect.width>=44&&h.rect.height>=44,'Untappable station '+JSON.stringify(h));
     assert.ok(inside(h.label,g.room)&&inside(h.text,h.label),'Cropped station label/text '+JSON.stringify(h));
    }
    for(const p of geometry.parts){
     assert.ok(p.ready&&p.visible&&p.pointer==='none'&&p.aria==='true'&&inside(p.rect,g.room),'Invalid decor '+JSON.stringify(p));
     for(const h of g.hotspots)assert.ok(p.rect.right<=h.label.left+1||p.rect.left>=h.label.right-1||p.rect.bottom<=h.label.top+1||p.rect.top>=h.label.bottom-1,'Decor intersects label '+p.id+'/'+h.id+' '+JSON.stringify({decor:p.rect,label:h.label}));
    }
    const plate=geometry.plateInfo;
    assert.ok(plate.ready&&plate.pointer==='none'&&plate.aria==='true'&&plate.first&&plate.underSkins&&plate.z==='0'&&inside(plate.rect,g.room),'Invalid seasonal backdrop '+JSON.stringify(plate));
    assert.ok(Math.abs(plate.rect.width-g.room.width)<=8&&Math.abs(plate.rect.height-g.room.height)<=8,'Seasonal plate size changed');
    assert.equal(geometry.plateOff,0);assert.equal(geometry.lowPlateCount,1);
    assert.equal(geometry.inactive,false);assert.equal(geometry.off,0);assert.equal(geometry.lowCount,10);assert.equal(geometry.saveSame,true);
    await page.waitForFunction(()=>[...document.querySelectorAll('.pkmsvv-lab-winter-part,.pkmsvv-lab-winter-backdrop,[data-winter-skin]')].every(i=>i.complete&&i.naturalWidth>0));
    await page.screenshot({path:path.join(out,'research-winter-'+width+'x'+height+'.png')});
    // Background chooser: real clicks, independent seasonal machine sources,
    // locked full theme, exact save unchanged and persisted device preference.
    if(width===1280||width===844){
     const launch=page.locator('[data-research-backdrop]');
     const activate=locator=>width<900?locator.tap():locator.click();
     const chooser=page.locator('#pkmsvv-lab-background-picker');
     const openChooser=async()=>{
      await activate(launch);await chooser.waitFor({state:'visible'});
      const input=await chooser.evaluate(root=>{
       const lab=document.getElementById('pkmsvv-wiki-overlay'),btn=root.querySelector('[data-lab-theme-option="classic"]'),r=btn.getBoundingClientRect();
       return {top:Number(getComputedStyle(root).zIndex)>Number(getComputedStyle(lab).zIndex),
        hit:document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest('button')===btn,
        inert:lab.inert,hidden:lab.getAttribute('aria-hidden'),nav:G.PKMSVVModalNavQA.active()?.id};
      });
      assert.deepEqual(input,{top:true,hit:true,inert:true,hidden:'true',nav:'pkmsvv-lab-background-picker'});
     };
     await openChooser();
     assert.equal(await chooser.locator('[data-lab-theme-option="full"]').isDisabled(),true);
     // Decode all three real composed thumbnails; no raw backdrop fallback.
     const thumbs=await chooser.locator('.pkmsvv-lab-background-thumb').evaluateAll(async imgs=>Promise.all(imgs.map(async img=>{
      await img.decode();const r=img.getBoundingClientRect();
      return {id:img.dataset.theme,src:img.getAttribute('src'),w:img.naturalWidth,h:img.naturalHeight,ratio:r.width/r.height};
     })));
     assert.equal(thumbs.length,3);
     for(const thumb of thumbs){assert.equal(thumb.w,600);assert.equal(thumb.h,420);assert.ok(thumb.src.endsWith('/background-'+thumb.id+'-preview.png'));assert.ok(Math.abs(thumb.ratio-600/420)<.06);}
     assert.equal(new Set(thumbs.map(t=>t.src)).size,3);
     await page.screenshot({path:path.join(out,'research-background-picker-'+width+'x'+height+'.png')});
     // Test Escape on desktop and the actual standard Gamepad API B path
     // using a temporary synthetic device (no physical controller attached).
     if(width===1280)await page.keyboard.press('Escape');
     else await page.evaluate(()=>{
      const desc=Object.getOwnPropertyDescriptor(navigator,'getGamepads'),index=G.PKMSVVPadOrb?.bindings?.()?.back??1;
      let down=false;
      try{
       Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[{connected:true,axes:[0,0],buttons:Array.from({length:17},(_,i)=>({pressed:down&&i===index,value:down&&i===index?1:0}))}]});
       G.PKMSVVModalNavQA.pollModal();down=true;G.PKMSVVModalNavQA.pollModal();down=false;G.PKMSVVModalNavQA.pollModal();
      }finally{if(desc)Object.defineProperty(navigator,'getGamepads',desc);else delete navigator.getGamepads;}
     });
     await chooser.waitFor({state:'detached'});
     assert.equal(await page.locator('#pkmsvv-wiki-overlay').evaluate(el=>el.inert||el.getAttribute('aria-hidden')==='true'),false);
     await openChooser();
     const saveBefore=await page.evaluate(()=>JSON.stringify(G.DB.save));
     await activate(chooser.locator('[data-lab-theme-option="classic"]'));
     assert.equal(await room.getAttribute('data-lab-theme'),'classic');
     assert.equal(await room.locator('[data-winter-skin]').count(),5);
     assert.equal(await room.locator('.pkmsvv-lab-winter-backdrop').count(),0);
     await openChooser();await activate(chooser.locator('[data-lab-theme-option="winter"]'));
     assert.equal(await room.getAttribute('data-lab-theme'),'winter');
     assert.equal(await page.evaluate(()=>localStorage.getItem(G.PKMSVVWinterLab.themeKey)),'winter');
     assert.equal(await page.evaluate(()=>JSON.stringify(G.DB.save)),saveBefore);
     await page.waitForFunction(()=>[...document.querySelectorAll('.pkmsvv-lab-winter-part,.pkmsvv-lab-winter-backdrop,[data-winter-skin]')].every(i=>i.complete&&i.naturalWidth>0));
     // Isolated real registry status uses existing effective rank definitions.
     if(width===1280){
      const maxed=await page.evaluate(()=>{
       const s=G.DB.save,m=window.PKMSVVResearchMachines,api=G.PKMSVVWinterLab;
       if(!m?.status)return false;
       s.pkmsvvCoopLab={...s.pkmsvvCoopLab,machineUnlocked:true};
       const ranks={};for(const id of api.skins)for(const row of m.status(s,id).stats)ranks[row.id]=row.max;
       s.pkmsvvResearchRanks=ranks;
       return api.maxedCount(s,m)===5;
      });
      assert.equal(maxed,true,'Real rank registry must recognize all five maxed stations');
      await openChooser();assert.equal(await chooser.locator('[data-lab-theme-option="full"]').isDisabled(),false);
      await activate(chooser.locator('[data-lab-theme-option="full"]'));
      assert.equal(await room.getAttribute('data-lab-theme'),'full');
      await room.locator('.pkmsvv-lab-full-backdrop').evaluate(img=>img.decode());
      assert.equal(await room.locator('[data-winter-skin]').count(),5);
      await page.waitForFunction(()=>[...document.querySelectorAll('[data-winter-skin]')].every(i=>i.complete&&i.naturalWidth>0));
      await page.screenshot({path:path.join(out,'research-full-background-seasonal-1280x920.png')});
      // Full is a permanent year-round background, not a second winter theme.
      // Reopen the actual room with real upgraded art after season expiry.
      await page.evaluate(()=>{window.__winterLabDate=Date.parse('2027-01-01T00:00:00+07:00');G.PKMSVVWiki.open();});
      await page.waitForFunction(()=>{const e=document.querySelector('.pkmsvv-research-room');return e?.dataset.labTheme==='full'&&e.querySelectorAll('[data-winter-skin]').length===0&&e.querySelectorAll('.pkmsvv-lab-v3-layer').length===6&&[...e.querySelectorAll('.pkmsvv-lab-v3-layer,.pkmsvv-lab-full-backdrop')].every(i=>i.complete&&i.naturalWidth>0);});
      assert.equal(await room.locator('.pkmsvv-lab-v3-layer[data-lab-skin$="_advanced"]').count(),5);
      await page.screenshot({path:path.join(out,'research-full-background-1280x920.png')});
      await openChooser();assert.equal(await chooser.locator('[data-lab-theme-option="winter"]').isDisabled(),true);
      await activate(chooser.locator('[data-lab-theme-option="classic"]'));
      await page.waitForFunction(()=>document.querySelector('.pkmsvv-research-room')?.dataset.labTheme==='classic');
      await page.screenshot({path:path.join(out,'research-classic-background-maxed-1280x920.png')});
     }
    }
    // Actual viewport resize on the same live room: no reopening to hide
    // stale positions; observer must relayout independently.
    if(width===844&&height===390){
     await page.setViewportSize({width:640,height:360});
     await page.waitForFunction(()=>{
      const e=document.querySelector('.pkmsvv-research-room'),b=e.getBoundingClientRect(),parts=[...e.querySelectorAll('.pkmsvv-lab-winter-part')],labels=[...e.querySelectorAll('.pkmsvv-research-hotspot-tag')].map(n=>n.getBoundingClientRect());
      return parts.length===10&&parts.every(n=>{const p=n.getBoundingClientRect();return getComputedStyle(n).visibility==='visible'&&p.left>=b.left&&p.right<=b.right&&p.top>=b.top&&p.bottom<=b.bottom&&labels.every(h=>p.right<=h.left+1||p.left>=h.right-1||p.bottom<=h.top+1||p.top>=h.bottom-1);});
     },null,{timeout:10000});
     await page.screenshot({path:path.join(out,'research-winter-live-resize.png')});
    }
    assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
    reports.push({width,height,...geometry});
    fs.writeFileSync(path.join(out,'winter-lab-report.json'),JSON.stringify(reports,null,2));
   }catch(e){await page.screenshot({path:path.join(out,'research-winter-failure-'+width+'x'+height+'.png'),timeout:5000}).catch(()=>{});throw e;}
   finally{await context.close();}
  }
  console.log('WINTER_LAB_NATIVE_PASS='+JSON.stringify(reports.map(x=>({width:x.width,height:x.height,decor:x.parts.length,room:x.decorated.room,hitTargets:x.decorated.hotspots.length,saveSame:x.saveSame,off:x.off}))));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
