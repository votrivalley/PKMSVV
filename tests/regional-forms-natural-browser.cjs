'use strict';
// Actual compiled native Spawner.update, controlled simulated game-clock
// samples; no direct encounter spawn or fixture receipt grant in this test.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs');
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 const out=path.resolve('dist/roster59-qa');fs.mkdirSync(out,{recursive:true});
 let browser;const errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}});page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;window.WebSocket=function(){throw Error('No online service');};});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVRegionalEncountersQA,null,{timeout:45000});
  await page.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter7Seen:true});
   s.owned={...s.owned,25:{at:1}};s.pkmsvvExploreSeals={...s.pkmsvvExploreSeals,Alola:true};
   G.Flow.goMenu();if(!G.PKMSVVQuickRegion.choose(6))throw Error('Cannot enter Alola');
   window.__regionalKeep=setInterval(()=>{
    [...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();
    if(G.Game.player)G.Game.player.invuln=2000;
   },100);
  });
  await page.waitForFunction(()=>G.Game.state==='playing'&&G.PKMSVVQuickRegion.selectedRegion===6,null,{timeout:28000});
  const report=await page.evaluate(()=>{
   clearInterval(window.__regionalKeep);
   const api=G.PKMSVVRegionalEncountersQA,own=G.PKMSVVRegionalOwnershipQA,p=G.Game.player,s=G.DB.save;
   const ok=(x,m)=>{if(!x)throw Error(m);};
   const clear=()=>{G.EnemyMgr.clear();G.Projectiles.clear();G.Combat.clearFields();G.Hazards.clear();};
   const live=()=>G.EnemyMgr.all().filter(e=>!e.dead&&api.isRegionEnemy(e,6));
   const update=t=>G.Spawner.update(0,p,t);
   const random=Math.random;let rng=0x12345678;Math.random=()=>{rng=(Math.imul(1664525,rng)+1013904223)>>>0;return rng/4294967296;};
   try{
    clear();G.Camera.x=p.x;G.Camera.y=p.y;p.invuln=2000;
    update(119);ok(!live().length&&(!api.schedule(p)||api.schedule(p).count===0),'Early encounter');
    let first=null,firstTime=0;
    // Natural ring placement is allowed to back off on blocked terrain.
    for(let t=120;t<=200&&!first;t+=8){
     clear();update(t);if(G.EnemyMgr.bossAlive()){clear();update(t);}
     first=live()[0];if(first)firstTime=t;
    }
    ok(first&&api.schedule(p).count===1,'Native spawner never scheduled regional encounter');
    const identity=first.regionalIdentity,f=G.PKMSVVRegionalActorsQA.resolve(identity);
    ok(f.region==='alola'&&f.mon.rarity<=2&&!G.Camera.sees(first.x,first.y,32)&&G.World.isFree(first.x,first.y,Math.max(12,first.r)),'Wrong pool or spawn geometry');
    ok(!s[own.FIELD]&&G.EnemyMgr.count<=G.Spawner.CAP,'Spawn granted early or exceeded cap');
    const next=api.schedule(p).next;
    update(firstTime+89);ok(api.schedule(p).count===1&&live().length===1,'Cadence bypass');
    update(firstTime+90);ok(api.schedule(p).count===1&&live().length===1,'Second live encounter allowed');
    // Keep the actual spawned actor, put the player close enough for native
    // melee, and kill using Combat.tick (not e.die or a fabricated receipt).
    const dirs=[[24,0],[-24,0],[0,24],[0,-24]];
    const pos=dirs.map(([dx,dy])=>({x:first.x+dx,y:first.y+dy})).find(q=>G.World.isFree(q.x,q.y,Math.max(12,p.r)));
    ok(pos,'No native melee position');p.x=pos.x;p.y=pos.y;p.aim=Math.atan2(first.y-p.y,first.x-p.x);
    p.atkMul=4;p.critChance=0;p.target=first;
    const id=['tackle','vine-whip','shadow-claw'].find(id=>G.Moves.BY_ID[id]?.kind==='melee'&&G.Types.mult(G.Moves.BY_ID[id].type,first.types)>0);
    ok(id,'No nonimmune QA move');const m=G.Moves.instance(id,1);p.moves=[m];p.slots=[[m]];p.active=0;
    G.EnemyMgr.rebuildGrid();let casts=0;
    while(!first.dead&&casts<180){m.t=0;G.Combat.tick(.05,p,G.Game.st.time+casts*.05);casts++;}
    ok(first.dead&&api.status(first)==='settled'&&m.dealt>0,'Natural encounter capture failed');
    const collected=own.owned(s[own.FIELD]);ok(collected.length===1&&collected[0].formId===identity.formId&&collected[0][identity.shiny?'shiny':'normal'],'Wrong natural receipt');
    const before=JSON.stringify(s);first.die();api.onDeath(first);ok(before===JSON.stringify(s),'Duplicate death changed save');
    clear();G.Camera.x=p.x;G.Camera.y=p.y;
    let second=null;
    for(let t=firstTime+90;t<=firstTime+170&&!second;t+=8){clear();update(t);if(G.EnemyMgr.bossAlive()){clear();update(t);}second=live()[0];}
    ok(second&&api.schedule(p).count===2&&(second.regionalIdentity.formId!==identity.formId||second.regionalIdentity.shiny!==identity.shiny),'Natural scheduler did not prefer an undiscovered variant');
    return {firstTime,next,casts,first:identity,second:second.regionalIdentity,cadence:true,oneLive:true,offscreen:true,cap:true,noEarlyGrant:true,duplicateRejected:true,owned:collected,receipts:s[own.FIELD].entries.length,simulatedClock:true};
   }finally{clear();Math.random=random;}
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVRegionalOwnershipQA,null,{timeout:45000});
  const persisted=await page.evaluate(()=>{const a=G.PKMSVVRegionalOwnershipQA;return a.owned(G.DB.save[a.FIELD]);});
  assert.deepEqual(persisted,report.owned);assert.equal(report.receipts,1);assert.deepEqual(errors,[]);
  report.reload=true;fs.writeFileSync(path.join(out,'regional-natural-native-report.json'),JSON.stringify(report,null,2));
  console.log('REGIONAL_NATURAL_NATIVE_QA_PASS='+JSON.stringify(report));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
