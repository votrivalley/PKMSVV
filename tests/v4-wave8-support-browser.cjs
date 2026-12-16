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
    const support=G.PKMSVVV4Support,stage=G.PKMSVV3DSStage4Support;
    const clock=v=>{ms+=(v-t)*1000;t=v;stage.tickPlayer(p,dt);};
    const guard=reset('detect');p.invuln=0;p.hp=p.maxHp;cast();const started=t,initial=p.hp;
    const active=support.guarding(p);p.hurt(10,null,false,'physical');const normalLoss=initial-p.hp;
    p.invuln=0;p.hurt(10,null,true,'physical');const pureLoss=initial-p.hp;
    clock(started+guard.dur+.01);p.invuln=0;const postHp=p.hp;p.hurt(10,null,false,'physical');
    const detect={active,normalLoss,pureLoss,expired:!support.guarding(p),afterLoss:postHp-p.hp,minCd:guard.t};
    const rest=[];
    for(const id of ['shore-up','roost']){
     const m=reset(id);p.maxHp=1000;p.hp=300;const before=p.hp;cast();const began=t,healed=p.hp-before;
     const resting=stage.isResting(p),hit=G.Moves.instance('tackle',1),dash=G.Moves.instance('quick-attack',1);
     const e=target(38);p.moves.push(hit,dash);p.slots.push([hit],[dash]);p.active=1;
     hit.t=0;dash.t=0;const prior=hit.castAt;cast();const blockedAuto=hit.castAt===prior,blockedDash=G.Combat.manualDash(p,0)===false;
     clock(began+m.dur+.01);hit.t=0;cast();
     rest.push({id,healed,resting,blockedAuto,blockedDash,expired:!stage.isResting(p),resumed:hit.castAt!==prior});
    }
    const sy=reset('synthesis');p.maxHp=1000;p.hp=100;cast();const sStart=t;
    clock(sStart+.99);const early=p.hp;clock(sStart+1);const first=p.hp;clock(sStart+3);const final=p.hp;
    clock(sStart+4);const after=p.hp;
    const synthesis={early,first,final,after,expired:support.stacks(p,sy.id)===0};
    const j=reset('jungle-healing',893);p.maxHp=1000;p.hp=100;
    const init=t;for(let i=0;i<4;i++){clock(init+i);j.t=0;cast();}
    const stacks=support.stacks(p,j.id);const capped=!support.canCast(p,j);
    for(let i=4;i<=12;i++)clock(init+i);
    const jungle={stacks,capped,healed:p.hp-100,expired:support.stacks(p,j.id)===0};
    const wrong=reset('jungle-healing',25);p.hp=100;p.maxHp=1000;const beforeWrong=wrong.castAt;cast();
    const refused=wrong.castAt===beforeWrong&&!support.canCast(p,wrong);
    return {detect,rest,synthesis,jungle,refused};
   }finally{Object.defineProperty(G.Game.st,'time',timeDesc);if(perfDesc)Object.defineProperty(performance,'now',perfDesc);else delete performance.now;Math.random=random;}
  });
  fs.writeFileSync(path.join(out,'v4-wave8-support.json'),JSON.stringify({registry,report,errors},null,2));
  console.log('V4_WAVE8_SUPPORT_REPORT='+JSON.stringify(report));
  const d=report.detect;assert.ok(d.active&&d.normalLoss===0&&d.pureLoss>0&&d.expired&&d.afterLoss>0&&d.minCd>=3,JSON.stringify(d));
  for(const r of report.rest){
   assert.ok(Math.abs(r.healed-(r.id==='shore-up'?250:220))<1e-7,r.id+' wrong healing');
   assert.ok(r.resting&&r.blockedAuto&&r.blockedDash&&r.expired&&r.resumed,r.id+' '+JSON.stringify(r));
  }
  assert.deepEqual(report.synthesis,{early:100,first:105,final:115,after:115,expired:true});
  const j=report.jungle;assert.ok(j.stacks===4&&j.capped&&Math.abs(j.healed-70.4)<1e-7&&j.expired,JSON.stringify(j));
  assert.equal(report.refused,true);assert.deepEqual(errors,[]);console.log('V4_WAVE8_SUPPORT_PASS=5');
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
