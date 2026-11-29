'use strict';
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
   G.Flow.goMenu();if(!G.PKMSVVQuickRegion.choose(6))throw Error('Cannot enter Alola Explore');
   window.__regionalKeep=setInterval(()=>{
    [...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();
    if(G.Game.player)G.Game.player.invuln=2000;
   },100);
  });
  await page.waitForFunction(()=>G.Game.state==='playing'&&G.PKMSVVQuickRegion.selectedRegion===6,null,{timeout:28000});
  const report=await page.evaluate(()=>{
   clearInterval(window.__regionalKeep);
   const api=G.PKMSVVRegionalEncountersQA,own=G.PKMSVVRegionalOwnershipQA,s=G.DB.save,p=G.Game.player;
   const f=slug=>G.PKMSVV_REGIONAL_FORMS_QA.forms.find(x=>x.slug===slug),id=(f,shiny=false)=>({baseDex:f.baseDex,formId:f.id,shiny});
   const ok=(x,msg)=>{if(!x)throw Error(msg);};
   const fields=['owned','shiny','partner','partnerShiny','pkmsvvBox','pkmsvvMastery','pkmsvvIncubator','pkmsvvDefeatedDex','coins','tickets','bag'];
   const protect=()=>JSON.stringify(fields.map(k=>[k,s[k]]));
   const before=protect(),originalRandom=Math.random;
   Math.random=()=>0.99;
   const clear=()=>{G.EnemyMgr.clear();G.Projectiles.clear();G.Combat.clearFields();G.Hazards.clear();};
   try{
    clear();
    let spot;
    for(let y=-600;y<600&&!spot;y+=48)for(let x=-600;x<600&&!spot;x+=48)
     if(G.World.isFree(x,y,120)&&G.World.isFree(x+24,y,40)&&G.World.propsInCircle(x,y,100).length===0){spot={x,y};break;}
    ok(spot,'No free native encounter fixture');p.x=spot.x;p.y=spot.y;p.aim=0;p.critChance=0;p.invuln=2000;
    p.atkMul=3;
    const spawn=(form,shiny)=>api.spawn(id(form,shiny),p.x+24,p.y);
    const capture=f('rattata-alola'),other=f('meowth-alola'),wrong=f('meowth-galar');
    let wrongRejected=false;try{spawn(wrong,false)}catch(err){wrongRejected=/wrong region/.test(err.message);}
    ok(wrongRejected,'Cross-region capture allowed');
    function fight(e){
     const move=['tackle','vine-whip','shadow-claw'].find(id=>G.Moves.BY_ID[id]?.kind==='melee'&&G.Types.mult(G.Moves.BY_ID[id].type,e.types)>0);
     ok(move,'No nonimmune QA melee');const m=G.Moves.instance(move,1);
     p.moves=[m];p.slots=[[m]];p.active=0;p.target=e;p.aim=0;
     G.EnemyMgr.rebuildGrid();const before=e.hp;let casts=0;
     while(!e.dead&&casts<160){m.t=0;G.Combat.tick(.05,p,G.Game.st.time+casts*.05);casts++;}
     ok(e.dead&&e.hp<=0&&m.dealt>0&&before>0,'Native combat failed '+e.dex+' hp='+e.hp+' casts='+casts);
     return casts;
    }
    const e=spawn(capture,false);
    ok(api.isRegionEnemy(e,6)&&G.EnemyMgr.get(e.id)===e&&!s[own.FIELD],'Spawn granted ownership before defeat');
    // Native periodic guard must leave this exact authorized form unchanged.
    ok(G.PKMSVVQuickRegion.enforceLiveEnemy(e,6)===false&&e.dex===capture.id,'Regional manager remapped actor');
    api.onDeath(e);ok(!s[own.FIELD],'Living actor granted receipt');
    const normalCasts=fight(e);ok(api.status(e)==='settled','Normal capture not committed');
    const saved=JSON.stringify(s);e.die();api.onDeath(e);ok(JSON.stringify(s)===saved,'Duplicate death granted receipt');
    clear();const shiny=spawn(capture,true);const shinyCasts=fight(shiny);
    ok(api.status(shiny)==='settled','Shiny capture not committed');
    clear();const retry=spawn(other,false),commit=G.DB.commit;
    let retryCasts;
    try{G.DB.commit=()=>false;retryCasts=fight(retry);ok(api.status(retry)==='pending'&&own.owned(s[own.FIELD]).length===1,'Failed persistence lost or granted receipt');}
    finally{G.DB.commit=commit;}
    ok(api.retryPending().saved===1&&api.status(retry)==='settled','Retry did not commit');
    ok(api.retryPending().saved===0,'Retry granted duplicate');
    const owned=own.owned(s[own.FIELD]);ok(owned.length===2&&owned.some(x=>x.formId===capture.id&&x.normal&&x.shiny),'Wrong final regional ownership');
    ok(protect()===before,'National progression or currency changed during capture');
    return {region:6,normalCasts,shinyCasts,retryCasts,owned,receipts:s[own.FIELD].entries.length,wrongRejected,liveRejected:true,duplicateRejected:true,rollbackRetry:true,protectedUnchanged:true};
   }finally{clear();Math.random=originalRandom;}
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVRegionalOwnershipQA,null,{timeout:45000});
  const persisted=await page.evaluate(()=>{const a=G.PKMSVVRegionalOwnershipQA;return {owned:a.owned(G.DB.save[a.FIELD]),receipts:G.DB.save[a.FIELD]?.entries.length};});
  assert.deepEqual(persisted.owned,report.owned);assert.equal(persisted.receipts,3);assert.deepEqual(errors,[]);
  report.reload=true;fs.writeFileSync(path.join(out,'regional-encounter-native-report.json'),JSON.stringify(report,null,2));
  console.log('REGIONAL_ENCOUNTER_NATIVE_QA_PASS='+JSON.stringify(report));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
