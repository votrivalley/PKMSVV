'use strict';
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVDexDefeats&&G.Gacha?._pkmbxStage2Wrapped,null,{timeout:60000});
  const setup=await page.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter7Seen:true});
   s.owned={...s.owned,25:{at:1}};s.pkmsvvDefeatedDex={19:true,25:true,42:true,59:true};s.pity={0:225,1:149};
   s.tickets={t1:210,t10:4};s.stats.pulls=225;
   if(!G.DB.commit(true))throw Error('Fixture commit failed');
   G.Flow.goMenu();G.GachaUI.open();G.PKMSVVRecruitmentQA?.sync();
   return {pool:[1,2,3,4,5].map(r=>G.Gacha.pool(r,0).map(p=>p.dex)),text:document.querySelector('#gacha-pity')?.textContent};
  });
  assert.deepEqual(setup.pool,[[19],[25],[42],[59],[]]);assert.match(setup.text,/150\s*\/\s*150/);assert.match(setup.text,/Đã giữ bảo hiểm Huyền thoại|Legendary guarantee saved/);
  const report=await page.evaluate(()=>{
   const s=G.DB.save,old=Math.random;Math.random=()=>.1;
   function pull(n,g,use){const before={...s.tickets},res=G.Gacha.pull(s,n,g,use),after={...s.tickets};
    return {n,g,use,rarities:res?.map(r=>r.rarity),dexes:res?.map(r=>r.dex),pity:s.pity[g],before,after,stats:s.stats.pulls};}
   try{
    const one=pull(1,0,'t1'),ten=pull(10,0,'t10'),hundred=pull(100,0,'t1'),regional=pull(1,1,'t1');
    // Real native Gacha wrapper honors the Dex gate; only now simulate a
    // validated unlock in this disposable profile to test pending payout.
    s.pkmsvvDefeatedDex[149]=true;if(!G.DB.commit(true))throw Error('Unlock fixture commit failed');
    const payout=pull(10,0,'t1'),regionPayout=pull(1,1,'t1');
    return {one,ten,hundred,regional,payout,regionPayout,finalPity:s.pity,eggs:G.PKMSVVBigUpdateQA.gachaStatus()};
   }finally{Math.random=old;}
  });
  console.log('GACHA_PENDING_PITY_NATIVE_REPORT='+JSON.stringify(report));
  assert.deepEqual(report.one.rarities,[1]);assert.deepEqual(report.ten.rarities,[1,1,1,1,1,1,1,1,1,4]);
  assert.equal(report.hundred.rarities.length,100);assert.equal(report.hundred.rarities.filter(r=>r===4).length,10);
  for(const k of ['one','ten','hundred'])assert.equal(report[k].pity,225);
  assert.equal(report.regional.pity,150);assert.deepEqual(report.payout.rarities,[5,1,1,1,1,1,1,1,1,1]);
  assert.equal(report.payout.dexes[0],149);assert.equal(report.regionPayout.dexes[0],149);
  assert.equal(report.finalPity[0],9);assert.equal(report.finalPity[1],0);
  for(const q of Object.values(report).filter(x=>x?.before)){assert.equal(q.before.t1-q.after.t1,q.use==='t1'?q.n:0);assert.equal(q.before.t10-q.after.t10,q.use==='t10'?q.n/10:0);}
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!!G.DB?.save&&G.Gacha?._pkmbxStage2Wrapped,null,{timeout:60000});
  assert.deepEqual(await page.evaluate(()=>G.DB.save.pity),{0:9,1:0});
  assert.deepEqual(errors,[]);
  const out=path.resolve('dist/december-integrated-qa');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'gacha-pending-pity.json'),JSON.stringify({setup,report},null,2));
  console.log('GACHA_PENDING_PITY_NATIVE_PASS');
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
