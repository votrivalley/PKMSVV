'use strict';
// Disposable real compiled browser profile, exact original PNG render and
// actual PokéBox equip action -> reload -> native Solo Explore draw.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const out=path.resolve('dist/winter-costume-native-qa');fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const context=await browser.newContext({viewport:{width:1280,height:800}});
  await context.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;window.__pkmsvvWinterReplayQA=true;const now=Date.now.bind(Date),offset=Date.parse('2026-12-24T12:00:00Z')-now();Date.now=()=>now()+offset;});
  const page=await context.newPage(),url='http://127.0.0.1:'+server.port+'/game/';
  page.on('pageerror',e=>errors.push(String(e)));
  async function ready(){await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVWinterCostumeQA&&!!G.PKMSVVBoxHubUI?.openBox&&!!G.PKMSVVWinterCalendar,null,{timeout:45000});}
  await page.goto(url,{waitUntil:'domcontentloaded'});await ready();
  const render=await page.evaluate(async()=>{
   const forms=Object.values(G.PKMSVV_WINTER_COSTUME_ART),results=[];
   if(forms.length!==7)throw Error('Missing seven costume visuals');
   for(const f of forms){
    if(G.DEX_BY[f.spriteId]||!G.DEX_BY[f.dex])throw Error('Skin leaked into actual Dex');
    for(const shiny of f.shinyReady?[false,true]:[false]){
     const acts=shiny?f.shinyActions:f.normalActions;
     await G.Sprites.preload([f.spriteId],8000,shiny);
     const c=document.createElement('canvas');c.width=600;c.height=600;const ctx=c.getContext('2d');
     const anim=new G.Sprites.Animator(f.spriteId,1,shiny);
     let visible=0;
     for(const action of acts){
      const sh=G.Sprites.sheet(f.spriteId,action,shiny),m=G.Sprites.animMeta(f.spriteId,action,shiny);
      if(!sh?.ready||m?.r!==8||sh.img.naturalWidth!==m.w*m.n||sh.img.naturalHeight!==m.h*m.r)throw Error('Decoded sprite mismatch '+f.id+'/'+action);
      for(let dir=0;dir<8;dir++){
       ctx.clearRect(0,0,600,600);anim.cur=action;anim.frame=0;anim.dir=dir;anim.draw(ctx,300,300);
       const d=ctx.getImageData(0,0,600,600).data;
       if(d.some((v,i)=>i%4===3&&v>0))visible++;
       else{
        // Some official action sheets start with a blank frame. Try remaining
        // native frames; audit required every used direction to contain art.
        let ok=false;for(let frame=1;frame<m.n&&!ok;frame++){ctx.clearRect(0,0,600,600);anim.frame=frame;anim.draw(ctx,300,300);ok=ctx.getImageData(0,0,600,600).data.some((v,i)=>i%4===3&&v>0);}
        if(!ok)throw Error('Blank original direction '+f.id+'/'+action+'/'+dir);visible++;
       }
      }
     }
     results.push({id:f.id,shiny,actions:acts.length,visible});
    }
   }
   return results;
  });
  assert.equal(render.length,10);assert.equal(render.reduce((n,v)=>n+v.visible,0),69*8);
  // Seed only this disposable local profile. Earn actual calendar day 4
  // receipt via native wallet transaction, rather than inventing an unlock.
  await page.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{partner:393,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true,pkmsvvChapter7Seen:true});
   s.owned={...s.owned,25:{at:1},393:{at:2}};
   if(G.DB.commit(true)!==true)throw Error('Disposable profile commit failed');
   G.Flow.goMenu();
   if(!G.PKMSVVWinterCalendar.claim(4))throw Error('Native day 4 claim failed');
   G.PKMSVVBoxHubUI.openBox();
   const tile=document.querySelector('#pkmbx-grid [data-dex="393"]');if(tile)tile.click();
  });
  const wear=page.locator('[data-winter-costume-wear="gorro-piplup"]');
  await wear.waitFor({state:'visible'});assert.equal(await wear.isDisabled(),false);
  assert.equal(await wear.getAttribute('aria-pressed'),'false');
  const before=await page.evaluate(()=>JSON.stringify(G.DB.save));
  await wear.click();assert.equal(await wear.getAttribute('aria-pressed'),'true');
  assert.equal(await page.evaluate(()=>JSON.stringify(G.DB.save)),before,'cosmetic preference cannot change save');
  assert.equal(await page.evaluate(()=>G.PKMSVVWinterCostumeQA.preview({dex:393,shiny:false})),700393);
  await page.reload({waitUntil:'domcontentloaded'});await ready();
  await page.evaluate(()=>{G.Flow.goMenu();G.PKMSVVBoxHubUI.openBox();document.querySelector('#pkmbx-grid [data-dex="393"]')?.click();});
  await wear.waitFor({state:'visible'});assert.equal(await wear.getAttribute('aria-pressed'),'true');
  await page.setViewportSize({width:844,height:390});
  await wear.focus();await page.keyboard.press('Enter');assert.equal(await wear.getAttribute('aria-pressed'),'false');
  await wear.click();assert.equal(await wear.getAttribute('aria-pressed'),'true');
  await page.evaluate(()=>{
   G.PKMSVVBoxHubUI.closeBox();G.Flow.goMenu();
   window.__winterSkinPaints=0;
   const draw=CanvasRenderingContext2D.prototype.drawImage;
   CanvasRenderingContext2D.prototype.drawImage=function(image,...args){if(/\/assets\/pokemon\/700393\/(?:s\/)?[A-Z][a-z]+\.png/.test(image?.src||''))window.__winterSkinPaints++;return draw.call(this,image,...args);};
   if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot enter native Explore');
   window.__winterSkinKeep=setInterval(()=>{
    [...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();
    const p=G.Game?.player;if(p&&!p.dead){p.hp=p.maxHp;p.invuln=2000;}
    if(G.Game?.state==='levelup'&&G.UI?.isOpen?.('scr-levelup'))G.RunUI.pick(0);
   },100);
  });
  await page.waitForFunction(()=>G.Game?.state==='playing'&&G.Game.player?.dex===393&&window.__winterSkinPaints>=3,null,{timeout:30000});
  const actual=await page.evaluate(()=>({dex:G.Game.player.dex,animDex:G.Game.player.anim.dex,shiny:G.Game.player.shiny,painted:window.__winterSkinPaints,coop:!!G.Coop.active}));
  assert.equal(actual.dex,393);assert.equal(actual.animDex,393);assert.equal(actual.shiny,false);assert.equal(actual.coop,false);assert.ok(actual.painted>=3);
  assert.deepEqual(errors,[]);
  const report={qaOnly:true,render,actual,saveUnchanged:true,reload:true,keyboardToggle:true,mobileViewport:true,realCalendarClaim:true};
  fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(report,null,2));console.log('WINTER_COSTUME_NATIVE_PASS='+JSON.stringify(report));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
