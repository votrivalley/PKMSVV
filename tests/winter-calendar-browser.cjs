'use strict';
// Real compiled menu, two actual tabs and storage failure rollback. Date
// offset only in disposable browser context, never in actual product code.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const out=path.resolve('dist/december-season-qa');fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const context=await browser.newContext({viewport:{width:1280,height:800}});
  await context.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;window.__pkmsvvWinterReplayQA=true;const now=Date.now.bind(Date),offset=Date.parse('2026-12-24T12:00:00Z')-now();Date.now=()=>now()+offset;});
  const page=await context.newPage(),url='http://127.0.0.1:'+server.port+'/game/';
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVWinterCalendar&&!!G.Shop?.transaction,null,{timeout:40000});
  await page.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{partner:25,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true,pkmsvvChapter7Seen:true});
   s.owned={...s.owned,25:{at:1}};if(G.DB.commit(true)!==true)throw Error('Disposable save failed');
   G.Flow.goMenu();
  });
  const entry=page.locator('#pkmsvv-winter-calendar-entry'),first=page.locator('[data-winter-day="1"]');
  assert.match(await entry.innerText(),/Sự kiện Giáng sinh|Christmas Event/);
  assert.equal(await page.locator('#scr-menu .pkmsvv-v15-event > #pkmsvv-winter-calendar-entry').count(),1);
  assert.equal(await page.locator('#scr-menu .pkmsvv-v15-event button').count(),1);
  assert.doesNotMatch(await page.locator('#scr-menu .pkmsvv-v15-event').innerText(),/Sương Ký Ức|Memory Mist/i);
  await entry.click();
  assert.match(await page.locator('#pkmsvv-winter-calendar h2').innerText(),/Sự kiện Giáng sinh|Christmas Event/);
  assert.equal(await page.locator('#pkmsvv-winter-calendar [data-winter-day]').count(),24);
  const balance=()=>page.evaluate(()=>({coins:G.DB.save.coins,tickets:G.DB.save.tickets.t1,claimed:Object.keys(G.DB.save.pkmsvvWinterCalendar2026||{}).length}));
  const before=await balance();await first.click();const after=await balance();
  assert.deepEqual(after,{coins:before.coins+100,tickets:before.tickets,claimed:1});assert.equal(await first.isDisabled(),true);
  const failed=await page.evaluate(()=>{
   const key='ps.save.'+JSON.parse(localStorage.getItem('ps.session')),p=Storage.prototype,orig=p.setItem,before=JSON.stringify(G.DB.save),disk=localStorage.getItem(key);
   p.setItem=function(k,v){if(k===key)throw new DOMException('Injected quota','QuotaExceededError');return orig.call(this,k,v);};
   try{return {result:G.PKMSVVWinterCalendar.claim(2),same:JSON.stringify(G.DB.save)===before,disk:localStorage.getItem(key)===disk};}finally{p.setItem=orig;}
  });
  assert.deepEqual(failed,{result:null,same:true,disk:true});
  await page.screenshot({path:path.join(out,'winter-calendar.png')});
  // Escape closes through shared modal navigation (not a click substitute).
  await page.keyboard.press('Escape');await page.locator('#pkmsvv-winter-calendar').waitFor({state:'detached'});
  assert.match(await entry.innerText(),/1\/24/);
  const other=await context.newPage();other.on('pageerror',e=>errors.push(String(e)));
  await other.goto(url,{waitUntil:'domcontentloaded'});
  await other.waitForFunction(()=>!!G.DB?.save?.pkmsvvWinterCalendar2026?.[1]&&!!G.PKMSVVWinterCalendar,null,{timeout:40000});
  await other.evaluate(()=>G.Flow.goMenu());
  await other.locator('#pkmsvv-winter-calendar-entry').click();
  await other.locator('[data-winter-day="2"]').click();
  assert.equal(await other.locator('[data-winter-day="2"]').isDisabled(),true);
  const stale=await page.evaluate(()=>{const s=G.DB.save,key='ps.save.'+JSON.parse(localStorage.getItem('ps.session')),before=JSON.stringify(s),disk=localStorage.getItem(key);return {result:G.PKMSVVWinterCalendar.claim(2),same:JSON.stringify(s)===before,disk:localStorage.getItem(key)===disk};});
  assert.deepEqual(stale,{result:null,same:true,disk:true});
  await other.close();
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!!G.DB?.save?.pkmsvvWinterCalendar2026?.[2]&&!!G.PKMSVVWinterCalendar,null,{timeout:40000});
  await page.evaluate(()=>G.Flow.goMenu());await entry.click();
  assert.equal(await first.isDisabled(),true);assert.equal(await page.locator('[data-winter-day="2"]').isDisabled(),true);
  const reload=await balance();assert.equal(reload.claimed,2);assert.equal(reload.coins,after.coins+100);
  await page.locator('[data-winter-day="24"]').click();
  const final=await balance();assert.deepEqual(final,{coins:reload.coins+500,tickets:reload.tickets+3,claimed:3});
  assert.deepEqual(errors,[]);
  const report={before,after,failed,stale,reload,final,fixture:'Dec 24 UTC offset; local profile; two real tabs; actual menu buttons; Escape'};
  fs.writeFileSync(path.join(out,'winter-calendar.json'),JSON.stringify(report,null,2));console.log('WINTER_CALENDAR_NATIVE_PASS='+JSON.stringify(report));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
