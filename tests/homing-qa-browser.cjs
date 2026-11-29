'use strict';
// Native projectile.update steering + native swept-collision hit resolution.
// Compare the same actual move in the pilot vs unmodified legacy path,
// with controlled moving/stationary targets. Not a physical touch test.
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const out=path.resolve('dist/big-update-progression-qa');fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVHomingQA,null,{timeout:40000});
  await page.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{partner:150,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter7Seen:true});
   s.owned={...s.owned,150:{at:1}};G.Flow.goMenu();if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot enter Explore');
   window.__homingKeep=setInterval(()=>{[...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();if(G.Game.player)G.Game.player.invuln=2000;},100);
  });
  await page.waitForFunction(()=>G.Game.state==='playing',null,{timeout:28000});
  const report=await page.evaluate(()=>{
   clearInterval(window.__homingKeep);
   const api=G.PKMSVVHomingQA,p=G.Game.player,oldRandom=Math.random,oldAPI=G.PKMSVVHomingQA;
   let seed=48961;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   function clear(){G.EnemyMgr.clear();G.Projectiles.clear();G.Hazards.clear();G.Combat.clearFields();G.Pickups.clear();G.PKMSVVFusionPilot?.reset(p);}
   function reset(policy){clear();G.PKMSVVHomingQA=policy==='pilot'?oldAPI:undefined;seed=48961;}
   let spot;
   // Choose actual walkable space; walls remain active in hit samples.
   for(let y=-480;y<=480&&!spot;y+=40)for(let x=-480;x<=480;x+=40)
    if(G.World.isFree(x,y,120)&&G.World.isFree(x+90,y,20)&&!G.World.isLiquid(x,y)&&!G.World.isLiquid(x+90,y)){spot={x,y};break;}
   if(!spot)throw Error('No legal Homing QA spot');
   const dt=1/30;
   function target(x,y){
    const def={dex:19,hp:1000000,spd:0,dmg:1,xp:0,behavior:'chase',pkmsvvExploreBoss:true};
    const e=new G.Enemy(def,x,y,{hp:1,spd:1,dmg:1},false);
    e.pkmsvvExploreBoss=true;G.EnemyMgr.add(e);delete e.pkmsvvExploreBoss;delete e.def.pkmsvvExploreBoss;
    if(e.dex!==19||e.mon?.dex!==19)throw Error('Homing QA target identity changed');
    return e;
   }
   function direction(q){return Math.atan2(q.vy,q.vx);}
   function angle(a){return Math.atan2(Math.sin(a),Math.cos(a));}
   function steering(id,policy,behind){
    reset(policy);p.x=spot.x;p.y=spot.y;G.Camera.follow(p.x,p.y,dt);
    const m=G.Moves.instance(id,1),e=target(p.x+(behind?-65:70),p.y+(behind?5:65));
    const q=G.Projectiles.spawn({src:m,owner:p,x:p.x,y:p.y,vx:m.speed,vy:0,homing:m.homing,life:2,dmg:m.dmg,r:m.size,hits:new Set(),friendly:true});
    let maxTurn=0,maxAngle=0,steps=0;
    for(let n=0;n<30&&G.Projectiles.all().includes(q);n++){
     const prior=direction(q);G.Projectiles.update(dt,p,[e]);const now=direction(q);
     maxTurn=Math.max(maxTurn,Math.abs(angle(now-prior)));maxAngle=Math.max(maxAngle,Math.abs(angle(now)));steps++;
    }
    return {id,policy,behind,maxTurn,maxAngle,steps,vx:q.vx,vy:q.vy,track:api.info(q)};
   }
   function hits(id,policy,moving){
    reset(policy);p.x=spot.x;p.y=spot.y;p.baseAtk=1.3;p.atkMul=1;p.cdMul=1;p.critChance=0;p.invuln=2000;p.hp=p.maxHp;p.item=null;p.power=null;p.dead=false;p.manualAim=false;
    for(const b of Object.values(p.buffs||{})){b.n=0;b.t=0;b.amount=0;}
    const m=G.Moves.instance(id,G.Moves.BY_ID[id].maxLvl);
    p.moves=[m];p.slots=[[m]];p.active=0;
    const e=target(p.x+75,p.y),start=e.hp;
    let tracked=0,castCount=0;
    for(let n=0;n<180;n++){
     e.x=spot.x+75;e.y=spot.y+(moving?Math.sin(n*dt*2)*36:0);
     p.target=e;p.aim=Math.atan2(e.y-p.y,e.x-p.x);
     G.Camera.follow(p.x,p.y,dt);G.EnemyMgr.rebuildGrid();
     const old=m.castAt;G.Combat.tick(dt,p,n*dt);
     if(m.castAt!==old)castCount++;
     G.Projectiles.update(dt,p,G.EnemyMgr.all());
     tracked=Math.max(tracked,G.Projectiles.all().filter(q=>api.info(q)).length);
     G.Combat.resolve(dt,p,n*dt);G.Combat.updateFields(dt);G.FX.update(dt);
    }
    return {id,policy,moving,targetDex:e.dex,targetHp:start,damage:start-e.hp,dps:(start-e.hp)/6,tracked,castCount};
   }
   try{
    const steeringCases=[],hitCases=[];
    for(const id of Object.keys(api.RATES)){
     for(const policy of ['legacy','pilot'])for(const behind of [true,false])steeringCases.push(steering(id,policy,behind));
     for(const policy of ['legacy','pilot'])for(const moving of [false,true])hitCases.push(hits(id,policy,moving));
    }
    const unaffected=['moonblast','air-slash'].map(id=>({legacy:steering(id,'legacy',true),pilot:steering(id,'pilot',true)}));
    return {rates:api.RATES,steering:steeringCases,hits:hitCases,unaffected};
   }finally{G.PKMSVVHomingQA=oldAPI;Math.random=oldRandom;clear();}
  });
  fs.writeFileSync(path.join(out,'psychic-homing-matrix.json'),JSON.stringify(report,null,2));
  for(const row of report.steering.filter(r=>r.policy==='pilot')){
   assert.ok(row.steps>0&&row.track,'Native tracking hook not reached '+row.id);
   assert.ok(row.maxTurn<=report.rates[row.id]*Math.PI/180/30+1e-7,'Turn cap '+row.id);
   assert.ok(row.maxAngle<=100*Math.PI/180+1e-7,'Launch angle '+row.id);
   if(row.behind)assert.ok(row.maxAngle<1e-8,'Rear target unexpectedly acquired '+row.id);
  }
  assert.ok(report.steering.some(r=>r.policy==='legacy'&&r.behind&&r.maxAngle>1));
  for(const r of report.hits.filter(x=>x.policy==='pilot')){
   const old=report.hits.find(x=>x.id===r.id&&x.moving===r.moving&&x.policy==='legacy');
   assert.deepEqual([r.targetDex,r.targetHp],[old.targetDex,old.targetHp]);
   assert.ok(r.tracked>0&&r.damage>0&&old.damage>0,'Lost useful automatic targeting '+JSON.stringify({r,old}));
   // A controlled smoke bound, not a final balance target. Require useful
   // hits at short range rather than making auto-aim unplayable.
   assert.ok(r.damage>=old.damage*.30,'Excessive short-range tracking loss '+JSON.stringify({r,old}));
  }
  for(const r of report.unaffected){assert.equal(r.pilot.track,null);assert.equal(r.pilot.maxAngle,r.legacy.maxAngle);assert.equal(r.pilot.maxTurn,r.legacy.maxTurn);}
  assert.deepEqual(errors,[]);
  console.log('NATIVE_PSYCHIC_HOMING_PASS='+JSON.stringify(report));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
