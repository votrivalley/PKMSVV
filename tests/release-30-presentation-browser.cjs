'use strict';
// Verify the actual compiled UI in both supported languages, not just the
// changelog source. Fresh disposable local browser profiles; no real saves.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const remote=process.env.PKMSVV_PRESENTATION_REMOTE_URL||'';
 if(remote&&remote!=='https://beta.pkmsvv-web.pages.dev')throw Error('Unexpected remote test origin');
 const server=remote?null:await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 const url=(remote||'http://127.0.0.1:'+server.port)+'/game/';
 let browser;const results=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  for(const lang of ['vi','en']){
   const context=await browser.newContext({viewport:{width:1280,height:800}});
   await context.addInitScript(l=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang',l);const now=Date.now.bind(Date),offset=Date.parse('2026-12-24T12:00:00Z')-now();Date.now=()=>now()+offset;},lang);
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   await page.goto(url,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>!!G.DB?.save&&!!G.SettingsUI&&!!G.NewsUI,null,{timeout:40000});
   // Reuse the proven calendar browser fixture, not a partially initialized
   // story profile or a menu hidden underneath the Settings dialog.
   await page.waitForFunction(()=>!!G.PKMSVVWinterCalendar&&!!G.PKMSVVWinterCostumeQA,null,{timeout:40000});
   await page.evaluate(()=>{const s=G.DB.save;Object.assign(s,{partner:25,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true,pkmsvvChapter7Seen:true});s.owned={...s.owned,25:{at:1}};if(G.DB.commit(true)!==true)throw Error('Disposable save failed');G.Flow.goMenu();});
   assert.equal(await page.evaluate(()=>G.I18n.lang),lang);
   const event=page.locator('#pkmsvv-winter-calendar-entry'),eventLabel=lang==='vi'?'Sự kiện Giáng sinh':'Christmas Event';
   await event.waitFor({state:'visible',timeout:15000});assert.ok((await event.innerText()).includes(eventLabel));
   // The compact menu may consume the decorative banner after mounting its
   // actionable event button. The visible button and real dialog are mandatory.
   // Source tests still check the banner copy.
   const banner=page.locator('#scr-menu .pkmsvv-season-banner');
   if(await banner.count())assert.ok((await banner.textContent()).includes(eventLabel));
   await event.click();const dialog=page.locator('#pkmsvv-winter-calendar');await dialog.waitFor({state:'visible'});
   assert.equal(await dialog.getAttribute('aria-label'),eventLabel);assert.ok((await dialog.locator('h2').innerText()).includes(eventLabel));
   assert.equal(await dialog.locator('[data-winter-day]').count(),24);
   assert.equal(await dialog.locator('[data-winter-summary] li').count(),5);
   const eventText=await dialog.innerText();
   for(const v of ['Piplup','Glaceon','Stantler','Primarina','Lopunny','Tropius','Snorlax','Abomasnow','29:30','Pippi'])assert.ok(eventText.includes(v),lang+' event missing '+v);
   assert.ok(eventText.includes(lang==='vi'?'3.550 PokéCoins':'3,550 PokéCoins'));
   await page.setViewportSize({width:844,height:390});
   const eventBounds=await dialog.locator('.pkmsvv-winter-panel').evaluate(el=>({width:el.clientWidth,scrollWidth:el.scrollWidth}));
   assert.ok(eventBounds.width>0&&eventBounds.scrollWidth<=eventBounds.width+2,'Event overflows horizontally');
   await dialog.locator('header button').click();
   await page.setViewportSize({width:1280,height:800});
   await page.evaluate(()=>G.SettingsUI.open('about'));
   const about=page.locator('#scr-settings .about-logo');await about.waitFor({state:'visible'});
   assert.equal(await about.innerText(),'Pokémon Chuyển Sinh');
   const version=await page.locator('#scr-settings .about-logo + p').innerText();
   assert.match(version,/\b3\.0\.0\b/);assert.doesNotMatch(version,/\b1\.5\.93\b/);
   await page.evaluate(()=>{G.SettingsUI.close();G.NewsUI.open();});
   const body=page.locator('#news-body');await body.waitFor({state:'visible'});
   assert.equal(await body.locator('.news-day').count(),1);
   const text=await body.innerText();
   const required=lang==='vi'?['Có gì mới — 3.0 so với 2.0','10 chương','1.025 loài','57 hình thái','Khám phá Solo','Cửa hàng Kecleon','73 kỹ năng']:['What’s New — 3.0 vs 2.0','ten-chapter','1,025 species','57 regional forms','Solo Explore','Kecleon Shop','73 moves'];
   for(const v of required)assert.ok(text.includes(v),lang+' missing '+v);
   assert.doesNotMatch(text,/Giáng sinh|Noel|mùa đông|Christmas|Winter|Abomasnow/i);
   assert.ok(!text.includes(lang==='vi'?'What’s New — 3.0 vs 2.0':'Có gì mới — 3.0 so với 2.0'));
   await page.setViewportSize({width:844,height:390});
   const bounds=await body.evaluate(el=>({width:el.clientWidth,scrollWidth:el.scrollWidth,height:el.clientHeight,scrollHeight:el.scrollHeight}));
   assert.ok(bounds.width>0&&bounds.height>0&&bounds.scrollWidth<=bounds.width+2,'News overflows horizontally');
   assert.ok(bounds.scrollHeight>=bounds.height);
   assert.deepEqual(errors,[]);results.push({lang,version,oneEntry:true,eventLabel,eventBounds,seasonalNewsExcluded:true,mobile:bounds});
   await context.close();
  }
  fs.mkdirSync('dist/release-30-qa',{recursive:true});
  fs.writeFileSync('dist/release-30-qa/presentation-browser.json',JSON.stringify({qaOnly:true,results},null,2)+'\n');
  console.log('RELEASE_30_PRESENTATION_BROWSER_PASS='+JSON.stringify(results));
 }finally{await browser?.close();await server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
