'use strict';
// Native hit pipeline, controlled stationary targets and fixed-step samples.
// Progression snapshots are NOT full 15/30-minute games or live boss wins.
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const out=path.resolve('dist/big-update-progression-qa');fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser,page;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  page=await browser.newPage({viewport:{width:1280,height:800}});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
  page.on('console',m=>{if(m.text().startsWith('SIGNATURE_OWNER_COVERAGE='))console.log(m.text());});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVSignaturePlusQA,null,{timeout:40000});
  await page.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{partner:150,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter7Seen:true});
   s.owned={...s.owned,150:{at:1}};G.Flow.goMenu();if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot enter Explore');
   window.__signatureKeep=setInterval(()=>{[...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();if(G.Game.player)G.Game.player.invuln=2000;},100);
  });
  await page.waitForFunction(()=>G.Game.state==='playing',null,{timeout:28000});
  const report=await page.evaluate(()=>{
   clearInterval(window.__signatureKeep);
   const p=G.Game.player,api=G.PKMSVVSignaturePlusQA,oldRandom=Math.random;
   if(!api.validation?.ok)throw Error('Signature+ actual registry validation '+JSON.stringify(api.validation));
   let seed=12345;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   // Real manual skill queue has a monotonic 650ms anti-chain lock. Feed
   // that clock the same fixed-step time as Combat.tick, not wall time.
   const perfOwn=Object.getOwnPropertyDescriptor(performance,'now');
   let simMs=performance.now();
   Object.defineProperty(performance,'now',{configurable:true,value:()=>simMs});
   function setOwner(dex){const mon=G.DEX_BY[dex];if(!mon)throw Error('Missing real national Dex '+dex);p.mon=mon;p.dex=dex;}
   function setMove(id,level){const m=G.Moves.instance(id,level);p.moves=[m];p.slots=[[m]];p.active=0;p.statsTaken={atk:1};return m;}
   let nativeCardEvents=0;
   function pick(m){
    const cards=G.LevelUp.offer(p,3),card=cards.find(c=>c.type==='evo'&&c.key==='evo:'+m.id);
    if(!card)throw Error('Real gold evolution card missing '+m.id+' '+JSON.stringify(cards.map(c=>c.key)));
    const before=Number(G.DB.save.stats?.evolutions)||0;
    card.apply(p);if(!m.evolved||!m.pkmsvvSignaturePlus)throw Error('Real card did not evolve '+m.id);
    if(Number(G.DB.save.stats?.evolutions)!==before+1)throw Error('Native evolution achievement not counted exactly once '+m.id);
    nativeCardEvents++;
    // Real stale gold card must not duplicate any rewards or progression.
    const settled=JSON.stringify(G.DB.save),damage=m.dmg;card.apply(p);
    if(JSON.stringify(G.DB.save)!==settled||m.dmg!==damage)throw Error('Replayed evolution card minted progression '+m.id);
   }
   try{
    const originalSave=JSON.stringify(G.DB.save),originalProfile=JSON.parse(originalSave),catalog=[];
    for(const [id,owners] of Object.entries(api.OWNERS)){
     const d=G.Moves.BY_ID[id],base=G.Moves.instance(id,d.maxLvl),projected=api.project(base);
     if(!projected)throw Error('Missing exact catalog projection '+id);
     const row={id,owners,kind:d.kind,level:base.lvl,before:base.dmg,projected:projected.dmg,factor:projected.dmg/base.dmg,ownerChecks:[]};
     for(const dex of owners){
      // A registered skill does not prove the owner is playable. Never
      // manufacture a species or use Pikachu as its fake owner.
      if(!G.DEX_BY[dex]||!G.SPRITE_META?.[dex]?.a?.Idle||!G.SPRITE_META?.[dex]?.a?.Walk){
       row.ownerChecks.push({dex,status:'blocked-roster',reason:!G.DEX_BY[dex]?'missing-dex':'missing-idle-or-walk'});continue;
      }
      setOwner(dex);
      const m=setMove(id,d.maxLvl),before=m.dmg,cd=m.cd,count=m.count;
      p.statsTaken={};const waiting=G.Moves.evoInfo(m,p.statsTaken);
      if(waiting?.ready!==false||G.Moves.evolve(m))throw Error('Missing attack-card gate '+id+' '+dex);
      p.statsTaken={atk:1};pick(m);
      if(G.Moves.evolve(m)||G.Moves.evoInfo(m,p.statsTaken)!==null||m.id!==id||m.cd!==cd||m.count!==count)throw Error('Duplicate or altered geometry '+id+' '+dex);
      if(Math.abs(m.dmg/before-api.FACTOR)>1e-9)throw Error('Unexpected live evolution factor '+id);
      row.ownerChecks.push({dex,status:'native-card-pass',before,after:m.dmg,factor:m.dmg/before});
     }
     catalog.push(row);
    }
    const blockedOwners=catalog.flatMap(m=>m.ownerChecks.filter(c=>c.status==='blocked-roster').map(c=>({id:m.id,...c})));
    const nativeOwners=catalog.flatMap(m=>m.ownerChecks.filter(c=>c.status==='native-card-pass').map(c=>({id:m.id,...c})));
    const coverage={catalog:catalog.length,owners:nativeOwners.length+blockedOwners.length,nativeOwners:nativeOwners.length,nativeMoves:catalog.filter(m=>m.ownerChecks.some(c=>c.status==='native-card-pass')).length,blockedOwners};
    console.log('SIGNATURE_OWNER_COVERAGE='+JSON.stringify(coverage));
    const arenaCheck=()=>{
     setOwner(150);const m=setMove('psystrike',G.Moves.BY_ID.psystrike.maxLvl);
     p.baseAtk=1.3;p.atkMul=1;p.cdMul=1;
     const before=G.PKMSVVCombatTacticsQA.arenaProfile(p);pick(m);
     const after=G.PKMSVVCombatTacticsQA.arenaProfile(p);setOwner(25);
     const wrong=G.PKMSVVCombatTacticsQA.arenaProfile(p);
     return {before:before.duelPressure,after:after.duelPressure,wrong:wrong.duelPressure,signature:after.moves[0].signaturePlus};
    };
    const arena=arenaCheck();
    const cases=[{id:'psystrike',owner:150,ordinary:'psychic'},{id:'aeroblast',owner:249,ordinary:'psybeam'},{id:'roar-of-time',owner:483,ordinary:'solar-beam'},{id:'sacred-fire',owner:250,ordinary:'rock-slide'},{id:'judgment',owner:493,ordinary:'rock-slide'},{id:'precipice-blades',owner:383,ordinary:'magnitude'},{id:'shadow-force',owner:487,ordinary:'shadow-ball',targetDex:25}];
    const phases=[{id:'early',level:1,picks:0,haste:0,seconds:0},{id:'mid',level:'max',picks:10,haste:3,seconds:900},{id:'late',level:'max',picks:30,haste:8,seconds:1800}];
    let spot;
    for(let y=-650;y<650&&!spot;y+=48)for(let x=-650;x<650;x+=48)
     if(G.World.isFree(x,y,120)&&G.World.isFree(x+65,y,25)&&!G.World.isLiquid(x,y)&&!G.World.isLiquid(x+65,y)){spot={x,y};break;}
    if(!spot)throw Error('No open signature QA spot');
    function sample(c,phase,variant){
     seed=34891;simMs+=1000;
     G.EnemyMgr.clear();G.Projectiles.clear();G.Combat.clearFields();G.Hazards.clear();G.Pickups.clear();G.PKMSVVFusionPilot?.reset(p);
     setOwner(c.owner);
     const id=variant==='ordinary-evolved'?c.ordinary:c.id,d=G.Moves.BY_ID[id],level=phase.level==='max'?d.maxLvl:1,m=setMove(id,level);
     if(variant==='plus')pick(m);
     if(variant==='ordinary-evolved'){
      const ev=G.Moves.evoInfo(m,{atk:1,spd:1,cd:1,hp:1,rgn:1,mag:1,def:1});
      if(!ev?.ready||!G.Moves.evolve(m))return {id,variant,skipped:'ordinary comparator has no evolution'};
     }
     p.x=spot.x;p.y=spot.y;p.aim=0;p.moveAngle=0;p.manualAim=false;p.invuln=2000;p.dead=false;p.hp=p.maxHp;
     p.baseAtk=1.3;p.atkMul=G.PKMSVVCombatBalanceQA.powerFactor(phase.picks);p.cdMul=.92**phase.haste;p.critChance=0;
     for(const b of Object.values(p.buffs||{})){b.n=0;b.t=0;b.amount=0;}
     p.item=null;p.power=null;
     // Native Explore's constructor AND add wrapper intentionally replace
     // regional wildlife. Use the existing authored-boss identity exemption
     // only at construction/insertion of this disposable QA target. Remove
     // it immediately; no runtime update, spawn override or fake species.
     const targetDex=c.targetDex||19,def={dex:targetDex,hp:100000000,spd:0,dmg:1,xp:0,behavior:'chase',pkmsvvExploreBoss:true};
     const target=new G.Enemy(def,p.x+65,p.y,{hp:1,spd:1,dmg:1},phase.id!=='early');
     target.pkmsvvExploreBoss=true;G.EnemyMgr.add(target);
     delete target.pkmsvvExploreBoss;delete target.def.pkmsvvExploreBoss;
     if(target.dex!==targetDex||target.mon?.dex!==targetDex)throw Error('QA target changed '+id+' '+JSON.stringify({wanted:targetDex,dex:target.dex,mon:target.mon?.dex}));
     const start=target.hp,dt=1/30,seconds=8,manual=G.PKMSVVDash.isActive(m);let casts=0;
     G.EnemyMgr.rebuildGrid();p.target=target;G.Camera.follow(p.x,p.y,dt);
     for(let n=0;n<seconds/dt;n++){
      simMs+=dt*1000;
      p.target=target;p.aim=Math.atan2(target.y-p.y,target.x-p.x);
      const now=phase.seconds+(n+1)*dt,oldCast=m.castAt;
      G.Combat.tick(dt,p,now);
      if(manual&&G.Combat.manualDash(p,p.aim))casts++;
      else if(!manual&&m.castAt!==oldCast)casts++;
      G.Projectiles.update(dt,p,G.EnemyMgr.all());G.Combat.resolve(dt,p,now);G.Combat.updateFields(dt);G.FX.update(dt);
     }
     const damage=start-target.hp;
     return {id,variant,level,damage,dps:damage/seconds,seconds,moveDamage:m.dmg,cd:m.cd,atkMul:p.atkMul,cdMul:p.cdMul,targetHp:start,targetDex:target.dex,targetBoss:!!target.boss,cat:m.cat,manual,casts};
    }
    const results=[];
    for(const c of cases)for(const phase of phases){
     const baseline=sample(c,phase,'baseline'),plus=phase.level==='max'?sample(c,phase,'plus'):null,ordinary=phase.level==='max'?sample(c,phase,'ordinary-evolved'):null;
     results.push({id:c.id,owner:c.owner,phase:phase.id,baseline,plus,ordinary,ratio:plus&&baseline.damage>0?plus.damage/baseline.damage:null});
    }
    G.EnemyMgr.clear();G.Projectiles.clear();G.Combat.clearFields();
    // No direct save transaction is made by the new progression policy.
    const now=G.DB.save;
    const changedSaveKeys=[...new Set([...Object.keys(originalProfile),...Object.keys(now)])].filter(k=>JSON.stringify(originalProfile[k])!==JSON.stringify(now[k]));
    // Real native LevelUp intentionally emits Progress.event('evolve').
    // Count only genuine newly achieved definitions, not arbitrary ticket
    // changes. Test fixture receives the native rewards and never bypasses
    // Progress; replay of the same card is checked above.
    const achieved=G.AchDefs.LIST.filter(a=>now.ach?.[a.id]&&!originalProfile.ach?.[a.id]);
    const freshIds=Object.keys(now.ach||{}).filter(id=>!originalProfile.ach?.[id]);
    if(freshIds.length!==achieved.length||achieved.some(a=>a.value(now)<a.goal))throw Error('Unexpected native achievement');
    if(Object.keys(originalProfile.ach||{}).some(id=>now.ach?.[id]!==originalProfile.ach[id]))throw Error('Existing achievement changed');
    const expected={coins:0,t1:0,t10:0};
    for(const a of achieved)for(const k of Object.keys(expected))expected[k]+=Number(a.reward?.[k])||0;
    const actual={coins:(Number(now.coins)||0)-(Number(originalProfile.coins)||0),t1:(Number(now.tickets?.t1)||0)-(Number(originalProfile.tickets?.t1)||0),t10:(Number(now.tickets?.t10)||0)-(Number(originalProfile.tickets?.t10)||0)};
    const rewardCheck={nativeCardEvents,achievements:achieved.map(a=>({id:a.id,reward:a.reward})),expected,actual,evolutions:(Number(now.stats?.evolutions)||0)-(Number(originalProfile.stats?.evolutions)||0)};
    return {catalog,coverage,arena,results,saveUnchanged:JSON.stringify(now)===originalSave,changedSaveKeys,rewardCheck,
     protectedSaveChanges:changedSaveKeys.filter(k=>/^(shinyTickets|owned|shiny|partner|partnerShiny|megaStones|megaForms|megaStoryCleared|arenaPoints|arenaGacha|pkmsvvPowerItems|pkmsvvPowerLoadout|pkmsvvPowerTypes|pkmsvvEggs|eggs|mastery|pkmsvvMastery|pkmsvvTaughtMoves)$/.test(k))};
   }finally{Math.random=oldRandom;if(perfOwn)Object.defineProperty(performance,'now',perfOwn);else delete performance.now;}
  });
  fs.writeFileSync(path.join(out,'signature-plus-dps.json'),JSON.stringify(report,null,2));
  console.log('SIGNATURE_SAVE_DIFF='+JSON.stringify({keys:report.changedSaveKeys,protected:report.protectedSaveChanges,rewards:report.rewardCheck}));
  assert.deepEqual(report.rewardCheck.actual,report.rewardCheck.expected,'Currency delta must equal exactly native newly unlocked achievement rewards');
  assert.equal(report.rewardCheck.evolutions,report.rewardCheck.nativeCardEvents);
  assert.deepEqual(report.protectedSaveChanges,[],'Signature QA changed protected save fields');
  assert.equal(report.catalog.length,26);for(const m of report.catalog)assert.ok(Math.abs(m.factor-1.7)<1e-9);
  assert.equal(report.coverage.owners,27);
  if(process.env.PKMSVV_ROSTER_59_QA==='1'){
   assert.equal(report.coverage.nativeMoves,26,'All signature move owners must exist in full national roster QA');
   assert.equal(report.coverage.nativeOwners,27);assert.deepEqual(report.coverage.blockedOwners,[]);
  }
  assert.ok(report.coverage.nativeMoves>=21,'Playable owner/card regression: '+JSON.stringify(report.coverage));
  for(const c of report.coverage.blockedOwners)assert.ok(['missing-dex','missing-idle-or-walk'].includes(c.reason));
  // Report roster gaps explicitly rather than label projected-only cards as
  // live verified. Completion of all 26 playable signatures is a separate gate.
  console.log('SIGNATURE_OWNER_COVERAGE='+JSON.stringify(report.coverage));
  assert.ok(report.arena.after>report.arena.before&&report.arena.wrong===0&&report.arena.signature);
  assert.equal(report.results.length,21);
  // Print measured diagnostics even if a later assertion fails.
  console.log('SIGNATURE_FIXED_TARGET_DPS='+JSON.stringify(report.results.map(r=>({id:r.id,phase:r.phase,baseline:r.baseline,plus:r.plus,ordinary:r.ordinary,ratio:r.ratio}))));
  for(const r of report.results){
   const samples=[r.baseline,r.plus,r.ordinary].filter(x=>x&&!x.skipped);
   for(const x of samples)assert.ok(x.casts>0,'No native casts '+x.id+' '+r.phase);
   for(const x of samples)assert.deepEqual([x.targetDex,x.targetHp,x.targetBoss],[r.baseline.targetDex,r.baseline.targetHp,r.baseline.targetBoss],'Different comparison target '+r.id);
  }
  assert.ok(report.results.filter(r=>r.id==='shadow-force').every(r=>r.baseline.manual&&(!r.plus||r.plus.manual)));
  assert.ok(report.results.filter(r=>r.id==='shadow-force').every(r=>r.baseline.cat==='physical'&&r.baseline.targetDex===25));
  for(const r of report.results){
   assert.ok(Number.isFinite(r.baseline.damage)&&r.baseline.damage>0,'no real baseline hit '+r.id+' '+r.phase);
   if(r.plus){assert.ok(Number.isFinite(r.plus.damage)&&r.plus.damage>r.baseline.damage,'no actual improved hit '+r.id+' '+r.phase);}
  }
  assert.deepEqual(errors,[]);
  console.log('NATIVE_SIGNATURE_PLUS_PASS='+JSON.stringify({catalog:report.catalog.length,coverage:report.coverage,arena:report.arena,saveUnchanged:report.saveUnchanged,results:report.results.map(r=>({id:r.id,phase:r.phase,baselineDps:r.baseline.dps,plusDps:r.plus?.dps,ordinaryDps:r.ordinary?.dps,ratio:r.ratio}))}));
 }catch(e){console.error('SIGNATURE_PLUS_NATIVE_FAILURE='+String(e));throw e;}
 finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
