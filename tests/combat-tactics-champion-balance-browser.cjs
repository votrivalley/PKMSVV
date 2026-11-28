'use strict';
// Champion round-isolation matrix. Earlier rounds are explicitly skipped in
// each fresh test-only browser session; the measured round uses native combat
// at 30 Hz. No forced damage/death during measured rounds. One extra final
// barrier fixture separately injects an overkill hit (not a balance result).
// Game.st.time is static in this loop; now is supplied to combat APIs.
// This is not a four-round human playthrough or device performance test.
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const builds=[
 {id:'balanced',moves:['tackle','thunder-shock','ice-beam','rapid-spin'],level:3,hp:340,atk:1.8,cd:.85,spd:1.05,def:.10,regen:1,radius:105},
 {id:'eight-max',moves:['surf','thunder-shock','whirlpool','flame-wheel','ice-beam','rock-slide','bug-buzz','rapid-spin'],level:5,hp:500,atk:3,cd:.65,spd:1.15,def:.15,regen:2,radius:105}
];
(async()=>{
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0}),out=path.resolve('dist/big-update-progression-qa');fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
 const report=[];
 try{
  const cases=builds.flatMap(build=>[0,1,2,3].map(round=>({build,round,policy:'tactical'})));
  cases.push({build:builds[1],round:3,policy:'barrier-only'});
  for(const {build,round,policy} of cases){
   const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   try{
    await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
    await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVCombatTacticsQA&&!!G.PKMSVVChampionArena,null,{timeout:40000});
    await page.evaluate(()=>{
     const s=G.DB.save;Object.assign(s,{partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter6Seen:true,pkmsvvChapter7Seen:true,pkmsvvChapter8IntroSeen:true});
     s.owned={...s.owned,25:{at:1}};s.arenas={...s.arenas,pkmChampion:{seals:{Kanto:true}}};
     G.Flow.goMenu();
     const original=Math.random;let seed=987654321;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
     try{if(!G.PKMSVVChampionArena.start())throw Error('Champion start rejected');}finally{Math.random=original;}
     window.__balanceKeep=setInterval(()=>{
      [...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();
      if(G.Game?.state==='levelup'&&G.UI?.isOpen?.('scr-levelup'))G.RunUI.pick(0);
      if(G.UI?.isOpen?.('scr-bond'))G.RunUI.pickBond(0);
      if(G.UI?.isOpen?.('scr-item'))(document.querySelector('#item-cards .pkmsvv-held-action.is-old')||document.querySelector('#item-cards .card'))?.click();
      document.querySelector('.pkmsvv-evo:not([hidden]) .pkmsvv-evo-skip')?.click();
     },60);
    });
    await page.waitForFunction(()=>G.Game.state==='playing'&&G.PKMSVVChampionArena.stage==='prep',null,{timeout:28000});
    const result=await page.evaluate(({build,round,policy})=>{
     clearInterval(window.__balanceKeep);
     const arena=G.PKMSVVChampionArena,api=G.PKMSVVCombatTacticsQA,p0=G.Game.player;
     const originalRandom=Math.random;
     let rng=123456789;Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
     try{
      p0.moves=build.moves.map(id=>{const def=G.Moves.BY_ID[id];if(!def)throw Error('Missing real move '+id);return G.Moves.instance(id,Math.min(build.level,def.maxLvl));});
      p0.slots=p0.moves.map(m=>[m]);p0.active=0;
      Object.assign(p0,{maxHp:build.hp,hp:build.hp,atkMul:build.atk,cdMul:build.cd,spdMul:build.spd,dmgReduce:build.def,regenFlat:build.regen});
      // Reach the requested round through the real bracket transition. This
      // explicit setup is excluded from all measured damage and timing.
      for(let i=0;i<=round;i++){
       if(arena.round!==i||!arena.nextDuel(true))throw Error('Champion entry rejected '+i);
       arena.update(3.01);
       const prev=G.EnemyMgr.all().find(x=>x.pkmsvvChampion&&!x.dead);
       if(arena.stage!=='fight'||!prev)throw Error('Champion duel missing '+i);
       if(i<round){prev.dead=true;arena.update(.01);}
      }
      const p=G.Game.player,e=G.EnemyMgr.all().find(x=>x.pkmsvvChampion&&!x.dead);
      if(arena.stage!=='fight'||arena.round!==round||!e)throw Error('Measured duel missing');
      const allies=(e.pkmsvvChampionSupports||[]).slice();
      if(round===0?allies.length<1||allies.length>2:allies.length!==2)throw Error('Wrong support count');
      let spot;for(let y=-120;y<=120&&!spot;y+=30)for(let x=-120;x<=120;x+=30)if(G.World.isFree(x,y,70,true)&&G.World.isFree(x+90,y,20,true)&&!G.World.isLiquid(x,y)&&!G.World.isLiquid(x+90,y)){spot={x,y};break;}
      if(!spot)throw Error('No legal fixture spot');
      G.Projectiles.clear();G.Hazards.clear();G.Combat.clearFields();G.Pickups.clear();
      p.x=spot.x;p.y=spot.y;e.x=p.x+90;e.y=p.y;
      for(let i=0;i<allies.length;i++){const a=allies[i],x=e.x+(i===0?-35:35),y=e.y+35;if(G.World.isFree(x,y,a.r||10,true)&&!G.World.isLiquid(x,y)){a.x=x;a.y=y;}}
      G.EnemyMgr.rebuildGrid();
      const initial={playerHp:p.maxHp,rivalHp:e.maxHp,rivalDmg:e.dmg,rivalSpd:e.spd,rivalDex:e.dex,build:e.pkmsvvArenaBuild,kit:api.arenaKit(e)?.moves,power:api.arenaPowerInfo(e)?.id,supports:allies.map(a=>({id:a.id,dex:a.dex,role:a.pkmsvvSupportRole,hp:a.hp}))};
      if(policy==='barrier-only'){
       // Independent native lifecycle test: intentionally forced overkill,
       // never included in the measured balance matrix or human win count.
       e.bossInit();e.ai.cast={id:'beam'};e.hurt(e.maxHp*10);
       const paused={stage:arena.stage,hp:e.hp,dead:e.dead,cast:e.ai.cast,contacts:[e,...allies].map(a=>api.arenaContactPaused(a)),hazards:G.Hazards.all.length,shots:G.Projectiles.all().length};
       e.hurt(e.maxHp*10);const blockedHp=e.hp;
       // Verify the actual contact pipeline, not just the pause predicate.
       // Overlap the living actors and remove fixture invulnerability so a
       // missing guard would reduce HP or apply native contact knockback.
       const originalPos=[e,...allies].map(a=>({a,x:a.x,y:a.y,kx:a.kx,ky:a.ky}));
       for(const a of [e,...allies]){a.x=p.x;a.y=p.y;a.touchCd=0;a.stunT=0;a.sleepT=0;}
       G.EnemyMgr.rebuildGrid();const protectedInvuln=p.invuln,playerBefore=p.hp;p.invuln=0;
       G.Combat.resolve(1/30,p,G.Game.st.time);
       const contact={before:playerBefore,after:p.hp,cooldowns:[e,...allies].map(a=>a.touchCd),knockback:originalPos.every(q=>q.a.kx===q.kx&&q.a.ky===q.ky)};
       p.invuln=protectedInvuln;
       for(const q of originalPos){q.a.x=q.x;q.a.y=q.y;}G.EnemyMgr.rebuildGrid();
       arena.update(arena.MEGA_TRANSITION_SECONDS+.01);
       const phase2={stage:arena.stage,hp:e.hp,maxHp:e.maxHp,dmg:e.dmg,dead:e.dead,mega:e._pkmsvvMegaPhase2,contacts:[e,...allies].map(a=>api.arenaContactPaused(a)),supports:allies.map(a=>({id:a.id,dead:a.dead})),sameActor:G.EnemyMgr.all().includes(e),power:api.arenaPowerInfo(e)};
       e.hurt(e.maxHp*10);const finalDead=e.dead;
       return {id:build.id,round,policy,initial,paused,blockedHp,contact,phase2,finalDead};
      }
      const totals={playerDamage:0,rivalDamage:0,playerHits:0,rivalHits:0,evades:0,moved:0,maxProjectiles:0,maxFields:0,maxHazards:0,far:0,close:0};
      function observe(actor,damageKey,hitKey){
       const orig=actor.hurt;actor.hurt=function(...args){const hp=this.hp,max=this.maxHp;const out=orig.apply(this,args);const amount=max===this.maxHp?Math.max(0,hp-Math.max(0,this.hp)):0;if(amount>0){totals[damageKey]+=amount;totals[hitKey]++;}return out;};
      }
      observe(p,'playerDamage','playerHits');observe(e,'rivalDamage','rivalHits');
      const dt=1/30,baseTime=G.Game.st.time,limit=round===3?361:120.05,history=[];let t=0,transition=null,phase2=null,ended=false;
      const segment=(actor,a,b)=>{
       const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/12));
       for(let i=1;i<=n;i++){const k=i/n,x=a.x+(b.x-a.x)*k,y=a.y+(b.y-a.y)*k;if(!G.World.isFree(x,y,(actor.r||10)+2,true)||G.World.isLiquid(x,y))return false;}return true;
      };
      function axis(){
       if(policy==='still')return [0,0];
       let dx=e.x-p.x,dy=e.y-p.y,d=Math.hypot(dx,dy)||1,ax=dx/d,ay=dy/d;
       if(d<build.radius*.65){ax=-ax;ay=-ay;}
       else if(d<build.radius*1.15){const old=ax;ax=-ay;ay=old;}
       if(!segment(p,p,{x:p.x+ax*35,y:p.y+ay*35})){const old=ax;ax=ay;ay=-old;if(!segment(p,p,{x:p.x+ax*35,y:p.y+ay*35}))ax=ay=0;}
       const dodge=api.evade(p,[ax,ay],e,G.Hazards.all,segment,(_a,x,y)=>G.World.isLiquid(x,y)?1:0);
       if(dodge){totals.evades++;return dodge;}
       return [ax,ay];
      }
      for(let n=0;n<limit/dt;n++){
       if(!arena.active||arena.round!==round||!['fight','mega-transition'].includes(arena.stage)||p.dead||e.dead)break;
       t=(n+1)*dt;const now=baseTime+t;
       const oldX=p.x,oldY=p.y;p.lanBotAxis=axis();
       p.update(dt);totals.moved+=Math.hypot(p.x-oldX,p.y-oldY);
       G.Camera.follow(p.x,p.y,dt);G.World.update(dt,G.Camera);G.Path.update(dt,[p]);
       G.EnemyMgr.update(dt,[p]);
       if(!arena.active||arena.round!==round||!['fight','mega-transition'].includes(arena.stage)||p.dead||e.dead){ended=true;break;}
       if(e._pkmsvvMegaPhase2&&!phase2){phase2={time:t,hp:e.hp,maxHp:e.maxHp,dmg:e.dmg,sameActor:G.EnemyMgr.all().includes(e),supports:allies.filter(a=>!a.dead).map(a=>a.id)};}
       G.EnemyMgr.rebuildGrid();G.Combat.tick(dt,p,now);G.Projectiles.update(dt,p,G.EnemyMgr.all());
       G.Combat.resolve(dt,p,now);G.Combat.updateFields(dt);G.Hazards.update(dt);G.Weather.update(dt,now,p);G.FX.update(dt);
       if(arena.stage==='mega-transition'&&!transition)transition={time:t,hp:e.hp,maxHp:e.maxHp,dead:e.dead,supports:allies.filter(a=>!a.dead).map(a=>a.id),cast:e.ai?.cast||null};
       if(e.ai?.mode==='far')totals.far+=dt;else if(e.ai?.mode==='close')totals.close+=dt;
       totals.maxProjectiles=Math.max(totals.maxProjectiles,G.Projectiles.all().length);totals.maxFields=Math.max(totals.maxFields,G.Combat.fieldCount);totals.maxHazards=Math.max(totals.maxHazards,G.Hazards.all.length);
       if(n%150===149||p.dead||e.dead)history.push({time:t,player:Math.max(0,p.hp)/p.maxHp,rival:Math.max(0,e.hp)/e.maxHp,casts:api.arenaKit(e)?.casts||0,power:api.arenaPowerInfo(e)});
       if(![p.x,p.y,p.hp,p.maxHp,e.x,e.y,e.hp,e.maxHp].every(Number.isFinite))throw Error('Nonfinite combat state '+build.id+' '+policy);
      }
      p.lanBotAxis=null;
      const kit=api.arenaKit(e),power=api.arenaPowerInfo(e);
      const outcome=p.dead?'player-defeated':e.dead&&e.hp<=0?'rival-defeated':ended?'bracket-or-timeout':'time-sample';
      return {id:build.id,round,policy,initial,elapsed:t,outcome,playerHp:Math.max(0,p.hp),playerMaxHp:p.maxHp,rivalHp:Math.max(0,e.hp),rivalMaxHp:e.maxHp,casts:kit?.casts||0,resolved:kit?.resolved||0,interrupted:kit?.interrupted||0,moveHistory:kit?.history||[],power,totals,history,transition,phase2,supports:allies.map(a=>({id:a.id,role:a.pkmsvvSupportRole,hp:Math.max(0,a.hp),dead:a.dead,state:api.supportInfo(a)})),clock:'fixed-step native subsystems'};
     }finally{Math.random=originalRandom;}
    },{build,round,policy});
    assert.deepEqual(errors,[]);
    if(policy==='barrier-only'){
     assert.equal(result.paused.stage,'mega-transition');assert.equal(result.paused.dead,false);assert.equal(result.paused.hp,result.initial.rivalHp*.5);assert.equal(result.blockedHp,result.paused.hp);assert.equal(result.paused.cast,null);
     assert.ok(result.paused.contacts.every(Boolean));assert.equal(result.paused.hazards,0);assert.equal(result.paused.shots,0);
     assert.equal(result.contact.after,result.contact.before);assert.ok(result.contact.cooldowns.every(v=>v===0));assert.equal(result.contact.knockback,true);
     assert.equal(result.phase2.stage,'fight');assert.equal(result.phase2.mega,true);assert.equal(result.phase2.sameActor,true);assert.equal(result.phase2.maxHp,result.initial.rivalHp*2);assert.equal(result.phase2.hp,result.phase2.maxHp);assert.equal(result.phase2.dmg,result.initial.rivalDmg*2);
     assert.ok(result.phase2.supports.every(a=>!a.dead));assert.ok(result.phase2.contacts.every(v=>!v));assert.equal(result.phase2.power?.id,'scripted-mega');assert.equal(result.finalDead,true);
     fs.writeFileSync(path.join(out,'champion-mega-barrier.json'),JSON.stringify(result,null,2));console.log('NATIVE_CHAMPION_MEGA_BARRIER_PASS='+JSON.stringify(result));continue;
    }
    assert.ok(result.elapsed>0&&result.elapsed<=(round===3?361.001:120.051));
    assert.ok(result.initial.kit?.length>=3,'native rival kit absent');
    if(round===3){assert.equal(result.initial.power,'scripted-mega');if(result.phase2){assert.ok(result.transition);assert.equal(result.phase2.maxHp,result.initial.rivalHp*2);assert.equal(result.phase2.dmg,result.initial.rivalDmg*2);assert.equal(result.phase2.sameActor,true);}}
    else assert.notEqual(result.initial.power,'scripted-mega');
    assert.ok(result.initial.rivalHp>=result.initial.build.calibration.previousHp&&result.initial.rivalHp<=result.initial.build.calibration.hpCap,'bounded one-time calibrated HP');
    assert.ok(result.resolved+result.interrupted<=result.casts,'cast accounting');
    assert.ok(result.casts>0||result.outcome==='rival-defeated','rival must attack or be defeated before first cast');
    assert.ok(result.totals.playerDamage+result.totals.rivalDamage>0,'no combat damage observed');
    report.push(result);
    fs.writeFileSync(path.join(out,'champion-balance-matrix.json'),JSON.stringify({method:'fixed-step 30Hz; native combat; prior rounds explicitly skipped; independent measured rounds',cases:report},null,2));
    console.log('CHAMPION_BALANCE_CASE='+JSON.stringify({...result,history:undefined,initial:{...result.initial,kit:result.initial.kit.map(m=>m.id),build:{style:result.initial.build.style,pressure:result.initial.build.pressure,duelPressure:result.initial.build.duelPressure,calibration:result.initial.build.calibration}}}));
   }finally{await page.close();}
  }
  assert.equal(report.length,8);
  assert.ok(report.some(r=>r.totals.moved>100));
  console.log('NATIVE_CHAMPION_BALANCE_MATRIX_PASS='+JSON.stringify(report.map(r=>({id:r.id,round:r.round,elapsed:r.elapsed,outcome:r.outcome,rivalDex:r.initial.rivalDex,playerHp:r.playerHp,playerMaxHp:r.playerMaxHp,rivalHp:r.rivalHp,rivalMaxHp:r.rivalMaxHp,casts:r.casts,resolved:r.resolved,interrupted:r.interrupted,initialRivalHp:r.initial.rivalHp,power:r.initial.power,powerUsed:r.power?.used===true,playerDamage:r.totals.playerDamage,rivalDamage:r.totals.rivalDamage,evades:r.totals.evades,supports:r.supports,transition:r.transition,phase2:r.phase2}))));
 }finally{await browser.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
