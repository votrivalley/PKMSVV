'use strict';
// Genuine isolated V4 source-compiled Alpha; never overlays a modified script.
// All actor/target changes are limited to a disposable browser profile.
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const out=path.resolve('dist/v4-audit');fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVDecemberMovesQA&&G.Game.state==='ui',null,{timeout:60000});
  const registry=await page.evaluate(()=>({count:G.Moves.ALL.length,staged:G.PKMSVVDecemberMovesQA.count,dynamax:!!G.PKMSVVDynamaxVisual}));
  assert.deepEqual(registry,{count:365,staged:189,dynamax:true});
  await page.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter7Seen:true});
   s.owned={...s.owned,25:{at:1}};G.Flow.goMenu();if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot enter Explore');
   window.__finishKeep=setInterval(()=>{[...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();if(G.Game.player)G.Game.player.invuln=2000;},100);
  });
  await page.waitForFunction(()=>G.Game.state==='playing',null,{timeout:35000});
  const report=await page.evaluate(()=>{
   clearInterval(window.__finishKeep);
   const p=G.Game.player,api=G.PKMSVVDecemberMovesQA,dt=1/60;
   const timeDesc=Object.getOwnPropertyDescriptor(G.Game.st,'time'),perfDesc=Object.getOwnPropertyDescriptor(performance,'now'),random=Math.random;
   let t=20,ms=performance.now(),roll=.99,spot;
   Object.defineProperty(G.Game.st,'time',{configurable:true,get:()=>t});Object.defineProperty(performance,'now',{configurable:true,value:()=>ms});Math.random=()=>roll;
   try{
    // The native projectile manager discards off-camera shots. Teleporting a
    // QA actor to a random clear cell and calling damped Camera.follow once
    // leaves the first projectile outside the viewport on some world seeds.
    // Use a genuine clear, unobstructed corridor, not a mocked collision API.
    function clearLane(x,y){
     if(!G.World.isFree(x,y,180)||!G.World.isFree(x+38,y,25)||!G.World.isFree(x+100,y,25))return false;
     for(let d=0;d<=180;d+=5){
      if(G.World.isLiquid(x+d,y)||G.World.projectileBlock(x+d,y,13)||
         G.World.propsInCircle(x+d,y,13).some(o=>o.solid))return false;
     }
     return true;
    }
    for(let y=-650;y<650&&!spot;y+=40)for(let x=-650;x<650;x+=40)
     if(clearLane(x,y)){spot={x,y};break;}
    if(!spot)throw Error('Missing clear native combat area');
    // Cells (1,1) and (-1,-1) both fall inside this query.
    G.EnemyMgr.clear();
    const probe={x:60,y:60,r:12,dead:false,id:919191};
    G.EnemyMgr.all().push(probe);G.EnemyMgr.rebuildGrid();
    if(G.EnemyMgr.queryCircle(22,60,56).filter(e=>e===probe).length!==1)throw Error('Duplicate melee target in mirrored cells');
    G.EnemyMgr.clear();
    function reset(id,owner=25){
     t+=10;ms+=10000;roll=.99;G.EnemyMgr.clear();G.Projectiles.clear();G.Combat.clearFields();G.Hazards.clear();G.Pickups.clear();G.PKMSVVFusionPilot?.reset(p);
     const m=G.Moves.instance(id,1);
     Object.assign(p,{mon:G.DEX_BY[owner],dex:owner,moves:[m],slots:[[m]],active:0,statsTaken:{},x:spot.x,y:spot.y,aim:0,moveAngle:0,manualAim:true,invuln:2000,dead:false,hp:p.maxHp,baseAtk:1.3,atkMul:1,cdMul:1,critChance:0,item:null,power:null});
     for(const b of Object.values(p.buffs||{})){b.n=0;b.t=0;b.amount=0;}
     // Match the camera to this disposable teleport before the first cast.
     G.Camera.x=p.x;G.Camera.y=p.y;G.Camera.shake=0;G.Camera._sx=0;G.Camera._sy=0;
     if(!G.Camera.sees(p.x+100,p.y,0))throw Error('QA target is not on camera');
     m.t=0;return m;
    }
    function target(dx,ratio=1,dy=0,dex=19){const def={dex,hp:1000000,spd:0,dmg:1,xp:0,behavior:'chase',pkmsvvExploreBoss:true};const e=new G.Enemy(def,p.x+dx,p.y+dy,{hp:1,spd:1,dmg:1},false);e.pkmsvvExploreBoss=true;G.EnemyMgr.add(e);delete e.pkmsvvExploreBoss;delete e.def.pkmsvvExploreBoss;e.hp=e.maxHp*ratio;G.EnemyMgr.rebuildGrid();p.target=e;G.Camera.follow(p.x,p.y,dt);return e;}
    function cast(){t+=dt;ms+=dt*1000;G.Combat.tick(dt,p,t);}
    function step(){t+=dt;ms+=dt*1000;G.Projectiles.update(dt,p,G.EnemyMgr.all());G.Combat.resolve(dt,p,t);G.Combat.updateFields(dt);G.FX.update(dt);}
    function critical(id,crit){
     const m=reset(id),e=target(38),hp=e.hp;roll=crit?.01:.99;cast();
     for(let i=0;i<90;i++)step();
     return {damage:hp-e.hp,baseCrit:p.critChance};
    }
    function finish(id,ratio){
     const m=reset(id),e=target(id==='brine'?80:38,ratio),hp=e.hp;cast();
     for(let i=0;i<90&&e.hp===hp;i++)step();
     return {ratio,damage:hp-e.hp};
    }
    const crit={normal:critical('slash',false),critical:critical('slash',true)};
    const finishers=['brine','fell-stinger'].map(id=>({id,high:finish(id,.75),half:finish(id,.5),low:finish(id,.25)}));
    const m=reset('overheat'),e=target(38),initial=e.hp;cast();
    const beforeRelease=api.recoveryRemaining(p);let release=null;
    for(let i=0;i<120;i++){step();if(api.recoveryRemaining(p)>0){release={remaining:api.recoveryRemaining(p),damage:initial-e.hp,time:t,burn:e.burn};break;}}
    if(!release)throw Error('Overheat never started recovery');
    const auto=G.Moves.instance('tackle',1),dash=G.Moves.instance('quick-attack',1);
    p.moves=[auto,dash];p.slots=[[auto],[dash]];auto.t=0;dash.t=0;const prior=auto.castAt;
    cast();const blockedAuto=auto.castAt===prior,blockedDash=G.Combat.manualDash(p,0)===false;
    t=release.time+1.01;ms+=1010;auto.t=0;cast();const resumed=auto.castAt!==prior;
    return {crit,finishers,overheat:{beforeRelease,release,blockedAuto,blockedDash,resumed}};
   }finally{Object.defineProperty(G.Game.st,'time',timeDesc);if(perfDesc)Object.defineProperty(performance,'now',perfDesc);else delete performance.now;Math.random=random;}
  });
  fs.writeFileSync(path.join(out,'v4-wave4-finishing.json'),JSON.stringify({registry,report,errors},null,2));
  console.log('V4_WAVE4_FINISHING_REPORT='+JSON.stringify(report));
  assert.ok(report.crit.normal.damage>0&&report.crit.critical.damage>report.crit.normal.damage*1.35);
  assert.equal(report.crit.critical.baseCrit,0);
  for(const {id,high,half,low} of report.finishers){
   assert.ok(high.damage>0&&Math.abs(half.damage-high.damage)<=2,id+' wrong half threshold');
   assert.ok(Math.abs(low.damage-2*high.damage)<=Math.max(3,high.damage*.1),id+' wrong native low HP damage');
  }
  const h=report.overheat;assert.equal(h.beforeRelease,0);assert.ok(h.release.damage>0&&h.release.burn>0);
  assert.ok(Math.abs(h.release.remaining-1)<1e-6);assert.ok(h.blockedAuto&&h.blockedDash&&h.resumed);
  assert.deepEqual(errors,[]);console.log('V4_WAVE4_FINISHING_PASS=4');
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
