'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 const out=path.resolve('dist/gmax-web-native-qa');fs.mkdirSync(out,{recursive:true});
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
  page.on('pageerror',e=>{errors.push(String(e));console.error('MAX_SOUP_PAGEERROR='+String(e.stack||e));});
  page.on('console',m=>{if(m.text().startsWith('MAX_SOUP_PHASE='))console.log(m.text());});
  page.setDefaultTimeout(15000);
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;window.WebSocket=function(){throw Error('No online service');};});
  const url='http://127.0.0.1:'+server.port+'/game/';
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVSpecialPowerQA?.gmaxProgress&&!!G.Shop?.transaction&&!!G.PKMSVVMegaGacha,null,{timeout:45000});
  await page.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter7Seen:true,pkmsvvChapter9MegaDone:true,pkmsvvPowerItems:{},pkmsvvPowerLoadout:{},arenaGacha:{points:600,pity:7,pulls:4,championPaid:{},trophyPaid:{}}});
   s.owned={...s.owned,1:{at:1},6:{at:1},25:{at:1}};
   // QA owns these three species even if the disposable profile was already migrated.
   if(G.PKMSVVBox?.validBox?.(s)){
    for(const it of G.PKMSVVBox.listLegacy(s))if(!s.pkmsvvBox.some(x=>x.dex===it.dex&&x.shiny===it.shiny))s.pkmsvvBox.push(it);
    s.pkmsvvSelectedInstanceId=s.pkmsvvBox.find(x=>x.dex===25&&!x.shiny)?.id;
   }
   if(G.DB.commit(true)!==true)throw Error('Fixture save');
   G.Flow.goMenu();G.GachaUI.open();G.PKMSVVMegaGacha.createUI();
  });
  await page.locator('#pkmsvv-gacha-tab-mega').click();
  const chooseKind=id=>page.locator('[data-power-gacha-tab="'+id+'"]').click();
  const kinds=await page.locator('[data-power-gacha-tab]').evaluateAll(xs=>xs.map(x=>x.dataset.powerGachaTab));
  assert.deepEqual(kinds,['mega','dynamax','gigantamax','zmove','terastal']);
  for(const kind of kinds){await chooseKind(kind);assert.equal(await page.locator('#pkmsvv-mega-gacha-panel').getAttribute('data-power-machine'),kind);assert.equal(await page.locator('.pkmsvv-mega-gacha-machine').isVisible(),true);assert.ok(await page.locator('[data-power-gacha-tab="'+kind+'"] svg').count());}
  const soup=page.locator('[data-power-buy="gigantamax"]'),band=page.locator('[data-power-buy="dynamax"]');
  await chooseKind('gigantamax');assert.equal(await soup.isDisabled(),true);
  await chooseKind('dynamax');await band.click();
  await page.waitForFunction(()=>G.DB.save.pkmsvvPowerItems.dynamax===true&&document.querySelector('[data-power-buy="dynamax"]')?.disabled===true);
  await chooseKind('gigantamax');assert.equal(await soup.isDisabled(),false);
  const baseline=await page.evaluate(()=>({points:G.DB.save.arenaGacha.points,owned:G.PKMSVVSpecialPowerQA.gmaxProgress().owned,pity:G.DB.save.arenaGacha.pity,pulls:G.DB.save.arenaGacha.pulls}));
  assert.equal(baseline.points,500);assert.equal(baseline.owned,0);
  // Force only the actual draw's RNG to choose Pikachu from the live pool.
  await page.evaluate(()=>{
   const api=G.PKMSVVSpecialPowerQA,buy=api.buy;
   api.buy=function(id,...args){if(id!=='gigantamax')return buy.call(this,id,...args);
    const keys=api.pool(G.DB.save,id),index=keys.indexOf('gigantamax:25');
    if(index<0)throw Error('Pikachu missing from actual pool');
    return buy.call(this,id,()=> (index+.5)/keys.length);
   };
   window.__restorePowerBuy=()=>api.buy=buy;
  });
  await soup.click();
  await page.waitForFunction(()=>G.DB.save.pkmsvvPowerItems['gigantamax:25']===true);
  await page.evaluate(()=>window.__restorePowerBuy());
  const committed=await page.evaluate(()=>({points:G.DB.save.arenaGacha.points,owned:G.PKMSVVSpecialPowerQA.gmaxProgress().owned,pity:G.DB.save.arenaGacha.pity,pulls:G.DB.save.arenaGacha.pulls,partner:G.DB.save.partner,unlocked:G.PKMSVVSpecialPowerQA.unlocked(G.DB.save,'gigantamax',25)}));
  assert.deepEqual(committed,{points:400,owned:1,pity:7,pulls:4,partner:25,unlocked:true});
  console.log('MAX_SOUP_PHASE=purchase_committed '+JSON.stringify(committed));
  await page.waitForFunction(()=>document.getElementById('pkmsvv-mega-gacha-result')?.textContent.includes('Max Soup'));
  await chooseKind('mega');assert.equal((await page.locator('#pkmsvv-mega-gacha-result').textContent()).trim(),'','a different power must not inherit the last receipt');
  await chooseKind('gigantamax');assert.equal((await page.locator('#pkmsvv-mega-gacha-result').textContent()).trim(),'');
  const failures=await page.evaluate(async()=>{
   const api=G.PKMSVVSpecialPowerQA,s=G.DB.save,key='ps.save.'+JSON.parse(localStorage.getItem('ps.session'));
   const before=JSON.stringify(s),disk=localStorage.getItem(key),proto=Storage.prototype,orig=proto.setItem;
   proto.setItem=function(k,v){if(k===key)throw new DOMException('QA write failure','QuotaExceededError');return orig.call(this,k,v);};
   let a;
   try{a={buy:await api.buy('gigantamax',()=>0),equip:await api.equip('gigantamax',25),same:JSON.stringify(s)===before,disk:localStorage.getItem(key)===disk};}
   finally{proto.setItem=orig;}
   const newer=JSON.parse(disk);newer.coins+=1;localStorage.setItem(key,JSON.stringify(newer));
   let b;
   try{b={buy:await api.buy('gigantamax',()=>0),same:JSON.stringify(s)===before,stalePreserved:JSON.parse(localStorage.getItem(key)).coins===newer.coins};}
   finally{localStorage.setItem(key,disk);}
   return {a,b};
  });
  assert.deepEqual(failures,{a:{buy:null,equip:false,same:true,disk:true},b:{buy:null,same:true,stalePreserved:true}});
  console.log('MAX_SOUP_PHASE=rollback_and_stale_tab_pass '+JSON.stringify(failures));
  // Exercise the actual return from Gacha and preview in distinct tasks.
  // The previous test hung inside the combined goMenu/open evaluation;
  // isolate menu recovery vs preview, and verify persisted purchase before
  // continuing. Reload the same origin/profile after injected stale write.
  await page.reload({waitUntil:'domcontentloaded',timeout:45000});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVSpecialPowerQA?.gmaxProgress,null,{timeout:25000});
  assert.equal(await page.evaluate(()=>G.DB.save.arenaGacha.points),400);
  assert.equal(await page.evaluate(()=>G.DB.save.pkmsvvPowerItems['gigantamax:25']),true);
  console.log('MAX_SOUP_PHASE=reload_purchase_pass');
  await page.evaluate(()=>{G.MenuUI.open();G.PKMSVVWiki.open();});
  const station=page.locator('[data-research-hotspot="mega"]'),quick=page.locator('[data-research-quick="mega"]');
  const summary=page.locator('[data-research-power-summary]');
  await page.waitForFunction(()=>document.querySelector('.pkmsvv-research-room')?.dataset.researchArtMode!=='loading-v3');
  async function checkPlaques(){
   await page.waitForFunction(()=>document.querySelector('.pkmsvv-research-room')?.dataset.researchArtMode==='approved-v3');
   const centers=await page.locator('.pkmsvv-research-room').evaluate(room=>['support','mega','berry','companion','fossil'].map(id=>{
    const img=room.querySelector('[data-lab-layer="'+id+'"]'),tag=room.querySelector('[data-research-hotspot="'+id+'"] .pkmsvv-research-hotspot-tag');
    const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
    const pixels=ctx.getImageData(0,0,c.width,c.height).data;let lo=c.width,hi=-1;
    for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(pixels[(y*c.width+x)*4+3]>=128){lo=Math.min(lo,x);hi=Math.max(hi,x);}
    const a=img.getBoundingClientRect(),b=tag.getBoundingClientRect();
    return {id,delta:Math.abs(a.left+(lo+hi+1)/2/c.width*a.width-(b.left+b.width/2))};
   }));
   assert.ok(centers.every(v=>v.delta<2.5),JSON.stringify(centers));console.log('MAX_SOUP_PHASE=research_plaque_alignment '+JSON.stringify(centers));
  }
  await checkPlaques();
  assert.equal(await station.isVisible(),true);
  assert.equal(await quick.isVisible(),false,'desktop uses the actual furniture, not the mobile shortcut');
  assert.match(await station.textContent(),/Sức mạnh Đặc biệt|Special Powers/);
  assert.equal(await summary.isVisible(),true,'the five-power summary must not be inside the hidden mobile shortcut row');
  assert.match(await summary.textContent(),/Mega Evolution.*Dynamax.*Gigantamax.*Z-Power.*Terastal/);
  await page.locator('[data-research-knowledge]').click();
  const resonance=page.locator('[data-pkmsvv-knowledge="resonance"]');
  assert.match(await resonance.locator('button').textContent(),/Cộng hưởng kỹ năng|Skill Resonance/);
  await resonance.locator('button').click();assert.equal(await resonance.locator('img,.pkmsvv-fusion-icon').count(),0);
  assert.equal(await resonance.locator('.pkmsvv-fusion-recipe').count(),await page.evaluate(()=>G.PKMSVVFusionPilot.RECIPES.length));
  console.log('MAX_SOUP_PHASE=research_knowledge_pass');
  await page.locator('[data-research-knowledge]').click();
  // Preserve real pointer input and the native observer stack. These phase
  // markers distinguish a blocked handler from post-mount renderer starvation.
  await page.evaluate(()=>{const api=G.PKMSVVSpecialPowerQA,open=api.openResearch;api.openResearch=function(...args){
   console.log('MAX_SOUP_PHASE=power_open_enter');
   const result=open.apply(this,args);console.log('MAX_SOUP_PHASE=power_open_return');
   setTimeout(()=>console.log('MAX_SOUP_PHASE=power_open_task_alive'),0);
   requestAnimationFrame(()=>console.log('MAX_SOUP_PHASE=power_open_frame_alive'));return result;
  };});
  await station.click();await page.locator('#pkmsvv-special-power-overlay').waitFor({timeout:12000});
  const checkKinds=async()=>{
   assert.deepEqual(await page.locator('[data-power-kind]').evaluateAll(xs=>xs.map(x=>x.dataset.powerKind)),['mega','dynamax','gigantamax','zmove','terastal']);
   if(await page.locator('[data-power-mode="research"]').count()){
    assert.deepEqual(await page.locator('[data-power-catalog]').allTextContents(),['Mega Evolution','Dynamax','Gigantamax','Z-Power','Terastal']);
    const english=await page.evaluate(()=>G.I18n?.lang==='en');
    assert.equal(await page.locator('[data-power-shop]').textContent(),english?'Draw Powers':'Quay sức mạnh');
   }
  };
  await checkKinds();
  assert.equal(await page.locator('[data-power-mode="research"]').count(),1);
  assert.equal(await page.locator('[data-power-equip],[data-power-species],[data-gmax-preview]').count(),0,'Research Wiki has no loadout or active-species controls');
  assert.deepEqual(await page.locator('[data-power-catalog]').evaluateAll(xs=>xs.map(x=>x.dataset.powerCatalog)),kinds);
  assert.equal(await page.locator('#pkmsvv-special-power-overlay').getAttribute('translate'),'no');
  // Real catalog clicks and return navigation; all list items derive from the
  // same owned item and sprite gates as purchases.
  const snapshot=await page.evaluate(()=>JSON.stringify(G.DB.save));
  for(const [kind,count] of [['dynamax',1],['gigantamax',32],['zmove',18],['terastal',18]]){
   await page.locator('[data-power-catalog="'+kind+'"]').click();
   await page.locator('[data-power-catalog-kind="'+kind+'"]').waitFor();
   const expected=await page.evaluate(id=>G.PKMSVVSpecialPowerQA.catalogEntries(id).length,kind);
   assert.equal(expected,count);
   const entries=[];
   for(;;){entries.push(...await page.locator('[data-power-catalog-entry]').evaluateAll(xs=>xs.map(x=>({key:x.dataset.powerCatalogEntry,owned:x.dataset.powerOwned==='true',locked:x.classList.contains('is-locked'),filter:getComputedStyle(x.querySelector('.pkmsvv-power-catalog-art')).filter}))));
    const next=page.locator('[data-power-catalog-next]');if(await next.isDisabled()||!(await next.isVisible()))break;await next.click();}
   assert.equal(new Set(entries.map(x=>x.key)).size,count);
   assert.ok(entries.every(x=>x.owned?!x.locked&&x.filter!=='brightness(0)':x.locked&&x.filter==='brightness(0)'),JSON.stringify(entries));
   assert.equal(entries.filter(x=>x.owned).length,['dynamax','gigantamax'].includes(kind)?1:0);
   await page.locator('#pkmsvv-special-power-overlay [data-back]').click();await checkKinds();
  }
  assert.equal(await page.evaluate(()=>JSON.stringify(G.DB.save)),snapshot);
  // Verify only real Mega sprites are present, including Shiny filtering.
  await page.locator('[data-power-catalog="mega"]').click();
  await page.locator('#pkmsvv-mega-phase1').waitFor();
  assert.equal(await page.evaluate(()=>G.PKMSVVMegaEntry.available().every(f=>G.PKMSVVMegaEntry.hasSprite(f))),true);
  assert.equal(await page.locator('#pkmsvv-mega-grid .is-pending-art,#pkmsvv-mega-grid .pkmsvv-mega-no-art').count(),0);
  await page.locator('#pkmsvv-mega-phase1 [data-mega-close]').click();await checkKinds();
  console.log('MAX_SOUP_PHASE=all_five_catalogs_pass');
  await page.waitForFunction(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(true))),null,{timeout:5000});
  assert.equal(await page.locator('[data-power-shop]').isVisible(),true);console.log('MAX_SOUP_PHASE=research_station_pass');
  // Check both real responsive entry paths, then use the desktop view for
  // pixel previews and the existing landscape view for loadout persistence.
  await page.locator('#pkmsvv-special-power-overlay [data-back]').click();
  await page.setViewportSize({width:667,height:375});
  await checkPlaques();
  assert.equal(await quick.isVisible(),true);
  assert.equal(await summary.isVisible(),true);
  await quick.click();await page.locator('#pkmsvv-special-power-overlay').waitFor({timeout:12000});
  await checkKinds();
  assert.equal(await page.locator('[data-power-mode="research"]').count(),1);
  assert.equal(await page.locator('[data-power-equip],[data-power-species],[data-gmax-preview]').count(),0);
  assert.equal(await page.evaluate(()=>JSON.stringify(G.DB.save)),snapshot);
  console.log('MAX_SOUP_PHASE=research_mobile_station_pass');
  // Go through the real Pokémon launcher and focused owned Pokémon card;
  // never use the old laboratory species selector or call equip directly.
  await page.locator('#pkmsvv-special-power-overlay [data-back]').click();
  await page.evaluate(()=>{G.PKMSVVWiki.close();G.MenuUI.open();});
  await page.locator('#scr-menu [data-go="dex"]').click();
  await page.locator('#pkmsvv-pokebox-overlay').waitFor();
  assert.equal(await page.locator('#pkmbx-hub-left #pkmbx-regional-collection,.pkmbx-hub-left #pkmbx-regional-collection').count(),0);
  assert.equal(await page.locator('#pkmbx-profile > #pkmbx-regional-collection').count(),1);
  const emptyRegional=await page.evaluate(()=>{const api=G.PKMSVVRegionalOwnershipQA;return !!api&&!api.owned(G.DB.save[api.FIELD]).length&&!G.PKMSVVRegionalEncountersQA?.pendingCount?.()&&!G.PKMSVVRegionalSelectionQA?.current?.();});
  if(emptyRegional)assert.equal(await page.locator('#pkmbx-regional-collection').isVisible(),false);
  const focusPower=async dex=>{
   // A loadout closes back to its owner's detail, not the collection.
   // Return through the visible Back action before choosing another card.
   if(await page.evaluate(()=>G.PKMSVVBoxHubUI.screen())==='detail'){
    await page.locator('[data-pokemon-detail-back="box"]').click();
   }
   assert.equal(await page.evaluate(()=>G.PKMSVVBoxHubUI.screen()),'list');
   assert.equal(await page.evaluate(()=>G.PKMSVVBoxHubUI.currentTab()),'box');
   await page.locator('#pkmbx-grid .pkmbx-hub-slot[data-dex="'+dex+'"]').first().click();
   assert.equal(await page.evaluate(()=>G.PKMSVVBoxHubUI.screen()),'detail');
   const button=page.locator('[data-box-power="'+dex+'"]');
   await button.waitFor();assert.equal(await button.isEnabled(),true);
   assert.equal(await page.evaluate(()=>{const p=document.querySelector('#pkmbx-profile'),hero=p.querySelector('.pkmbx-hub-hero'),regional=p.querySelector('#pkmbx-regional-collection'),power=p.querySelector('[data-box-power]');const identity=hero.closest('.pkmbx-profile-identity');return !!identity&&identity.parentElement===p&&identity.firstElementChild===hero&&identity.nextElementSibling===regional&&regional.nextElementSibling===power;}),true,'identity column, regional forms, Special Power order');
   await button.scrollIntoViewIfNeeded();await button.click();
   const dialog=page.locator('[data-power-mode="loadout"][data-power-dex="'+dex+'"]');await dialog.waitFor();
   await checkKinds();
   assert.equal(await page.locator('[data-power-species],[data-power-catalog],[data-power-shop]').count(),0,'PokéBox has equip only');
  };
  const backToBox=async()=>{await page.locator('#pkmsvv-special-power-overlay [data-back]').click();assert.equal(await page.locator('#pkmsvv-pokebox-overlay').isVisible(),true);assert.equal(await page.evaluate(()=>G.PKMSVVBoxHubUI.screen()),'detail');assert.equal(await page.evaluate(()=>G.PKMSVVBoxHubUI.currentTab()),'box');};
  await focusPower(1);
  assert.equal(await page.locator('[data-gmax-status],[data-gmax-preview]').count(),0,'incompatible species has no extra G-Max line or preview');
  assert.match(await page.locator('[data-power-equip="gigantamax"]').textContent(),/Không có dạng G-Max|No G-Max form/);
  const align=await page.locator('[data-power-kind]').evaluateAll(xs=>xs.map(x=>({top:x.getBoundingClientRect().top,bottom:x.getBoundingClientRect().bottom,button:x.querySelector('[data-power-equip]').getBoundingClientRect().bottom})));
  for(const a of align)for(const b of align)if(Math.abs(a.top-b.top)<2){assert.ok(Math.abs(a.bottom-b.bottom)<2,JSON.stringify(align));assert.ok(Math.abs(a.button-b.button)<2,JSON.stringify(align));}
  await backToBox();await focusPower(6);
  await page.waitForFunction(()=>document.querySelector('[data-gmax-preview="6"]')?.dataset.ready==='true',null,{timeout:12000});
  assert.equal(await page.locator('[data-gmax-preview="6"] img').evaluate(x=>getComputedStyle(x).filter),'brightness(0)');
  assert.equal(await page.locator('[data-power-kind] [data-gmax-preview]').count(),0,'preview must not stretch one card');
  await page.locator('[data-power-equip="dynamax"]').click();
  await page.waitForFunction(()=>G.PKMSVVSpecialPowerQA.selected(G.DB.save,6)==='dynamax');
  assert.equal(await page.evaluate(()=>G.DB.save.partner),25,'equip focused species without changing active Pokémon');
  assert.equal(await page.evaluate(()=>G.PKMSVVSpecialPowerQA.selected(G.DB.save,25)),'mega');
  await backToBox();
  assert.match(await page.locator('[data-box-power="6"]').textContent(),/Dynamax/);
  await focusPower(25);
  await page.waitForFunction(()=>document.querySelector('[data-gmax-preview="25"]')?.dataset.ready==='true',null,{timeout:12000});
  assert.notEqual(await page.locator('[data-gmax-preview="25"] img').evaluate(x=>getComputedStyle(x).filter),'brightness(0)');
  console.log('MAX_SOUP_PHASE=aligned_cards_locked_art_and_focused_loadout_pass');
  await page.setViewportSize({width:1280,height:800});
  const preview=page.locator('[data-gmax-preview="25"]');
  const checkPixels=()=>preview.evaluate(frame=>{
   const img=frame.querySelector('img');if(!img?.complete||!img.naturalWidth)return false;
   const meta=G.Sprites.animMeta(150025,'Idle',img.src.includes('/s/'));
   const c=document.createElement('canvas');c.width=meta.w;c.height=meta.h;
   const ctx=c.getContext('2d');ctx.drawImage(img,0,0,meta.w,meta.h,0,0,meta.w,meta.h);
   const d=ctx.getImageData(0,0,c.width,c.height).data;for(let i=3;i<d.length;i+=4)if(d[i])return true;return false;
  });
  await page.waitForFunction(()=>document.querySelector('[data-gmax-preview="25"]')?.dataset.ready==='true',null,{timeout:12000});
  assert.match(await preview.locator('img').getAttribute('src'),/150025\/Idle\.png$/);assert.equal(await checkPixels(),true);
  assert.match(await page.locator('[data-gmax-signature]').textContent(),/G-Max Volt Crash/);console.log('MAX_SOUP_PHASE=normal_preview_pass');
  await page.locator('[data-gmax-variant]').click();await page.waitForFunction(()=>document.querySelector('[data-gmax-preview="25"][data-ready="true"]')?.getAttribute('aria-label').includes('Shiny'),null,{timeout:12000});
  assert.match(await preview.locator('img').getAttribute('src'),/150025\/s\/Idle\.png$/);assert.equal(await checkPixels(),true);console.log('MAX_SOUP_PHASE=shiny_preview_pass');
  await page.setViewportSize({width:844,height:390});
  await page.locator('[data-power-equip="gigantamax"]').click();
  await page.waitForFunction(()=>G.PKMSVVSpecialPowerQA.selected(G.DB.save,25)==='gigantamax');
  await backToBox();assert.match(await page.locator('[data-box-power="25"]').textContent(),/Gigantamax/);
  // Shop remains a Wiki action, separate from the species loadout.
  await page.evaluate(()=>{G.PKMSVVBoxHubUI.closeBox();G.MenuUI.open();G.PKMSVVWiki.open();});
  await page.waitForFunction(()=>document.querySelector('.pkmsvv-research-room')?.dataset.researchArtMode!=='loading-v3');
  if(await quick.isVisible())await quick.click();else await station.click();
  assert.equal(await page.locator('[data-power-mode="research"]').count(),1);
  await page.locator('[data-power-shop]').click();
  await page.locator('#pkmsvv-mega-gacha-panel').waitFor({timeout:12000});
  await chooseKind('gigantamax');
  assert.equal(await page.locator('[data-power-buy="gigantamax"]').isVisible(),true);
  const saved=await page.evaluate(()=>({points:G.DB.save.arenaGacha.points,items:G.DB.save.pkmsvvPowerItems,selection:G.DB.save.pkmsvvPowerLoadout,partner:G.DB.save.partner,partnerShiny:G.DB.save.partnerShiny}));
  assert.equal(saved.points,400);assert.equal(saved.partner,25);assert.equal(saved.partnerShiny,false);assert.equal(saved.selection['6'],'dynamax');assert.equal(saved.selection['25'],'gigantamax');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVSpecialPowerQA?.gmaxProgress,null,{timeout:45000});
  const reload=await page.evaluate(()=>({points:G.DB.save.arenaGacha.points,items:G.DB.save.pkmsvvPowerItems,selection:G.DB.save.pkmsvvPowerLoadout,partner:G.DB.save.partner,partnerShiny:G.DB.save.partnerShiny}));
  assert.deepEqual(reload,saved);assert.deepEqual(errors,[]);
  // Support rarity buckets, badge class and actual rendered colors.
  await page.evaluate(()=>{G.MenuUI.open();G.PKMSVVWiki.open();});
  const supportQuick=page.locator('[data-research-quick="support"]'),supportStation=page.locator('[data-research-hotspot="support"]');
  assert.match(await supportStation.textContent(),/Ấp trứng & hỗ trợ|Eggs & Supports/);
  assert.match(await supportQuick.textContent(),/Ấp trứng & hỗ trợ|Eggs & Supports/);
  await page.waitForFunction(()=>document.querySelector('.pkmsvv-research-room')?.dataset.researchArtMode!=='loading-v3');
  if(await supportQuick.isVisible())await supportQuick.click();else await supportStation.click();
  const title=page.locator('#pkmsvv-support-heading'),tabs=page.locator('[data-support-station-tab]');
  assert.match(await title.textContent(),/Máy ấp trứng & hỗ trợ|Egg & support station/);
  const stationTitle=await title.textContent();
  assert.equal(await tabs.count(),2);
  await page.locator('[data-support-station-tab="incubator"]').click();
  assert.equal(await title.textContent(),stationTitle);
  await page.locator('[data-support-station-tab="support"]').click();
  assert.equal(await title.textContent(),stationTitle);
  console.log('MAX_SOUP_PHASE=shared_support_station_title_pass');
  const rarity=await page.evaluate(()=>{const row=d=>{const cell=document.querySelector('[data-support-dex="'+d+'"]'),badge=cell?.querySelector('.pkmsvv-support-rarity');return {rarity:cell?.dataset.supportRarity,label:badge?.textContent,color:badge?getComputedStyle(badge).backgroundColor:null};};return {mew:row(151),jirachi:row(385),ditto:row(132),munchlax:row(446),groups:[...document.querySelectorAll('[data-support-rank]')].map(x=>x.dataset.supportRank)};});
  assert.equal(rarity.jirachi.rarity,'super');assert.deepEqual(rarity.jirachi,rarity.mew);
  assert.equal(rarity.munchlax.rarity,'rare');assert.deepEqual(rarity.munchlax,rarity.ditto);
  assert.notEqual(rarity.mew.color,rarity.ditto.color);assert.deepEqual(rarity.groups,['common','rare','super']);
  console.log('MAX_SOUP_PHASE=support_rarity_pass '+JSON.stringify(rarity));
  // Real Companion modal on mobile: check repaired image bytes and localized lock labels.
  await page.evaluate(()=>{G.PKMSVVSupportCatalog.close();G.PKMSVVWiki.pippiCorner();});
  const icons=page.locator('[data-pippi-skill-icon]');await icons.first().waitFor();assert.equal(await icons.count(),5);
  const atlas=await page.evaluate(async()=>{const n=document.querySelector('[data-pippi-skill-icon]');const url=getComputedStyle(n).backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1];if(!url)throw Error('missing icon atlas');const img=new Image();img.src=url;await img.decode();return {w:img.naturalWidth,h:img.naturalHeight,url};});
  assert.equal(atlas.w,240);assert.equal(atlas.h,48);assert.match(atlas.url,/skill-icons\.png\?v=4/);
  assert.equal(await page.locator('#pkmsvv-wiki-overlay').getAttribute('translate'),'no');
  assert.doesNotMatch(await page.locator('.pkmsvv-pippi-training').textContent(),/Locked khóa/);
  await page.locator('#pkmsvv-wiki-overlay .pkmsvv-pc-panel').screenshot({path:path.join(out,'companion-repaired-icons-mobile.png')});
  console.log('MAX_SOUP_PHASE=companion_repaired_atlas_pass');
  const result={baseline,committed,failures,saved,reload,normalPreview:true,shinyPreview:true,desktopStation:true,mobileStation:true,mobileEquip:true,unifiedMachine:true,fiveCatalogs:true,lockedArt:true,alignedCards:true,sharedStationTitle:true,researchReadOnly:true,focusedBoxLoadout:true,rarity};
  fs.writeFileSync(path.join(out,'max-soup-native-shop.json'),JSON.stringify(result,null,2));
  console.log('MAX_SOUP_NATIVE_SHOP_PASS='+JSON.stringify(result));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
