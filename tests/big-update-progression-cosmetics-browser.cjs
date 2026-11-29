'use strict';
// Separate disposable cosmetic fixture; real earned Mastery is validated by
// big-update-progression-browser.cjs. No live profile or save mutation.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const OUT=path.resolve('dist/big-update-progression-qa','mastery-cosmetics');fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}});page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
  const url='http://127.0.0.1:'+server.port+'/game/';
  async function seed(points){
   await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVBigUpdateQA?.masteryStyle&&!!G.PKMSVVBoxHubUI?.openBox,null,{timeout:40000});
   await page.evaluate(points=>{
    const s=G.DB.save;Object.assign(s,{partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter7Seen:true});
    s.owned={...s.owned,25:{at:1}};s.pkmsvvMastery={25:points};
    G.MenuUI.open();G.PKMSVVBoxHubUI.openBox();
   },points);
   const tab=page.locator('#pkmbx-profile [data-box-tab="mastery"]');
   if(await tab.getAttribute('aria-pressed')!=='true')await tab.click();
  }
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000});await seed(20);
  const profile=page.locator('#pkmbx-profile'),title=profile.locator('[data-mastery-style="titleTier"]');
  const gold=profile.locator('[data-mastery-style="gold"]'),glow=profile.locator('[data-mastery-style="glow"]'),aura=profile.locator('[data-mastery-style="battleAura"]');
  assert.equal(await title.inputValue(),'1');assert.equal(await title.locator('option[value="5"]').isDisabled(),true);
  assert.equal(await gold.isDisabled(),true);assert.equal(await glow.isDisabled(),true);assert.equal(await aura.isDisabled(),true);
  await page.evaluate(()=>G.PKMSVVBoxHubUI.closeBox());await seed(750);
  assert.equal(await title.inputValue(),'5');assert.equal(await gold.isChecked(),true);assert.equal(await glow.isChecked(),true);
  assert.equal(await aura.isChecked(),false);
  const before=await page.evaluate(()=>JSON.stringify(G.DB.save));
  await title.selectOption('2');await gold.uncheck();await glow.uncheck();await aura.check();
  assert.equal(await page.evaluate(()=>JSON.stringify(G.DB.save)),before,'cosmetics must not alter the player save');
  assert.equal(await profile.locator('#pkmbx-mastery-title').isVisible(),true);
  assert.match(await profile.locator('#pkmbx-mastery-title').textContent(),/Thành thạo|Skilled/);
  await page.screenshot({path:path.join(OUT,'mastery-customized.png')});
  await page.reload({waitUntil:'domcontentloaded'});await seed(750);
  assert.equal(await title.inputValue(),'2');assert.equal(await gold.isChecked(),false);assert.equal(await glow.isChecked(),false);assert.equal(await aura.isChecked(),true);
  await page.setViewportSize({width:844,height:390});
  await page.screenshot({path:path.join(OUT,'mastery-customized-mobile.png')});
  // Lower ownership/tier after changing profile cannot borrow unlocked art.
  await page.evaluate(()=>G.PKMSVVBoxHubUI.closeBox());await seed(20);
  assert.equal(await title.inputValue(),'1');assert.equal(await aura.isDisabled(),true);assert.equal(await aura.isChecked(),false);
  await page.evaluate(()=>G.PKMSVVBoxHubUI.closeBox());await seed(750);
  const style=await page.evaluate(()=>G.PKMSVVBigUpdateQA.masteryStyle(G.DB.save,25));
  assert.equal(style.titleTier,2);assert.equal(style.battleAura,true);
  await page.evaluate(()=>{
   G.PKMSVVBoxHubUI.closeBox();G.MenuUI.open();
   window.__masteryAuraPaints=0;
   const original=CanvasRenderingContext2D.prototype.setLineDash;
   CanvasRenderingContext2D.prototype.setLineDash=function(value){
    if(value?.length===2&&value[0]===3&&value[1]===5&&this.strokeStyle==='#e9bf54')window.__masteryAuraPaints++;
    return original.call(this,value);
   };
   if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot enter native Explore');
   window.__masterySkip=setInterval(()=>{[...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();},100);
  });
  await page.waitForFunction(()=>G.Game.state==='playing'&&G.Game.player?.dex===25&&window.__masteryAuraPaints>=2,null,{timeout:25000});
  const drawn=await page.evaluate(()=>({dex:G.Game.player.dex,auraPaints:window.__masteryAuraPaints,playing:G.Game.state==='playing',coop:!!G.Coop.active}));
  assert.equal(drawn.dex,25);assert.equal(drawn.playing,true);assert.equal(drawn.coop,false);assert.ok(drawn.auraPaints>=2);
  await page.screenshot({path:path.join(OUT,'mastery-battle-aura.png')});
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify({style,drawn,saveUnchanged:true,lockedMilestones:true,reload:true},null,2));
  console.log('MASTERY_COSMETICS_NATIVE_PASS='+JSON.stringify({style,drawn,saveUnchanged:true,lockedMilestones:true,reload:true}));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
