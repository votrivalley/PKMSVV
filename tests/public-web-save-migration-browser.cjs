'use strict';
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const origin='https://pkmsvv-web.pages.dev',mode=process.argv[2],file=process.env.PKMSVV_PUBLIC_FIXTURE;
(async()=>{
 assert.ok(['seed','candidate','live'].includes(mode));assert.ok(file);
 let server,browser,ctx;
 try{
  const target=mode==='candidate'?(server=await startServer({root:path.resolve('dist/public-web'),host:'127.0.0.1',port:0}),'http://127.0.0.1:'+server.port):origin;
  let fixture=null;if(mode!=='seed'){fixture=JSON.parse(fs.readFileSync(file,'utf8'));if(mode==='candidate')fixture.storage.origins=fixture.storage.origins.map(x=>x.origin===origin?{...x,origin:target}:x);}
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  ctx=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block',...(fixture?{storageState:fixture.storage}:{})});
  await ctx.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;if(!localStorage.getItem('pkmsvv.web.saveMode'))localStorage.setItem('pkmsvv.web.saveMode','local');});
  const p=await ctx.newPage();await p.goto(target+'/ai/game/?pkmsvvPublicQA='+Date.now(),{waitUntil:'domcontentloaded',timeout:60000});
  await p.waitForFunction(()=>!!window.G?.DB?.save,null,{timeout:60000});
  const read=()=>p.evaluate(()=>({coins:G.DB.save.coins,t1:G.DB.save.tickets.t1,t10:G.DB.save.tickets.t10,partner:G.DB.save.partner,owned:!!G.DB.save.owned?.[25],sentinel:localStorage.getItem('pkmsvv.public.qa.sentinel')}));
  if(mode==='seed'){
   await p.evaluate(()=>{const s=G.DB.save;Object.assign(s,{starter:25,partner:25,partnerShiny:false,coins:13579,tickets:{t1:17,t10:2},pkmsvvStorySeen:true,pkmsvvNameChosen:true});s.owned={...s.owned,25:{at:1}};G.DB.commit(true);localStorage.setItem('pkmsvv.public.qa.sentinel','local-only');});
   await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>!!G.DB?.save);
   const expected=await read();assert.deepEqual(expected,{coins:13579,t1:17,t10:2,partner:25,owned:true,sentinel:'local-only'});
   fs.writeFileSync(file,JSON.stringify({expected,storage:await ctx.storageState()}),{mode:0o600});
  }else{
   await p.waitForFunction(()=>G.PKMSVVModalNavQA&&G.PKMSVVBoxHubUI&&G.PKMSVVSaveUI,null,{timeout:60000});
   assert.deepEqual(await read(),fixture.expected,'Public Web upgrade changed local profile');
   await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>G.PKMSVVModalNavQA&&G.DB?.save);assert.deepEqual(await read(),fixture.expected);
  }
  console.log('PUBLIC_WEB_LOCAL_SAVE_'+mode.toUpperCase()+'_PASS');
 }finally{await ctx?.close();await browser?.close();await server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
