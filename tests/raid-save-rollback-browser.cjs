'use strict';
// Before deployment, exercise the exact verified rollback artifact with a
// synthetic expanded save on the SAME origin, then upgrade again. No real
// account data or live writes. Legacy build may not validate the extension
// itself; do not claim stale external imports are safe on the old build.
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
const KEY='pkmsvvLegendaryRaidV1',EX='pkmsvvLegendaryRaidExpansionV1';
(async()=>{
 const current=path.resolve('dist/lan'),old=path.resolve('dist/old');
 let server,browser,ctx,port;
 const errors=[];
 async function boot(root){
  server=await startServer({root,host:'127.0.0.1',port:port||0});port=server.port;
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));
  await p.goto('http://127.0.0.1:'+port+'/game/',{waitUntil:'domcontentloaded',timeout:45000});
  await p.waitForFunction(()=>!!G.DB?.save&&!!window.PKMSVVSaveGuardian&&!!G.PKMSVVLegendaryRaidRewardsQA,null,{timeout:45000});
  return p;
 }
 async function stop(page){await page.close();await server.close();server=null;}
 const read=async p=>p.evaluate(({KEY,EX})=>{
  const s=G.DB.save,g=window.PKMSVVSaveGuardian;
  const raw=JSON.parse(localStorage.getItem(g.keys[0])||'null'),backup=JSON.parse(localStorage.getItem(g.keys[1])||'null');
  return {legacy:s[KEY],extension:s[EX],owned:[150,144,145].map(d=>!!s.owned[d]),shiny:!!s.shiny[145],rawLegacy:raw?.[KEY],rawExpansion:raw?.[EX],backupLegacy:backup?.[KEY],backupExpansion:backup?.[EX]};
 },{KEY,EX});
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  ctx=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'});
  await ctx.route('**/*',route=>route.continue()); // disable cached cross-build bytes
  await ctx.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
  let page=await boot(current);
  const seeded=await page.evaluate(()=>{
   const s=G.DB.save,R=G.PKMSVVLegendaryRaidRewardsQA;
   Object.assign(s,{starter:25,partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter10Done:true,pkmsvvChapter10Seen:true,pkmsvvRayquazaDefeated:true});
   s.owned={...s.owned,25:{at:1}};s.shiny={...s.shiny};
   delete s[R.KEY];delete s[R.EXPANSION_KEY];
   for(const d of [150,144,145])G.DB.grant(d,'legendary-raid');
   G.DB.grantShiny(145,'legendary-raid');
   R.writeLedger(s,{150:{normal:'a'.repeat(32),hunts:[]},144:{normal:'b'.repeat(32),hunts:[{id:'c'.repeat(32),won:false}]},145:{normal:'d'.repeat(32),hunts:[{id:'e'.repeat(32),won:true}]}});
   s.coins=Math.max(1000,s.coins||0);const ok=G.DB.commit(true);window.PKMSVVSaveGuardian.snapshot('expanded-rollback-fixture');return ok;
  });
  assert.equal(seeded,true);
  const expected=await read(page);assert.deepEqual(expected.owned,[true,true,true]);assert.equal(expected.shiny,true);
  assert.deepEqual(expected.rawLegacy,expected.legacy);assert.deepEqual(expected.rawExpansion,expected.extension);
  assert.deepEqual(expected.backupLegacy,expected.legacy);assert.deepEqual(expected.backupExpansion,expected.extension);
  await stop(page);page=await boot(old);
  // The current rollback target is the fully released Build53 (27 bosses).
  assert.deepEqual(await page.evaluate(()=>G.PKMSVVLegendaryRaidRewardsQA.DEXES),[150,384,144,145,146,249,250,382,383,483,484,487,643,644,646,716,717,718,791,792,800,888,889,890,1024,1007,1008]);
  assert.equal(await page.evaluate(()=>G.PKMSVVLegendaryRaidCombatQA.bossProfile(150,'normal').hp),4800);
  assert.deepEqual(await read(page),expected,'old build must read both fields unchanged');
  assert.equal(await page.evaluate(()=>{const s=G.DB.save;s.coins-=1;const ok=G.DB.commit(true);window.PKMSVVSaveGuardian.snapshot('rollback-spending');return ok;}),true);
  assert.deepEqual(await read(page),expected,'old native commit and backup must preserve opaque extension');
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!!G.DB?.save&&!!window.PKMSVVSaveGuardian);
  assert.deepEqual(await read(page),expected,'old build reload preserves exact receipts');
  await stop(page);page=await boot(current);
  assert.deepEqual(await read(page),expected,'upgrade after rollback preserves both ledgers');
  assert.equal(await page.evaluate(()=>Object.keys(G.PKMSVVLegendaryRaidRewardsQA.validateProfile(G.DB.save)).length),3);
  assert.deepEqual(errors,[]);
  console.log('RAID_SAVE_ROLLBACK_ROUNDTRIP_PASS='+JSON.stringify({species:[150,144,145],sameOrigin:true,oldNativeCommit:true,oldBackup:true,upgrade:true}));
 }finally{await browser?.close();await server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
