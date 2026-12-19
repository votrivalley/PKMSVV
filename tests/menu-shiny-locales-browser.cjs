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
  const selection=await p.evaluate(()=>{
   const descriptor=Object.getOwnPropertyDescriptor(G.DB,'save'),commit=G.DB.commit,out=[];
   try{for(const migrated of [false,true]){
    const original=descriptor.get?descriptor.get():descriptor.value;
    const raw={...JSON.parse(JSON.stringify(original)),created:1,owned:{5:{at:1},25:{at:2},108:{at:3}},shiny:{},partner:5,partnerShiny:false,stats:{...original.stats},coins:500};
    for(const key of Object.keys(raw))if(/^pkmsvvBox/.test(key))delete raw[key];
    const fixture=migrated?G.PKMSVVBox.migrate(raw).save:raw;Object.defineProperty(G.DB,'save',{value:fixture,configurable:true,writable:true});G.DB.commit=()=>true;G.MenuUI.open();
    for(const dex of [108,25,5]){
     G.PKMSVVBoxHubUI.openBox('info');G.PKMSVVBoxHubUI.focus('b1-'+dex+'-n');const button=document.querySelector('#pkmbx-use');if(!button||button.disabled)throw Error('Partner selection unavailable '+dex);button.click();
     const ability=G.Mons.abilityOf(dex),name=['vi','en'].includes(G.I18n.lang)?G.ABIL[ability.id][1]:G.Mons.abilityName(ability.id),details=document.querySelector('.pkmsvv-v15-details').innerText;
     if(fixture.partner!==dex||!details.includes(name))throw Error('Stale partner details '+dex+': '+details+' expected '+name);
     out.push({migrated,dex,ability:ability.id,correct:true});G.PKMSVVBoxHubUI.closeBox();
    }
   }return out;
   }finally{G.PKMSVVBoxHubUI.closeBox();Object.defineProperty(G.DB,'save',descriptor);G.DB.commit=commit;G.MenuUI.open();}
  });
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
     const shop=document.querySelector('#scr-menu [data-go="shop"]');
     const shopTitle=shop?.querySelector('.pkmsvv-menu-label,.menu-label,.mi-text,.mi-name,strong')?.textContent?.trim()||[...shop.childNodes].find(n=>n.nodeType===3&&n.nodeValue?.trim())?.nodeValue?.trim();
     const expectedShop=G.PKMSVVLocale.text('Cửa hàng Kecleon','Kecleon Shop');
     ensure(shopTitle===expectedShop,'shop label changed language after variant: '+shopTitle);
     const pending=G.Progress.pending(),goal=document.querySelector('#menu-goals-sub')?.textContent;
     const expectedGoal=pending?G.I18n.f(pending===1?'{x} premio por recoger':'{x} premios por recoger',pending):G.T('Misiones, logros y perfil');
     ensure(goal===expectedGoal,'dynamic mission label leaked: '+goal);
     const normal=document.querySelector('#menu-shiny [data-v="0"]'),shiny=document.querySelector('#menu-shiny [data-v="1"]');
     ensure(normal.getAttribute('aria-label')===G.PKMSVVLocale.text('Bình thường','Normal'),'normal label leaked');
     ensure(shiny.getAttribute('aria-label')===(['vi','en'].includes(lang)?'Shiny':G.T('Shiny')),'shiny label leaked');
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
  const opacity=await p.evaluate(async()=>{G.SettingsUI.open('donate');await new Promise(requestAnimationFrame);const root=document.querySelector('#scr-settings'),panel=root.querySelector('.box'),surface=()=>{
    const style=getComputedStyle(panel);
    const luminance=color=>color.match(/[\d.]+/g).slice(0,3).reduce((v,n,i)=>v+[.2126,.7152,.0722][i]*(n<=10?n/3294.6:((n/255+.055)/1.055)**2.4),0);
    const bg=luminance(style.backgroundColor),fg=luminance(style.webkitTextFillColor);
    return {color:style.backgroundColor,ratio:(Math.max(bg,fg)+.05)/(Math.min(bg,fg)+.05)};
   },first=surface(),early=[getComputedStyle(root).opacity,getComputedStyle(panel).opacity];await new Promise(r=>setTimeout(r,350));return {first,last:surface(),early,settled:[getComputedStyle(root).opacity,getComputedStyle(panel).opacity],background:getComputedStyle(panel).backgroundImage}});
  assert.deepEqual(opacity.early,['1','1']);assert.deepEqual(opacity.settled,['1','1']);if(opacity.background==='none'){
   for(const frame of [opacity.first,opacity.last]){
    assert.equal(frame.color,'rgb(246, 249, 253)');
    assert.ok(frame.ratio>=4.5,JSON.stringify(frame));
   }
  }else assert.match(opacity.background,/rgb\(/);await p.screenshot({path:path.join(out,(touch?'touch':'desktop')+'-'+lang+'-readable-settings.png'),animations:'disabled'});
  reports.push({touch,lang,...result,selection,opacity});await ctx.close();
 }
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({reports,errors},null,2));console.log('MENU_SHINY_LOCALE_PASS='+JSON.stringify({profiles:reports.length,toggles:reports.reduce((n,r)=>n+r.checks,0),natures:25,languages:7,partnerSelections:reports.reduce((n,r)=>n+r.selection.length,0),saveSafe:true,readablePanels:true}));
 }finally{await browser?.close();await server?.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
