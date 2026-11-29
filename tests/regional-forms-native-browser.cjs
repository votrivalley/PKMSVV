'use strict';
// Numeric evidence only; no screenshots of source artwork in public artifacts.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const m=require('../data/qa/regional-forms-3ds-manifest.json');
const OUT=path.resolve('dist/roster59-qa');fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}});page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;window.WebSocket=function(){throw Error('No online service');};});
  const url='http://127.0.0.1:'+server.port+'/game/';
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVV_REGIONAL_FORMS_QA&&!!G.PKMSVVBoxHubUI?.openDex,null,{timeout:45000});
  const inventory=await page.evaluate(()=>{
   const api=G.PKMSVV_REGIONAL_FORMS_QA;
   return {count:api.forms.length,previewOnly:api.previewOnly,national:G.DEX.length,
    leaked:api.forms.filter(f=>G.DEX_BY[f.id]||G.getPokemon(f.id)||G.DEX.some(p=>p.dex===f.id)).map(f=>f.id),
    unavailableShiny:api.forms.filter(f=>!G.Sprites.hasShiny(f.id)).map(f=>f.slug).sort()};
  });
  assert.equal(inventory.count,57);assert.equal(inventory.previewOnly,true);assert.equal(inventory.national,1025);
  assert.deepEqual(inventory.leaked,[]);assert.deepEqual(inventory.unavailableShiny,['darumaka-galar','meowth-galar']);
  const rows=[];
  for(const f of m.packs){
   const row=await page.evaluate(async f=>{
    const api=G.PKMSVV_REGIONAL_FORMS_QA,record=api.forms.find(r=>r.id===f.id);
    if(!record||record.baseDex!==f.baseDex||JSON.stringify(record.mon)!==JSON.stringify(f.mon)||JSON.stringify(G.SPRITE_META[f.id])!==JSON.stringify(f.sprite))throw Error('Form mapping/geometry changed '+f.id);
    const cv=document.createElement('canvas');cv.width=cv.height=512;
    const ctx=cv.getContext('2d'),draw=ctx.drawImage.bind(ctx);let paints=0,sheets=0,s,g,row;
    ctx.drawImage=function(img,sx,sy,w,h,...rest){
     if(img!==s.img||sy!==g.h*row||w!==g.w||h!==g.h)throw Error('Incorrect native direction '+f.id);
     paints++;return draw(img,sx,sy,w,h,...rest);
    };
    for(const shiny of f.sprite.sh?[false,true]:[false]){
     await G.Sprites.preload([f.id],10000,shiny);
     const anim=new G.Sprites.Animator(f.id,1,shiny);
     if(anim.dex!==f.id||anim.shiny!==shiny)throw Error('Wrong visual identity');
     for(const action of Object.keys(f.sprite.a)){
      g=G.Sprites.animMeta(f.id,action,shiny);s=G.Sprites.sheet(f.id,action,shiny);
      if(!s.ready||s.failed||s.img.naturalWidth!==g.w*g.n||s.img.naturalHeight!==g.h*g.r||!s.src.endsWith('/'+f.id+'/'+(shiny?'s/':'')+action+'.png'))throw Error('Missing verified visual '+f.id+'/'+action);
      sheets++;anim.cur=action;anim.frame=0;
      for(row=0;row<8;row++){anim.dir=row;ctx.clearRect(0,0,512,512);anim.draw(ctx,256,300);}
     }
    }
    return {id:f.id,base:f.baseDex,region:f.region,shiny:!!f.sprite.sh,sheets,paints};
   },f);
   assert.equal(row.sheets,Object.keys(f.assets).length);assert.equal(row.paints,row.sheets*8);rows.push(row);
  }
  await page.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter7Seen:true});
   s.owned={...s.owned,25:{at:1}};s.pkmsvvDefeatedDex={25:true,19:true,52:true,554:true,128:true};
   delete s.owned[19];delete s.shiny?.[19];G.MenuUI.open();G.PKMSVVBoxHubUI.openDex();
  });
  const search=page.locator('#pkmbx-dex-search');
  const before=await page.evaluate(()=>JSON.stringify(G.DB.save));
  async function find(name,base){
   await search.fill(name);
   const section=page.locator('[data-regional-forms="'+base+'"]');
   await section.waitFor({state:'visible',timeout:10000});return section;
  }
  const rattata=await find('Rattata',19);
  const shiny=rattata.locator('[data-regional-variant="shiny"]');
  assert.equal(await rattata.locator('[data-regional-select] option').count(),1);
  await shiny.click();assert.equal(await shiny.getAttribute('aria-pressed'),'true');
  await page.waitForFunction(()=>{
   const cv=document.querySelector('[data-regional-sprite="500019"]');
   const sprite=G.Sprites.sheet(500019,'Idle',true);
   if(!cv||!sprite.ready)return false;
   return cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data.some((v,i)=>i%4===3&&v>0);
  },null,{timeout:10000});
  const meowth=await find('Meowth',52),select=meowth.locator('[data-regional-select]');
  assert.equal(await select.locator('option').count(),2);
  await select.selectOption(String(m.packs.find(f=>f.slug==='meowth-galar').id));
  assert.equal(await meowth.locator('[data-regional-variant="shiny"]').isDisabled(),true);
  await select.selectOption(String(m.packs.find(f=>f.slug==='meowth-alola').id));
  assert.equal(await meowth.locator('[data-regional-variant="shiny"]').isEnabled(),true);
  const darumaka=await find('Darumaka',554);assert.equal(await darumaka.locator('[data-regional-variant="shiny"]').isDisabled(),true);
  const tauros=await find('Tauros',128);
  assert.equal(await tauros.locator('[data-regional-select] option').count(),3);
  for(const f of m.packs.filter(f=>f.baseDex===128)){
   await tauros.locator('[data-regional-select]').selectOption(String(f.id));
   assert.equal(await tauros.locator('[data-regional-sprite]').getAttribute('data-regional-sprite'),String(f.id));
  }
  await page.setViewportSize({width:844,height:390});
  assert.equal(await tauros.locator('[data-regional-select]').isVisible(),true);
  // Unseen species preserve the existing ??? silhouette and reveal no forms.
  await search.fill('Raichu');
  assert.equal(await page.locator('[data-regional-forms="26"]').count(),0);
  assert.equal(await page.evaluate(()=>JSON.stringify(G.DB.save)),before,'preview writes must not alter save');
  assert.deepEqual(errors,[]);
  const summary={inventory,sheets:rows.reduce((n,r)=>n+r.sheets,0),directionPaints:rows.reduce((n,r)=>n+r.paints,0),ui:{rattataShiny:true,missingShinyLocked:2,taurosForms:3,undiscoveredHidden:true,saveUnchanged:true,mobile:true},rows};
  assert.equal(summary.sheets,780);assert.equal(summary.directionPaints,6240);
  fs.writeFileSync(path.join(OUT,'regional-native-report.json'),JSON.stringify(summary,null,2));
  console.log('REGIONAL_FORMS_NATIVE_PREVIEW_PASS='+JSON.stringify({...summary,rows:undefined}));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
