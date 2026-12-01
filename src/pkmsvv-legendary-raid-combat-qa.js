/* Isolated native Mewtwo combat pilot. Uses actual Game/Enemy/Combat/Hazards.
 * Separate practice and rewarded QA routes; no ordinary Survival settlement or AI.
 * Source-level endRun guard is installed only in QA build. */
(function(){
 'use strict';
 const LIMIT=480,LOCK=1.25,FLOORS=Object.freeze([.65,.30,0]);
 const PROFILES=Object.freeze({
  normal:Object.freeze({hp:4800,dmg:26,spd:92}),
  shiny:Object.freeze({hp:7200,dmg:34,spd:101})
 });
 const phaseHp=(max,phase)=>Math.round(max*(FLOORS[phase-1]??0));
 function boundedDamage(amount,hp,max,phase,shield=0){
  if(!Number.isFinite(amount)||amount<=0)return 0;
  return phase<3?Math.min(amount,Math.max(1,hp-phaseHp(max,phase)+Math.max(0,shield||0))):amount;
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={LIMIT,LOCK,FLOORS,PROFILES,phaseHp,boundedDamage};
 if(typeof G==='undefined'||typeof document==='undefined'||!G.PKMSVVLegendaryRaidQA)return;
 const tr=(vi,en)=>G.I18n?.lang==='en'?en:vi;
 let run=null,last=null,pending=null;
 const idleMenu=()=>G.Game?.state==='ui'&&G.UI?.isOpen?.('scr-menu')===true;
 const otherMode=()=>!!(G.Coop?.active||G.Coop?.isHost||G.Social?.room||G.Royale?.active||G.EggRush?.active||G.PKMSVVQuickRegion?.active||G.PKMSVVChampionArena?.active||G.PKMSVVArenaSolo?.active||G.PKMSVVArenaPvp?.active||G.PKMSVVBerryRescue?.active||G.PKMSVVFossilExpedition?.session);
 function canStart(dex,variant,reward=false){
  if(run||!idleMenu()||otherMode()||G.DB?.mode!=='local'||G.DB?.guest||!G.PKMSVVStory?.endgameUnlocked?.()||dex!==150||!Object.hasOwn(PROFILES,variant))return false;
  const s=G.DB.save,c=G.PKMSVVLegendaryRaidQA.catalog().find(x=>x.dex===dex);
  if(!(s?.owned?.[s.partner]&&G.DEX_BY?.[s.partner]&&c?.normal&&(variant==='normal'||c.hunt)))return false;
  if(reward===true){
   if(pending||!globalThis.crypto?.getRandomValues||!G.Shop?.transaction||!G.PKMSVVLegendaryRaidRewardsQA)return false;
   try{G.PKMSVVLegendaryRaidRewardsQA.validateProfile(s);}catch(_){return false;}
   return variant==='normal'?c.progress==='normal':c.progress==='hunt';
  }
  return reward===false;
 }
 function clearCombat(){
  G.EnemyMgr?.clear?.();G.Pickups?.clear?.();G.Projectiles?.clear?.();G.Combat?.clearFields?.();G.Hazards?.clear?.();
 }
 function valid(s){return !!s&&s===run&&s.profile===G.DB?.save&&s.player===G.Game?.player;}
 function cleanup(s){
  if(s!==run)return;
  run=null;document.getElementById('pkmsvv-raid-practice-hud')?.remove();
  clearCombat();G.World?.setArena?.(null);
  if(Number.isFinite(s.biome))G.World?.setBiome?.(s.biome,true);
 }
 function secureDraw(){
  const bytes=globalThis.crypto.getRandomValues(new Uint8Array(16));
  const roll=globalThis.crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
  return {receipt:Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join(''),roll};
 }
 function saveAward(s,request){
  if(G.DB?.save!==s||G.DB.guest||G.DB.mode!=='local')return null;
  return G.PKMSVVLegendaryRaidRewardsQA?.settle(s,request,G.DB,G.Shop)||null;
 }
 // Retry the SAME pre-rolled receipt after a local save error. No reroll,
 // no duplicate award, no new rewarded battle while a receipt is pending.
 function retryAward(){
  if(run||!pending||!idleMenu()||G.DB.save!==pending.profile)return false;
  const result=saveAward(pending.profile,pending.request);
  if(!result)return false;
  last=Object.freeze({...pending.result,reward:result,rewardPending:false});pending=null;return true;
 }
 function discardAward(){
  if(run||!pending||!idleMenu())return false;
  last=Object.freeze({...pending.result,rewardPending:false,rewardDiscarded:true});
  pending=null;return true;
 }
 function finish(s,reason){
  if(!valid(s)||s.ending)return false;
  s.ending=true;
  // Finish outside the native simulation stack. Keep active guard true
  // until cleanup, so native death/quit callbacks never pay survival loot.
  queueMicrotask(()=>{
   if(s!==run)return;
   const earned=s.reward===true&&reason==='win'&&valid(s)&&s.phase===3&&s.boss?.dead===true&&s.boss.hp<=0&&!s.player.dead&&s.elapsed<LIMIT;
   const outcome={dex:s.dex,variant:s.variant,reason,seconds:s.elapsed,phase:s.phase,rewardedMode:s.reward===true,reward:null,rewardPending:false};
   // The private run owner is the only caller. All conditions are checked
   // again by planClear at actual settlement, after victory, before commit.
   const request=earned?Object.freeze({dex:s.dex,variant:s.variant,reason:'win',...s.draw}):null;
   cleanup(s);G.Game?.toUI?.();
   if(request){
    const reward=saveAward(s.profile,request);
    if(reward)outcome.reward=reward;
    else{outcome.rewardPending=true;pending={profile:s.profile,request,result:{...outcome}};}
   }
   last=Object.freeze(outcome);
   G.Flow?.goMenu?.();
   void G.PKMSVVLegendaryRaidQA.open();
  });
  return true;
 }
 function interceptEnd(dead){
  if(!run)return false;
  if(!run.ending)finish(run,dead?'lost':'quit');
  return true;
 }
 function paint(s){
  const bar=document.getElementById('pkmsvv-raid-practice-hud');
  if(!bar)return;
  const remaining=Math.max(0,Math.ceil(LIMIT-s.elapsed)),p=s.phase;
  const hp=Math.max(0,Math.ceil(s.boss?.hp||0)),max=s.boss?.maxHp||1;
  bar.querySelector('strong').textContent='Mewtwo'+(s.variant==='shiny'?' Shiny':'')+' · '+tr('Giai đoạn ','Phase ')+p+'/3';
  bar.querySelector('small').textContent=Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')+' · '+(s.lock>0?tr('Chuyển phase','Transition'):hp.toLocaleString()+' / '+max.toLocaleString()+' HP');
  bar.querySelector('progress').value=hp/max;
 }
 function makeHUD(){
  const bar=document.createElement('div');bar.id='pkmsvv-raid-practice-hud';bar.setAttribute('translate','no');
  bar.innerHTML='<strong></strong><progress max="1" value="1"></progress><small></small>';document.body.append(bar);
 }
 function shift(s,e){
  if(!valid(s)||e!==s.boss||s.phase>=3||s.lock>0)return false;
  s.phase++;s.lock=LOCK;e.hp=phaseHp(e.maxHp,s.phase-1);e.dead=false;
  e.stunT=e.sleepT=e.slowT=e.slow=0;e.burn=e.burnT=e.poison=e.poisonT=0;e.jump=null;e.kx=e.ky=0;e.shield=e.shieldT=0;
  G.Hazards.clear();G.Projectiles.clear();
  e.bossInit?.();
  if(e.ai){e.ai.cast=null;e.ai.cd=1.6;e.ai.fury=s.phase===3;}
  if(s.phase===2){
   e.dmg=s.stats.dmg*1.08;
   G.Spawner?.say?.(tr('Giai đoạn 2 · Vực Tâm Linh! Né các vùng Psychic!','Phase 2 · Psychic Domain! Dodge the psychic zones!'),3,true);
  }else{
   e.spd=s.stats.spd*1.12;e.dmg=s.stats.dmg*1.22;
   G.Spawner?.say?.(tr('Giai đoạn 3 · Cuồng Nộ! Cẩn thận chùm tia!','Phase 3 · Fury! Watch the beam fan!'),3,true);
  }
  G.FX?.ring?.(e.x,e.y,12,150,'#c9a4ff',.8,5);
  paint(s);return true;
 }
 function installActor(s,e){
  const originalHurt=e.hurt,originalUpdate=e.update,originalStart=e.bossStart,originalEnd=e.bossEnd;
  e.pkmsvvRaidPractice=true;e.atkType='psychic';e.name='Mewtwo'+(s.variant==='shiny'?' Shiny':'');
  // Keep true Shiny identity and actual native sprite animator, but NEVER
  // call the ordinary shiny death grant. Practice is not a capture route.
  if(s.variant==='shiny'){e.shiny=true;e.anim=new G.Sprites.Animator(e.dex,e.scale,true);}
  e.hurt=function(amount,...rest){
   if(!valid(s)||s.ending||this.dead||s.lock>0)return;
   const hit=boundedDamage(amount,this.hp,this.maxHp,s.phase,this.shield);
   if(!hit)return;
   const out=originalHurt.call(this,hit,...rest);
   if(!this.dead&&s.phase<3&&this.hp<=phaseHp(this.maxHp,s.phase))shift(s,this);
   return out;
  };
  e.die=function(){
   if(!valid(s)||s.ending||this.dead||this.hp>0)return;
   if(s.lock>0){this.hp=Math.max(1,phaseHp(this.maxHp,s.phase-1));return;}
   if(s.phase<3){shift(s,this);return;}
   // The actual damage path has reached zero HP. Native Faint animation,
   // no call to Enemy.die() which would auto-capture a Shiny and drop loot.
   this.hp=0;this.dead=true;this.fade=.9;this.anim.play('Faint',{hold:true});
   G.FX?.burst?.(this.x,this.y-this.bodyH*.5,'#ffe69b',34,180);
   G.Audio?.sfx?.('bossDown');paint(s);
  };
  e.update=function(dt,...args){
   if(!valid(s)||s.ending)return;
   if(s.lock>0){s.lock=Math.max(0,s.lock-dt);this.anim.update(dt);return;}
   const out=originalUpdate.call(this,dt,...args);
   if(!this.dead&&s.phase<3&&this.hp<=phaseHp(this.maxHp,s.phase))shift(s,this);
   return out;
  };
  let casts=0;
  e.bossStart=function(id,pl){
   if(!valid(s)||s.ending||s.lock>0)return;
   casts++;
   // Real native telegraphs and hit/collision resolution; phase 2 alternates
   // zone rain, phase 3 alternates enraged native beam fan.
   if(s.phase===2&&casts%2===1)id='rain';
   if(s.phase===3&&casts%2===1)id='beam';
   return originalStart.call(this,id,pl);
  };
  e.bossEnd=function(...args){
   const out=originalEnd.apply(this,args);
   if(s.phase===3&&this.ai&&Number.isFinite(this.ai.cd))this.ai.cd=Math.max(.85,this.ai.cd*.85);
   return out;
  };
  for(const [key,cap] of [['applyStun',.6],['applySleep',.6]]){
   const old=e[key];if(typeof old==='function')e[key]=function(t,...args){return old.call(this,Math.min(cap,t),...args);};
  }
 }
 function start(dex,variant,reward=false){
  if(!canStart(dex,variant,reward))return false;
  let draw=null;
  if(reward===true)try{draw=secureDraw();}catch(_){return false;}
  const s={dex,variant,reward,draw,profile:G.DB.save,stats:PROFILES[variant],phase:1,lock:0,elapsed:0,player:null,boss:null,ending:false,starting:true,biome:G.World.biome,lastPaint:-1};
  run=s;last=null;G.PKMSVVLegendaryRaidQA.close();
  try{
   G.Game.startRun(null);s.player=G.Game.player;s.starting=false;
   if(!s.player||G.Game.state!=='playing')throw Error('Native Raid start was deferred');
   G.World?.setArena?.({tx:0,ty:0,r:22,type:'psychic'});
   if(G.Tiles?.arenaBiome)G.World.setBiome?.(G.Tiles.arenaBiome('psychic'),true);
   s.player.x=0;s.player.y=100;s.player.invuln=Math.max(3,s.player.invuln||0);
   clearCombat();
   const e=new G.Enemy({dex,name:'Mewtwo',hp:s.stats.hp,spd:s.stats.spd,dmg:s.stats.dmg,xp:0,behavior:'ranged',shotDmg:s.stats.dmg},s.player.x+195,s.player.y-100,{hp:1,spd:1,dmg:1},true);
   if(e.dex!==150||e.remote)throw Error('Wrong native Raid actor');
   s.boss=e;installActor(s,e);G.EnemyMgr.add(e);
   if(G.EnemyMgr.get(e.id)!==e)throw Error('Native Raid actor not registered');
   G.Sprites?.preload?.([dex],8000,variant==='shiny');
   makeHUD();paint(s);return true;
  }catch(err){
   console.warn('[Raid practice] startup failed',err);cleanup(s);
   G.Game?.toUI?.();G.Flow?.goMenu?.();return false;
  }
 }
 function status(){const s=run;return s?{dex:s.dex,variant:s.variant,bossId:s.boss?.id,phase:s.phase,lock:s.lock,seconds:s.elapsed,limit:LIMIT,ending:s.ending,rewardedMode:s.reward===true}:null;}
 function wrap(obj,key,fn){const old=obj?.[key];if(typeof old==='function')obj[key]=function(...args){return fn.call(this,old,args);};}
 // Native upgradesOf lazily writes an empty species upgrade bag. Raid must
 // only read the existing bag, so return a detached snapshot while active.
 wrap(G.DB,'upgradesOf',function(old,args){
  if(!run)return old.apply(this,args);
  const prior=G.DB.save?.pupg?.[args[0]];
  return prior&&typeof prior==='object'?JSON.parse(JSON.stringify(prior)):{};
 });
 // Disable only ambient Survival systems during this isolated arena.
 for(const obj of [G.Spawner,G.Events,G.Rift,G.Judgment,G.Interact,G.PKMSVV14,G.Orbs])
  wrap(obj,'update',function(old,args){return run?undefined:old.apply(this,args);});
 // Block every native pickup source and collection tick in reward-free
 // practice, including loot from destructible terrain. This is deliberately
 // limited to the active Raid, not an account-level toggle.
 for(const key of ['drop','dropXp','dropFirstOrb','update'])
  wrap(G.Pickups,key,function(old,args){return run?(key==='dropFirstOrb'?false:undefined):old.apply(this,args);});
 for(const key of ['kill','event','checkAch'])
  wrap(G.Progress,key,function(old,args){return run?undefined:old.apply(this,args);});
 wrap(G.Ranking,'runStarted',function(old,args){return run?undefined:old.apply(this,args);});
 wrap(G,'onShinyCaught',function(old,args){return run?undefined:old.apply(this,args);});
 wrap(G.PKMSVVEvo,'tick',function(old,args){return run?undefined:old.apply(this,args);});
 wrap(G.World,'setBiome',function(old,args){return run?.boss?undefined:old.apply(this,args);});
 wrap(G.EnemyMgr,'update',function(old,args){
  const out=old.apply(this,args),s=run,dt=Number(args[0]);
  if(!valid(s)||s.ending||!s.boss||G.Game.state!=='playing')return out;
  if(s.player.dead){finish(s,'lost');return out;}
  if(s.boss.dead&&s.boss.hp<=0&&s.phase===3){finish(s,'win');return out;}
  if(Number.isFinite(dt)&&dt>0)s.elapsed+=dt;
  if(s.elapsed>=LIMIT){finish(s,'timeout');return out;}
  const second=Math.floor(s.elapsed);if(second!==s.lastPaint){s.lastPaint=second;paint(s);}
  return out;
 });
 // External mode/scene transitions abandon practice without rewards. Own
 // synchronous start and our deferred result cleanup do not re-enter here.
 wrap(G.Game,'startRun',function(old,args){if(run&&!run.starting)cleanup(run);return old.apply(this,args);});
 wrap(G.Game,'toUI',function(old,args){if(run)cleanup(run);return old.apply(this,args);});
 wrap(G.Flow,'goMenu',function(old,args){if(run&&!run.starting)cleanup(run);return old.apply(this,args);});
 G.PKMSVVLegendaryRaidCombatQA=Object.freeze({LIMIT,PROFILES,canStart,start,interceptEnd,status,result:()=>last,retryAward,discardAward,get pendingAward(){return !!pending;},get active(){return !!run;}});
})();
