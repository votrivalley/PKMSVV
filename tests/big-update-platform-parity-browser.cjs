'use strict';
// Load the actual final compiled LAN and Android WebView documents in isolated
// Chromium contexts. Mobile viewport/touch emulation is not a real Android
// device, Capacitor bridge, Windows executable or physical controller test.
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const output=path.resolve('dist/big-update-platform-qa');fs.mkdirSync(output,{recursive:true});
 const desktop=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let android,browser;
 try{
  android=await startServer({root:path.resolve('mobile/www'),host:'127.0.0.1',port:0});
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const results=[];
  for(const cfg of [
   {id:'lan-desktop',url:'http://127.0.0.1:'+desktop.port+'/game/',options:{viewport:{width:1280,height:800}}},
   {id:'android-webview-payload',url:'http://127.0.0.1:'+android.port+'/index.html',options:{viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true}}
  ]){
   const context=await browser.newContext(cfg.options),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   try{
    await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
    await page.goto(cfg.url,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!!window.G?.DB?.save&&!!G.PKMSVVCombatTacticsQA&&!!G.PKMSVVBigUpdateQA&&!!G.PKMSVVModalNavQA,null,{timeout:40000});
    const result=await page.evaluate(async()=>{
     const modules=['PKMSVVBigUpdateQA','PKMSVVCombatBalanceQA','PKMSVVCombatTacticsQA','PKMSVVEternamaxQA','PKMSVVSpecialPowerQA','PKMSVVModalNavQA','PKMSVVRuntimeControlsQA','PKMSVVBoxHubUI','PKMSVVSupportCatalog','PKMSVVArenaSolo','PKMSVVChampionArena','PKMSVVSignaturePlusQA','PKMSVVHomingQA'];
     const assets=['images/pkmsvv-menu-icons.webp','images/pippi/Walk-Anim.png','images/pippi/portrait/Happy.png','images/coop-lab/room_base.png','images/coop-lab/source-cutouts-qa/clean-backdrop.png','images/coop-lab/source-cutouts-qa/support_shelf.png','images/coop-lab/source-cutouts-qa/mega_desk.png','images/coop-lab/source-cutouts-qa/berry_garden.png'];
     const decoded=[];
     for(const rel of assets){const im=new Image();im.src=new URL(rel,document.baseURI).href;await im.decode();decoded.push({rel,w:im.naturalWidth,h:im.naturalHeight});}
     const dex=new Set((G.DEX||[]).map(x=>Number(x.dex))),species=Array.from({length:1025},(_,i)=>i+1);
     const s=G.DB.save;Object.assign(s,{partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter6Seen:true,pkmsvvChapter7Seen:true,pkmsvvChapter8IntroSeen:true});
     s.owned={...s.owned,25:{at:1}};G.Flow.goMenu();
     return {modules:modules.map(name=>({name,loaded:!!G[name]})),decoded,moves:Object.keys(G.Moves.BY_ID).sort(),defined:species.filter(d=>dex.has(d)).length,playable:species.filter(d=>dex.has(d)&&G.SPRITE_META?.[d]?.a?.Idle&&G.SPRITE_META?.[d]?.a?.Walk).length,eternamax:G.PKMSVVEternamaxQA.assetsReady(),signature:G.PKMSVVSignaturePlusQA?.validation,android:window.PKMSVV_ANDROID_LOCAL_LAN===true,state:G.Game.state};
    });
    assert.ok(result.modules.every(m=>m.loaded),'Missing compiled module '+JSON.stringify(result.modules));
    assert.ok(result.decoded.every(a=>a.w>0&&a.h>0));assert.equal(result.moves.length,176);assert.equal(result.eternamax,true);assert.equal(result.android,cfg.id==='android-webview-payload');assert.equal(result.state,'ui');
    assert.equal(result.signature?.ok,true,JSON.stringify(result.signature));
    assert.equal(result.signature.count,26);
    // Use the actual menu row and the actual shared dialog. Do not install
    // or click the old Android bridge adapter (bundled, never executed).
    const rows=page.locator('#scr-menu .menu-list :is([data-go="multiplayer"],[data-go="online"],[data-go="coop"],[data-go="co-op"],#pkmsvv-full-lan-entry,#pkmsvv-coop-lan-entry):visible');
    await rows.first().waitFor({state:'visible',timeout:8000});
    assert.equal(await rows.count(),1,'Duplicate visible Co-op menu row on '+cfg.id);
    await page.waitForFunction(()=>!!document.querySelector('#scr-menu .menu-list .mi-ico.pkmsvv-menu-icon-coop'),null,{timeout:8000});
    const icon=await rows.first().evaluate(row=>{
     const icons=[...row.querySelectorAll('.mi-ico.pkmsvv-menu-icon-coop')];
     const node=icons[0],style=node?getComputedStyle(node):null,after=node?getComputedStyle(node,'::after'):null,before=node?getComputedStyle(node,'::before'):null;
     const layers=[{name:'base',background:style?.backgroundImage,visible:style?.display!=='none'},
      {name:'after',background:after?.backgroundImage,visible:after?.display!=='none'&&after?.content!=='none'&&after?.content!=='normal'},
      {name:'before',background:before?.backgroundImage,visible:before?.display!=='none'&&before?.content!=='none'&&before?.content!=='normal'}];
     return {count:icons.length,layers,emoji:node?.textContent?.trim()||'',size:after?.width,rendering:after?.imageRendering};
    });
    assert.equal(icon.count,1);
    const atlas=icon.layers.filter(l=>l.visible&&/pkmsvv-menu-icons\.webp/.test(l.background||''));
    assert.equal(atlas.length,1,'Expected one painted atlas layer: '+JSON.stringify(icon));
    assert.equal(atlas[0].name,'after','Expected approved enlarged Co-op icon');
    assert.ok(Math.abs(parseFloat(icon.size)-47.6)<.15,'Incorrect painted pixel icon size: '+icon.size);assert.equal(icon.rendering,'pixelated');assert.notEqual(icon.emoji,'🤝');
    await rows.first().click();
    const panel=page.locator('#pkmsvv-unified-coop');await panel.waitFor({state:'visible',timeout:8000});
    for(const role of ['host','join','ai'])assert.equal(await panel.locator('button[data-role="'+role+'"]').count(),1,'Missing '+role);
    assert.ok(await panel.locator('[data-mode]').count()>1,'Unified mode choices missing');
    result.coop={rows:1,icon:true,atlasLayer:atlas[0].name,modes:await panel.locator('[data-mode]').count(),roles:['host','join','ai']};
    await panel.locator('#pkmsvv-coop-close').click();await panel.waitFor({state:'detached',timeout:5000});
    await page.screenshot({path:path.join(output,cfg.id+'.png'),timeout:10000});
    assert.deepEqual(errors,[]);
    results.push({id:cfg.id,...result});console.log('BIG_UPDATE_PLATFORM_RUNTIME_CASE='+JSON.stringify({id:cfg.id,modules:result.modules.length,decoded:result.decoded.length,moves:result.moves.length,defined:result.defined,playable:result.playable,eternamax:result.eternamax}));
    fs.writeFileSync(path.join(output,'runtime-parity.json'),JSON.stringify(results,null,2));
   }finally{await context.close();}
  }
  const [a,b]=results;for(const key of ['modules','decoded','moves','defined','playable','eternamax','signature','coop'])assert.deepEqual(a[key],b[key],key+' runtime mismatch');
  console.log('BIG_UPDATE_PLATFORM_RUNTIME_PASS');
 }finally{await browser?.close();await android?.close();await desktop.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
