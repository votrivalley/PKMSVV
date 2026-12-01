'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{
   window.__pkmsvvPippiGuideQABypass=true;
   window.__uiPad={connected:true,id:'QA controller',index:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
   Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[window.__uiPad]});
  });
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVModalNavQA&&!!G.PKMSVVPippiGuide,null,{timeout:40000});
  const result=await page.evaluate(async()=>{
   const s=G.DB.save;Object.assign(s,{partner:25,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter7Seen:true,pkmsvvChapter8IntroSeen:true,pkmsvvRayquazaDefeated:true});
   s.owned={...s.owned,25:{at:1}};s.arenas=s.arenas||{};s.arenas.pkmChampion={seals:Object.fromEntries(G.PKMSVVChampionArena.REGIONS.map(r=>[r[0],true]))};
   G.DB.commit(true);G.Flow.goMenu();G.Settings.set('gamepad',true);
   const nav=G.PKMSVVModalNavQA,checks=[];
   const root=()=>nav.active(),ensure=(v,label)=>{if(!v)throw Error(label);};
   const press=n=>{window.__uiPad.buttons[n]={pressed:true,value:1};G.Pad.poll();window.__uiPad.buttons[n]={pressed:false,value:0};G.Pad.poll();};
   const focus=selector=>{const el=document.querySelector(selector);ensure(el&&nav.setFocus(el), 'Cannot focus '+selector);};
   const is=id=>root()?.id===id;
   // All interactions below use the actual Pad.poll path. Focus anchors
   // isolate each action; directional navigation is separately exercised.
   G.PKMSVVBoxHubUI.openBox();ensure(is('pkmsvv-pokebox-overlay'),'PokéBox missing');
   press(5);ensure(G.PKMSVVBoxHubUI.currentTab()==='dex','R1 Dex');
   press(5);ensure(G.PKMSVVBoxHubUI.currentTab()==='upgrade','R1 upgrade');
   press(4);press(4);ensure(G.PKMSVVBoxHubUI.currentTab()==='box','L1 Box');
   focus('#pkmbx-query');press(0);ensure(is('pkmsvv-pad-keyboard'),'controller text editor missing');
   focus('#pkmsvv-pad-keyboard [data-char="p"]');press(0);
   const done=[...root().querySelectorAll('button')].find(b=>/Xong|Done/.test(b.textContent));nav.setFocus(done);press(0);
   ensure(document.querySelector('#pkmbx-query').value==='p','text edit failed');
   press(1);ensure(!document.getElementById('pkmsvv-pokebox-overlay'),'B Box');checks.push('Box tabs/text/B');
   G.PKMSVVWiki.open();ensure(is('pkmsvv-wiki-overlay'),'Research');
   const rooms=['support','mega','berry','companion','fossil'];
   for(const name of rooms)ensure(nav.controls(root()).some(b=>b.dataset.researchHotspot===name||b.dataset.researchQuick===name),'unreachable station '+name);
   const station=document.querySelector('[data-research-hotspot="support"]');nav.setFocus(station);
   press(0);ensure(is('pkmsvv-support-catalog'),'A support');press(1);ensure(is('pkmsvv-wiki-overlay'),'B support to Lab');press(1);
   ensure(!document.getElementById('pkmsvv-wiki-overlay')&&!document.getElementById('pkmsvv-lab-background-picker'),'B must close Lab, not open background chooser');checks.push('All five Lab stations / support back / real Lab close');
   window.PKMSVVCoop.open('coop');ensure(is('pkmsvv-unified-coop'),'Co-op modal');
   focus('#pkmsvv-coop-close');press(13);
   ensure(root().contains(document.activeElement)&&document.activeElement.id!=='pkmsvv-coop-close','D-pad modal movement');
   press(1);ensure(!document.getElementById('pkmsvv-unified-coop'),'B co-op');checks.push('Co-op D-pad/B');
   window.__pkmsvvPippiGuideQABypass=false;
   ensure(G.PKMSVVPippiGuide.open('starter',{replay:true}),'Pippi open');
   ensure(is('pkmsvv-pippi-guide'),'Pippi topmost');
   press(1);ensure(is('pkmsvv-pippi-guide'),'Pippi B must not dismiss');
   for(let i=0;i<4;i++)press(0);
   ensure(!document.getElementById('pkmsvv-pippi-guide'),'Pippi A four pages');
   checks.push('Pippi A/B');
   const before=JSON.stringify(G.DB.save);
   const review=G.PKMSVVSaveUI.reviewRestore(G.DB.save,JSON.parse(before));
   ensure(is('pkmsvv-save-restore-preview'),'restore review');press(1);
   ensure(await review===false&&before===JSON.stringify(G.DB.save),'cancel restore mutated save');
   checks.push('Restore B safe cancel');
   G.PKMSVVStory.memories();ensure(root()?.classList.contains('pkmsvv-memory-chooser'),'Memories root');
   focus('.pkmsvv-memory-chooser [data-chapter="chapter10"]');press(0);
   ensure(is('scr-pkmsvv-story'),'Chapter 10 story root '+JSON.stringify({active:root()?.id||root()?.className,storyOpen:G.UI.isOpen('scr-pkmsvv-story'),seals:G.PKMSVVStory.championSealCount(),rayquaza:G.DB.save.pkmsvvRayquazaDefeated,done:G.DB.save.pkmsvvChapter10Done,remainingOverlays:[...document.querySelectorAll('#pkmsvv-wiki-overlay,#pkmsvv-lab-background-picker,.pkmsvv-memory-chooser')].map(e=>e.id||e.className)}));
    ensure(G.PKMSVVStory.endgameUnlocked()===false,'postgame opened before ending');
   const lines=[];
   for(let i=0;i<24&&G.UI.isOpen('scr-pkmsvv-story');i++){
    const label=document.getElementById('pkmsvv-story-line'),speaker=document.getElementById('pkmsvv-story-speaker').textContent,content=label.getAttribute('aria-label');
    if(!lines.some(x=>x.content===content))lines.push({speaker,content});
    focus('#pkmsvv-story-next');press(0);
   }
   const epilogue=lines.filter(x=>x.speaker==='Pippi');
   ensure(epilogue.length===2&&/Shiny/.test(epilogue.at(-1).content),'missing epilogue '+JSON.stringify(lines));
    ensure(lines.some(x=>x.speaker==='Arceus'),'missing memory reveal');
    ensure(lines.some(x=>/HẾT — Chương 10|THE END — Chapter 10/.test(x.content)),'missing final ending');
   ensure(!G.UI.isOpen('scr-pkmsvv-story'),'A completes story');
   if(root()?.classList.contains('pkmsvv-memory-chooser'))press(1);
   ensure(!document.querySelector('.pkmsvv-memory-chooser'),'B Memories');
   ensure(G.DB.save.pkmsvvChapter10Done===true&&G.PKMSVVStory.endgameUnlocked(),'postgame gate not earned');
    const completedSave=JSON.stringify(G.DB.save);
    G.PKMSVVStory.memories();focus('.pkmsvv-memory-chooser [data-chapter="chapter10"]');press(0);
    for(let i=0;i<24&&G.UI.isOpen('scr-pkmsvv-story');i++){focus('#pkmsvv-story-next');press(0);}
    ensure(!G.UI.isOpen('scr-pkmsvv-story')&&G.PKMSVVStory.endgameUnlocked(),'replay did not finish');
    if(root()?.classList.contains('pkmsvv-memory-chooser'))press(1);
    ensure(JSON.parse(completedSave).tickets.t10===G.DB.save.tickets.t10,'story replay duplicated chapter ticket');
    checks.push('Chapter 10 real ending / 2 Pippi lines / actual unlock / no replay reward');
   return {checks,epilogue,chapter10Done:G.DB.save.pkmsvvChapter10Done};
  });
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVStory?.endgameUnlocked,null,{timeout:40000});
  assert.equal(await page.evaluate(()=>G.PKMSVVStory.endgameUnlocked()),true,'postgame gate must survive reload');
  assert.deepEqual(errors,[]);console.log('CONTROLLER_STORY_SWEEP_PASS='+JSON.stringify(result));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
