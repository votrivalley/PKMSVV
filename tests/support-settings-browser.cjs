'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const ACCOUNT='0161000887445';
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const out=path.resolve('dist/december-season-qa');fs.mkdirSync(out,{recursive:true});
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const origin='http://127.0.0.1:'+server.port;
  const context=await browser.newContext({viewport:{width:1280,height:800},hasTouch:true,permissions:['clipboard-read','clipboard-write']});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{
   window.__pkmsvvPippiGuideQABypass=true;
   window.__supportPad={connected:true,id:'QA controller',index:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
   window.__supportPadEnabled=false;
   Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>window.__supportPadEnabled?[window.__supportPad]:[]});
  });
  await page.goto(origin+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVSupportSettings,null,{timeout:40000});
  await page.evaluate(()=>{const s=G.DB.save;Object.assign(s,{partner:25,starter:25,pkmsvvStorySeen:true,pkmsvvNameChosen:true});s.owned={...s.owned,25:{at:1}};G.Flow.goMenu();G.SettingsUI.open('sound');});
  const settings=page.locator('#scr-settings'),tab=settings.locator('[data-t="donate"]'),panel=settings.locator('#pkmsvv-support-settings'),copy=settings.locator('#pkmsvv-support-copy'),status=settings.locator('#pkmsvv-support-status');
  assert.equal(await settings.locator('[data-t="acc"]').count(),0);
  assert.equal(await tab.evaluate(b=>b.previousElementSibling?.dataset.t),'a11y');
  assert.equal(await tab.evaluate(b=>b.nextElementSibling?.dataset.t),'about');
  await tab.click();await panel.waitFor();
  assert.equal(await panel.locator('#pkmsvv-support-account').inputValue(),ACCOUNT);
  assert.ok((await panel.innerText()).includes('Vietcombank'));assert.ok((await panel.innerText()).includes('Le Ngoc Hung'));
  await page.waitForTimeout(500);
  assert.equal(await settings.locator('#pkmsvv-fx-quality,#pkmsvv-settings-autopick').count(),0,'unrelated settings not mounted in support');
  await page.screenshot({path:path.join(out,'support-settings-desktop.png')});
  await copy.click();await status.filter({hasText:/Đã sao chép|Account number copied/}).waitFor();
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),ACCOUNT);
  await settings.locator('[data-t="sound"]').click();assert.equal(await panel.count(),0);await settings.locator('#set-sound').waitFor();
  await page.setViewportSize({width:844,height:390});await tab.tap();await panel.waitFor();
  await page.screenshot({path:path.join(out,'support-settings-mobile.png')});
  await copy.tap();await status.filter({hasText:/Đã sao chép|Account number copied/}).waitFor();
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),ACCOUNT);
  // Browser-denied clipboard: a selected, read-only number is available,
  // and the UI must not falsely indicate success.
  await page.evaluate(()=>{
   Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('denied');}}});
   document.execCommand=()=>false;
  });
  await copy.tap();await page.waitForFunction(()=>document.querySelector('#pkmsvv-support-status')?.dataset.state==='manual');
  assert.deepEqual(await page.evaluate(()=>{const e=document.querySelector('#pkmsvv-support-account');return [e.selectionStart,e.selectionEnd,e.value];}),[0,ACCOUNT.length,ACCOUNT]);
  // Native gamepad A and B. A synthetic pad click has no real browser
  // clipboard activation; use a spy only here after real mouse/touch checks.
  await page.setViewportSize({width:1280,height:800});await page.evaluate(()=>{
   window.__padCopied=null;
   Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async v=>{window.__padCopied=v;}}});
   G.Settings.set('gamepad',true);window.__supportPadEnabled=true;
   G.SettingsUI.close();G.SettingsUI.open('donate');
  });
  const press=async n=>{await page.evaluate(n=>{window.__supportPad.buttons[n]={pressed:true,value:1};G.Pad.poll(.016);window.__supportPad.buttons[n]={pressed:false,value:0};G.Pad.poll(.016);},n);await page.waitForTimeout(150);};
  // Reach the bank-copy action through the same shared controller focus list.
  // The initial Settings focus is Close, so confirming without navigation closes it.
  await page.evaluate(()=>{const n=G.PKMSVVModalNavQA;n.setFocus(document.getElementById('pkmsvv-support-copy'));});
  await press(0);
  assert.equal(await page.evaluate(()=>window.__padCopied),ACCOUNT,'controller A invokes native copy button');
  await press(1);assert.equal(await page.evaluate(()=>G.SettingsUI.isOpen),false,'controller B closes Settings');
  assert.deepEqual(errors,[]);console.log('SUPPORT_SETTINGS_NATIVE_PASS=desktop/touch/clipboard/manual/gamepad/back');
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
