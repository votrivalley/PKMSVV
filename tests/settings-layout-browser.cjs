'use strict';
// User screenshot regression: tabs shrink vertically when the native updater
// and long controls content share the short Settings flex column.
// Run real compiled game, not a mock DOM; only the native updater bridge is
// simulated (actual signed install-over has a separate release gate).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const reports=[],errors=[],out='dist/settings-layout-qa';fs.mkdirSync(out,{recursive:true});
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const languages=['vi','en','fr','it','pt-BR','zh-Hans','zh-Hant'];
  const profiles=[...languages.map(lang=>({lang,touch:true,native:true,sizes:[[925,416],[844,390],[640,360]]})),{lang:'vi',touch:false,native:false,sizes:[[1280,800],[844,390]]}];
  for(const profile of profiles){
   const {lang,touch,native,sizes}=profile;
   const c=await browser.newContext({viewport:{width:sizes[0][0],height:sizes[0][1]},hasTouch:touch,reducedMotion:'reduce'});
   const p=await c.newPage();p.on('pageerror',e=>errors.push({lang,error:e.message}));
   await p.addInitScript(({lang,native})=>{
    localStorage.setItem('ps.lang',lang);window.__pkmsvvPippiGuideQABypass=true;
    if(native){const status=async()=>({phase:'idle',auto:false,build:3000032,ready:false});window.Capacitor={isNativePlatform:()=>true,Plugins:{PKMSVVUpdater:{status,check:status,download:status,install:status,setAuto:status}}};}
   },{lang,native});
   await p.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>G.DB?.save&&G.SettingsUI&&G.PKMSVVAppUpdates&&G.PKMSVVLocale,null,{timeout:45000});
   await p.evaluate(async()=>{const s=G.DB.save;Object.assign(s,{starter:25,partner:25,pkmsvvStorySeen:true,pkmsvvNameChosen:true});s.owned={...s.owned,25:{at:1}};G.Flow.goMenu();G.SettingsUI.open('sound');await document.fonts.ready;});
   if(native)await p.locator('#pkmsvv-update-open').waitFor({state:'visible',timeout:10000});
   for(const [width,height] of sizes){
    await p.setViewportSize({width,height});
    let result;
    try{result=await p.evaluate(async({native,touch,lang})=>{
     const el=id=>document.getElementById(id),root=el('scr-settings'),panel=root.querySelector('.box.settings'),tabs=el('set-tabs'),body=el('set-body'),footer=el('pkmsvv-update-open'),header=panel.querySelector('.row'),visible=e=>e&&e.getClientRects().length>0;
     const rect=e=>{const r=e.getBoundingClientRect();return{left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
     const contain=(outer,inner,tol=1.5)=>inner.left>=outer.left-tol&&inner.top>=outer.top-tol&&inner.right<=outer.right+tol&&inner.bottom<=outer.bottom+tol;
     const targets=e=>{const r=rect(e);return document.elementsFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);};
     const hit=e=>{const target=targets(e)[0];return e===target||e.contains(target);};
     const hitDetails=e=>targets(e).slice(0,8).map(n=>({tag:n.tagName,id:n.id,cls:String(n.className),pointer:getComputedStyle(n).pointerEvents,z:getComputedStyle(n).zIndex}));
     const fail=(ok,msg,data)=>{if(!ok)throw Error(msg+' '+JSON.stringify({lang,native,touch,width:innerWidth,height:innerHeight,active:G.PKMSVVModalNavQA?.active?.()?.id,data}));};
     const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     // A transient startup/transition overlay can temporarily intercept the real button.
     // Wait only a bounded interval; persistent interception remains a hard failure.
     const awaitHits=async elements=>{const until=performance.now()+4500;while(!elements.every(hit)&&performance.now()<until)await new Promise(r=>setTimeout(r,75));return elements.every(hit);};
     const awaitHit=e=>awaitHits([e]);
     const keys=['sound','gfx','ctl','about'],all=()=>[...tabs.querySelectorAll('button')].filter(visible);
     fail(keys.every(k=>all().some(b=>b.dataset.t===k)),'Missing main Settings tab',all().map(b=>b.dataset.t));
     if(touch)fail(all().length===4,'Touch Settings should have exactly four visible tabs',all().map(b=>b.dataset.t));
     fail(!!footer===native,'Native-only update footer',native);
     const cases=[];
     for(const key of keys){
      const button=tabs.querySelector('[data-t="'+key+'"]');
      body.scrollTop=0;await frame();fail(await awaitHit(button),'Tab not clickable before switch',{key,rect:rect(button),targets:hitDetails(button)});button.click();await frame();await document.fonts.ready;await frame();
      fail(button.classList.contains('on'),'Actual tab did not switch',key);
      const chrome=footer?[...all(),footer]:all();
      fail(await awaitHits(chrome),'Settings chrome intercepted',{key,blocked:chrome.filter(b=>!hit(b)).map(b=>({id:b.id,tab:b.dataset.t,rect:rect(b),targets:hitDetails(b)}))});
      const viewport={left:0,top:0,right:innerWidth,bottom:innerHeight},pr=rect(panel),tr=rect(tabs),br=rect(body),hr=rect(header),fr=footer?rect(footer):null;
      fail(contain(viewport,pr)&&contain(pr,hr)&&contain(pr,tr)&&contain(pr,br),'Panel or chrome outside viewport',{pr,hr,tr,br,viewport});
      fail(hr.bottom<=tr.top+1&&tr.bottom<=br.top+1&&br.height>=64,'Insufficient or overlapping body',{hr,tr,br});
      for(const b of all()){
       const r=rect(b),range=document.createRange();range.selectNodeContents(b);const textRects=[...range.getClientRects()].filter(x=>x.width>0&&x.height>0);
       fail(r.height>=34&&contain(tr,r)&&textRects.length&&textRects.every(x=>contain(r,x)),'Clipped tab',{key:b.dataset.t,r,tr,textRects:textRects.map(x=>x.toJSON())});
       fail(hit(b),'Unreachable tab',{key:b.dataset.t,r,targets:hitDetails(b)});
      }
      if(footer){fail(contain(pr,fr)&&br.bottom<=fr.top+1,'Updater footer overlaps scroll body',{br,fr,pr});fail(hit(footer),'Updater footer not clickable',{key,fr,targets:hitDetails(footer)});}
      const max=body.scrollHeight-body.clientHeight;body.scrollTop=body.scrollHeight;await frame();
      fail(Math.abs(body.scrollTop-max)<=2&&panel.scrollTop===0,'Cannot reach bottom of Settings',{max,scroll:body.scrollTop,outer:panel.scrollTop});
      const postTabs=rect(tabs),postPanel=rect(panel),postBody=rect(body),postFooter=footer?rect(footer):null;
      fail(Math.abs(postTabs.top-tr.top)<=1&&Math.abs(postTabs.bottom-tr.bottom)<=1&&(!footer||Math.abs(postFooter.top-fr.top)<=1),'Chrome moves on scroll',{key,before:{panel:pr,tabs:tr,body:br,footer:fr},after:{panel:postPanel,tabs:postTabs,body:postBody,footer:postFooter},scroll:body.scrollTop,max,outer:panel.scrollTop,panelHeight:getComputedStyle(panel).height});
      fail(await awaitHits(chrome),'Chrome becomes unreachable on scroll',{key,blocked:chrome.filter(b=>!hit(b)).map(b=>({id:b.id,tab:b.dataset.t,targets:hitDetails(b)}))});
      if(key==='ctl'&&innerHeight<=520)fail(max>0,'Controls fixture must exercise scrolling',max);
      cases.push({key,tabHeight:Math.round(tr.height),bodyHeight:Math.round(br.height),scrollRange:max,footer:!!footer,allTabsVisible:true});
     }
     return cases;
    },{native,touch,lang});
    // Independently verify actual browser pointer dispatch, not DOM .click alone.
    for(const key of ['sound','gfx','ctl','about']){
     const tab=p.locator('#set-tabs [data-t="'+key+'"]');
     await tab.click({timeout:6000});
     await p.waitForFunction(k=>document.querySelector('#set-tabs [data-t="'+k+'"]')?.classList.contains('on'),key,{timeout:3000});
    }
    if(native){
     await p.locator('#pkmsvv-update-open').click({timeout:5000});
     await p.locator('#pkmsvv-update-overlay').waitFor({state:'visible',timeout:5000});
     await p.locator('#pkmsvv-update-overlay [data-update-close]').click({timeout:5000});
     await p.locator('#pkmsvv-update-overlay').waitFor({state:'detached',timeout:5000});
    }
    }catch(error){
     console.error('SETTINGS_LAYOUT_FAILURE_PROFILE='+JSON.stringify({lang,touch,native,width,height}));
     await p.screenshot({path:path.join(out,'FAIL-'+lang+'-'+(native?'native':'web')+'-'+width+'x'+height+'.png')}).catch(()=>{});
     throw error;
    }
    reports.push({lang,touch,native,width,height,cases:result});
    if(lang==='vi'){
     for(const key of ['sound','gfx','ctl','about']){
      await p.evaluate(k=>{G.SettingsUI.open(k);document.getElementById('set-body').scrollTop=0;},key);
      await p.screenshot({path:path.join(out,(native?'native':'web')+'-'+width+'x'+height+'-'+key+'.png')});
     }
    }
   }
   await c.close();
  }
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({reports,physicalDevice:false},null,2));
  console.log('SETTINGS_FIXED_TABS_PASS='+JSON.stringify({languages:7,profiles:reports.length,tabs:reports.reduce((n,r)=>n+r.cases.length,0),fixedChrome:true,scrollBottom:true,nativeUpdaterFooter:true,physicalDevice:false}));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
