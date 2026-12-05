'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const remote=process.env.PKMSVV_FOSSIL_UI_REMOTE_URL,server=remote?null:await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});let browser;const reports=[];
 const out='dist/fossil-upgrade-finale-qa';fs.mkdirSync(out,{recursive:true});
 try{browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
 for(const profile of [{touch:false,width:1280,height:800},{touch:true,width:844,height:390},{touch:true,width:390,height:844}]){
  const {touch,width,height}=profile;
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch}),p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));
  await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');window.__fixPad={connected:true,id:'QA standard controller',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[window.__fixPad]});});
  await p.goto((remote||'http://127.0.0.1:'+server.port)+'/game/',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>G.DB?.save&&G.PKMSVVWiki&&G.PKMSVVBoxHubUI&&G.PKMSVVModalNavQA,null,{timeout:45000});
  await p.evaluate(()=>{const s=G.DB.save;Object.assign(s,{partner:25,pkmsvvStorySeen:true,pkmsvvNameChosen:true});s.owned[25]=s.owned[25]||{at:1};s.pupg[25]=s.pupg[25]||{};s.pkmsvvFossils={inventory:{},discovered:{},restored:{}};for(const m of G.PKMSVVFossils.materials){s.pkmsvvFossils.inventory[m.id]=100;s.pkmsvvFossils.discovered[m.id]=true;}G.MenuUI.open();G.PKMSVVWiki.fossilRestoration();});
  await p.waitForFunction(()=>[...document.querySelectorAll('.pkmsvv-fossil-stone img')].length===19&&[...document.querySelectorAll('.pkmsvv-fossil-stone img')].every(i=>i.complete&&i.naturalWidth>0));
  assert.equal(await p.locator('.pkmsvv-fossil-ingredient').count(),8);
  assert.equal(await p.locator('.pkmsvv-fossil-plus').count(),4);
  const art=await p.evaluate(()=>[...document.querySelectorAll('.pkmsvv-fossil-rocks')].map(row=>{const parent=row.parentElement.getBoundingClientRect(),images=[...row.querySelectorAll('img')].map(i=>{const b=i.getBoundingClientRect();return{src:i.getAttribute('src'),x:b.x,right:b.right,y:b.y,bottom:b.bottom,w:b.width,h:b.height};});return{parent:{x:parent.x,right:parent.right,y:parent.y,bottom:parent.bottom},images};}));
  for(const row of art){for(const i of row.images){assert.ok(Math.abs(i.w-i.h)<1,'square sprite aspect');assert.ok(i.x>=row.parent.x-1&&i.right<=row.parent.right+1,'fossil clipped');}if(row.images.length===2)assert.ok(row.images[0].right<=row.images[1].x,'combined fossils overlap');}
  await p.locator('.pkmsvv-fossil-row').last().scrollIntoViewIfNeeded();await p.screenshot({path:out+'/'+(touch?'touch-'+width:'desktop')+'-fossils.png'});
  for(const [folder,manifest]of [['berry',require('../assets/berry-items/provenance.json')],['fossil-items',require('../assets/fossil-items/provenance.json')]])for(const item of manifest.records){
   const response=await p.request.get((remote||'http://127.0.0.1:'+server.port)+'/game/assets/'+folder+'/'+item.file);assert.equal(response.status(),200);assert.equal(require('node:crypto').createHash('sha256').update(await response.body()).digest('hex'),item.sha256,'Original item bytes: '+item.id);
  }
  const upgrades=await p.evaluate(async()=>{
   G.PKMSVVWiki.close();G.MenuUI.open();const before=JSON.stringify(G.DB.save),nav=G.PKMSVVModalNavQA;
   const press=n=>{__fixPad.buttons[n]={pressed:true,value:1};G.Pad.poll();__fixPad.buttons[n]={pressed:false,value:0};G.Pad.poll();};
   G.PKMSVVBoxHubUI.openUpgrades();nav.setFocus(document.getElementById('pkmbx-upgrade-single'));press(0);if(!G.UI.isOpen('scr-upgrades'))throw Error('A did not open individual upgrades');
   press(1);if(G.UI.isOpen('scr-upgrades')||G.PKMSVVBoxHubUI.currentTab()!=='upgrade')throw Error('B did not return to Pokemon Upgrades');
   G.PKMSVVBoxHubUI.closeBox();G.PKMSVVUpgradeChooser.open();document.getElementById('pkmsvv-upgrade-single').click();document.querySelector('#scr-upgrades [data-back]').click();if(!G.UI.isOpen('scr-upgrade-select'))throw Error('Pointer Back did not return to chooser');
   document.getElementById('pkmsvv-upgrade-back').click();if(G.UI.isOpen('scr-upgrades'))throw Error('Upgrade remains open');
   if(before!==JSON.stringify(G.DB.save))throw Error('Navigation mutated save: '+JSON.stringify(Object.keys(G.DB.save).filter(k=>JSON.stringify(JSON.parse(before)[k])!==JSON.stringify(G.DB.save[k])).map(k=>({key:k,before:JSON.parse(before)[k],after:G.DB.save[k]}))));return{controllerBack:true,pointerBack:true,saveSafe:true};
  });
  await p.evaluate(()=>{G.PKMSVVStory.replay('chapter10');document.getElementById('pkmsvv-story-frame').click();document.getElementById('pkmsvv-story-next').click();});
  await p.waitForFunction(()=>document.getElementById('pkmsvv-story-mon').classList.contains('pkmsvv-shadow-rayquaza'));
  await p.waitForFunction(()=>{const c=document.getElementById('pkmsvv-story-mon');return [...c.getContext('2d').getImageData(0,0,c.width,c.height).data].some((v,i)=>i%4===3&&v>0);});
  assert.equal(await p.locator('#pkmsvv-story-mon').isVisible(),true);await p.screenshot({path:out+'/'+(touch?'touch-'+width:'desktop')+'-rayquaza.png'});
  const flight=await p.evaluate(()=>{document.getElementById('pkmsvv-story-frame').click();document.getElementById('pkmsvv-story-next').click();const c=document.getElementById('pkmsvv-story-mon');return{escape:c.classList.contains('pkmsvv-shadow-rayquaza-flight'),animation:getComputedStyle(c).animationName,mega:(G.PKMSVV_MEGA_CATALOG||[]).find(f=>f.key==='rayquazamega'&&f.artReady)?.spriteId};});assert.equal(flight.escape,true);assert.equal(flight.animation,'pkmsvv-shadow-rayquaza-escape');assert.ok(flight.mega,'genuine Mega Rayquaza asset ready');assert.deepEqual(errors,[]);
  reports.push({touch,width,height,berryImages:10,fossilImages:19,...upgrades,...flight});await context.close();
 }
 fs.writeFileSync(out+'/report.json',JSON.stringify(reports,null,2));console.log('FOSSIL_UPGRADE_FINALE_PASS='+JSON.stringify(reports));
 }finally{await browser?.close();await server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
