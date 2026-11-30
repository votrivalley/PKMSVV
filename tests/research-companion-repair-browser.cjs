'use strict';
// Real preview, actual research purchase, persisted equipped scene and reset.
// The disposable local fixture never modifies the released save namespace.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const root=path.resolve('dist/lan'),out=path.resolve('dist/big-update-progression-qa/companion-art');
 fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root,host:'127.0.0.1',port:0});
 let browser;const errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:920}});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
  const url='http://127.0.0.1:'+server.port+'/game/';
  const ready=()=>page.waitForFunction(()=>!!G.DB?.save&&!!window.PKMSVVResearchMachines&&!!G.MenuUI?.open,null,{timeout:45000});
  const show=async()=>{
   await page.evaluate(()=>{G.MenuUI.open();document.querySelector('#pkmsvv-menu-wiki').click();});
   await page.waitForFunction(()=>document.querySelector('.pkmsvv-research-room')?.dataset.researchArtMode==='approved-v3');
  };
  const scene=(selector,advanced)=>page.waitForFunction(([s,a])=>{
   const e=document.querySelector(s);return e?.dataset.researchArtMode==='approved-v3'&&
    e.querySelector('[data-lab-layer="companion"]')?.dataset.labSkin===(a?'companion_advanced':'default');
  },[selector,advanced]);
  const verify=async(selector,advanced)=>{
   await scene(selector,advanced);
   const a=await page.locator(selector).evaluate(e=>{
    const comp=e.querySelector('[data-lab-layer="companion"]'),floor=e.querySelector('[data-lab-underlay^="companion_"]:not([data-lab-underlay="companion_rim"])'),rim=e.querySelector('[data-lab-underlay="companion_rim"]');
    const c=comp.getBoundingClientRect(),f=floor?.getBoundingClientRect(),r=rim?.getBoundingClientRect();
    let pixels=null;if(rim){const canvas=document.createElement('canvas');canvas.width=rim.naturalWidth;canvas.height=rim.naturalHeight;
     const ctx=canvas.getContext('2d');ctx.drawImage(rim,0,0);pixels=[ctx.getImageData(0,0,1,1).data[3],ctx.getImageData(115,0,1,1).data[3]];}
    return {skin:comp.dataset.labSkin,floor:floor&&[floor.dataset.labUnderlay,floor.naturalWidth,floor.naturalHeight],
      rim:rim&&[rim.naturalWidth,rim.naturalHeight],gap:r&&Math.abs(r.top-c.bottom),pixels,visible:!!f&&f.width>0&&f.height>0};
   });
   assert.deepEqual(a.floor,[advanced?'companion_advanced':'companion_basic',146,102]);
   assert.equal(a.visible,true);
   if(advanced){assert.deepEqual(a.rim,[232,24]);assert.ok(a.gap<=1,JSON.stringify(a));assert.deepEqual(a.pixels,[0,255]);}
   else assert.equal(a.rim,null);
   return a;
  };
  const save=()=>page.evaluate(()=>JSON.stringify({lab:G.DB.save.pkmsvvCoopLab,ranks:G.DB.save.pkmsvvResearchRanks}));
  await page.goto(url,{waitUntil:'domcontentloaded'});await ready();
  await page.evaluate(()=>{
   const s=G.DB.save;s.partner=25;s.starter=25;s.owned={...s.owned,25:{at:1}};
   s.pkmsvvStorySeen=true;s.pkmsvvNameChosen=true;
   s.pkmsvvCoopLab={machineUnlocked:true,coopCoins:240};s.pkmsvvResearchRanks={};s.globalUpgrades={};s.globalSpent={};
   if(!G.DB.commit(true))throw Error('Cannot seed disposable profile');
  });
  await show();
  const basic=await verify('.pkmsvv-research-room',false),before=await save();
  await page.locator('[data-research-build]').click();await scene('.pkmsvv-build-stage',false);
  await page.locator('[data-build-slot="trophy"]').click();
  await page.locator('[data-build-preview="companion_advanced"]').click();
  const preview=await verify('.pkmsvv-build-stage',true);
  await page.locator('.pkmsvv-build-stage').screenshot({path:path.join(out,'advanced-preview.png')});
  assert.equal(await save(),before,'preview must not charge or unlock');
  await page.locator('[data-build-preview="default"]').click();
  await verify('.pkmsvv-build-stage',false);assert.equal(await save(),before);
  await page.locator('[data-research-upgrade]').first().click();
  await page.waitForFunction(()=>G.DB.save.pkmsvvCoopLab?.coopCoins<240);
  await verify('.pkmsvv-build-stage',true);
  const purchased=await save();assert.notEqual(purchased,before);
  await page.locator('.pkmsvv-build-panel [data-back]').click();
  const equipped=await verify('.pkmsvv-research-room',true);
  await page.locator('.pkmsvv-research-room').screenshot({path:path.join(out,'advanced-equipped.png')});
  await page.reload({waitUntil:'domcontentloaded'});await ready();await show();
  const reloaded=await verify('.pkmsvv-research-room',true);assert.equal(await save(),purchased);
  await page.setViewportSize({width:844,height:390});
  await verify('.pkmsvv-research-room',true);
  await page.locator('.pkmsvv-research-room').screenshot({path:path.join(out,'advanced-mobile.png')});
  assert.deepEqual(errors,[]);
  const result={basic,preview,equipped,reloaded,previewFree:true,realResearch:true,mobile:true};
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(result,null,2));
  console.log('COMPANION_ART_REPAIR_NATIVE_PASS='+JSON.stringify(result));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
