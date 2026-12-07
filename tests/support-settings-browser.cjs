'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const origin='http://127.0.0.1:'+server.port,reports=[];
  for(const viewport of [{width:1280,height:800},{width:844,height:390},{width:720,height:720}]){
   const context=await browser.newContext({viewport,hasTouch:viewport.width!==1280});const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
   await page.goto(origin+'/game/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>G.DB?.save&&G.SettingsUI&&G.SupportUI,null,{timeout:40000});
   const result=await page.evaluate(()=>{
    const s=G.DB.save;Object.assign(s,{partner:25,starter:25,pkmsvvStorySeen:true,pkmsvvNameChosen:true});s.owned={...s.owned,25:{at:1}};G.Flow.goMenu();
    const before=JSON.stringify(s),ask=localStorage.getItem('ps.ask');
    const selector='#btn-support,#scr-support,#over-ask,.support-ask,[data-t="donate"],[data-support-paypal],#pkmsvv-support-settings,#pkmsvv-support-account';
    const absent=()=>!document.querySelector(selector)&&!document.querySelector('a[href*="paypal.com"],a[href*="ko-fi.com"]')&&!G.PKMSVVSupportSettings&&!G.PKMSVVSupportPaypalQR;
    G.SupportUI.open();const menu=absent()&&!G.Funding.url;
    G.SettingsUI.open('donate');const legacy=absent()&&G.SettingsUI.isOpen&&document.querySelector('#set-tabs [data-t="about"].on')!==null;G.SettingsUI.close();
    G.RunUI.showOver({time:37,level:2,kills:43,bosses:0,coins:186,breakdown:'QA',t1:2,t10:1,moves:[],record:true,caught:[]},()=>{});const result=absent();G.UI.hide('scr-over');
    return {menu,legacy,result,saveUnchanged:JSON.stringify(s)===before,askUnchanged:localStorage.getItem('ps.ask')===ask};
   });
   assert.deepEqual(result,{menu:true,legacy:true,result:true,saveUnchanged:true,askUnchanged:true});
   assert.deepEqual(errors,[]);reports.push({viewport,...result});await context.close();
  }
  console.log('NO_DONATION_CLIENT_PASS='+JSON.stringify(reports));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
