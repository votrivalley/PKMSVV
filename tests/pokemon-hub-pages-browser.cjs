'use strict';
// Compiled shared game only, no replacement UI or production save.
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
const {startServer}=require('../lan-server/server.cjs');
(async()=>{
 const android=process.env.PKMSVV_POKEMON_ANDROID_ROOT==='1';
 const server=await startServer({root:path.resolve(android?'mobile/www':'dist/lan'),host:'127.0.0.1',port:0});
 const browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||undefined});
 const errors=[],report=[];
 const p=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true});
 p.on('pageerror',e=>errors.push(String(e)));
 const root='#pkmsvv-pokebox-overlay',screen=()=>p.evaluate(()=>G.PKMSVVBoxHubUI.screen());
 const snapshot=()=>p.evaluate(()=>{
  const s=G.DB.save,keys=['coins','owned','shiny','partner','partnerShiny','pkmsvvBox','pkmsvvTeam6','pkmsvvSelectedInstanceId','pkmsvvBoxSchema','pkmsvvRankFragments','pkmsvvRankClaimedCopies','pupg','globalUpgrades','bag','tms','pkmsvvRegionalOwnershipQA'];
  return JSON.stringify(Object.fromEntries(keys.map(k=>[k,s[k]??null])));
 });
 async function geometry(tab,detail){
  const m=await p.evaluate(({tab,detail})=>{
   const panel=document.querySelector(tab==='box'?'.pkmbx-hub-main':'.pkmbx-dex-main');
   const list=panel.querySelector(tab==='box'?'.pkmbx-hub-left':'.pkmbx-dex-results');
   const profile=panel.querySelector(tab==='box'?'#pkmbx-profile':'#pkmbx-dex-details');
   const grid=list.querySelector(tab==='box'?'#pkmbx-grid':'#pkmbx-dex-list');
   const visible=detail?profile:list,hidden=detail?list:profile;
   const r=visible.getBoundingClientRect(),pr=panel.getBoundingClientRect();
   return {hidden:hidden.hidden&&hidden.getClientRects().length===0,visible:!visible.hidden&&r.width>0&&r.height>0,
    width:r.width,parent:pr.width,inside:r.left>=-2&&r.right<=innerWidth+2&&r.top>=-2&&r.bottom<=innerHeight+2,
    columns:detail?0:getComputedStyle(grid).gridTemplateColumns.split(' ').length,
    cardHeight:detail?0:grid.querySelector('button')?.getBoundingClientRect().height,
    scroll:detail?profile.scrollHeight-profile.clientHeight:grid.scrollHeight-grid.clientHeight};
  },{tab,detail});
  assert.ok(m.hidden&&m.visible&&m.inside&&m.width>=m.parent*.94,tab+' full page: '+JSON.stringify(m));
  if(!detail)assert.ok(m.columns>=3&&m.cardHeight>=80,tab+' usable tiles '+JSON.stringify(m));
  return m;
 }
 async function checkSidebar(width,height){
  const m=await p.evaluate(()=>{
   const side=document.querySelector('.pkmbx-box-sidebar'),catalog=document.querySelector('.pkmbx-box-catalog');
   const team=side.querySelector('#pkmbx-six'),slots=[...team.querySelectorAll('.pkmbx-team-slot')];
   const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};};
   return {side:rect(side),catalog:rect(catalog),grid:rect(catalog.querySelector('#pkmbx-grid')),
    search:rect(side.querySelector('#pkmbx-query')),filter:rect(side.querySelector('#pkmbx-box-filter-toggle')),
    slots:slots.map(rect),columns:getComputedStyle(team).gridTemplateColumns.split(' ').length,
    horizontalOverflow:side.scrollWidth-side.clientWidth};
  });
  assert.equal(m.slots.length,6);
  assert.ok(m.horizontalOverflow<=3&&m.search.w<=221&&m.grid.h>=90,'Compact usable collection '+JSON.stringify(m));
  if(width>=620&&width>height){
   assert.equal(m.columns,2,'Exactly two ready-team columns');
   assert.equal(new Set(m.slots.map(r=>Math.round(r.y))).size,3,'Exactly three ready-team rows');
   assert.ok(m.side.x>=m.catalog.right-2&&m.catalog.w>m.side.w*1.5,'Sidebar to the right of collection '+JSON.stringify(m));
   assert.ok(m.slots.every(r=>r.bottom<=m.side.bottom+2&&r.h>=44),'All six slots reachable without scrolling on default view '+JSON.stringify(m));
   assert.ok(m.search.w>0&&m.filter.w>0&&m.filter.h>=34&&m.search.x>=m.side.x-2&&m.filter.x>=m.side.x-2&&m.search.right<=m.side.right+2&&m.filter.right<=m.side.right+2,'Search and Filter inside sidebar '+JSON.stringify(m));
  }else{
   assert.ok(m.side.y<=m.catalog.y&&m.catalog.w>=m.side.w-3,'Portrait stacks controls above collection '+JSON.stringify(m));
  }
  // Real toggle opens and closes the existing controls without removing
  // the grid or changing Save; the side itself is independently scrollable.
  const filter=p.locator('#pkmbx-box-filter-toggle'),fields=p.locator('#pkmbx-box-filter-fields');
  if(await fields.getAttribute('data-open')==='true')await filter.click();
  await filter.click();
  assert.equal(await filter.getAttribute('aria-expanded'),'true');
  assert.ok(await p.locator('#pkmbx-favorite').isVisible());
  assert.ok(await p.locator('#pkmbx-grid').isVisible());
  await filter.click();
  assert.equal(await fields.getAttribute('data-open'),'false');
  return m;
 }
 // The detail page must use its recovered space for information, not an
 // oversized sprite or a narrow single-column card from the old split UI.
 async function checkHeader(tab,origin=tab){
  const header=p.locator(tab==='box'?'.pkmbx-hub-panel > .pkmbx-head':'.pkmbx-dex-panel > .pkmbx-head');
  const back=header.locator('[data-pokemon-detail-back]');
  assert.equal(await header.locator('button:visible').count(),1,'Only Back is visible on a detail page');
  assert.equal(await back.getAttribute('data-return-tab'),origin);
  assert.match(await back.innerText(),origin==='box'?/PokéBox/:/Pokédex/);
  assert.equal(await header.locator('.pkmbx-pc-tabs').isVisible(),false);
  assert.equal(await p.evaluate(()=>G.PKMSVVBoxHubUI.cycleTab(1)),false,'Shoulder navigation must stay inside detail');
  assert.equal(await p.evaluate(()=>G.PKMSVVBoxHubUI.currentTab()),tab);
 }
 async function workspace(tab,width){
  const m=await p.evaluate(tab=>{
   const e=document.querySelector(tab==='box'?'#pkmbx-profile':'#pkmbx-dex-details');
   const r=e.getBoundingClientRect(),rect=s=>{const n=e.querySelector(s),b=n?.getBoundingClientRect();return b?{x:b.left,y:b.top,w:b.width,h:b.height,bottom:b.bottom}:null;};
   const out={display:getComputedStyle(e).display,width:r.width,height:r.height,top:r.top,bottom:r.bottom,
    overflowX:e.scrollWidth-e.clientWidth,hero:rect('.pkmbx-hub-hero'),
    sprite:rect('.pkmbx-hub-hero canvas'),
    title:rect('.pkmbx-hero-title'),name:rect('.pkmbx-hero-title strong'),status:rect('.pkmbx-hero-title > span'),
    scrollTop:e.scrollTop};
   if(tab==='box')Object.assign(out,{rank:rect(':scope > .pkmbx-rank-overview'),upgrade:rect('#pkmbx-rank-shortcut'),
    stats:rect('.pkmbx-hub-stats'),variants:rect('.pkmbx-box-variants'),actions:rect(':scope > .pkmbx-hub-buttons'),tabs:rect('.pkmbx-hub-tabs'),tools:rect('#pkmbx-tab-content'),firstInfo:rect('#pkmbx-tab-content > :first-child')});
   else Object.assign(out,{abilities:rect(':scope > .pkmbx-dex-summary:not([data-regional-forms])'),from:rect(':scope > [data-evo-section="from"]'),into:rect(':scope > [data-evo-section="to"]')});
   return out;
  },tab);
  assert.ok(m.sprite&&m.sprite.w<=114&&m.hero.h<220&&m.overflowX<=3,tab+' compact detail '+JSON.stringify(m));
  if(tab==='box'){
   assert.ok(m.actions&&m.stats&&m.rank&&m.upgrade&&m.tools,'Missing upgrade controls '+JSON.stringify(m));
   assert.ok(m.upgrade.w>=100&&m.upgrade.h>=34,'Rank button too small '+JSON.stringify(m));
   if(width>=620)assert.ok(m.display==='grid'&&m.rank.x>m.hero.x+30&&Math.abs(m.rank.y-m.hero.y)<12,'Rank should be alongside portrait '+JSON.stringify(m));
   if(width>=620){
    assert.ok(m.firstInfo&&m.firstInfo.y-(m.tabs.y+m.tabs.h)>=-2&&m.firstInfo.y-(m.tabs.y+m.tabs.h)<=12,'Tab content immediately below its own tabs '+JSON.stringify(m));
    assert.ok(m.stats.y-(m.variants.y+m.variants.h)>=-2&&m.stats.y-(m.variants.y+m.variants.h)<=12,'Stats follow variants without shared-row whitespace '+JSON.stringify(m));
   }
   if(width>=800)assert.ok(m.tabs.x>m.rank.x+50&&Math.abs(m.tabs.y-m.rank.y)<12,'Upgrade tabs should be beside Rank '+JSON.stringify(m));
   assert.ok(m.title&&m.name&&m.status&&m.name.x>=m.title.x-2&&m.name.x+m.name.w<=m.title.x+m.title.w+2&&m.status.y>=m.name.y+m.name.h-2,'Name and ownership stacked and contained '+JSON.stringify(m));
   assert.ok(m.scrollTop<=2&&m.actions.y>=m.top-2,'Fresh detail starts at action row '+JSON.stringify(m));
  }else if(width>=620){
   assert.ok(m.display==='grid'&&m.abilities&&m.from&&m.into&&m.from.x>m.abilities.x+40,'Dex should show abilities alongside evolution '+JSON.stringify(m));
  }
  return m;
 }
 try{
  await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');});
  await p.goto('http://127.0.0.1:'+server.port+(android?'/index.html':'/ai/game/'),{waitUntil:'domcontentloaded',timeout:45000});
  await p.waitForFunction(()=>window.G?.DB?.save&&G.PKMSVVBoxHubUI&&G.PKMSVVModalNavQA,null,{timeout:45000});
  await p.evaluate(()=>{
   const owned=Object.fromEntries(Object.keys(G.DEX_BY).map(Number).filter(n=>n>0&&n<=1025).sort((a,b)=>a-b).slice(0,65).map(n=>[n,{at:n}]));
   // Retain the real freshly initialized native save schema. A minimal
   // synthetic Box-only record lacks stats, settings, progression and other
   // fields required by Flow.goMenu and its normal menu hooks.
   const raw=JSON.parse(JSON.stringify(G.DB.save));
   Object.assign(raw,{owned,shiny:{25:{at:1}},pkmsvvDefeatedDex:Object.fromEntries(Object.keys(owned).map(n=>[n,true])),starter:25,partner:25,partnerShiny:false,coins:500,created:1,pkmsvvStorySeen:true,pkmsvvNameChosen:true});
   for(const key of ['pkmsvvBoxSchema','pkmsvvBox','pkmsvvSelectedInstanceId','pkmsvvTeam6','pkmsvvLegacyReady6'])delete raw[key];
   if(!raw.stats||typeof raw.stats!=='object')throw Error('Native fixture is not initialized');
   const fixture=G.PKMSVVBox.migrate(raw).save;
   Object.defineProperty(G.DB,'save',{value:fixture,writable:true,configurable:true});
   // Menu setup may legitimately synchronize chapter rewards.
   G.Flow.goMenu();
  });
  await p.waitForFunction(()=>G.Game?.state==='ui'&&!!document.querySelector('#scr-menu'),null,{timeout:15000});
  await p.evaluate(()=>{G.DB.commit=()=>{throw Error('Collection navigation must not write save');};});
  for(const [width,height] of [[1280,800],[844,390],[640,360],[720,720],[390,844]]){
   console.log('POKEMON_PAGES_CASE='+JSON.stringify({androidRoot:android,width,height}));
   await p.setViewportSize({width,height});
   await p.evaluate(()=>G.PKMSVVBoxHubUI.openBox());
   const before=await snapshot();
   assert.equal(await screen(),'list');
   const box=await geometry('box',false);
   const sidebar=await checkSidebar(width,height);
   const boxGrid=p.locator('#pkmbx-grid'),boxCard=boxGrid.locator('button[data-box-id]').nth(17);
   await boxCard.scrollIntoViewIfNeeded();
   const boxScroll=await boxGrid.evaluate(e=>e.scrollTop);
   const boxPage=await p.locator('#pkmbx-pagenum').textContent();
   await boxCard.click();
   assert.equal(await screen(),'detail');
   await geometry('box',true);
   await p.locator('#pkmbx-profile #pkmbx-use').waitFor({state:'visible'});
   await checkHeader('box');
   const boxWorkspace=await workspace('box',width);
   if(width===844){
    await p.setViewportSize({width:390,height:844});
    assert.equal(await screen(),'detail');await geometry('box',true);await workspace('box',390);
    await p.setViewportSize({width,height});
   }
   await p.keyboard.press('Escape');
   assert.equal(await screen(),'list');await geometry('box',false);
   assert.equal(await p.locator('.pkmbx-hub-panel .pkmbx-pc-tabs button:visible').count(),3);
   assert.equal(await p.locator('#pkmbx-pagenum').textContent(),boxPage);
   assert.ok(Math.abs(await boxGrid.evaluate(e=>e.scrollTop)-boxScroll)<=4,'Box scroll lost');
   await p.locator('#pkmbx-query').fill('25');
   await boxGrid.locator('button[data-dex="25"]').click();
   await p.locator('[data-pokemon-detail-back="box"]').click();
   assert.equal(await p.locator('#pkmbx-query').inputValue(),'25');
   await p.locator('#pkmbx-query').fill('');
   if(width===844){
    await p.locator('#pkmbx-query').fill('5');
    await boxGrid.locator('button[data-dex="5"]').click();
    await workspace('box',width);
    await p.locator('[data-pokemon-detail-back="box"]').click();
    await p.locator('#pkmbx-query').fill('');
   }
   if(width===1280){
    // Follow an unowned regional form from an owned national Box card.
    // Its Dex profile must return to the original Box query, not Dex.
    await p.locator('#pkmbx-query').fill('52');
    await boxGrid.locator('button[data-dex="52"]').click();
    await p.locator('#pkmbx-profile [data-regional-link]').first().click();
    assert.equal(await screen(),'detail');await checkHeader('dex','box');
    await p.locator('[data-pokemon-detail-back="dex"]').click();
    assert.equal(await screen(),'list');
    assert.equal(await p.evaluate(()=>G.PKMSVVBoxHubUI.currentTab()),'box');
    assert.equal(await p.locator('#pkmbx-query').inputValue(),'52');
    await p.locator('#pkmbx-query').fill('');
   }
   await p.locator('.pkmbx-hub-panel [data-pc-tab="dex"]').click();
   const dex=await geometry('dex',false);
   await p.locator('#pkmbx-dex-next').click();
   const dexPage=await p.locator('#pkmbx-dex-pages').textContent();
   const list=p.locator('#pkmbx-dex-list'),card=list.locator('button').nth(15);
   await card.scrollIntoViewIfNeeded();
   const dexScroll=await list.evaluate(e=>e.scrollTop);
   await card.click();assert.equal(await screen(),'detail');
   await checkHeader('dex');await geometry('dex',true);
   // Use actual shared controller polling rather than a DOM click for Back.
   await p.evaluate(()=>{
    const d=Object.getOwnPropertyDescriptor(navigator,'getGamepads');
    const pad={connected:true,axes:[0,0],buttons:Array.from({length:18},()=>({pressed:false,value:0}))};
    try{
     Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});
     G.PKMSVVModalNavQA.pollModal();pad.buttons[1].pressed=true;G.PKMSVVModalNavQA.pollModal();
     pad.buttons[1].pressed=false;G.PKMSVVModalNavQA.pollModal();
    }finally{if(d)Object.defineProperty(navigator,'getGamepads',d);else delete navigator.getGamepads;}
   });
   assert.equal(await screen(),'list');await geometry('dex',false);
   assert.equal(await p.locator('.pkmbx-dex-panel .pkmbx-pc-tabs button:visible').count(),3);
   assert.equal(await p.locator('#pkmbx-dex-pages').textContent(),dexPage);
   assert.ok(Math.abs(await list.evaluate(e=>e.scrollTop)-dexScroll)<=4,'Dex scroll lost');
   await p.locator('#pkmbx-dex-search').fill('25');
   await list.locator('button[data-dex="25"]').click();
   const dexWorkspace=await workspace('dex',width);
   await p.locator('[data-pokemon-detail-back="dex"]').click();
   assert.equal(await p.locator('#pkmbx-dex-search').inputValue(),'25');
   await p.locator('#pkmbx-dex-search').fill('');
   assert.equal(await snapshot(),before,'Read-only navigation changed Save');
   await p.locator('#pkmbx-dex-close').click();
   assert.equal(await screen(),null);assert.equal(await p.locator(root).count(),0);
   report.push({width,height,sidebar,boxColumns:box.columns,dexColumns:dex.columns,fullWidth:true,scrollPreserved:true,keyboardBack:true,controllerBack:true,originBack:true,detailTabsHidden:true,saveUnchanged:true,boxWorkspace,dexWorkspace});
  }
  assert.deepEqual(errors,[]);
  console.log('POKEMON_HUB_PAGES_PASS='+JSON.stringify({androidRoot:android,physicalDevice:false,report}));
 }finally{await browser.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
