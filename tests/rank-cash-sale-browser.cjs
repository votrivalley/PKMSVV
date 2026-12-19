'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const out=path.resolve('dist/rank-cash-sale-qa');fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const reports=[];
  for(const [lang,width,height]of [['vi',844,390],['en',390,844]]){
   const context=await browser.newContext({viewport:{width,height},hasTouch:true}),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   await page.addInitScript(lang=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang',lang);},lang);
   await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVBoxHubUI&&!!G.Gacha?.REFUND&&!!G.PKMSVVPippi?.installed&&!!G.PKMSVVBox2,null,{timeout:40000});
   const before=await page.evaluate(()=>{
    const s=G.DB.save,api=G.PKMSVVBox2;
    Object.assign(s,{partner:25,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true});
    s.owned={...s.owned,25:{at:1},150:{at:1}};s.shiny={...s.shiny,25:{at:2}};
    if(!G.PKMSVVBox.validBox(s))Object.assign(s,G.PKMSVVBox.migrate(s).save);
    // Isolated known fixture; never a live player profile.
    const normal=(id,dex,rank=0,extra={})=>({id,dex,shiny:false,natureId:'hardy',abilitySlot:0,rank,locked:false,favorite:false,rankBranch:null,...extra});
    s.pkmsvvBox=[normal('b1-25-n',25,5),normal('b1-25-s',25,0,{shiny:true}),
     normal('b1-150-n',150,5),normal('b2-1',25,0,{favorite:true}),normal('b2-2',25,0,{locked:true}),normal('b2-3',25),normal('b2-4',25),
     ...Array.from({length:100},(_,i)=>normal('b2-'+(i+5),25)),
     normal('b2-105',150),normal('b2-106',150,0,{abilitySlot:2})];
    s.pkmsvvSelectedInstanceId='b1-25-n';s.pkmsvvTeam6=['b1-25-n','b2-3'];
    s.pkmsvvRankClaimedCopies={25:['b2-4']};delete s.pkmsvvRankShinyCredits;delete s.pkmsvvRankCashSales;
    s.pkmsvvBoxNextId=107;
    if(!G.DB.commit(true))throw Error('Could not persist legacy fixture');
    G.MenuUI.open();
    // Complete the real Pippi one-time save migration before taking the
    // baseline; its 250ms UI tick otherwise initializes the field mid-test.
    // Never mask Pippi changes in the actual preview/cancel assertions.
    G.PKMSVVPippi.migrate();
    if(s.pkmsvvPippi?.refundReviveV1!==true)throw Error('Pippi migration did not settle');
    if(!G.DB.commit(true)||!G.DB.commit(true))throw Error('Could not settle legacy fixture wallet');
    const plan=api.rankCashPlan(s);
    return {count:plan.count,coins:plan.coins,wallet:s.coins,owned:JSON.stringify(s.owned),shiny:JSON.stringify(s.shiny),protected:s.pkmsvvBox.filter(x=>!plan.items.some(v=>v.id===x.id)).map(x=>x.id),price:G.Gacha.REFUND[G.DEX_BY[25].rarity]*100+G.Gacha.REFUND[G.DEX_BY[150].rarity]};
   });
   assert.equal(before.count,101);assert.equal(before.coins,before.price);
   // Ignore only native autosave timestamp; compare ALL gameplay data,
   // including the full ledger, ownership, rank, receipts and inventory.
   // A failed automatic commit must leave all 101 copies for the original manual flow.
   await page.evaluate(()=>{
    const commit=G.DB.commit;
    try{
     G.DB.commit=function(...args){
      if(G.DB.save.pkmsvvRankCashSales)return false;
      return commit.apply(this,args);
     };
     G.PKMSVVBoxHubUI.openBox();
    }finally{G.DB.commit=commit;}
   });
   const snapshot=()=>page.evaluate(()=>{const {updated,...state}=G.DB.save;return state;});
   // Allow normal UI timers to run after initialization; use an event-loop
   // stability assertion, not a whitelist of mutable gameplay fields.
   await page.waitForFunction(()=>G.DB.save.pkmsvvPippi?.refundReviveV1===true);
   const baseline=await snapshot();
   assert.equal(baseline.coins,before.wallet);
   assert.equal(baseline.pkmsvvBox.length,before.protected.length+101);
   assert.equal(baseline.pkmsvvRankCashSales,undefined);
   assert.equal(baseline.pkmsvvPippi.refundReviveV1,true);
   console.log('RANK_CASH_FIXTURE_READY='+JSON.stringify({lang,width,height,count:before.count,coins:before.coins,wallet:before.wallet}));
   const btn=page.locator('#pkmbx-rank-cash');await btn.tap();
   const modal=page.locator('#pkmbx-rank-cash-confirm');await modal.waitFor();
   assert.match(await modal.innerText(),/101 Pokémon/);
   assert.equal(await page.evaluate(()=>document.activeElement?.hasAttribute('data-confirm-cancel')),true);
   assert.deepEqual(await snapshot(),baseline,'Opening the sale preview must not alter gameplay or ledger');
   await modal.locator('[data-confirm-cancel]').tap();await modal.waitFor({state:'detached'});
   assert.deepEqual(await snapshot(),baseline,'Cancel must preserve the entire save apart from its autosave timestamp');
   console.log('RANK_CASH_CANCEL_PASS='+lang);
   await btn.tap();await modal.waitFor();
   await page.screenshot({path:path.join(out,lang+'-preview.png')});
   await modal.locator('[data-confirm-apply]').tap();await modal.waitFor({state:'detached'});
   const check=()=>page.evaluate(()=>({coins:G.DB.save.coins,box:G.DB.save.pkmsvvBox.map(x=>x.id),owned:JSON.stringify(G.DB.save.owned),shiny:JSON.stringify(G.DB.save.shiny),rank:G.PKMSVVBox2.speciesProgress(G.DB.save,25).rank,sold:Object.keys(G.DB.save.pkmsvvRankCashSales||{}).length,available:G.PKMSVVBox2.rankCashPlan().count}));
   const after=await check();
   assert.deepEqual(after,{coins:before.wallet+before.coins,box:before.protected,owned:before.owned,shiny:before.shiny,rank:5,sold:101,available:0});
   assert.equal(await btn.isVisible(),false);
   console.log('RANK_CASH_CONFIRM_PASS='+JSON.stringify({lang,coins:after.coins,sold:after.sold}));
   await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVBox2,null,{timeout:40000});
   assert.deepEqual(await check(),after);assert.deepEqual(errors,[]);
   console.log('RANK_CASH_RELOAD_PASS='+lang);
   if(await page.evaluate(()=>!!G.V4Tower)){
    // Recreate the legacy inventory in a separate profile, with normal persistence.
    const auto=await browser.newPage({viewport:{width,height},hasTouch:true});
    await auto.addInitScript(lang=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang',lang);},lang);
    await auto.goto(page.url());await auto.waitForFunction(()=>window.G?.DB?.save&&G.PKMSVVBoxHubUI);
    await auto.evaluate(s=>{
     Object.assign(G.DB.save,s);
     if(!G.DB.commit(true))throw Error('legacy fixture failed');
     G.MenuUI.open();G.PKMSVVBoxHubUI.openBox();
    },baseline);
    const verify=()=>auto.evaluate(()=>{const s=G.DB.save;return [s.coins,s.pkmsvvBox.map(x=>x.id),Object.keys(s.pkmsvvRankCashSales||{}).length,G.PKMSVVBox2.rankCashPlan().count]});
    const expected=[before.wallet+before.price,before.protected,101,0];
    assert.deepEqual(await verify(),expected);
    await auto.reload();await auto.waitForFunction(()=>window.G?.DB?.save&&G.PKMSVVBox2);
    await auto.evaluate(()=>G.PKMSVVBoxHubUI.openBox());
    assert.deepEqual(await verify(),expected);await auto.close();
   }
   reports.push({lang,width,height,sold:101,coins:before.coins,cancelSafe:true,reloadSafe:true});await context.close();
  }
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(reports,null,2));
  console.log('LEGACY_RANK_CASH_SALE_PASS='+JSON.stringify(reports));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
