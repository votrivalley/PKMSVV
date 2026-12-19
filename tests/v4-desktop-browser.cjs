'use strict';
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const server=await startServer({root:path.resolve(process.env.ALPHA||'dist/lan'),host:'127.0.0.1',port:0});
 const browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
 try{
  for(const [width,height,mobile] of [[1480,860,false],[1920,1080,false],[720,720,true],[1280,800,true]]){
   const p=await browser.newPage({viewport:{width,height},serviceWorkers:'block',...(mobile?{hasTouch:true,isMobile:true,userAgent:'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36'}:{})});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi')});
   await p.goto('http://127.0.0.1:'+server.port+'/game/');
   await p.waitForFunction(()=>window.G?.DB?.save&&G.V4Tower);
   await p.evaluate(()=>{Object.assign(G.DB.save,{partner:25,starter:25,owned:{25:{at:1}},pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true});
    G.UI.hideAll();G.Flow.goMenu();G.V4Tower.sync()});
   await p.click('#pkmsvv-menu-wiki');
   await p.waitForSelector('.pkmsvv-research-room[data-research-art-mode="approved-v3"]');
   assert.equal(await p.locator('#v4-desktop-collection').count(),mobile?0:1);
   if(!mobile){
    await p.click('.pkmsvv-lab-theme-launch');
    await p.waitForSelector('#pkmsvv-lab-background-picker');
    const measure=selector=>p.evaluate(selector=>{
     function lum(value){
      const rgb=value.match(/[\d.]+/g).slice(0,3).map(c=>c/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
      return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
     }
     return Array.from(document.querySelectorAll(selector),e=>{
      let parent=e;
      while(parent&&getComputedStyle(parent).backgroundColor==='rgba(0, 0, 0, 0)')parent=parent.parentElement;
      const bg=lum(getComputedStyle(parent).backgroundColor),fg=lum(getComputedStyle(e).webkitTextFillColor);
      return {label:e.textContent,ratio:(bg+.05)/(fg+.05),overflow:e.scrollWidth>e.clientWidth+2&&e.clientWidth>0};
     });
    },selector);
    const results=await measure('.pkmsvv-research-tag-copy,#pkmsvv-lab-background-picker :is(strong,small,h3,p)');
    assert.ok(results.length>=11);
    await p.click('#pkmsvv-lab-background-picker [data-back]');
    await p.locator('.pkmsvv-pc-panel button').filter({hasText:'Xây dựng'}).first().click();
    await p.waitForSelector('.pkmsvv-build-wallet strong');
    const balance=await measure('.pkmsvv-build-wallet strong');
    assert.ok(balance.length);
    results.push(...balance);
    for(const item of results)assert.ok(item.ratio>=4.5&&!item.overflow,JSON.stringify(item));
    console.log(width,results.length,'labels, minimum contrast',Math.min(...results.map(r=>r.ratio)).toFixed(2));
   }
   assert.deepEqual(errors,[]);await p.close();
  }
 }finally{await browser.close();await server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
