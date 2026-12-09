'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const out=path.resolve('dist/compact-upgrade-hub-qa');fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const reports=[];
  for(const lang of ['vi','en']){
   const context=await browser.newContext({viewport:{width:844,height:390},hasTouch:true});const p=await context.newPage(),errors=[];
   p.on('pageerror',e=>errors.push(String(e)));
   await p.addInitScript(lang=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang',lang);},lang);
   await p.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVBoxHubUI&&!!G.GlobalPowerUI,null,{timeout:45000});
   await p.evaluate(()=>{const s=G.DB.save;Object.assign(s,{partner:25,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true});s.owned[25]=s.owned[25]||{at:1};s.pupg[25]=s.pupg[25]||{};G.MenuUI.open();});
   assert.equal(await p.evaluate(()=>G.I18n.lang),lang);
   for(const [width,height]of [[320,568],[390,844],[640,360],[844,390],[932,430],[1280,800]]){
    await p.setViewportSize({width,height});
    await p.evaluate(()=>G.PKMSVVBoxHubUI.openUpgrades());
    await p.waitForFunction(()=>G.PKMSVVBoxHubUI.currentTab()==='upgrade');
    const state=await p.evaluate(()=>{
     const panel=document.querySelector('.pkmbx-upgrade-panel'),overlay=document.querySelector('#pkmsvv-pokebox-overlay'),inner=document.querySelector('#pkmbx-upgrade-overlay');
     const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,w:r.width,h:r.height};};
     const buttons=['pkmbx-upgrade-single','pkmbx-upgrade-team'].map(id=>{const el=document.getElementById(id),r=rect(el);return {...r,id,visible:el.contains(document.elementFromPoint(r.x+r.w/2,r.y+r.h/2))};});
     return {panel:rect(panel),header:rect(panel.querySelector('.pkmbx-head')),buttons,icons:panel.querySelectorAll('.pkmbx-upgrade-symbol').length,scroll:[overlay.scrollTop,inner.scrollTop,panel.scrollTop],overflow:panel.scrollWidth>panel.clientWidth+2,cards:[...panel.querySelectorAll('.pkmbx-upgrade-option')].map(rect)};
    });
    const check=(ok,msg)=>assert.ok(ok,msg+' '+JSON.stringify({lang,width,height,state}));
    check(state.icons===0&&state.scroll.every(x=>x===0)&&!state.overflow,'No stale scroll, decorative icon, or horizontal overflow');
    check(state.header.y>=0&&state.header.bottom<=height+1,'Header visible');
    for(const btn of state.buttons)check(btn.visible&&btn.h>=43&&btn.x>=state.panel.x-1&&btn.right<=state.panel.right+1&&btn.y>=state.panel.y&&btn.bottom<=Math.min(height,state.panel.bottom)+1,'Both action buttons visible and tappable without scrolling');
    if(width>height)check(Math.abs(state.cards[0].y-state.cards[1].y)<2,'Landscape cards remain side by side');
    if(width===844||width===390)await p.screenshot({path:path.join(out,lang+'-'+width+'x'+height+'.png')});
    reports.push({lang,width,height,buttons:state.buttons,scroll:state.scroll});
   }
   await p.setViewportSize({width:844,height:390});
   const before=await p.evaluate(()=>JSON.stringify({coins:G.DB.save.coins,pupg:G.DB.save.pupg,globalUpgrades:G.DB.save.globalUpgrades,pkmsvvResearchRanks:G.DB.save.pkmsvvResearchRanks}));
   await p.evaluate(()=>G.PKMSVVBoxHubUI.openUpgrades());
   await p.locator('#pkmbx-upgrade-single').tap();
   assert.equal(await p.evaluate(()=>G.UI.isOpen('scr-upgrades')),true);
   await p.locator('#scr-upgrades [data-back]').first().click();
   assert.equal(await p.evaluate(()=>G.PKMSVVBoxHubUI.currentTab()),'upgrade');
   // Keep the actual original team destination, whether research or legacy.
   await p.locator('#pkmbx-upgrade-team').tap();
   await p.waitForFunction(()=>G.UI.isOpen('scr-global-powerups')||!!document.querySelector('#pkmsvv-wiki-overlay'),null,{timeout:10000});
   assert.equal(await p.evaluate(()=>JSON.stringify({coins:G.DB.save.coins,pupg:G.DB.save.pupg,globalUpgrades:G.DB.save.globalUpgrades,pkmsvvResearchRanks:G.DB.save.pkmsvvResearchRanks})),before,'Navigation must not change upgrade balances');
   assert.deepEqual(errors,[]);await context.close();
  }
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(reports,null,2));
  console.log('COMPACT_UPGRADE_HUB_PASS='+JSON.stringify({profiles:reports.length,visibleActions:true,noScroll:true,realRoutes:true,saveSafe:true}));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
