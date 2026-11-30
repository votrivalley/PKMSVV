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
   s.owned={...s.owned,25:{at:1}};if(G.DB.commit(true)!==true)throw Error('Fixture save');
   G.Flow.goMenu();G.GachaUI.open();G.PKMSVVMegaGacha.createUI();
  });
  await page.locator('#pkmsvv-gacha-tab-mega').click();
  const soup=page.locator('[data-power-buy="gigantamax"]'),band=page.locator('[data-power-buy="dynamax"]');
  assert.equal(await soup.isDisabled(),true);
  await band.click();
  await page.waitForFunction(()=>G.DB.save.pkmsvvPowerItems.dynamax===true&&document.querySelector('[data-power-buy="gigantamax"]')?.disabled===false);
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
  await page.evaluate(()=>{console.log('MAX_SOUP_PHASE=menu_enter');G.MenuUI.open();console.log('MAX_SOUP_PHASE=menu_return');});
  await page.evaluate(()=>{console.log('MAX_SOUP_PHASE=preview_enter');G.PKMSVVSpecialPowerQA.open({dex:25,fromBox:true});console.log('MAX_SOUP_PHASE=preview_return');});
  try{
   await page.locator('[data-gmax-preview="25"][data-ready="true"]').waitFor({timeout:12000});
  }catch(e){
   console.error('MAX_SOUP_PREVIEW_DIAGNOSTICS='+JSON.stringify(await page.evaluate(()=>{
    const c=document.querySelector('[data-gmax-preview="25"]'),o=document.querySelector('#pkmsvv-special-power-overlay'),a=G.PKMSVVSpecialPowerQA.gmaxArt(25);
    const rect=x=>x?{width:x.getBoundingClientRect().width,height:x.getBoundingClientRect().height,display:getComputedStyle(x).display,visibility:getComputedStyle(x).visibility}:null;
    return {art:a,canvas:c?.outerHTML,overlay:rect(o),preview:rect(c),status:document.querySelector('[data-gmax-status]')?.textContent,partner:G.DB.save.partner,normalSheet:a?{ready:G.Sprites.sheet(a.id,'Idle')?.ready,failed:G.Sprites.sheet(a.id,'Idle')?.failed}:null};
   })));throw e;
  }
  assert.equal(await page.locator('[data-gmax-preview="25"]').evaluate(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=3;i<d.length;i+=4)if(d[i]>0)return true;return false;}),true,'No visible native pixels');
  console.log('MAX_SOUP_PHASE=normal_preview_pass');
  assert.match(await page.locator('[data-gmax-signature]').textContent(),/G-Max Volt Crash/);
  await page.locator('[data-gmax-variant]').click();
  await page.waitForFunction(()=>document.querySelector('[data-gmax-preview="25"][data-ready="true"]')?.getAttribute('aria-label').includes('Shiny'),null,{timeout:12000});
  assert.equal(await page.locator('[data-gmax-preview="25"]').evaluate(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=3;i<d.length;i+=4)if(d[i]>0)return true;return false;}),true,'No visible Shiny pixels');
  console.log('MAX_SOUP_PHASE=shiny_preview_pass');
  await page.setViewportSize({width:844,height:390});
  await page.locator('[data-power-equip="gigantamax"]').click();
  await page.waitForFunction(()=>G.PKMSVVSpecialPowerQA.selected(G.DB.save,25)==='gigantamax');
  const saved=await page.evaluate(()=>({points:G.DB.save.arenaGacha.points,items:G.DB.save.pkmsvvPowerItems,selection:G.DB.save.pkmsvvPowerLoadout,partner:G.DB.save.partner,partnerShiny:G.DB.save.partnerShiny}));
  assert.equal(saved.points,400);assert.equal(saved.partner,25);assert.equal(saved.partnerShiny,false);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVSpecialPowerQA?.gmaxProgress,null,{timeout:45000});
  const reload=await page.evaluate(()=>({points:G.DB.save.arenaGacha.points,items:G.DB.save.pkmsvvPowerItems,selection:G.DB.save.pkmsvvPowerLoadout,partner:G.DB.save.partner,partnerShiny:G.DB.save.partnerShiny}));
  assert.deepEqual(reload,saved);assert.deepEqual(errors,[]);
  const result={baseline,committed,failures,saved,reload,normalPreview:true,shinyPreview:true,mobileEquip:true};
  fs.writeFileSync(path.join(out,'max-soup-native-shop.json'),JSON.stringify(result,null,2));
  console.log('MAX_SOUP_NATIVE_SHOP_PASS='+JSON.stringify(result));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
