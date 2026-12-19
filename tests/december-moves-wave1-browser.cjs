'use strict';
const {chromium}=require('playwright'),{startServer}=require('../lan-server/server.cjs'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {render,profiles:baseProfiles,alphaProfiles}=require('../scripts/install-december-moves-qa.cjs');
const baseline=require('../data/qa/december-skill-baseline.json');
const integrated=process.env.PKMSVV_DECEMBER_INTEGRATED==='1',alpha=(process.env.PKMSVV_V4_PREVIEW==='1'||process.env.PKMSVV_V4_RELEASE==='1');
if(alpha&&!integrated)throw Error('V4 native combat must be source-compiled');
const profiles=alpha?{...baseProfiles,profiles:[...baseProfiles.profiles,...alphaProfiles()]}:baseProfiles;
const total=176+profiles.profiles.length;
const damageProfiles=profiles.profiles.filter(p=>p.support!==true);
const statusIds=['bitter-blade','brick-break','iron-head','smack-down','salt-cure','gunk-shot',...(alpha?['nuzzle','horn-leech','leech-life','v-create','temper-flare','snarl','poison-fang','sweet-kiss','hypnosis','oblivion-wing','dream-eater','struggle-bug','shell-trap','confuse-ray','overheat','incinerate','electroweb','poison-tail','sandsear-storm','grudge','magnet-bomb','razor-shell','thief','fire-pledge','thunder-cage','mud-sport','curse','torment','parting-shot','sludge-wave']:[])];
(async()=>{
 // The exact Build53 archive was verified before this disposable test file is added.
 // Serve only our generated QA script from the same origin; do not disable CSP.
 const qaScript=path.resolve('dist/lan/game/pkmsvv-december-local-qa.js'),fxScript=path.resolve('dist/lan/game/pkmsvv-december-projectile-fx-local-qa.js');
 if(integrated){
  assert.ok(!fs.existsSync(qaScript)&&!fs.existsSync(fxScript),'Integrated QA must not load an overlay');
 }else{
  fs.writeFileSync(qaScript,render(),'utf8');
  fs.copyFileSync(path.resolve('src/pkmsvv-3ds-projectile-stage6-fx.js'),fxScript);
 }
 const server=await startServer({root:path.resolve('dist/lan'),host:'127.0.0.1',port:0});
 let browser;const errors=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PKMSVV_BROWSER||'/usr/bin/google-chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800}});page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.__pkmsvvPippiGuideQABypass=true;});
  await page.goto('http://127.0.0.1:'+server.port+'/game/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!G.DB?.save&&!!G.PKMSVV3DSMoveFamilies&&G.Game.state==='ui',null,{timeout:45000});
  await page.waitForFunction(()=>G.DB.save?.pkmsvvPippi?.refundReviveV1===true,null,{timeout:15000});
  const before=await page.evaluate(ids=>{
   const M=G.Moves;
   window.__oldDefs=Object.fromEntries(ids.map(id=>[id,M.BY_ID[id]]));
   if(Object.values(window.__oldDefs).some(d=>!d))throw Error('Missing protected baseline definition');
   return {count:M.ALL.length,save:JSON.stringify(G.DB.save),staged:G.PKMSVVDecemberMovesQA?.count||0,baseline:ids.length};
  },baseline.ids);
  assert.equal(before.baseline,176);
  if(integrated){
   assert.equal(before.count,total);assert.equal(before.staged,profiles.profiles.length);
  }else{
   assert.equal(before.count,176);assert.equal(before.staged,0);
   await page.addScriptTag({url:'http://127.0.0.1:'+server.port+'/game/pkmsvv-december-projectile-fx-local-qa.js'});
   await page.addScriptTag({url:'http://127.0.0.1:'+server.port+'/game/pkmsvv-december-local-qa.js'});
  }
  const after=await page.evaluate(rows=>{
   const M=G.Moves,report=[];
   for(const p of rows){
    const d=M.BY_ID[p.id],m=M.instance(p.id,1),end=M.instance(p.id,5);
    if(!d||m.def!==d||end.def!==d||!G.PKMSVV3DSMoveFamilies.isNativeMove(p.id))throw Error('Not a native move '+p.id);
    for(let i=1;i<=4;i++){if(!M.nextUpText(m)||!M.levelUp(m))throw Error('Cannot upgrade '+p.id);}
    if(m.lvl!==5||M.levelUp(m)||!Number.isFinite(m.dmg)||(p.support===true?m.dmg!==0||m.cd>=d.cd:m.dmg<=d.dmg)||m.dmg!==end.dmg||m.cd!==end.cd)throw Error('Bad max rank '+p.id);
    const owner=p.only?.[0]||19;
    if(!M.poolFor({dex:owner,types:[p.type]}).includes(p.id))throw Error('Owner pool '+p.id);
    if(p.only&&M.poolFor({dex:25,types:[p.type]}).includes(p.id))throw Error('Owner leak '+p.id);
    report.push({id:p.id,max:m.lvl,damage:m.dmg,cd:m.cd});
   }
   return {count:M.ALL.length,unique:new Set(M.ALL.map(d=>d.id)).size,oldSame:Object.entries(window.__oldDefs).every(([id,d])=>M.BY_ID[id]===d),save:JSON.stringify(G.DB.save),report};
  },profiles.profiles);
  assert.equal(after.count,total);assert.equal(after.unique,total);assert.equal(after.oldSame,true);assert.equal(after.save,before.save);assert.equal(after.report.length,profiles.profiles.length);assert.deepEqual(errors,[]);
  console.log('DECEMBER_WAVE1_REAL_NATIVE_REGISTRY_PASS='+JSON.stringify({count:after.count,oldSame:after.oldSame,saveSame:true,rows:after.report}));
  // Exercise the actual native engine, in a disposable Explore profile,
  // using the established fixed-step combat fixture, never a fake hit call.
  await page.evaluate(()=>{
   const s=G.DB.save;Object.assign(s,{partner:25,partnerShiny:false,pkmsvvStorySeen:true,pkmsvvNameChosen:true,pkmsvvChapter7Seen:true});
   s.owned={...s.owned,25:{at:1}};G.Flow.goMenu();if(!G.PKMSVVQuickRegion.choose(0))throw Error('Cannot enter Explore');
   window.__decemberKeep=setInterval(()=>{[...document.querySelectorAll('.pkmsvv-berry-overlay button')].find(x=>/Không dùng Berry|No Berry/.test(x.textContent))?.click();if(G.Game.player)G.Game.player.invuln=2000;},100);
  });
  await page.waitForFunction(()=>G.Game.state==='playing',null,{timeout:28000});
  const sample=await page.evaluate(({profiles,statusIds})=>{
   clearInterval(window.__decemberKeep);
   const p=G.Game.player,oldRandom=Math.random,perfOwn=Object.getOwnPropertyDescriptor(performance,'now'),timeOwn=Object.getOwnPropertyDescriptor(G.Game.st,'time');
   let seed=34891,simMs=performance.now(),simTime=0,spot;
   // Game.st.time is a read-only getter. Replace its descriptor only within
   // this synchronous deterministic browser fixture, never production.
   if(!timeOwn?.configurable)throw Error('Native simulation clock descriptor unavailable');
   Object.defineProperty(G.Game.st,'time',{configurable:true,get:()=>simTime});
   Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   Object.defineProperty(performance,'now',{configurable:true,value:()=>simMs});
   try{
    for(let y=-650;y<650&&!spot;y+=40)for(let x=-650;x<650;x+=40)
     if(G.World.isFree(x,y,120)&&G.World.isFree(x+38,y,25)&&!G.World.isLiquid(x,y)&&!G.World.isLiquid(x+38,y)){spot={x,y};break;}
    if(!spot)throw Error('No clear native skill fixture');
    const results=[];
    for(const q of profiles){
     seed=34891;simMs+=1500;simTime+=2;G.EnemyMgr.clear();G.Projectiles.clear();G.Combat.clearFields();G.Hazards.clear();G.Pickups.clear();G.PKMSVVFusionPilot?.reset(p);
     const owner=q.only?.[0]||25,mon=G.DEX_BY[owner],m=G.Moves.instance(q.id,1);
     if(!mon)throw Error('Missing real skill owner '+q.id+' '+owner);
     p.mon=mon;p.dex=owner;p.moves=[m];p.slots=[[m]];p.active=0;p.statsTaken={};
     p.x=spot.x;p.y=spot.y;p.aim=0;p.moveAngle=0;p.manualAim=false;p.invuln=2000;p.dead=false;p.hp=p.maxHp;
     p.baseAtk=1.3;p.atkMul=1;p.cdMul=1;p.critChance=0;
     for(const b of Object.values(p.buffs||{})){b.n=0;b.t=0;b.amount=0;}
     p.item=null;p.power=null;
     const targetDex=q.type==='ghost'?25:19;
     const def={dex:targetDex,hp:1000000,spd:0,dmg:1,xp:0,behavior:'chase',pkmsvvExploreBoss:true};
     const target=new G.Enemy(def,p.x+(q.kind==='mine'?10:q.kind==='trail'?15:q.kind==='boomerang'?18:38),p.y,{hp:1,spd:1,dmg:1},false);
     target.pkmsvvExploreBoss=true;G.EnemyMgr.add(target);delete target.pkmsvvExploreBoss;delete target.def.pkmsvvExploreBoss;
     if(target.dex!==targetDex||target.mon?.dex!==targetDex)throw Error('Native target identity changed');
     const start=target.hp,hpStart=p.hp,maxHp=p.maxHp,dt=1/30,seconds=q.kind==='mine'?Math.max(5,q.stats.dur+1):5,manual=G.PKMSVVDash.isActive(m);let casts=0;
     G.EnemyMgr.rebuildGrid();p.target=target;G.Camera.x=p.x;G.Camera.y=p.y;G.Camera.follow(p.x,p.y,dt);
     for(let n=0;n<seconds/dt;n++){
      simMs+=dt*1000;simTime+=dt;p.target=target;p.aim=Math.atan2(target.y-p.y,target.x-p.x);const now=(n+1)*dt,oldCast=m.castAt;
      // Measure actual trap detonation including its expiry, without replacing
      // an untriggered mine repeatedly at the field cap.
      if(q.kind!=='mine'||casts===0)G.Combat.tick(dt,p,now);
      if(manual&&G.Combat.manualDash(p,p.aim))casts++;
      else if(!manual&&m.castAt!==oldCast)casts++;
      G.Projectiles.update(dt,p,G.EnemyMgr.all());G.Combat.resolve(dt,p,now);G.Combat.updateFields(dt);G.FX.update(dt);
     }
     results.push({id:q.id,kind:m.kind,owner,damage:start-target.hp,casts,manual,effectiveCd:G.PKMSVVBalance.effectiveCooldown(p,m),state:G.Game.state,hpStart,hpEnd:p.hp,maxHp,recoilRate:q.stats.recoil||0});
    }
    // Single-cast measurements for the eight new dynamic damage profiles.
    // Reset target/scene only, keep the same real move instance across a chain.
    const effects=[];
    for(const q of profiles.filter(q=>['fullHp','lowHp','ramp','combo'].some(k=>Object.hasOwn(q.stats,k)))){
     const owner=q.only?.[0]||25,m=G.Moves.instance(q.id,1),v=q.stats;
     p.mon=G.DEX_BY[owner];p.dex=owner;p.moves=[m];p.slots=[[m]];p.active=0;p.statsTaken={};p.item=null;p.power=null;
     p.baseAtk=1.3;p.atkMul=1;p.cdMul=1;p.critChance=0;
     for(const b of Object.values(p.buffs||{})){b.n=0;b.t=0;b.amount=0;}
     const fractions=v.fullHp||v.lowHp?[1,.5,.1]:Array.from({length:v.ramp?v.rampMax+3:5},()=>1);
     const interval=Math.max(1,G.PKMSVVBalance.effectiveCooldown(p,m)+.05);
     simTime+=20;
     const rows=[];
     for(let i=0;i<fractions.length+(v.ramp||v.combo?1:0);i++){
      const reset=i===fractions.length,frac=reset?1:fractions[i];
      const gap=reset?interval*5+3:interval;simTime+=gap;simMs+=Math.max(1500,gap*1000);
      if(G.Game.st.time!==simTime)throw Error('Simulation clock did not advance');
      seed=34891;G.EnemyMgr.clear();G.Projectiles.clear();G.Combat.clearFields();G.Hazards.clear();G.Pickups.clear();G.PKMSVVFusionPilot?.reset(p);
      p.x=spot.x;p.y=spot.y;p.aim=0;p.moveAngle=0;p.manualAim=false;p.invuln=2000;p.dead=false;p.hp=p.maxHp*frac;m.t=0;
      const def={dex:q.type==='ghost'?25:19,hp:1000000,spd:0,dmg:1,xp:0,behavior:'chase',pkmsvvExploreBoss:true};
      const target=new G.Enemy(def,p.x+38,p.y,{hp:1,spd:1,dmg:1},false);
      target.pkmsvvExploreBoss=true;G.EnemyMgr.add(target);delete target.pkmsvvExploreBoss;delete target.def.pkmsvvExploreBoss;
      p.target=target;G.EnemyMgr.rebuildGrid();G.Camera.x=p.x;G.Camera.y=p.y;G.Camera.follow(p.x,p.y,1/30);
      const start=target.hp,prior=m.castAt,dt=1/30;
      G.Combat.tick(dt,p,G.Game.st.time);
      if(G.PKMSVVDash.isActive(m)){if(!G.Combat.manualDash(p,0))throw Error('No dynamic dash '+q.id);}
      else if(m.castAt===prior)throw Error('No dynamic native cast '+q.id);
      const factor=G.PKMSVVDecemberMovesQA.castMultiplier(p,m);
      // Change HP after the cast, before delayed meteor impact; snapshot must survive.
      p.hp=p.maxHp;
      for(let j=0;j<60;j++){G.Projectiles.update(dt,p,G.EnemyMgr.all());G.Combat.resolve(dt,p,G.Game.st.time+j*dt);G.Combat.updateFields(dt);G.FX.update(dt);}
      const expected=v.fullHp?1-v.fullHp*(1-frac):v.lowHp?1+(v.lowHp-1)*(1-frac):reset?1:v.ramp?1+v.ramp*Math.min(i,v.rampMax):(i+1)%v.combo===0?v.comboK:1;
      rows.push({factor,expected,damage:start-target.hp,frac,reset});
     }
     effects.push({id:q.id,rows});
    }
    const status=[];
    for(const id of statusIds){
     const q=profiles.find(q=>q.id===id),owner=q.only?.[0]||25,m=G.Moves.instance(id,1);
     seed=34891;simMs+=5000;simTime+=5;G.EnemyMgr.clear();G.Projectiles.clear();G.Combat.clearFields();G.Hazards.clear();G.Pickups.clear();G.PKMSVVFusionPilot?.reset(p);
     p.mon=G.DEX_BY[owner];p.dex=owner;p.moves=[m];p.slots=[[m]];p.active=0;p.statsTaken={};p.item=null;p.power=null;
     p.baseAtk=1.3;p.atkMul=1;p.cdMul=1;p.critChance=0;p.x=spot.x;p.y=spot.y;p.aim=0;p.moveAngle=0;p.manualAim=false;p.invuln=2000;p.dead=false;p.hp=p.maxHp*.5;
     for(const b of Object.values(p.buffs||{})){b.n=0;b.t=0;b.amount=0;}
     function makeEnemy(x,y){const def={dex:q.type==='ghost'?25:19,hp:1000000,spd:0,dmg:1,xp:0,behavior:'chase',pkmsvvExploreBoss:true};const e=new G.Enemy(def,x,y,{hp:1,spd:1,dmg:1},false);e.pkmsvvExploreBoss=true;G.EnemyMgr.add(e);delete e.pkmsvvExploreBoss;delete e.def.pkmsvvExploreBoss;return e;}
     const e=makeEnemy(p.x+(q.kind==='mine'?10:q.kind==='trail'?15:q.kind==='boomerang'?18:38),p.y),other=['gunk-shot','confuse-ray','incinerate','magnet-bomb'].includes(id)?makeEnemy(p.x+38,p.y+(['incinerate','magnet-bomb'].includes(id)?32:47)):null,hp=p.hp,start=e.hp,otherStart=other?.hp;
     p.target=e;G.EnemyMgr.rebuildGrid();G.Camera.x=p.x;G.Camera.y=p.y;G.Camera.follow(p.x,p.y,1/30);
     G.Combat.tick(1/30,p,simTime);if(G.PKMSVVDash.isActive(m)&&!G.Combat.manualDash(p,0))throw Error('Status dash failed '+id);
     let hit=0,zone=null,stun=0,shred=0,burn=0,poison=0,slow=0,zoneTicks=0,afterHitHp=null;
     const fx=G.PKMSVV3DSStage6ProjectileFX;
     for(let i=0;i<(q.kind==='mine'?Math.ceil((q.stats.dur+1)*30):120);i++){
      simMs+=1000/30;simTime+=1/30;G.Projectiles.update(1/30,p,G.EnemyMgr.all());G.Combat.resolve(1/30,p,simTime);
      if(e.hp<start&&afterHitHp===null){afterHitHp=e.hp;hit=i+1;}
      const z=fx.zones.find(z=>z.december===id);if(z&&!zone)zone={r:z.r,life:z.life,type:z.type,saltSlow:z.saltSlow};
      const before=e.hp;G.Combat.updateFields(1/30);G.FX.update(1/30);if(z&&e.hp<before)zoneTicks++;
      stun=Math.max(stun,e._pkmsvv3dsStunT||0,e.stunT||0);shred=Math.max(shred,e.pkmsvv3dsShredT||0);burn=Math.max(burn,e.burn||0);poison=Math.max(poison,e.poison||0);slow=Math.max(slow,e.slow||0);
     }
     status.push({id,damage:start-e.hp,healed:p.hp-hp,stun,shred,burn,poison,slow,zone,zoneTicks,zoneExpired:!fx.zones.some(z=>z.december===id),splash:other?otherStart-other.hp:0,hit});
    }
    const hex=[];
    if(profiles.some(q=>q.id==='venoshock')){
     for(const poisoned of [false,true]){
      seed=34891;simMs+=5000;simTime+=5;G.EnemyMgr.clear();G.Projectiles.clear();G.Combat.clearFields();G.Hazards.clear();G.Pickups.clear();G.PKMSVVFusionPilot?.reset(p);
      const m=G.Moves.instance('venoshock',1);Object.assign(p,{mon:G.DEX_BY[25],dex:25,moves:[m],slots:[[m]],active:0,statsTaken:{},item:null,power:null,baseAtk:1.3,atkMul:1,cdMul:1,critChance:0,x:spot.x,y:spot.y,aim:0,moveAngle:0,manualAim:false,invuln:2000,dead:false,hp:p.maxHp});
      for(const b of Object.values(p.buffs||{})){b.n=0;b.t=0;b.amount=0;}
      const def={dex:19,hp:1000000,spd:0,dmg:1,xp:0,behavior:'chase',pkmsvvExploreBoss:true},e=new G.Enemy(def,p.x+38,p.y,{hp:1,spd:1,dmg:1},false);
      e.pkmsvvExploreBoss=true;G.EnemyMgr.add(e);delete e.pkmsvvExploreBoss;delete e.def.pkmsvvExploreBoss;
      if(poisoned)e.applyPoison(1);
      p.target=e;G.EnemyMgr.rebuildGrid();G.Camera.x=p.x;G.Camera.y=p.y;const hp=e.hp;m.t=0;G.Combat.tick(1/30,p,simTime);
      hex.push({poisoned,damage:hp-e.hp,poison:e.poison||0});
     }
    }
    G.EnemyMgr.clear();G.Projectiles.clear();G.Combat.clearFields();G.Hazards.clear();
    return {results,effects,status,hex};
   }finally{Object.defineProperty(G.Game.st,'time',timeOwn);Math.random=oldRandom;if(perfOwn)Object.defineProperty(performance,'now',perfOwn);else delete performance.now;}
  },{profiles:damageProfiles,statusIds});
  const {results:combat,effects,status,hex}=sample;
  console.log('DECEMBER_NATIVE_DAMAGE_REPORT='+JSON.stringify(combat));
  if(alpha){
   const out=path.resolve('dist/v4-audit');fs.mkdirSync(out,{recursive:true});
   fs.writeFileSync(path.join(out,'v4-native-combat-measured.json'),JSON.stringify({combat,effects,status,hex,errors},null,2));
   console.log('V4_NATIVE_EFFECT_MEASUREMENTS='+JSON.stringify({effects,status,hex}));
  }
  assert.equal(combat.length,damageProfiles.length);
  for(const r of combat){assert.ok(Number.isFinite(r.effectiveCd)&&r.effectiveCd>0,r.id+' invalid cooldown');assert.ok(r.damage>0&&r.casts>0,r.id+' did not cast and hit: '+JSON.stringify(r));}
  assert.deepEqual(errors,[]);
  console.log('DECEMBER_NATIVE_DAMAGE_PASS='+combat.length);
  const recoil=combat.filter(r=>r.recoilRate>0);assert.equal(recoil.length,profiles.profiles.filter(p=>p.stats.recoil>0).length);
  for(const r of recoil){const expected=Math.max(1,r.hpStart-r.casts*Math.max(1,r.maxHp*r.recoilRate));assert.ok(Math.abs(r.hpEnd-expected)<1e-6,r.id+' recoil mismatch '+JSON.stringify({expected,...r}));}
  console.log('DECEMBER_NATIVE_RECOIL_PASS='+JSON.stringify(recoil.map(r=>({id:r.id,casts:r.casts,rate:r.recoilRate,hpLost:r.hpStart-r.hpEnd}))));
  console.log('DECEMBER_NATIVE_DYNAMIC_REPORT='+JSON.stringify(effects));
  assert.equal(effects.length,profiles.profiles.filter(p=>['fullHp','lowHp','ramp','combo'].some(k=>Object.hasOwn(p.stats,k))).length);
  for(const e of effects){const base=e.rows[0].damage/e.rows[0].expected;assert.ok(base>0,e.id+' no base damage');for(const r of e.rows){assert.ok(Math.abs(r.factor-r.expected)<1e-8,e.id+' wrong dynamic multiplier '+JSON.stringify(r));assert.ok(Math.abs(r.damage-base*r.expected)<=Math.max(2,base*r.expected*.075),e.id+' native HP mismatch '+JSON.stringify({base,...r}));}}
  console.log('DECEMBER_NATIVE_DYNAMIC_PASS='+effects.length);
  console.log('DECEMBER_NATIVE_STATUS_REPORT='+JSON.stringify(status));
  assert.equal(status.length,statusIds.length);for(const r of status)assert.ok(r.damage>0,r.id+' no real damage');
  const at=id=>status.find(r=>r.id===id);
  assert.ok(at('bitter-blade').healed>0&&at('bitter-blade').burn>0,JSON.stringify(at('bitter-blade')));
  assert.equal(at('brick-break').shred,3);assert.equal(at('iron-head').shred,2.5);
  assert.equal(at('smack-down').shred,3);assert.equal(at('smack-down').stun,.5);
  const salt=at('salt-cure'),gunk=at('gunk-shot');
  assert.ok(salt.zone&&salt.zone.r===30&&salt.zone.life===3&&salt.zone.type==='rock'&&salt.zoneTicks>=2&&salt.zoneExpired&&salt.slow>=.3&&salt.poison===0,JSON.stringify(salt));
  assert.ok(gunk.zone&&gunk.zone.r===36&&gunk.zone.life===3&&gunk.zone.type==='poison'&&gunk.zoneTicks>=2&&gunk.zoneExpired&&gunk.poison>0&&gunk.splash>0,JSON.stringify(gunk));
  if(alpha){
   for(const id of ['nuzzle','sweet-kiss','hypnosis'])assert.ok(at(id).stun>0,id+' no stun '+JSON.stringify(at(id)));
   for(const id of ['horn-leech','leech-life'])assert.ok(at(id).healed>0,id+' no healing '+JSON.stringify(at(id)));
   for(const id of ['v-create','temper-flare'])assert.ok(at(id).burn>0,id+' no burn '+JSON.stringify(at(id)));
   assert.ok(at('snarl').slow>=.35,'Snarl did not slow');assert.ok(at('poison-fang').poison>0,'Poison Fang did not poison');
   for(const id of ['oblivion-wing','dream-eater'])assert.ok(at(id).healed>0,id+' no aura healing '+JSON.stringify(at(id)));
   assert.ok(at('struggle-bug').slow>=.4,'Struggle Bug did not slow');
   assert.ok(at('shell-trap').burn>0,'Shell Trap did not burn');
   assert.ok(at('confuse-ray').stun>0&&at('confuse-ray').splash>0,'Confuse Ray did not stun and rebound '+JSON.stringify(at('confuse-ray')));
   for(const id of ['overheat','incinerate','sandsear-storm'])assert.ok(at(id).burn>0,id+' no burn '+JSON.stringify(at(id)));
   assert.ok(at('poison-tail').poison>0,'Poison Tail did not poison');
   assert.ok(at('electroweb').slow>=.7,'Electroweb did not slow');assert.ok(at('grudge').slow>=.5,'Grudge did not slow');
   for(const id of ['incinerate','magnet-bomb'])assert.ok(at(id).splash>0,id+' no splash '+JSON.stringify(at(id)));
   assert.equal(at('razor-shell').shred,2.5);assert.ok(at('thief').healed>0,'Thief did not heal '+JSON.stringify(at('thief')));
   assert.ok(at('fire-pledge').burn>0,'Fire Pledge did not burn');
   assert.ok(at('parting-shot').slow>=.5,'Parting Shot did not slow');
   assert.ok(at('sludge-wave').poison>0,'Sludge Wave did not poison');
   for(const [id,slow] of [['thunder-cage',.5],['mud-sport',.45],['curse',.3],['torment',.3]])assert.ok(at(id).slow>=slow,id+' did not slow '+JSON.stringify(at(id)));
   assert.equal(hex.length,2);assert.ok(hex[0].damage>0&&hex[1].poison>0&&Math.abs(hex[1].damage-2*hex[0].damage)<=2,'Venoshock hex mismatch '+JSON.stringify(hex));console.log('V4_VENOSHOCK_HEX_PASS='+JSON.stringify(hex));
  }
  assert.deepEqual(errors,[]);console.log('DECEMBER_NATIVE_STATUS_PASS='+status.length);
  if(integrated){
   const out=path.resolve(alpha?'dist/v4-audit':'dist/december-integrated-qa');fs.mkdirSync(out,{recursive:true});
   fs.writeFileSync(path.join(out,alpha?'v4-native-combat.json':'all-105-native.json'),JSON.stringify({scope:process.env.PKMSVV_V4_RELEASE==='1'?'source-compiled V4 release, no overlay':alpha?'isolated V4 source-compiled Alpha, no overlay':'source-compiled Build54, no overlay',registry:after.report,combat,effects,status,hex},null,2));
   console.log(alpha?'V4_NATIVE_COMBAT_PASS='+JSON.stringify({moves:combat.length,newMoves:alphaProfiles().filter(p=>p.support!==true).length,supportMoves:alphaProfiles().filter(p=>p.support===true).length,dynamic:effects.length,status:status.length}):'DECEMBER_INTEGRATED_ALL_105_PASS');
  }
  // Actual network authority, packages, complete learning UI and physical
  // device QA remain separate gates. Never publish from this test.
 }finally{await browser?.close();await server.close();if(!integrated){fs.rmSync(qaScript,{force:true});fs.rmSync(fxScript,{force:true});}}
})().catch(e=>{console.error(e);process.exitCode=1;});
