'use strict';
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict'),path=require('node:path');
const {render,profiles}=require('../scripts/install-december-moves-qa.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}});page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVV3DSMoveFamilies&&G.Game.state==='ui',null,{timeout:45000});
  await page.waitForFunction(()=>G.DB.save?.pkmsvvPippi?.refundReviveV1===true,null,{timeout:15000});
  const before=await page.evaluate(()=>{window.__oldDefs=Object.fromEntries(G.Moves.ALL.map(d=>[d.id,d]));return {count:G.Moves.ALL.length,save:JSON.stringify(G.DB.save)};});
  assert.equal(before.count,176);
  await page.addScriptTag({content:render()}); // our own reviewed source, local test only
  const after=await page.evaluate(rows=>{
   const M=G.Moves,report=[];
   for(const p of rows){
    const d=M.BY_ID[p.id],m=M.instance(p.id,1),end=M.instance(p.id,5);
    if(!d||m.def!==d||end.def!==d||!G.PKMSVV3DSMoveFamilies.isNativeMove(p.id))throw Error('Not a native move '+p.id);
    for(let i=1;i<=4;i++){if(!M.nextUpText(m)||!M.levelUp(m))throw Error('Cannot upgrade '+p.id);}
    if(m.lvl!==5||M.levelUp(m)||!Number.isFinite(m.dmg)||m.dmg<=d.dmg||m.dmg!==end.dmg||m.cd!==end.cd)throw Error('Bad max rank '+p.id);
    const owner=p.only?.[0]||19;
    if(!M.poolFor({dex:owner,types:[p.type]}).includes(p.id))throw Error('Owner pool '+p.id);
    if(p.only&&M.poolFor({dex:25,types:[p.type]}).includes(p.id))throw Error('Owner leak '+p.id);
    report.push({id:p.id,max:m.lvl,damage:m.dmg,cd:m.cd});
   }
   return {count:M.ALL.length,unique:new Set(M.ALL.map(d=>d.id)).size,oldSame:Object.entries(window.__oldDefs).every(([id,d])=>M.BY_ID[id]===d),save:JSON.stringify(G.DB.save),report};
  },profiles.profiles);
  assert.equal(after.count,191);assert.equal(after.unique,191);assert.equal(after.oldSame,true);assert.equal(after.save,before.save);assert.equal(after.report.length,15);assert.deepEqual(errors,[]);
  console.log('DECEMBER_WAVE1_REAL_NATIVE_REGISTRY_PASS='+JSON.stringify({count:after.count,oldSame:after.oldSame,saveSame:true,rows:after.report}));
  // Actual damage, learning UI, competitive/real network authority, compiled
  // source and device tests are separate release gates, not implied by this test.
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
