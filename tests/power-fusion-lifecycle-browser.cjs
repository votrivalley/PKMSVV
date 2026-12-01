'use strict';
// Native power activation and actual cast/HP loss; no direct afterHit or hurt
// calls to manufacture a proc. Seed disposable profile and run move state.
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const out=path.resolve('dist/big-update-progression-qa');fs.mkdirSync(out,{recursive:true});
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});let browser;
 const results=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  for(const power of ['mega','dynamax','terastal']){
   const context=await browser.newContext({viewport:{width:1280,height:800}}),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   try{
    await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
    await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVFusionPilot&&!!G.PKMSVVMegaPhase3,null,{timeout:40000});
    await page.evaluate(power=>{
     const s=G.DB.save;Object.assign(s,{partner:6,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter3Seen:true,pkmsvvChapter7Seen:true,
      pkmsvvPowerItems:{dynamax:true,'terastal:flying':true},pkmsvvPowerLoadout:{6:power},pkmsvvPowerTypes:{6:{terastal:'flying'}}});
     s.owned={...s.owned,6:{at:1}};
     s.megaStones={...s.megaStones,charizarditex:1};
     s.megaForms={...s.megaForms,charizardmegax:true};
     G.Flow.goMenu();if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot enter Explore');
     window.__keepPower=setInterval(()=>{[...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();if(G.Game.player)G.Game.player.invuln=2000;},100);
    },power);
    await page.waitForFunction(()=>G.Game.state==='playing',null,{timeout:28000});
    if(power==='mega')await page.evaluate(async()=>{
     const f=G.PKMSVVMegaPhase3.formFor(G.Game.player);
     if(!f||f.key!=='charizardmegax')throw Error('Authentic Mega Charizard X absent');
     await G.Sprites.preload([f.spriteId],3500,false);
    });
    const row=await page.evaluate(power=>{
     clearInterval(window.__keepPower);
     const p=G.Game.player,mega=G.PKMSVVMegaPhase3,sp=G.PKMSVVSpecialPowerQA,fusion=G.PKMSVVFusionPilot;
     const oldRandom=Math.random,oldHit=fusion.afterHit,oldTime=G.Game.st.time;
     Math.random=()=>.5;const dt=1/60;
     function clear(){G.EnemyMgr.clear();G.Projectiles.clear();G.Combat.clearFields();G.Hazards.clear();G.Pickups.clear();fusion.reset(p);}
     function target(x,y){
      const def={dex:19,hp:1000000,spd:0,dmg:1,xp:0,behavior:'chase',pkmsvvExploreBoss:true};
      const e=new G.Enemy(def,x,y,{hp:1,spd:1,dmg:1},false);
      e.pkmsvvExploreBoss=true;G.EnemyMgr.add(e);delete e.pkmsvvExploreBoss;delete e.def.pkmsvvExploreBoss;
      if(e.dex!==19||e.mon?.dex!==19)throw Error('Target remapped');return e;
     }
     let spot;
     for(let y=-480;y<=480&&!spot;y+=40)for(let x=-480;x<=480;x+=40)
      if(G.World.isFree(x,y,125)&&G.World.isFree(x+85,y+55,22)&&!G.World.isLiquid(x,y)&&!G.World.isLiquid(x+85,y+55)){spot={x,y};break;}
     if(!spot)throw Error('No Fusion sample spot');
     // The real native EnemyMgr update must keep simulating actors even
     // while camera visibility suppresses their animation. Move only the
     // camera in this controlled test; the production camera is unchanged.
     function cameraTrial(){
      clear();const e=target(p.x+85,p.y+55);e.spd=90;
      const cam=G.Camera,old={x:cam.x,y:cam.y},dist=()=>Math.hypot(e.x-p.x,e.y-p.y);
      try{
       cam.x=p.x+cam.w*2+300;cam.y=p.y;
       const invisible=!cam.sees(e.x,e.y,120),start=dist();
       for(let i=0;i<15;i++)G.EnemyMgr.update(dt,[p]);
       const outside=dist();cam.x=p.x;cam.y=p.y;
       const visible=cam.sees(e.x,e.y,120);
       for(let i=0;i<15;i++)G.EnemyMgr.update(dt,[p]);
       return {invisible,visible,start,outside,inside:dist(),sameActor:G.EnemyMgr.get(e.id)===e,transformed:!!p._pkmsvvSpecialPowerActive};
      }finally{cam.x=old.x;cam.y=old.y;clear();}
     }
     function silverTrial(){
      clear();p.x=spot.x;p.y=spot.y;p.hp=p.maxHp;p.dead=false;p.invuln=2000;
      const e=target(p.x+85,p.y+55),m=G.Moves.instance('silver-wind',1);
      p.moves=[m];p.slots=[[m]];p.active=0;p.target=e;p.aim=0;p.manualAim=false;
      for(const k of ['atk','spd'])Object.assign(p.buffs[k],{n:0,t:0,amount:0});
      const state=()=>Object.fromEntries(['atk','spd'].map(k=>[k,{n:p.buffs[k].n,t:p.buffs[k].t,amount:p.buffs[k].amount}]));
      const cast=chance=>{Math.random=()=>chance;m.t=0;G.Combat.tick(dt,p,G.Game.st.time);return state();};
      try{
       const miss=cast(.99),first=cast(0);
       // Native Player.addBuff deliberately does not stack any auto-cast
       // buff. Simulate elapsed buff time before a second real cast and
       // require the refresh, not an unapproved threefold stat increase.
       p.buffs.atk.t=2;p.buffs.spd.t=2;
       const refreshed=cast(0);
       cast(0);const repeated=cast(0);
       return {desc:G.Moves.BY_ID['silver-wind'].desc,miss,first,refreshed,repeated,boost:m.boost};
      }finally{
       Math.random=()=>.5;
       for(const k of ['atk','spd'])Object.assign(p.buffs[k],{n:0,t:0,amount:0});
       clear();p.target=null;
      }
     }
     function sample(active){
      clear();p.x=spot.x;p.y=spot.y;p.hp=p.maxHp;p.dead=false;p.invuln=2000;p.critChance=0;p.item=null;p.power=null;p.manualAim=false;
      p.aim=0;p.moveAngle=0;p._megaEnergy=100;
      for(const b of Object.values(p.buffs||{})){b.n=0;b.t=0;b.amount=0;}
      G.Game.st.time=10;
      const a=G.Moves.instance('ember',G.Moves.BY_ID.ember.maxLvl),b=G.Moves.instance('air-slash',G.Moves.BY_ID['air-slash'].maxLvl);
      // Gust is an always-active orbit: its cooldown cannot suppress it.
      // Use two real cooldown-driven projectiles for the ordered reaction.
      p.moves=[a,b];p.slots=[[a],[b]];p.active=0;p.statsTaken={atk:1};
      const before={atk:p.baseAtk,spd:p.baseSpd,cd:p.cdMul,hp:p.maxHp,anim:p.anim.dex,fire:p.atkFor(a),wind:p.atkFor(b)};
      const originalPool=G.Moves.poolFor(p.mon).slice().sort();
      if(active){
       if(!(power==='mega'?mega.activate(p):sp.activate(p)))throw Error('Activation failed '+power);
       const remaining=power==='mega'?p._megaRemaining:sp.state(p).remaining;
       G.Game.togglePause();
       mega.tick(p,20);sp.tick(p,20);
       const frozen=power==='mega'?p._megaRemaining:sp.state(p).remaining;
       if(G.Game.state!=='paused'||frozen!==remaining)throw Error('Power timer did not freeze '+power);
       G.Game.togglePause();
       if(G.Game.state!=='playing')throw Error('Power resume failed');
      }
      const during={atk:p.baseAtk,spd:p.baseSpd,cd:p.cdMul,hp:p.maxHp,anim:p.anim.dex,fire:p.atkFor(a),wind:p.atkFor(b)};
      const camera=active&&power==='dynamax'&&G.PKMSVVEngineP0?cameraTrial():null;
      let learnset=null;
      if(G.PKMSVVEngineP0){
       const pool=G.Moves.poolFor,observed=[];
       G.Moves.poolFor=function(mon){const ids=pool.call(this,mon);observed.push(ids.slice().sort());return ids;};
       try{G.LevelUp.offer(p,3);}finally{G.Moves.poolFor=pool;}
       if(!observed.length)throw Error('Native LevelUp learnset path not reached');
       learnset={original:originalPool,observed:observed[0],live:pool(p.mon).slice().sort(),types:p.mon.types.slice()};
      }
      const primary=target(p.x+75,p.y),secondary=target(p.x+85,p.y+55);
      const procs=[],hits=[];
      const card=fusion.levelFusionCard(p);if(card?.key!=='pkmsvv:resonance:fire-wind'||!card.apply(p))throw Error('Actual Fusion card unavailable');
      fusion.afterHit=function(actor,e,m,dmg,...rest){
       const hp=secondary.hp,targets=oldHit.call(this,actor,e,m,dmg,...rest);
       if(actor===p&&e===primary)hits.push({id:m?.id,dmg});
       if(actor===p&&targets>0)procs.push({id:m?.id,primary:e===primary,targets,input:dmg,secondary:hp-secondary.hp,at:G.Game.st.time});
       return targets;
      };
      // Let real native shots of just the chosen skill travel to the same
      // primary. No synthetic damage or direct call to Fusion.afterHit.
      function cast(m,other){
       const hitsBefore=hits.length;
       m.t=0;other.t=10000;
       p.target=primary;p.aim=Math.atan2(primary.y-p.y,primary.x-p.x);
       G.Camera.follow(p.x,p.y,dt);G.EnemyMgr.rebuildGrid();
       G.Combat.tick(dt,p,G.Game.st.time);
       m.t=10000;
       for(let n=0;n<90;n++){
        G.Game.st.time+=dt;
        G.Projectiles.update(dt,p,G.EnemyMgr.all());G.Combat.resolve(dt,p,G.Game.st.time);G.Combat.updateFields(dt);
        if(hits.slice(hitsBefore).some(x=>x.id===m.id))break;
       }
       if(!hits.slice(hitsBefore).some(x=>x.id===m.id))throw Error('No fresh native hit '+power+' '+m.id+' '+JSON.stringify(hits));
       G.Projectiles.clear();
      }
      const firstHp=primary.hp;
      cast(a,b);cast(b,a);
      const first=procs.find(q=>q.id===b.id&&q.primary);
      if(!first)throw Error('Native fire/wind reaction missing '+JSON.stringify({power,active,hits,procs}));
      const firstCount=procs.length;
      cast(a,b);cast(b,a);
      const immediateCount=procs.length;
      if(active){if(power==='mega')mega.tick(p,30);else sp.tick(p,power==='dynamax'?12:30);}
      const after={atk:p.baseAtk,spd:p.baseSpd,cd:p.cdMul,hp:p.maxHp,anim:p.anim.dex,active:!!p._megaActive||!!p._pkmsvvSpecialPowerActive,megaCooldown:p._megaCooldownRemaining??0,powerCooldown:sp.state(p)?.cooldown??0};
      return {active,before,during,after,learnset,camera,first,firstCount,immediateCount,primaryDamage:firstHp-primary.hp,moves:p.moves.map(m=>m.id),sameMoves:p.moves[0]===a&&p.moves[1]===b,slots:p.slots.length};
     }
     try{
      const silver=power==='dynamax'&&G.PKMSVVEngineP0?silverTrial():null;
      const base=sample(false),active=sample(true);
      // Cleanup on run exit is real Game.toUI; both power controllers and
      // Fusion own the registered wrappers.
      G.EnemyMgr.clear();G.Projectiles.clear();G.Combat.clearFields();G.Hazards.clear();
      if(!p._pkmsvvFusionUsed)throw Error('Expected real Fusion before exit');
      G.Game.toUI();
      return {power,base,active,silver,exit:{state:G.Game.state,mega:!!p._megaActive,special:!!p._pkmsvvSpecialPowerActive,fusion:!!p._pkmsvvFusionUsed}};
     }finally{fusion.afterHit=oldHit;Math.random=oldRandom;G.Game.st.time=oldTime;}
    },power);
    results.push(row);
    console.log('POWER_FUSION_NATIVE_CASE='+JSON.stringify(row));fs.writeFileSync(path.join(out,'power-fusion-lifecycle.json'),JSON.stringify(results,null,2));
    for(const r of [row.base,row.active]){
     assert.ok(r.primaryDamage>0&&r.first.input>0&&r.first.secondary>0);
     assert.ok(r.first.targets<=5);
     assert.ok(Math.abs(r.first.secondary-r.first.input*.45)<=Math.max(2,r.first.input*.045),'Fusion must use resolved native hit once');
     assert.equal(r.firstCount,1);assert.equal(r.immediateCount,1,'Reaction cooldown must not refresh during power');
     assert.equal(r.sameMoves,true);assert.equal(r.slots,2);assert.deepEqual(r.moves,['ember','air-slash']);
     for(const k of ['atk','spd','cd','hp','anim'])assert.ok(Math.abs(r.after[k]-r.before[k])<1e-7,'Power cleanup '+power+' '+k);
     assert.equal(r.after.active,false);
     if(r.learnset)assert.deepEqual(r.learnset.observed,r.learnset.original,'Temporary power changed native LevelUp learnset');
    }
    const a=row.active,b=row.base;
    if(a.camera){const c=a.camera;assert.ok(c.invisible&&c.visible&&c.sameActor&&c.transformed&&c.start>c.outside&&c.outside>c.inside,JSON.stringify(c));}
    if(row.silver){const z=row.silver;assert.equal(z.boost,.15);assert.ok(z.desc.includes('8%')&&z.desc.includes('không cộng dồn'));for(const k of ['atk','spd']){assert.equal(z.miss[k].n,0);for(const row of [z.first,z.refreshed,z.repeated])assert.deepEqual(row[k],{n:1,t:6,amount:.08});}}
    const factor=power==='dynamax'?1.4:power==='terastal'?1.8:a.during.wind/a.before.wind;
    assert.ok(Math.abs(a.first.input/b.first.input-factor)<=Math.max(.07,factor*.07),'Power and Fusion must not double multiply '+power);
    if(power==='mega'){assert.equal(a.during.anim,10006);assert.equal(a.after.megaCooldown,200);assert.ok(Math.abs(a.during.cd/a.before.cd-.7)<1e-8);}
    else assert.equal(a.after.powerCooldown,power==='dynamax'?80:75);
    assert.deepEqual(row.exit,{state:'ui',mega:false,special:false,fusion:false});
    assert.deepEqual(errors,[]);
   }finally{await context.close();}
  }
  // Actual Pikachu -> Raichu evolution while Dynamax is active: preserve
  // legitimate HP fraction, restore normal size, keep moves and shard cost.
  const context=await browser.newContext({viewport:{width:1280,height:800}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  try{
   await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
   await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVVEvo&&!!G.PKMSVVSpecialPowerQA,null,{timeout:40000});
   await page.evaluate(()=>{
    const s=G.DB.save;Object.assign(s,{partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter7Seen:true,pkmsvvPowerItems:{dynamax:true},pkmsvvPowerLoadout:{25:'dynamax'}});
    s.owned={...s.owned,25:{at:1}};G.Flow.goMenu();if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot enter Explore');
    window.__keepEvo=setInterval(()=>{[...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();if(G.Game.player)G.Game.player.invuln=2000;},100);
   });
   await page.waitForFunction(()=>G.Game.state==='playing',null,{timeout:28000});
   const evolution=await page.evaluate(()=>{
    clearInterval(window.__keepEvo);
    const p=G.Game.player,api=G.PKMSVVSpecialPowerQA,evo=G.PKMSVVEvo;
    G.EnemyMgr.clear();G.Projectiles.clear();G.Combat.clearFields();G.Hazards.clear();
    const r=evo.routes.get(25)?.find(x=>x.to===26);
    if(!r||p.dex!==25)throw Error('Real Pikachu evolution route missing');
    p.level=20;p.pkmEvoShards=1;p.hp=p.maxHp*.5;p._megaEnergy=100;
    const original={hp:p.maxHp,atkMul:p.atkMul,moves:p.moves.map(m=>m.id),baseHp:p.mon.hp};
    if(!api.activate(p))throw Error('Dynamax activation failed');
    const active={hp:p.maxHp,animScale:p.anim.scale};
    if(!evo.eligible(p,100,r)||!evo.evolve(p,r,{convertNormal:false}))throw Error('Native stone evolution failed');
    api.tick(p,1);
    return {original,active,after:{dex:p.dex,mon:p.mon.dex,anim:p.anim.dex,hp:p.maxHp,ratio:p.hp/p.maxHp,atkMul:p.atkMul,shards:p.pkmEvoShards,active:!!p._pkmsvvSpecialPowerActive,cooldown:api.state(p).cooldown,moves:p.moves.map(m=>m.id),baseHp:p.mon.hp}};
   });
   console.log('POWER_NATIVE_EVOLUTION_CASE='+JSON.stringify(evolution));results.push({evolution});
   fs.writeFileSync(path.join(out,'power-fusion-lifecycle.json'),JSON.stringify(results,null,2));
   assert.equal(evolution.active.hp,evolution.original.hp*2);
   assert.equal(evolution.after.dex,26);assert.equal(evolution.after.mon,26);assert.equal(evolution.after.anim,26);
   assert.ok(Math.abs(evolution.after.ratio-.5)<1e-8);assert.ok(Math.abs(evolution.after.atkMul-evolution.original.atkMul)<1e-8);
   assert.equal(evolution.after.shards,0);assert.equal(evolution.after.active,false);assert.equal(evolution.after.cooldown,79);
   assert.deepEqual(evolution.after.moves,evolution.original.moves);assert.deepEqual(errors,[]);
  }finally{await context.close();}
  console.log('NATIVE_POWER_FUSION_EVOLUTION_PASS');
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
