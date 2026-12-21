'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
// A WebView may publish its portrait inset after landscape layout is stable.
// A position-only change does not fire ResizeObserver on the toolbar.
async function rotateHome(p,ctx,fixture){
 const cdp=await ctx.newCDPSession(p);
 const inset=top=>cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top,left:0,right:0,bottom:0}});
 const settle=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))));
 const original=await p.evaluate(()=>G.Settings.get('pkmsvvTheme')||'light');
 try{
  for(const theme of ['light','dark']){
   await p.evaluate(t=>G.Settings.set('pkmsvvTheme',t),theme);
   for(const immersive of [false,true]){
    await p.evaluate(native=>{
     for(const name of ['pkmsvv-native-android','pkmsvv-native-immersive'])
      document.documentElement.classList.toggle(name,native);
    },immersive);
    await p.setViewportSize({width:432,height:960});await settle();await inset(32);await settle();
    await inset(0);await p.setViewportSize({width:960,height:432});await settle();
    for(const late of [54,0]){
     await inset(late);await settle();
     const state=await p.evaluate(()=>{
      const rect=s=>document.querySelector(s).getBoundingClientRect();
      const bar=rect('#topbar'),left=rect('#scr-menu .menu-left'),right=rect('#scr-menu .menu-right');
      const first=document.querySelector('#scr-menu .menu-right .menu-list button:not([hidden])');
      const r=first.getBoundingClientRect();
      return {top:bar.top,bottom:bar.bottom,left:left.top,right:right.top,logo:rect('#scr-menu .logo').top,
       first:r.top,clickable:first.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))};
     });
     const detail=JSON.stringify({theme,immersive,late,state});
     assert.ok(Math.abs(state.top-(7+(immersive?0:late)))<=1,detail);
     for(const key of ['left','right','logo','first'])assert.ok(state[key]>=state.bottom,detail);
     assert.ok(state.left-state.bottom<=8&&state.right-state.bottom<=8&&state.clickable,detail);
    }
   }
  }
 }finally{
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{}});await cdp.detach();
  await p.evaluate(t=>{
   document.documentElement.classList.remove('pkmsvv-native-android','pkmsvv-native-immersive');
   G.Settings.set('pkmsvvTheme',t);
  },original);
  await p.setViewportSize({width:fixture.width,height:fixture.height});await settle();
 }
}
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const report=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  for(const fixture of [{lang:'vi',width:926,height:416,dpr:2},{lang:'vi',width:844,height:390,dpr:2},{lang:'en',width:1280,height:576,dpr:1},{lang:'fr',width:926,height:416,dpr:2},{lang:'zh-Hant',width:926,height:416,dpr:2}]){
   const ctx=await browser.newContext({viewport:{width:fixture.width,height:fixture.height},deviceScaleFactor:fixture.dpr,hasTouch:fixture.dpr===2,isMobile:fixture.dpr===2,serviceWorkers:'block'});
   await ctx.addInitScript(l=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang',l);localStorage.setItem('ps.accounts',JSON.stringify({pkmsvv_offline:{name:'QA Trainer',created:1,localOnly:true}}));},fixture.lang);
   const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));
   await p.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>G.DB?.save&&G.PKMSVVMenuCleanQA&&G.PKMSVVBoxHubUI,null,{timeout:60000});
   await p.evaluate(()=>{
    const s=G.DB.save;Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,coins:27247});
    s.owned={...s.owned,25:{at:1},179:{at:1},251:{at:1},2:{at:1}};s.shiny={...s.shiny,25:{at:1}};
    if(!G.PKMSVVBox.validBox(s))G.PKMSVVBox.persistMigration();G.DB.commit(true);G.Flow.goMenu();
   });
   await p.waitForFunction(()=>{const h=document.getElementById('scr-menu'),b=document.getElementById('topbar'),l=h.querySelector('.menu-left'),r=h.querySelector('.menu-right');return h.style.getPropertyValue('--pkmsvv-home-header-space')&&l.getBoundingClientRect().top>=b.getBoundingClientRect().bottom-1&&r.getBoundingClientRect().top>=b.getBoundingClientRect().bottom-1;},null,{timeout:8000});
   if(fixture.lang==='vi'&&fixture.width===926)await rotateHome(p,ctx,fixture);
   const initial=await p.evaluate(()=>{
    const h=document.getElementById('scr-menu'),l=h.querySelector('.menu-left'),r=h.querySelector('.menu-right'),b=document.getElementById('topbar');
    l.scrollTop=0;r.scrollTop=0;const logo=l.querySelector('.logo .t1').getBoundingClientRect();
    return {toolbar:b.getBoundingClientRect().bottom,left:l.getBoundingClientRect().top,right:r.getBoundingClientRect().top,logo:logo.top,logoRight:logo.right,leftRight:l.getBoundingClientRect().right,order:[...r.querySelector('.menu-list').children].map(el=>el.id||el.dataset.go||el.textContent.slice(0,20))};
   });
   assert.ok(initial.logo>=initial.toolbar-1&&initial.logoRight<=initial.leftRight+2,'home title overlap '+JSON.stringify(initial));
   for(const v of ['1','0']){
    const button=p.locator('#menu-shiny [data-v="'+v+'"]');await button.scrollIntoViewIfNeeded();await button.click();
    await p.waitForFunction(v=>String(+!!G.DB.save.partnerShiny)===v,v);
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const state=await p.evaluate(()=>{
     const h=document.getElementById('scr-menu'),b=document.getElementById('topbar'),l=h.querySelector('.menu-left'),r=h.querySelector('.menu-right');
     return {lang:G.I18n.lang,left:l.getBoundingClientRect().top,right:r.getBoundingClientRect().top,toolbar:b.getBoundingClientRect().bottom,order:[...r.querySelector('.menu-list').children].map(el=>el.id||el.dataset.go||el.textContent.slice(0,20)),shop:h.querySelector('[data-go="shop"]').innerText,goal:h.querySelector('#menu-goals-sub').textContent};
    });
    assert.equal(state.lang,fixture.lang);assert.ok(state.left>=state.toolbar-1&&state.right>=state.toolbar-1);
    assert.deepEqual(state.order,initial.order,'menu reordering/jumping after actual variant click');
    assert.doesNotMatch(state.goal,/premios? por recoger|Misiones, logros y perfil/);
   }
   await p.evaluate(()=>G.PKMSVVBoxHubUI.openBox('info'));
   const title=p.locator('.pkmbx-hub-team-title'),six=p.locator('#pkmbx-six'),toggle=p.locator('#pkmbx-box-filter-toggle');
   await title.waitFor({state:'visible'});assert.equal(await six.locator('.pkmbx-team-slot').count(),6);
   const geometry=()=>p.evaluate(()=>{
    const q=s=>document.querySelector(s),R=s=>{const e=q(s),r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:r.height,left:r.left,right:r.right,scrollHeight:e.scrollHeight,clientHeight:e.clientHeight}};
    return {title:R('.pkmbx-hub-team-title'),titleText:R('.pkmbx-hub-team-title h3'),count:R('#pkmbx-team-count'),six:R('#pkmbx-six'),tools:R('.pkmbx-hub-tools'),filter:R('#pkmbx-box-filter-fields'),frame:R('.pkmbx-box-frame'),rail:R('.pkmbx-hub-left'),sidebar:R('.pkmbx-box-sidebar'),catalog:R('.pkmbx-box-catalog'),query:R('#pkmbx-query'),toggle:R('#pkmbx-box-filter-toggle')};
   });
   const before=await geometry();
   assert.ok(before.titleText.top>=before.title.top-1&&before.titleText.bottom<=before.title.bottom+1&&before.count.bottom<=before.title.bottom+1,'team title clipped '+JSON.stringify(before));
   assert.ok(before.title.bottom<=before.six.top+1,'team title overlaps slots');
   assert.equal(await toggle.isVisible(),true,'Filter toggle must remain available on desktop and touch');
   assert.ok(before.query.height>0&&before.toggle.height>=34&&before.query.left>=before.sidebar.left-2&&before.toggle.right<=before.sidebar.right+2,'Search and Filter fit sidebar '+JSON.stringify(before));
   await toggle.click();await p.locator('#pkmbx-ready').check();
   const expanded=await geometry();
   assert.ok(expanded.filter.height>0,'Filter did not open '+JSON.stringify(expanded));
   const separated=expanded.frame.right<=expanded.sidebar.left+2||expanded.sidebar.bottom<=expanded.frame.top+2;
   assert.ok(separated&&expanded.filter.left>=expanded.sidebar.left-2&&expanded.filter.right<=expanded.sidebar.right+2,'Filter overlaps collection '+JSON.stringify(expanded));
   assert.ok(expanded.frame.height>=60,'Expanded filter must not collapse the catalog');
   await toggle.click();
   const collapsed=await geometry();assert.equal(collapsed.filter.height,0);assert.ok(collapsed.frame.height>=60);
   assert.deepEqual(errors,[]);report.push({...fixture,home:initial,box:before});await ctx.close();
  }
  fs.mkdirSync('dist/home-box-layout-qa',{recursive:true});fs.writeFileSync('dist/home-box-layout-qa/report.json',JSON.stringify(report,null,2));
  console.log('HOME_BOX_LAYOUT_3000030_PASS='+JSON.stringify({profiles:report.length,realVariantClicks:true,headerSeparated:true,lateRotationInset:true,teamSix:true,filterInFlow:true}));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
