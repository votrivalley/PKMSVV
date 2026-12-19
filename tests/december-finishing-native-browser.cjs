'use strict';
// Genuine source-compiled Build54 test; never overlays a modified B53 script.
// All actor/target changes are limited to a disposable browser profile.
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const out=path.resolve('dist/december-integrated-qa');fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVDecemberMovesQA&&G.Game.state==='ui',null,{timeout:60000});
  const registry=await page.evaluate(()=>({count:G.Moves.ALL.length,staged:G.PKMSVVDecemberMovesQA.count,dynamax:!!G.PKMSVVDynamaxVisual}));
  assert.deepEqual(registry,process.env.PKMSVV_V4_RELEASE==='1'?{count:365,staged:189,dynamax:true}:{count:281,staged:105,dynamax:true});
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
    const wakes=[];
    for(const [id,owner] of [['aqua-tail',25],['kowtow-cleave',983],['shadow-claw',25]]){
     const m=reset(id,owner),e=target(100,1,0,id==='shadow-claw'?25:19),start=e.hp;cast();
     const shots=G.Projectiles.all().filter(q=>q.pkmsvvDecemberWake&&q.src===m&&q.owner===p);
     const q=shots[0],expected=m.dmg*p.atkFor(m)*m.def.wake;
     if(shots.length!==1||!q||Math.abs(q.dmg-expected)>1e-7)throw Error('Wrong native wake '+id+' '+shots.length);
     const afterMelee=e.hp,launch={x:q.x,y:q.y,vx:q.vx,vy:q.vy,aim:p.aim,targetX:e.x,targetY:e.y,cameraX:G.Camera.x,cameraY:G.Camera.y};
     let exit=null;
     for(let i=0;i<45;i++){
      const was=G.Projectiles.all().includes(q);step();
      if(was&&!G.Projectiles.all().includes(q))exit={frame:i+1,x:q.x,y:q.y,age:q.t,visible:G.Camera.sees(q.x,q.y,260),blocked:!!G.World.projectileBlock(q.x,q.y,q.r)};
     }
     wakes.push({id,count:shots.length,damage:start-e.hp,wakeDamage:afterMelee-e.hp,hit:q.hits?.has(e.id)===true,launch,exit,life:q.life,speed:Math.hypot(q.vx,q.vy),r:q.r,factor:m.def.wake});
    }
    // Actual direct native hit: fixed low roll vs high roll, zero base crit.
    // Rattata is immune to Ghost; use a genuine neutral target instead.
    function claw(crit){
     const m=reset('shadow-claw'),def={dex:25,hp:1000000,spd:0,dmg:1,xp:0,behavior:'chase',pkmsvvExploreBoss:true};
     const e=new G.Enemy(def,p.x+38,p.y,{hp:1,spd:1,dmg:1},false);
     e.pkmsvvExploreBoss=true;G.EnemyMgr.add(e);delete e.pkmsvvExploreBoss;delete e.def.pkmsvvExploreBoss;
     p.target=e;G.EnemyMgr.rebuildGrid();G.Camera.follow(p.x,p.y,dt);const start=e.hp;roll=crit?.01:.99;cast();
     return {damage:start-e.hp,critChance:p.critChance};
    }
    // Only one original target is needed. Measure the first projectile hit
    // before any further projectiles can move the target across the threshold.
    function ruin(ratio){
     const m=reset('ruination',1001),e=target(80,ratio),start=e.hp;cast();
     const shots=G.Projectiles.all().filter(q=>q.owner===p&&q.src===m);
     // The real cast emits 3 shots. Isolate the middle projectile for a
     // single collision at exactly half HP, not a second hit below half.
     if(shots.length!==3)throw Error('Wrong Ruination projectile count '+shots.length);
     for(const q of shots)if(q!==shots[1])G.Projectiles.remove(q);
     for(let i=0;i<90&&e.hp===start;i++)step();
     return {ratio,damage:start-e.hp,count:shots.length};
    }
    const high=ruin(.75),half=ruin(.5),low=ruin(.25);
    // A native charge must release before starting recovery. Confirm no
    // new automatic or manual attack while tired, and resume on expiry.
    const hydro=reset('hydro-cannon'),e=target(38),initial=e.hp;cast();
    const beforeRelease=api.recoveryRemaining(p);let release=null;
    for(let i=0;i<120;i++){step();if(api.recoveryRemaining(p)>0){release={remaining:api.recoveryRemaining(p),damage:initial-e.hp,time:t};break;}}
    if(!release)throw Error('Hydro Cannon never started recovery');
    const auto=G.Moves.instance('tackle',1),dash=G.Moves.instance('quick-attack',1);p.moves=[auto,dash];p.slots=[[auto],[dash]];auto.t=0;dash.t=0;const initialCast=auto.castAt;
    cast();const blockedAuto=auto.castAt===initialCast,blockedDash=G.Combat.manualDash(p,0)===false;
    t=release.time+1.21;ms+=1210;auto.t=0;cast();const resumed=auto.castAt!==initialCast;
    return {wakes,claw:{normal:claw(false),critical:claw(true)},ruination:{high,half,low},hydro:{beforeRelease,release,blockedAuto,blockedDash,resumed}};
   }finally{Object.defineProperty(G.Game.st,'time',timeDesc);if(perfDesc)Object.defineProperty(performance,'now',perfDesc);else delete performance.now;Math.random=random;}
  });
  fs.writeFileSync(path.join(out,'finishing-native.json'),JSON.stringify({registry,report,errors},null,2));
  console.log('DECEMBER_FINISHING_NATIVE_REPORT='+JSON.stringify(report));
  // All three wakes must hit their correctly typed native enemy fixtures.
  for(const w of report.wakes){assert.equal(w.count,1);assert.ok(w.damage>0&&w.wakeDamage>0&&w.hit,JSON.stringify(w));assert.ok(w.speed>=300);}
  assert.ok(report.claw.normal.damage>0);assert.ok(report.claw.critical.damage>report.claw.normal.damage*1.35);assert.equal(report.claw.critical.critChance,0);
  const {high,half,low}=report.ruination;assert.ok(high.damage>0);assert.ok(Math.abs(half.damage-high.damage)<=2);assert.ok(Math.abs(low.damage-2*high.damage)<=Math.max(3,high.damage*.1));
  const h=report.hydro;assert.equal(h.beforeRelease,0);assert.ok(h.release.damage>0);assert.ok(Math.abs(h.release.remaining-1.2)<1e-6);assert.ok(h.blockedAuto&&h.blockedDash&&h.resumed);
  assert.deepEqual(errors,[]);console.log('DECEMBER_FINISHING_NATIVE_PASS=5');
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
