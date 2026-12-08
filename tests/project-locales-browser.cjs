'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const remote=process.env.PKMSVV_LOCALES_REMOTE_URL,server=remote?null:await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0}),origin=remote||'http://127.0.0.1:'+server.port;
 const out=path.resolve('dist/project-locales-qa');fs.mkdirSync(out,{recursive:true});const errors=[],reports=[];let browser;
 try{browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
 for(const touch of [false,true])for(const lang of ['vi','en','fr','it','pt-BR','zh-Hans','zh-Hant']){
  const ctx=await browser.newContext({viewport:touch?{width:844,height:390}:{width:1280,height:800},hasTouch:touch});const p=await ctx.newPage();p.on('pageerror',e=>errors.push({lang,error:String(e)}));
  await p.addInitScript(l=>{localStorage.setItem('ps.lang',l);window.__pkmsvvPippiGuideQABypass=true},lang);await p.goto(origin+'/game/',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>G.DB?.save&&G.PKMSVVLocale&&G.SettingsUI,null,{timeout:45000});
  await p.evaluate(()=>{const s=G.DB.save;Object.assign(s,{starter:25,partner:25,pkmsvvStorySeen:true,pkmsvvNameChosen:true});s.owned={...s.owned,25:{at:1}};G.Flow.goMenu()});
  const cases=[];
  for(const [name,open] of [['Settings',()=>G.SettingsUI.open('gfx')],['Legacy donation route',()=>G.SettingsUI.open('donate')],['PokéBox',()=>G.PKMSVVBoxHubUI.openBox()],['Co-op',()=>window.PKMSVVCoop.open('coop')],['Sound',()=>G.SettingsUI.open('sound')],['Controls',()=>G.SettingsUI.open('ctl')],['About',()=>G.SettingsUI.open('about')],['News',()=>G.NewsUI.open()],['Regions',()=>G.PKMSVVQuickRegion.open()],['Recruitment',()=>G.GachaUI.open()],['Shop',()=>G.KecleonUI.open()],['Missions',()=>G.GoalsUI.open()],['Upgrades',()=>G.PKMSVVBoxHubUI.openUpgrades()],['Research',()=>G.PKMSVVWiki.open()],['Pippi',()=>G.PKMSVVWiki.pippiCorner()],['Save',()=>G.PKMSVVSaveUI.openQuick()],['Update gift',()=>G.PKMSVVGiftcode.openNotice(true)]]){
   await p.evaluate(()=>{G.SettingsUI.close();G.PKMSVVBoxHubUI.closeBox();G.PKMSVVModalNavQA.close(G.PKMSVVModalNavQA.active());G.Flow.goMenu()});await p.evaluate(open);await p.waitForTimeout(120);
   const state=await p.evaluate(({name,lang})=>{
    const nav=G.PKMSVVModalNavQA,root=nav.active()||[...document.querySelectorAll('.scr:not(.hidden)')].sort((a,b)=>(parseInt(getComputedStyle(a).zIndex)||0)-(parseInt(getComputedStyle(b).zIndex)||0)).at(-1),text=root?.innerText||document.body.innerText;
    const visibleVi=/[đĐăĂơƠưƯ\u1ea0-\u1ef9]/u.test(text.replace(/Pokémon Chuyển Sinh|Tiếng Việt|Votri Valley/g,''));
    return {root:root?.id,visibleVi,missing:G.PKMSVVLocale.missing,accountTab:!!document.querySelector('#scr-settings [data-t="acc"]'),donation:!!document.querySelector('#btn-support,#scr-support,#over-ask,.support-ask,[data-t="donate"],[data-support-paypal],#pkmsvv-support-settings,a[href*="paypal.com"],a[href*="ko-fi.com"]')||!!G.PKMSVVSupportSettings||!!G.PKMSVVSupportPaypalQR,text:text.slice(0,8000)};
   },{name,lang});
   assert.equal(state.accountTab,false);assert.equal(state.donation,false,lang+' donation UI in '+name);assert.deepEqual(state.missing,[],lang+' missing project labels in '+name);if(lang!=='vi')assert.equal(state.visibleVi,false,lang+' leaked Vietnamese in '+name+' '+state.text);
   cases.push({name,...state});await p.screenshot({path:path.join(out,(touch?'touch':'desktop')+'-'+lang+'-'+name.replace(/[^a-z]/gi,'')+'.png')});
  }
  if(lang.startsWith('zh')){const loaded=await p.evaluate(async l=>{const font=l==='zh-Hans'?'PKMSVV CJK SC':'PKMSVV CJK TC';await document.fonts.load('14px "'+font+'"');return document.fonts.check('14px "'+font+'"')},lang);assert.equal(loaded,true);}
  reports.push({touch,lang,cases});await ctx.close();
 }
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({reports,errors},null,2));console.log('PROJECT_LOCALES_BROWSER_PASS='+JSON.stringify({languages:7,profiles:reports.length,screens:reports.reduce((n,r)=>n+r.cases.length,0),missing:reports.map(r=>({lang:r.lang,missing:r.cases.flatMap(c=>c.missing)}))}));
 }finally{await browser?.close();await server?.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
