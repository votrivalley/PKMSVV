'use strict';
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
const {startServer}=require('../lan-server/server.cjs');

async function contrast(page,selector,placeholder=false){
 const rows=await page.locator(selector).evaluateAll((nodes,placeholder)=>{
  const rgb=s=>s.match(/[\d.]+/g).map(Number);
  function luminance(s){
   const [r,g,b]=rgb(s).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
   return .2126*r+.7152*g+.0722*b;
  }
  return nodes.filter(n=>n.getClientRects().length&&(placeholder?n.placeholder:n.textContent.trim())).map(n=>{
   let bg=n;
   while(bg&&rgb(getComputedStyle(bg).backgroundColor)[3]===0)bg=bg.parentElement;
   const style=getComputedStyle(n,placeholder?'::placeholder':null),a=luminance(placeholder?style.color:style.webkitTextFillColor),b=luminance(getComputedStyle(bg).backgroundColor);
   return [(n.placeholder||n.textContent).slice(0,35),(Math.max(a,b)+.05)/(Math.min(a,b)+.05),style.opacity];
  });
 },placeholder);
 assert.ok(rows.length,selector);
 for(const [label,ratio,opacity] of rows)assert.ok(ratio>=4.5&&Number(opacity)===1,JSON.stringify({selector,label,ratio,opacity}));
 console.log(selector,rows.length,Math.min(...rows.map(r=>r[1])));
}
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:37819});
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  for(const dpr of [1,3]){
   const context=await browser.newContext({hasTouch:dpr>1,deviceScaleFactor:dpr}),p=await context.newPage(),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');});
   await p.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>window.G?.DB?.save&&G.MenuUI);
   await p.evaluate(()=>{
    const s=G.DB.save;Object.assign(s,{starter:25,partner:25,pkmsvvStorySeen:true,pkmsvvNameChosen:true});
    s.owned[25]={at:1};G.MenuUI.open();
   });
   const sizes=dpr===1?[[1920,1080],[1080,2400],[2400,1080],[720,720]]:[[390,844],[844,390],[360,800],[800,360]];
   for(const [width,height] of [...sizes,...sizes]){
    await p.setViewportSize({width,height});
    await p.waitForFunction(()=>{
     const bar=document.querySelector('#topbar'),rails=[...document.querySelectorAll('#scr-menu .menu-left,#scr-menu .menu-right')];
     const bottom=Math.max(...[bar,...bar.children].map(e=>e.getBoundingClientRect().bottom));
     return bottom>0&&rails.length===2&&rails.every(e=>e.getBoundingClientRect().top>=bottom&&e.clientHeight>0);
    },null,{timeout:4000});
    console.log('MENU_CLEAR',width,height,dpr);
   }
   await p.evaluate(()=>{G.PKMSVVUpgradeChooser.open();document.getElementById('pkmsvv-upgrade-single').click();});
   await contrast(p,'#scr-upgrades .upg-item :is(b,span,button)');
   await p.evaluate(()=>{document.querySelector('#scr-upgrades [data-back]').click();
    // Exercise the legacy team panel in isolation when the live shortcut routes to Research.
    const research=window.PKMSVV_RESEARCH_MACHINE_QA;
    try{window.PKMSVV_RESEARCH_MACHINE_QA=false;G.GlobalPowerUI.open();}
    finally{window.PKMSVV_RESEARCH_MACHINE_QA=research;}});
   await contrast(p,'#scr-global-powerups .pkmg-buy span');
   await contrast(p,'#scr-global-powerups :is(.pkmg-summary,.pkmg-buy button,.pkmg-desc)');
   await p.evaluate(()=>G.MultiplayerUI.open('fossil_lab'));
   await contrast(p,'#pkmsvv-unified-coop .pkmsvv-coop-help summary');
   await p.evaluate(()=>{document.getElementById('pkmsvv-coop-close').click();window.PKMSVVWifiUI.join('fossil_lab');});
   await contrast(p,'.pkmsvv-wifi-panel button');
   await contrast(p,'.pkmsvv-wifi-panel textarea[placeholder]',true);
   assert.deepEqual(errors,[]);await context.close();
  }
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
