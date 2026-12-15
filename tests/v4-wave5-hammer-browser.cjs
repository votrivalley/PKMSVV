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
  assert.deepEqual(registry,{count:363,staged:187,dynamax:true});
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
    const reports=[];
    for(const [id,owner] of [['crush-grip',486],['crabhammer',25],['wood-hammer',25],['focus-punch',25],['high-horsepower',25],['sky-attack',25],['heart-stamp',25],['wicked-blow',892]]){
     const m=reset(id,owner),e=target(38),hp=e.hp,beforeHp=p.hp,delay=m.charge;
     const before=G.Combat.fieldCount;cast();
     const placed=G.Combat.fieldCount-before;
     const immediate=hp-e.hp;let early=0,impact=null;
     for(let i=1;i<=90;i++){
      step();const loss=hp-e.hp;if(i*dt<delay-1e-8)early=Math.max(early,loss);
      if(loss>0&&impact===null)impact={time:i*dt,damage:loss};
     }
     reports.push({id,owner,placed,delay,immediate,early,impact,total:hp-e.hp,hpCost:beforeHp-p.hp});
    }
    function crush(frac){
     const m=reset('crush-grip',486),e=target(38),hp=e.hp;
     p.hp=p.maxHp*frac;cast();p.hp=p.maxHp;
     for(let i=0;i<90;i++)step();
     return hp-e.hp;
    }
    function crit(id,owner,low){
     const m=reset(id,owner),e=target(38),hp=e.hp;roll=low?.01:.99;cast();
     for(let i=0;i<90;i++)step();
     return hp-e.hp;
    }
    function pursuit(frac){
     const m=reset('pursuit'),e=target(38,frac),hp=e.hp;cast();
     if(G.PKMSVVDash.isActive(m)&&!G.Combat.manualDash(p,0))throw Error('Pursuit manual dash failed');
     for(let i=0;i<90&&e.hp===hp;i++)step();
     return hp-e.hp;
    }
    const noTarget=reset('crabhammer');p.manualAim=false;p.target=null;const castAt=noTarget.castAt;cast();
    const refused=noTarget.castAt===castAt;
    return {reports,crush:{full:crush(1),half:crush(.5)},crit:{crabNormal:crit('crabhammer',25,false),crabCritical:crit('crabhammer',25,true),wickedHigh:crit('wicked-blow',892,false),wickedLow:crit('wicked-blow',892,true)},pursuit:{high:pursuit(.75),half:pursuit(.5),low:pursuit(.25)},refused};
   }finally{Object.defineProperty(G.Game.st,'time',timeDesc);if(perfDesc)Object.defineProperty(performance,'now',perfDesc);else delete performance.now;Math.random=random;}
  });
  fs.writeFileSync(path.join(out,'v4-wave5-hammer.json'),JSON.stringify({registry,report,errors},null,2));
  console.log('V4_WAVE5_HAMMER_REPORT='+JSON.stringify(report));
  assert.equal(report.reports.length,8);assert.equal(report.refused,true);
  for(const r of report.reports){
   assert.equal(r.placed,1,r.id);assert.equal(r.immediate,0,r.id);assert.equal(r.early,0,r.id);
   assert.ok(r.impact&&r.impact.time>=r.delay-1e-8&&r.total===r.impact.damage&&r.total>0,r.id+' '+JSON.stringify(r));
  }
  assert.ok(report.reports.find(x=>x.id==='wood-hammer').hpCost>0);
  const h=report.crush;assert.ok(h.full>0&&Math.abs(h.half-.7*h.full)<=Math.max(2,h.full*.05));
  const c=report.crit;assert.ok(c.crabCritical>c.crabNormal*1.35&&c.crabNormal>0);
  assert.ok(c.wickedHigh>0&&Math.abs(c.wickedHigh-c.wickedLow)<=2);
  const f=report.pursuit;assert.ok(f.high>0&&Math.abs(f.half-f.high)<=2&&Math.abs(f.low-2*f.high)<=Math.max(3,f.high*.1),JSON.stringify(f));
  assert.deepEqual(errors,[]);console.log('V4_WAVE5_HAMMER_PASS=8');
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
