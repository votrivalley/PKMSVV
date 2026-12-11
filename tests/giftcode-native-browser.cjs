'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const origin='http://127.0.0.1:'+server.port,reports=[];
  for(const v of [{width:1280,height:800,route:'/game/',lang:'vi'},{width:720,height:720,route:'/ai/game/',lang:'en'}]){
   const context=await browser.newContext({viewport:{width:v.width,height:v.height},hasTouch:v.width!==1280,serviceWorkers:'block'});
   const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));
   await context.route('https://raw.githubusercontent.com/votrivalley/PKMSVV/updates/giftcodes.json*',r=>r.fulfill({status:404,body:''}));
   await context.addInitScript(lang=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang',lang);},v.lang);
   await p.goto(origin+v.route,{waitUntil:'domcontentloaded',timeout:45000});
   await p.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVGiftcode&&!!G.PKMSVVSaveUI,null,{timeout:45000});
   await p.evaluate(()=>{
    const s=G.DB.save;Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true});
    s.owned={...s.owned,25:{at:1}};if(G.DB.commit(true)!==true)throw Error('Fixture not committed');G.Flow.goMenu();
   });
   await p.waitForFunction(()=>G.UI.isOpen('scr-menu'));
   const read=()=>p.evaluate(()=>{const s=G.DB.save;return{coins:s.coins,t10:s.tickets?.t10||0,arena:s.arenaGacha?.points||0,coop:s.pkmsvvCoopLab?.coopCoins||0,unlocked:!!s.pkmsvvCoopLab?.machineUnlocked,owned:Object.keys(s.owned).sort(),claims:s.pkmsvvGiftClaimsV1||{}}});
   const before=await read();
   // Export before the player ever generated a gift ID, then restore the
   // real legacy export through the actual JSON file picker. This mimics
   // the user-reported missing-profile-field failure, with synthetic data.
   const legacy=await p.evaluate(()=>G.PKMSVVSaveUI.backup());
   const id=await p.evaluate(()=>G.PKMSVVGiftcode.profile());assert.match(id,/^[a-f0-9]{32}$/);
   await p.locator('#btn-backup').click();
   const saveModal=p.locator('#scr-pkmsvv-save-quick');
   await saveModal.waitFor({state:'visible'});
   assert.equal(await saveModal.locator('[data-giftcode-panel]').count(),0,'backup dialog must not contain Giftcode');
   await saveModal.locator('input[type=file]').setInputFiles({name:'legacy-save.json',mimeType:'application/json',buffer:Buffer.from(legacy)});
   const preview=p.locator('#pkmsvv-save-restore-preview');
   await preview.waitFor({state:'visible'});
   await Promise.all([p.waitForNavigation({waitUntil:'domcontentloaded',timeout:45000}),preview.locator('button.btn.gold').click()]);
   await p.waitForFunction(()=>G.DB?.save&&G.UI.isOpen('scr-menu'),null,{timeout:45000});
   assert.equal(await p.evaluate(()=>G.DB.save.pkmsvvGiftProfileV1),id,'legacy restore must retain destination ID');
   assert.deepEqual(await read(),before,'restore must not award gift balances or remove owned Pokemon');
   // Simulate an existing installation opening the new campaign for the first time.
   await p.evaluate(()=>{const key=JSON.parse(localStorage.getItem('ps.session'));if(!localStorage.getItem('ps.save.'+key))throw Error('Upgrade fixture has no persistent local save');localStorage.removeItem('pkmsvv.giftNotice.3000018');});
   await p.reload({waitUntil:'domcontentloaded'});
   const pop=p.locator('#pkmsvv-update-gift-overlay');
   try{await pop.waitFor({state:'visible',timeout:45000});}catch(e){
    console.error('GIFTCODE_NOTICE_BOOT_STATE='+JSON.stringify(await p.evaluate(()=>({notice:G.PKMSVVGiftcode?.noticeState?.(),stored:localStorage.getItem('pkmsvv.giftNotice.3000018'),existing:!!localStorage.getItem('ps.save.pkmsvv_offline'),session:!!localStorage.getItem('ps.session'),visible:[...document.querySelectorAll('.scr:not(.hidden)')].map(x=>x.id)}))),errors);throw e;
   }
   assert.equal(await pop.locator('[data-update-gift-code]').textContent(),'CHUYENSINH716250');
   assert.equal(await pop.locator('[data-update-gift-rewards] > div').count(),4);
   assert.equal(await p.evaluate(()=>G.PKMSVVModalNavQA.active()?.id),'pkmsvv-update-gift-overlay');
   assert.deepEqual(await read(),before);
   await context.grantPermissions(['clipboard-read','clipboard-write'],{origin});
   await pop.locator('[data-update-gift-copy]').click();
   await p.waitForFunction(()=>/Đã sao chép|Copied!/.test(document.querySelector('#pkmsvv-update-gift-overlay [role=status]')?.textContent||''));
   assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),'CHUYENSINH716250');
   await pop.locator('[data-update-gift-close]').click();await pop.waitFor({state:'detached'});
   await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>G.DB?.save&&G.PKMSVVGiftcode&&G.UI.isOpen('scr-menu'),null,{timeout:45000});
   assert.equal(await pop.count(),0);assert.equal(await p.evaluate(()=>localStorage.getItem('pkmsvv.giftNotice.3000018')),'dismissed');assert.deepEqual(await read(),before);
   await p.locator('#btn-giftcode').click();assert.equal(await p.locator('#scr-pkmsvv-save-quick').count(),0,'Giftcode must open its own modal');const input=p.locator('#scr-pkmsvv-giftcode [data-giftcode-input]');await input.fill('QUADONATE071226');await input.press('Enter');
   await p.waitForFunction(()=>Object.keys(G.DB.save.pkmsvvGiftClaimsV1||{}).length===1,null,{timeout:10000});
   const after=await read();assert.equal(after.coins-before.coins,50000);assert.equal(after.t10-before.t10,10);assert.equal(after.arena-before.arena,1000);assert.equal(after.coop-before.coop,500);assert.equal(after.unlocked,before.unlocked);assert.deepEqual(after.owned,before.owned);
   await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>G.DB?.save&&G.PKMSVVGiftcode&&G.UI.isOpen('scr-menu'),null,{timeout:45000});
   const restored=await read();assert.deepEqual(restored,after);
   await p.locator('#btn-giftcode').click();await p.locator('[data-giftcode-input]').fill('quadonate');await p.locator('[data-giftcode-input]').press('Enter');
   await p.waitForFunction(()=>/đã nhận|already claimed/i.test(document.querySelector('[data-giftcode-panel] [role="status"]')?.textContent||''),null,{timeout:10000});
   assert.deepEqual(await read(),after);
   await p.locator('[data-view-update-gift]').click();await pop.waitFor({state:'visible'});
   await pop.locator('[data-update-gift-enter]').click();await pop.waitFor({state:'detached'});
   assert.equal(await p.locator('[data-giftcode-input]').inputValue(),'CHUYENSINH716250');
   // Let the actual navigation RAF settle; the explicit field focus must
   // survive the notice-to-save-modal transition without test refocusing.
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const diagnostic=()=>p.evaluate(()=>({active:G.PKMSVVModalNavQA?.active?.()?.id,focused:document.activeElement?.outerHTML?.slice(0,220),status:document.querySelector('[data-giftcode-panel] [role="status"]')?.textContent,claimCount:Object.keys(G.DB.save.pkmsvvGiftClaimsV1||{}).length,notice:G.PKMSVVGiftcode?.noticeState?.()}));
   try{
    assert.equal(await p.locator('[data-giftcode-input]').evaluate(el=>el===document.activeElement),true,'Update gift input lost focus after modal transition');
    await p.keyboard.press('Enter');
    await p.waitForFunction(()=>Object.keys(G.DB.save.pkmsvvGiftClaimsV1||{}).length===2,null,{timeout:10000});
   }catch(error){console.error('GIFTCODE_PREFILLED_REDEEM_FAILED='+JSON.stringify(await diagnostic()),errors);throw error;}
   const final=await read();assert.deepEqual([final.coins-after.coins,final.t10-after.t10,final.arena-after.arena,final.coop-after.coop],[15000,3,300,300]);assert.deepEqual(errors,[]);
   reports.push({route:v.route,width:v.width,height:v.height,lang:v.lang,delta:[50000,10,1000,500],retained:true});await context.close();
  }
  console.log('GIFTCODE_NATIVE_MENU_PASS='+JSON.stringify(reports));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
