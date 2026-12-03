'use strict';
// Verify the actual compiled UI in both supported languages, not just the
// changelog source. Fresh disposable local browser profiles; no real saves.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const results=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  for(const lang of ['vi','en']){
   const context=await browser.newContext({viewport:{width:1280,height:800}});
   await context.addInitScript(l=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang',l);},lang);
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>!!G.DB?.save&&!!G.SettingsUI&&!!G.NewsUI,null,{timeout:40000});
   await page.evaluate(()=>{const s=G.DB.save;Object.assign(s,{partner:25,starter:25,pkmsvvStorySeen:true,pkmsvvNameChosen:true});s.owned={...s.owned,25:{at:1}};G.Flow.goMenu();G.SettingsUI.open('about');});
   const about=page.locator('#scr-settings .about-logo');await about.waitFor({state:'visible'});
   assert.equal(await page.evaluate(()=>G.I18n.lang),lang);
   assert.equal(await about.innerText(),'Pokémon Chuyển Sinh');
   const version=await page.locator('#scr-settings .about-logo + p').innerText();
   assert.match(version,/\b3\.0\.0\b/);assert.doesNotMatch(version,/\b1\.5\.93\b/);
   await page.evaluate(()=>{G.SettingsUI.close();G.NewsUI.open();});
   const body=page.locator('#news-body');await body.waitFor({state:'visible'});
   assert.equal(await body.locator('.news-day').count(),1);
   const text=await body.innerText();
   const required=lang==='vi'?['Có gì mới — Hành trình 3.0','10 chương','1.025 loài','7 skin Pokémon','Khám phá Solo','Cửa hàng Kecleon']:['What’s New — The 3.0 adventure','ten-chapter','1,025-species','seven Pokémon costumes','Solo Explore','Kecleon Shop'];
   for(const v of required)assert.ok(text.includes(v),lang+' missing '+v);
   assert.ok(!text.includes(lang==='vi'?'What’s New — The 3.0 adventure':'Có gì mới — Hành trình 3.0'));
   await page.setViewportSize({width:844,height:390});
   const bounds=await body.evaluate(el=>({width:el.clientWidth,scrollWidth:el.scrollWidth,height:el.clientHeight,scrollHeight:el.scrollHeight}));
   assert.ok(bounds.width>0&&bounds.height>0&&bounds.scrollWidth<=bounds.width+2,'News overflows horizontally');
   assert.ok(bounds.scrollHeight>=bounds.height);
   assert.deepEqual(errors,[]);results.push({lang,version,oneEntry:true,mobile:bounds});
   await context.close();
  }
  fs.mkdirSync('dist/release-30-qa',{recursive:true});
  fs.writeFileSync('dist/release-30-qa/presentation-browser.json',JSON.stringify({qaOnly:true,results},null,2)+'\n');
  console.log('RELEASE_30_PRESENTATION_BROWSER_PASS='+JSON.stringify(results));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
