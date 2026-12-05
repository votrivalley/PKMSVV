'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const remote=process.env.PKMSVV_MENU_LOCALE_REMOTE_URL,server=remote?null:await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0}),origin=remote||'http://127.0.0.1:'+server.port,out=path.resolve('dist/menu-locale-qa');fs.mkdirSync(out,{recursive:true});
 const source=fs.readFileSync(path.resolve('scripts/patch-v14-title-readability.cjs'),'utf8'),literal=source.match(/const NATURE_VI=(\{[^;]+\});/);assert.ok(literal,'native Nature labels');const vi=vm.runInNewContext('('+literal[1]+')'),names=require('../src/locales/nature-display-names.json').names;
 let browser;const reports=[],errors=[];
 try{browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
 for(const touch of [false,true])for(const lang of ['vi','en','fr','it','pt-BR','zh-Hans','zh-Hant']){
  const ctx=await browser.newContext({viewport:touch?{width:844,height:390}:{width:1280,height:800},hasTouch:touch}),p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));await p.addInitScript(l=>{localStorage.setItem('ps.lang',l);window.__pkmsvvPippiGuideQABypass=true},lang);
  await p.goto(origin+'/game/',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>G.DB?.save&&G.PKMSVVMenuCleanQA&&G.PKMSVVLocale,null,{timeout:45000});
  await p.evaluate(()=>{const s=G.DB.save;Object.assign(s,{partner:5,starter:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true});s.owned={...s.owned,5:{at:1}};s.shiny={...s.shiny,5:{at:1}};s.stats={...s.stats,runs:26,bestTime:1800,bestLevel:317,kills:21797};G.Flow.goMenu()});await p.waitForTimeout(500);
  const result=await p.evaluate(async({lang,vi,names})=>{
   const ensure=(v,m)=>{if(!v)throw Error(lang+': '+m)},checks=[];
   const stable=()=>JSON.stringify(Object.fromEntries(['stats','owned','shiny','pnat','pabil','ptm','coins','tickets','pkmsvvRegionalOwned','pkmsvvRegionalProgression'].map(k=>[k,G.DB.save[k]])));
   for(const n of G.NATURES){
    G.DB.save.pnat={...G.DB.save.pnat,5:[n.id,1]};G.MenuUI.open();await new Promise(requestAnimationFrame);const before=stable();
    const english=n.n[1],expected=lang==='vi'?vi[n.id]:lang==='en'?english:names[english]?.[lang];ensure(expected,'missing expected Nature '+n.id);
    for(const value of ['1','0']){
     const button=document.querySelector('#menu-shiny [data-v="'+value+'"]');ensure(button&&!button.disabled,'Normal/Shiny action');button.click();await new Promise(requestAnimationFrame);
     const play=document.querySelector('#scr-menu [data-go="play"]');const playTitle=play?.querySelector('.pkmsvv-menu-label,.menu-label,.mi-text,.mi-name,strong')?.textContent?.trim()||[...play.childNodes].find(n=>n.nodeType===3&&n.nodeValue?.trim())?.nodeValue?.trim();
     const expectedPlay={vi:'Khám phá',en:'Explore',fr:'Explorer',it:'Esplora','pt-BR':'Explorar','zh-Hans':'探索','zh-Hant':'探索'}[lang];ensure(playTitle===expectedPlay,'mixed primary menu label: '+playTitle);
     ensure(G.I18n.lang===lang&&localStorage.getItem('ps.lang')===lang,'toggle switched language');ensure(String(+!!G.DB.save.partnerShiny)===value,'native toggle did not change variant');
     const info=document.querySelector('#menu-partner-info').innerText,stats=document.querySelector('#menu-stats').innerText,details=document.querySelector('.pkmsvv-v15-details').innerText;
     ensure(!/Fuego|Mejor tiempo|Mejor nivel|Naturaleza/.test(info+' '+stats+' '+details),'Spanish leaked after toggle: '+info+' '+stats);
     ensure(info.includes('26')&&info.includes('30:00')&&stats.includes('317'),'run statistics lost');ensure(details.includes(expected),'wrong Nature '+n.id+': '+details);
     if(lang!=='vi')ensure(!/[đĐăĂơƠưƯ\u1ea0-\u1ef9]/u.test((info+' '+stats+' '+details).replace('Pokémon Chuyển Sinh','')),'Vietnamese leaked after toggle: '+details);
     ensure(stable()===before,'toggle changed inventory/statistics/Nature/rewards');ensure(document.querySelectorAll('#pkmsvv-home-types .pkmsvv-home-type-chip').length===1,'type chips disappeared/duplicated');
     checks.push({nature:n.id,shiny:value==='1'});
    }
   }
   return {checks:checks.length,language:lang,natures:G.NATURES.length};
  },{lang,vi,names});
  // Text and panel backgrounds remain fully readable at the start and end of opening.
  const opacity=await p.evaluate(async()=>{G.SettingsUI.open('donate');await new Promise(requestAnimationFrame);const root=document.querySelector('#scr-settings'),panel=root.querySelector('.box'),early=[getComputedStyle(root).opacity,getComputedStyle(panel).opacity];await new Promise(r=>setTimeout(r,350));return {early,settled:[getComputedStyle(root).opacity,getComputedStyle(panel).opacity],background:getComputedStyle(panel).backgroundImage}});
  assert.deepEqual(opacity.early,['1','1']);assert.deepEqual(opacity.settled,['1','1']);assert.match(opacity.background,/rgb\(/);await p.screenshot({path:path.join(out,(touch?'touch':'desktop')+'-'+lang+'-readable-settings.png'),animations:'disabled'});
  reports.push({touch,lang,...result,opacity});await ctx.close();
 }
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({reports,errors},null,2));console.log('MENU_SHINY_LOCALE_PASS='+JSON.stringify({profiles:reports.length,toggles:reports.reduce((n,r)=>n+r.checks,0),natures:25,languages:7,saveSafe:true,readablePanels:true}));
 }finally{await browser?.close();await server?.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
