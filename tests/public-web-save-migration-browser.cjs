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
  const read=()=>p.evaluate(()=>({coins:G.DB.save.coins,t1:G.DB.save.tickets.t1,t10:G.DB.save.tickets.t10,partner:G.DB.save.partner,owned:!!G.DB.save.owned?.[25],own1:G.DB.save.ach?.own1||null,chapter0:G.DB.save.pkmsvvChapterPurpleRewards?.[0]===true,starter:G.DB.save.starter,storySeen:G.DB.save.pkmsvvStorySeen===true,sentinel:localStorage.getItem('pkmsvv.public.qa.sentinel')}));
  if(mode==='seed'){
   // A fresh test profile with an injected starter triggers the existing
   // native own1 achievement (+100 coins) on the first menu/boot. Do NOT
   // mistake that legitimate one-time reward for a migration delta. Settle
   // it through the actual old engine, verify the receipt and the precise
   // reward, then establish the known wallet sentinel and commit. No real
   // player data, fake receipts, changing reward code or relaxed comparison.
   // The real Chapter 0 reward also reconciles on the first normal menu.
   // Settle it on OLD production, check the exact one-time +1 purple
   // ticket and durable claim flag before setting the wallet baseline.
   await p.waitForFunction(()=>typeof G.PKMSVVStory?.syncChapterPurpleRewards==='function',null,{timeout:60000});
   const seed=await p.evaluate(async()=>{
    const s=G.DB.save;if(G.DB.guest)throw Error('Expected persistent local QA profile');
    Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true});
    s.owned={...s.owned,25:{at:1}};
    const a=G.AchDefs?.BY?.own1;if(!a||a.goal!==1||a.reward?.coins!==100||typeof G.Progress?.checkAch!=='function')throw Error('Old achievement definition changed; investigate before release');
    const before=s.coins,already=!!s.ach?.own1;
    G.Progress.checkAch();
    if(!Number.isSafeInteger(s.ach?.own1)||s.ach.own1<=0||s.coins-before!==(already?0:100))throw Error('Old starter achievement did not settle exactly once');
    const settled=s.coins,receipt=s.ach.own1;
    G.Progress.checkAch();
    if(s.coins!==settled||s.ach.own1!==receipt)throw Error('Repeated achievement settlement');
    const oldFlags={...(s.pkmsvvChapterPurpleRewards||{})},claimed=oldFlags[0]===true,oldT10=s.tickets.t10,oldT1=s.tickets.t1,oldCoins=s.coins;
    const count=G.PKMSVVStory.syncChapterPurpleRewards();
    const chapterDelta=s.tickets.t10-oldT10,expectedDelta=claimed?0:1;
    if(count!==expectedDelta||chapterDelta!==expectedDelta||s.pkmsvvChapterPurpleRewards?.[0]!==true||s.tickets.t1!==oldT1||s.coins!==oldCoins||s.ach.own1!==receipt)throw Error('Old Chapter 0 purple reward did not settle exactly once');
    const flagsAfter={...s.pkmsvvChapterPurpleRewards};
    if(JSON.stringify(Object.entries(flagsAfter).filter(([k])=>k!=='0').sort())!==JSON.stringify(Object.entries(oldFlags).filter(([k])=>k!=='0').sort()))throw Error('Unexpected additional chapter claims');
    if(G.PKMSVVStory.syncChapterPurpleRewards()!==0||s.tickets.t10!==oldT10+expectedDelta||s.tickets.t1!==oldT1||s.coins!==oldCoins||s.pkmsvvChapterPurpleRewards?.[0]!==true||JSON.stringify(s.pkmsvvChapterPurpleRewards)!==JSON.stringify(flagsAfter))throw Error('Repeated Chapter 0 reward settlement');
    s.coins=13579;s.tickets={t1:17,t10:2};
    if(await G.DB.commit(true)===false)throw Error('Old fixture commit refused');
    localStorage.setItem('pkmsvv.public.qa.sentinel','local-only');
    return {receipt,already,delta:settled-before,chapterDelta,claimed};
   });
   const expected={coins:13579,t1:17,t10:2,partner:25,owned:true,own1:seed.receipt,chapter0:true,starter:25,storySeen:true,sentinel:'local-only'};
   assert.deepEqual(await read(),expected,'Old fixture baseline');
   for(let n=0;n<2;n++){
    await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>!!G.DB?.save);
    assert.deepEqual(await read(),expected,'Old production must retain settled wallet, achievement and Chapter 0 receipt across reload');
   }
   console.log('OLD_PUBLIC_OWN1_SETTLED='+JSON.stringify({already:seed.already,delta:seed.delta,receiptPresent:true}));
   console.log('OLD_PUBLIC_CHAPTER0_SETTLED='+JSON.stringify({already:seed.claimed,delta:seed.chapterDelta,receiptPresent:true}));
   fs.writeFileSync(file,JSON.stringify({expected,storage:await ctx.storageState()}),{mode:0o600});
  }else{
   await p.waitForFunction(()=>G.PKMSVVModalNavQA&&G.PKMSVVBoxHubUI&&G.PKMSVVSaveUI,null,{timeout:60000});
   assert.deepEqual(await read(),fixture.expected,'Public Web upgrade changed local profile');
   await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>G.PKMSVVModalNavQA&&G.DB?.save);assert.deepEqual(await read(),fixture.expected);
  }
  console.log('PUBLIC_WEB_LOCAL_SAVE_'+mode.toUpperCase()+'_PASS');
 }finally{await ctx?.close();await browser?.close();await server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
