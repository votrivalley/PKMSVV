'use strict';
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const server=await startServer({root:path.resolve(process.env.ALPHA||'dist/lan'),host:'127.0.0.1',port:0});
 const browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
 try{
  for(const [width,height,mobile] of [[1038,962,false],[1480,860,false],[1920,1080,false],[390,844,true],[844,390,true],[720,720,true],[1280,800,true]]){
   const p=await browser.newPage({viewport:{width,height},serviceWorkers:'block',...(mobile?{hasTouch:true,isMobile:true,userAgent:'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36'}:{})});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi')});
   await p.goto('http://127.0.0.1:'+server.port+'/game/');
   await p.waitForFunction(()=>window.G?.DB?.save&&G.V4Tower);
   await p.evaluate(()=>{Object.assign(G.DB.save,{partner:25,starter:25,owned:{25:{at:1}},pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true});
    G.UI.hideAll();G.Flow.goMenu();G.V4Tower.sync()});
   if(!mobile){
    await p.waitForSelector('.pkmsvv-home-type-chip');
    assert.equal(await p.locator('.pkmsvv-home-type-chip').first().evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 212, 71)');
   }
   await p.click('#pkmsvv-menu-wiki');
   await p.waitForSelector('.pkmsvv-research-room[data-research-art-mode="approved-v3"]');
   assert.equal(await p.locator('#v4-desktop-collection').count(),1);
   assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--pc-paper').trim()),'#f6f9fd');
   assert.equal(await p.locator('#rotate').isVisible(),false);
   if(!mobile){
    assert.ok((await p.title()).includes((process.env.PKMSVV_V4_RELEASE==='1'?'4.2 · ':'4.0 Alpha · ')+await p.evaluate(()=>G.V4TowerBuild)));
    for(const w of [800,960,1038,1099,1100,width]){
     await p.setViewportSize({width:w,height});
     assert.equal(await p.locator('.pkmsvv-research-panel').evaluate(el=>getComputedStyle(el).getPropertyValue('--pc-ink').trim()),'#20364e');
    }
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
    const shot=async name=>{
     await p.waitForTimeout(800);
     const scopes={knowledge4:'.pkmsvv-pc-learn',friends4:'[data-tower-lab=companion]',forms4:'[data-tower-lab=companion]',gold4:'.v4-statue-row',market4:'.pkmsvv-berry-store-card',berry4:'.pkmsvv-berry-panel',level4:'#scr-levelup .box'};
     const labels=await p.evaluate(sel=>[...document.querySelectorAll(sel+', '+sel+' *')].filter(e=>e.offsetWidth&&[...e.childNodes].some(t=>t.nodeType===3&&t.textContent.trim())).map(e=>{
      const rgb=s=>s.match(/[\d.]+/g).map(Number);
      const blend=(a,b,opacity=1)=>a.slice(0,3).map((v,i)=>b[i]+(v-b[i])*(a[3]??1)*opacity);
      const lum=c=>c.reduce((s,v,i)=>s+[.2126,.7152,.0722][i]*(v<=10.314?v/3294.6:((v/255+.055)/1.055)**2.4),0);
      let bg=[255,255,255],fg=rgb(getComputedStyle(e).webkitTextFillColor),stack=[];
      for(let n=e;n;n=n.parentElement)stack.unshift(getComputedStyle(n));
      for(const s of stack)bg=blend(rgb(s.backgroundColor),bg);
      const a=lum(bg),b=lum(blend(fg,bg,stack.reduce((v,s)=>v*Number(s.opacity),1)));
      return [e.textContent.slice(0,40),(Math.max(a,b)+.05)/(Math.min(a,b)+.05)];
     }),scopes[name]);
     assert.ok(labels.length>=4,name);
     assert.deepEqual(labels.filter(v=>v[1]<4.5),[],name);
     console.log(name,labels.length,Math.min(...labels.map(v=>v[1])).toFixed(2));
     if(process.env.SCREEN_DIR&&width===1480)await p.screenshot({path:path.join(process.env.SCREEN_DIR,name+'.jpg'),quality:90});
    };
    await p.keyboard.press('Escape');
    await p.evaluate(()=>{document.querySelector('#pkmsvv-wiki-overlay')?.remove();G.UI.hideAll();G.Flow.goMenu()});
    if(!mobile){
    await p.waitForSelector('.pkmsvv-home-type-chip');
    assert.equal(await p.locator('.pkmsvv-home-type-chip').first().evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 212, 71)');
   }
   await p.click('#pkmsvv-menu-wiki');
    await p.locator('.pkmsvv-pc-panel button').filter({hasText:'Kiến thức'}).first().click();
    await p.evaluate(()=>document.querySelectorAll('.pkmsvv-pc-learn>button[aria-expanded=false]').forEach(b=>b.click()));
    await p.locator('.pkmsvv-pc-orb-item').first().scrollIntoViewIfNeeded();
    await shot('knowledge4');
    await p.keyboard.press('Escape');
    await p.evaluate(()=>{G.UI.hideAll();G.Flow.goMenu();G.V4Tower.sync();G.DB.commit(true)});
    await p.click('#v4-tower');for(let i=0;i<5;i++)await p.click('#tower-next');
    await p.locator('#v4-tower-lobby button').last().click();
    await p.evaluate(()=>G.PKMSVVWiki.pippiCorner());
    await p.waitForSelector('#tower-pick-lulu');
    await shot('friends4');
    await p.click('#tower-pick-lulu');
    await shot('forms4');
    await p.evaluate(()=>G.PKMSVVWiki.construction('gold_rug'));
    await p.waitForSelector('.v4-statue-row');
    await shot('gold4');
    await p.evaluate(()=>{document.querySelector('#pkmsvv-wiki-overlay')?.remove();G.UI.hideAll();G.Flow.goMenu();document.querySelector('#scr-menu [data-go=shop]').click()});
    await p.waitForSelector('.pkmk-tag-cat',{state:'attached'});
    const categories=await measure('.pkmk-tag-cat');
    assert.ok(categories.length&&categories.every(row=>row.ratio>=4.5),JSON.stringify(categories));
    await p.click('#pkmk-tab-berry');
    await p.waitForSelector('.pkmsvv-berry-store-card');
    await p.locator('.pkmsvv-berry-store-card').last().scrollIntoViewIfNeeded();
    await shot('market4');
    await p.evaluate(()=>{G.UI.hideAll();for(const t of G.PKMSVVBerry.TYPES.slice(0,6))G.PKMSVVBerry.grant(t.id,10);G.PKMSVVBerry.offer({onDone(){}})});
    await p.click('.pkmsvv-berry-grid button');
    await shot('berry4');
    await p.evaluate(()=>{G.PKMSVVBerry.cancelOffer()});
    await p.evaluate(()=>{G.UI.hideAll();G.RunUI.showLevelUp(2,[1,2,3].map(i=>({icon:'slash',name:'Slash',title:'Slash',desc:'Chém gần theo hình quạt',tag:'Nâng cấp',color:'#aaa',apply(){}})),()=>{},false)});
    await shot('level4');
   }
   assert.deepEqual(errors,[]);await p.close();
  }
 }finally{await browser.close();await server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
