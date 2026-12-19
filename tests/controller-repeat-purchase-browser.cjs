'use strict';
// Actual compiled game + Gamepad API edges. Only slot animation is shortened;
// ticket charges, Rank materials, individual upgrade transactions are real.
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 const browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
 const p=await browser.newPage({viewport:{width:720,height:720},hasTouch:true}),errors=[];
 const out='dist/controller-repeat-purchase-qa';fs.mkdirSync(out,{recursive:true});
 try{
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
   window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','vi');
   window.__repeatPad={connected:true,id:'Standard QA gamepad',mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
   Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[window.__repeatPad]});
  });
  await p.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>G.DB?.save&&G.PKMSVVModalNavQA&&G.PKMSVVBox2&&G.PKMSVVRecruitmentQA,null,{timeout:40000});
  await p.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter7Seen:true,coins:1000000});
   // The real pulls below can auto-rank Pikachu to MAX before the manual repeat test.
   s.pkmsvvAutoRank=false;
   s.owned={...s.owned,25:{at:1},37:{at:2}};
   s.pkmsvvDefeatedDex={...s.pkmsvvDefeatedDex,25:true,19:true,37:true};s.tickets={t1:21,t10:0};
   // This isolated input/focus fixture has already received its achievement
   // rewards. Native random pulls can otherwise award 3 extra normal
   // tickets for shiny1, or 2 for own10, obscuring the exact debit test.
   // Do not change the game's RNG, reward definitions or transaction path.
   s.ach={...s.ach,...Object.fromEntries(G.AchDefs.LIST.map(a=>[a.id,1]))};
   G.DB.commit(true);G.Flow.goMenu();G.GachaUI.open();G.PKMSVVRecruitmentQA.sync();
   // Observe the actual wrapped native transaction, including failed or
   // unexpected extra calls. Preserve receiver, arguments and result.
   window.__qaPullReceipts=[];
   const originalPull=G.Gacha.pull;
   G.Gacha.pull=function(save,n,gen,use){
    const before={...save.tickets};
    const result=originalPull.apply(this,arguments);
    window.__qaPullReceipts.push({n,use,before,after:{...save.tickets},count:Array.isArray(result)?result.length:0});
    return result;
   };
   G.Slots.play=async()=>{};
  });
  const focus=async selector=>{await p.locator(selector).scrollIntoViewIfNeeded();assert.equal(await p.evaluate(sel=>G.PKMSVVModalNavQA.setFocus(document.querySelector(sel),true),selector),true);};
  const press=async(index=0)=>p.evaluate(i=>{const b=__repeatPad.buttons;b[i]={pressed:true,value:1};G.Pad.poll(.016);b[i]={pressed:false,value:0};G.Pad.poll(.016);},index);
  const waitFocus=selector=>p.waitForFunction(sel=>document.activeElement?.matches(sel)&&!document.activeElement.disabled,selector,{timeout:10000});
  assert.equal(await p.evaluate(()=>[...document.styleSheets].some(s=>s.href?.includes('pkmsvv-recruitment-qa.css'))),true,'Compiled LAN must actually link Recruitment stylesheet');
  const layouts=[];
  for(const [width,height] of [[720,720],[720,680],[480,480],[360,360]]){
   await p.setViewportSize({width,height});
   await p.waitForFunction(()=>{
    const root=document.querySelector('#scr-gacha'),box=root?.querySelector('.box.wide');if(!box||root.classList.contains('hidden'))return false;
    const b=box.getBoundingClientRect(),r=root.getBoundingClientRect();
    if(b.width<innerWidth-45||b.left<r.left-1||b.right>r.right+1||root.scrollWidth>root.clientWidth+2)return false;
    return ['#gacha-gens','#banner','#gacha-rates','#pull-1','#pull-10','#pull-100','#pull-100b'].every(sel=>{
     const e=root.querySelector(sel);if(!e||!e.getClientRects().length)return false;const x=e.getBoundingClientRect();return x.left>=b.left-1&&x.right<=b.right+1;
    });
   },null,{timeout:12000}).catch(async error=>{
    const geometry=await p.evaluate(()=>Object.fromEntries(['#scr-gacha','#scr-gacha .box.wide','#gacha-gens','#banner','#gacha-rates','#pull-1','#pull-10','#pull-100','#pull-100b'].map(sel=>{
     const e=document.querySelector(sel),b=e?.getBoundingClientRect(),c=e&&getComputedStyle(e);return [sel,e?{left:b.left,right:b.right,width:b.width,display:c.display,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth}:null];
    })));
    console.log('RECRUITMENT_GEOMETRY_FAILED='+JSON.stringify({width,height,geometry}));
    await p.screenshot({path:path.join(out,'failed-'+width+'x'+height+'.png')});throw error;
   });
   await p.screenshot({path:path.join(out,'recruitment-'+width+'x'+height+'.png')});layouts.push({width,height,fullWidth:true});
   await p.locator('#pkmsvv-gacha-tab-mega').click();
   await p.waitForFunction(()=>{const root=document.querySelector('#scr-gacha'),panel=document.querySelector('#pkmsvv-mega-gacha-panel'),b=panel?.getBoundingClientRect();return b&&b.width>0&&b.left>=0&&b.right<=innerWidth+1&&root.scrollWidth<=root.clientWidth+2;});
   await p.locator('#pkmsvv-gacha-tab-pokemon').click();
  }
  await p.setViewportSize({width:480,height:480});
  // Story reconciliation can grant a purple ticket on menu entry.
  // Capture the actual wallet after those grants; normal-ticket pulls
  // must never consume or mint any purple tickets.
  const initialWallet=await p.evaluate(()=>({...G.DB.save.tickets}));
  assert.equal(initialWallet.t1,21,'fixture starts with exactly 21 normal tickets');
  assert.ok(Number.isSafeInteger(initialWallet.t10)&&initialWallet.t10>=0);
  console.log('CONTROLLER_PURCHASE_INITIAL_WALLET='+JSON.stringify(initialWallet));
  await focus('#pull-10');
  for(let n=1;n<=2;n++){
   await press();await p.locator('#pull-close').waitFor({state:'visible',timeout:30000});
   await waitFocus('#pull-close');await p.screenshot({path:path.join(out,'result-'+n+'.png')});
   await press();await p.locator('#pull-fx').waitFor({state:'hidden'});
   const purchase=await p.evaluate(()=>({tickets:{...G.DB.save.tickets},receipts:window.__qaPullReceipts}));
   assert.equal(purchase.tickets.t1,21-10*n,'wallet debit excludes already-received achievement rewards');
   assert.equal(purchase.tickets.t10,initialWallet.t10,'preserve reconciled purple tickets');
   assert.equal(purchase.receipts.length,n,'exactly one transaction per explicit confirm');
   assert.deepEqual(purchase.receipts[n-1],{n:10,use:'t1',before:{t1:21-10*(n-1),t10:initialWallet.t10},after:{t1:21-10*n,t10:initialWallet.t10},count:10});
   if(n===1)await waitFocus('#pull-10');
  }
  assert.equal(await p.locator('#pull-10').isDisabled(),true);
  await p.waitForFunction(()=>document.activeElement?.matches('#pkmsvv-gacha-tab-pokemon,#scr-gacha [data-back]'));
  assert.deepEqual(await p.evaluate(()=>({...G.DB.save.tickets})),{t1:1,t10:initialWallet.t10},'no implicit pull on depleted ×10 or change to purple tickets');
  assert.equal(await p.evaluate(()=>window.__qaPullReceipts.length),2,'no implicit third transaction');
  await p.evaluate(()=>{
   G.Flow.goMenu();G.PKMSVVBox.persistMigration();const s=G.DB.save;
   for(let i=0;i<3;i++)G.PKMSVVBox2.makeOne(s,{dex:25,shiny:false});
   G.DB.commit(true);G.PKMSVVBoxHubUI.openBox('rank');
  });
  const rank='#pkmbx-rank-shortcut';await focus(rank);
  // Begin with Pikachu itself, not a different visible species from the roll.
  assert.match(await p.locator(rank).getAttribute('data-pkmsvv-repeat-key'),/^rank:shortcut:/);
  const startRank=await p.evaluate(()=>G.PKMSVVBox2.speciesProgress(G.DB.save,25).rank);
  await press();await waitFocus(rank);
  assert.equal(await p.evaluate(()=>G.PKMSVVBox2.speciesProgress(G.DB.save,25).rank),startRank+1);
  await press();await p.waitForFunction(n=>G.PKMSVVBox2.speciesProgress(G.DB.save,25).rank===n,startRank+2);
  assert.equal(await p.evaluate(()=>G.PKMSVVBox2.speciesProgress(G.DB.save,25).rank),startRank+2);
  await p.evaluate(()=>{
   G.PKMSVVBoxHubUI.closeBox();delete G.DB.save.pkmsvvAutoRank;const f=G.PKMSVV_REGIONAL_FORMS_QA.forms.find(x=>x.id===500037);
   for(let i=1;i<=4;i++)G.PKMSVVRegionalOwnershipQA.persistFixture({receipt:'regional:repeat-controller:'+i,baseDex:f.baseDex,formId:f.id,shiny:false});
   G.PKMSVVBoxHubUI.openBox('rank');
  });
  await p.locator('[data-pokemon-detail-back="box"]').click();
  await p.locator('#pkmbx-grid [data-regional-form-id="500037"]').click();
  await focus('[data-regional-rank-up="500037"]');
  await press();await waitFocus('[data-regional-rank-up="500037"]');
  await press();await p.waitForFunction(()=>G.PKMSVVRegionalProgressionQA.rankState(G.DB.save,500037).rank===2);
  assert.equal(await p.evaluate(()=>G.PKMSVVRegionalProgressionQA.rankState(G.DB.save,500037).rank),2);
  await p.evaluate(()=>{G.PKMSVVBoxHubUI.closeBox();G.MenuUI.openUpgrades();});
  const upgrade=await p.evaluate(()=>{
   const e=[...document.querySelectorAll('#upg-list [data-pkmsvv-upgrade-key]')].find(row=>{
    const b=row.querySelector('[data-buy]'),id=row.dataset.pkmsvvUpgradeKey.split(':').slice(1).join(':'),u=G.Upgrades.LIST.find(x=>x.id===id);
    return b&&!b.disabled&&u?.max>=2;
   });
   if(!e)throw Error('No repeatable individual upgrade');
   const [dex,...parts]=e.dataset.pkmsvvUpgradeKey.split(':'),id=parts.join(':');
   return {key:e.dataset.pkmsvvUpgradeKey,dex:Number(dex),id,level:G.DB.upgradesOf(Number(dex))[id]||0};
  });
  const buy='[data-pkmsvv-upgrade-key="'+upgrade.key+'"] [data-buy]';
  await focus(buy);await press();await waitFocus(buy);await press();
  await p.waitForFunction(x=>(G.DB.upgradesOf(x.dex)[x.id]||0)===x.level+2,upgrade);
  assert.deepEqual(errors,[]);
  const report={layouts,realGachaTwoPurchases:true,exactNativePullCalls:2,achievementRewardsAlreadyClaimedInFixture:true,remainingTickets:1,purpleTicketsPreserved:initialWallet.t10,normalRankTwoPurchases:true,regionalRankTwoPurchases:true,individualTwoPurchases:true,noImplicitPurchase:true,physicalController:false};
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log('CONTROLLER_REPEAT_PURCHASE_PASS='+JSON.stringify(report));
 }finally{await browser.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
