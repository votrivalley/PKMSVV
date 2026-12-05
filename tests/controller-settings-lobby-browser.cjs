'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const remote=process.env.PKMSVV_CONTROLLER_REMOTE_URL,server=remote?null:await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 const origin=remote||'http://127.0.0.1:'+server.port,out=path.resolve('dist/controller-audit-qa');fs.mkdirSync(out,{recursive:true});
 let browser;const reports=[],errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  for(const touch of [false,true]){
   const ctx=await browser.newContext({viewport:touch?{width:844,height:390}:{width:1280,height:800},hasTouch:touch});const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));
   await p.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;localStorage.setItem('ps.lang','en');window.__auditPad={connected:true,id:'QA standard controller',index:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[window.__auditPad]});});
   await p.goto(origin+'/game/',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>G.DB?.save&&G.PKMSVVModalNavQA&&G.SettingsUI,null,{timeout:45000});
   const result=await p.evaluate(require('./helpers/controller-settings-lobby.cjs'));
   reports.push({touch,...result});await p.screenshot({path:path.join(out,touch?'controller-touch.png':'controller-desktop.png')});await ctx.close();
  }
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({reports,errors,physicalHardware:false},null,2));console.log('CONTROLLER_AUDIT_PASS='+JSON.stringify(reports));
 }finally{await browser?.close();await server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
