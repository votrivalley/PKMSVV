/* Native Christmas encounter. One local solo actor, bounded summons, no extra
 * battle loop, no mutation of the regional boss or shared enemy definitions. */
(function(){
 'use strict';
 const CONFIG=Object.freeze({dex:460,guard:361,scout:225,starts:1200,latest:1620,retreat:1770,phase2:.65,phase3:.30,lock:1.25,guardSeconds:20,tickets:2});
 const stats=index=>({hp:42000+10000*index,dmg:34+4*index,guardHp:1200+350*index,scoutHp:900+250*index});
 if(typeof module!=='undefined'&&module.exports)module.exports={CONFIG,stats};
 if(typeof G==='undefined'||G.PKMSVV_DECEMBER_EVENT_QA!==true||!G.Enemy?.prototype)return;
 const tr=(vi,en)=>(G?.PKMSVVLocale?.text?.(vi,en)??(G.I18n?.lang==='en'?en:vi));
 const defs=new WeakMap(),actors=new WeakMap(),runs=new WeakMap();
 let encounter=null;
 const stamp=()=>G.PKMSVVSeason?.state?.();
 const isolated=()=>!G.Coop?.active&&!G.Coop?.isHost&&!G.Rift?.inArena&&!G.Judgment?.active&&!G.Royale?.active&&!G.EggRush?.active&&!G.PKMSVVArenaSolo?.active&&!G.PKMSVVChampionArena?.active&&!G.PKMSVVArenaPvp?.active&&!G.PKMSVVBerryRescue?.active;
 const eligible=()=>{const s=stamp();return isolated()&&s?.active===true&&s.mode==='solo'&&s.seasonId==='winter-lights-2026'&&G.PKMSVVQuickRegion?.active===true;};
 const owns=s=>s===encounter&&!s.retired&&eligible()&&G.PKMSVVQuickRegion.selectedRegion===s.index;
 const present=e=>!!e&&G.EnemyMgr?.get?.(e.id)===e;
 const alive=e=>present(e)&&!e.dead&&e.hp>0;
 const guards=s=>s.guards.filter(alive);
 const say=(vi,en)=>G.Spawner?.say?.(tr(vi,en),3.2,true);
 function assetsReady(){
  return [CONFIG.dex,CONFIG.guard,CONFIG.scout].every(d=>G.DEX_BY?.[d]&&G.SPRITE_META?.[d]?.a?.Idle&&G.SPRITE_META[d].a.Walk);
 }
 function allowsDefinition(def,index){const s=defs.get(def);return !!s&&owns(s)&&s.index===index;}
 function isActor(e,index){const s=actors.get(e);return !!s&&owns(s)&&s.index===index;}
 function make(s,dex,x,y,hp,dmg,boss,behavior){
  const def={dex,name:G.DEX_BY[dex].name,hp,spd:boss?88:75,dmg,xp:0,behavior,shotDmg:dmg,shotCd:3};
  defs.set(def,s);
  const e=new G.Enemy(def,x,y,{hp:1,dmg:1,spd:1},boss);
  if(e.dex!==dex||e.remote)throw Error('Wrong winter actor identity');
  actors.set(e,s);
  e.atkType='ice';e.pkmsvvWinterActor=true;
  e.hp=e.maxHp=hp;
  // Keep the actual native actor, hitbox, animation and drops. Only the
  // event-owned actors bypass the Explore generation filter.
  G.EnemyMgr.add(e);
  if(!present(e))throw Error('Winter actor was not registered');
  G.Sprites?.preload?.([dex],4000);
  return e;
 }
 function cancelHazards(s){
  for(const h of G.Hazards?.all||[])if(h.pkmsvvWinterOwner===s.boss?.id&&!h.hit){h.hit=true;h.end=0;}
 }
 function remove(e){if(alive(e))G.EnemyMgr.removeRemote(e.id,false);}
 function retire(s,escaped=false){
  if(!s||s.retired)return;
  cancelHazards(s);
  // removeRemote(false) is the native non-death removal path: no kills,
  // coins, XP or regional badge from a retreat. Never remove other actors.
  if(!s.completed)remove(s.boss);
  for(const e of s.guards)remove(e);
  for(const e of s.scouts)remove(e);
  s.retired=true;
  if(escaped)say('Vua Tuyết đã rút lui. Chuẩn bị đối đầu Boss vùng!','The Snow King withdrew. Prepare for the regional boss!');
 }
 function spawn(run){
  if(!assetsReady()||!G.EnemyMgr?.get||!G.EnemyMgr?.removeRemote||!G.Pickups?.drop)return false;
  const hero=G.Game?.player,st=stats(run.index);
  if(!hero||!Number.isFinite(hero.x)||!Number.isFinite(hero.y))return false;
  const s={index:run.index,boss:null,phase:1,lock:0,guardTime:0,guards:[],scouts:[],casts:0,completed:false,retired:false,rewarded:false,st};
  encounter=s;runs.set(run,s);
  try{
   s.boss=make(s,CONFIG.dex,hero.x+190,hero.y-70,st.hp,st.dmg,true,'tank');
   s.boss.name=tr('Abomasnow - Vua Tuyết','Abomasnow - Snow King')+' · 1/3';
   say('❄ VUA TUYẾT XUẤT HIỆN! Né đòn băng!','❄ THE SNOW KING APPEARS! Dodge the ice!');
   G.UI?.toast?.(tr('Boss Noel · 3 giai đoạn · hạ trước phút 29:30','Christmas boss · 3 phases · defeat before 29:30'),3500);
   return true;
  }catch(err){retire(s);console.warn('[Winter boss] spawn failed',err);return false;}
 }
 function tick(run,elapsed){
  const s=runs.get(run);
  if(s){
   if(s.retired)return false;
   if(s.completed){retire(s);return false;}
   if(elapsed>=CONFIG.retreat||!alive(s.boss)){retire(s,elapsed>=CONFIG.retreat);return false;}
   return true;
  }
  if(!eligible()||!run.badgeClaimed||!run.badgeBoss?.dead||run.finalBoss||
   !Number.isFinite(elapsed)||elapsed<CONFIG.starts||elapsed>=CONFIG.latest||G.EnemyMgr?.bossAlive?.())return false;
  return spawn(run);
 }
 function end(run){const s=runs.get(run);if(s)retire(s);if(encounter===s)encounter=null;}
 function summon(s,dex,count,target,hp,dmg){
  const e=s.boss;
  for(let i=0;i<count;i++){
   const a=(i/count)*Math.PI*2+.4;
   try{target.push(make(s,dex,e.x+Math.cos(a)*105,e.y+Math.sin(a)*105,hp,dmg,false,dex===CONFIG.scout?'ranged':'chase'));}
   catch(err){console.warn('[Winter boss] summon failed',err);}
  }
 }
 function shift(e,s){
  if(!owns(s)||s.phase>=3)return false;
  s.phase++;s.lock=CONFIG.lock;
  e.hp=Math.round(e.maxHp*(s.phase===2?CONFIG.phase2:CONFIG.phase3));
  e.name=tr('Abomasnow - Vua Tuyết','Abomasnow - Snow King')+' · '+s.phase+'/3';
  e.stunT=0;e.slowT=0;e.slow=0;e.jump=null;e.kx=e.ky=0;e.shield=e.shieldT=0;
  cancelHazards(s);e.bossInit?.();if(e.ai){e.ai.cast=null;e.ai.cd=1.5;e.ai.fury=s.phase===3;}
  if(s.phase===2){
   summon(s,CONFIG.guard,3,s.guards,s.st.guardHp,Math.max(12,s.st.dmg*.45));
   s.guardTime=guards(s).length?CONFIG.guardSeconds:0;
   if(s.guardTime)e.shield=Math.round(e.maxHp*.18);
   say('Giai đoạn 2: Khiên Băng! Hạ Snorunt để phá khiên!','Phase 2: Ice Shield! Defeat Snorunt to break it!');
  }else{
   e.spd*=1.12;e.dmg*=1.18;
   summon(s,CONFIG.scout,2,s.scouts,s.st.scoutHp,Math.max(12,s.st.dmg*.5));
   say('Giai đoạn 3: Bão Tuyết! Delibird tới tiếp viện!','Phase 3: Blizzard! Delibird reinforcements!');
  }
  G.FX?.ring?.(e.x,e.y,10,130,'#bcefff',.7,4);
  return true;
 }
 const bossState=e=>{const s=actors.get(e);return s?.boss===e&&!s.retired?s:null;};
 const protectedByGuards=s=>s.phase===2&&s.guardTime>0&&guards(s).length>0;
 const locked=s=>s.lock>0||protectedByGuards(s);
 const threshold=s=>s.phase===1?CONFIG.phase2:s.phase===2?CONFIG.phase3:0;
 const proto=G.Enemy.prototype;
 function wrap(key,fn){const prev=proto[key];if(typeof prev==='function')proto[key]=function(...args){return fn.call(this,prev,args);};}
 wrap('hurt',function(prev,args){
  const s=bossState(this);if(!s||!owns(s)||this.dead)return prev.apply(this,args);
  if(locked(s))return;
  // Cap only the phase-crossing portion of a real hit. Do not report
  // impossible overflow damage to the native DPS-based boss AI.
  if(s.phase<3&&Number.isFinite(Number(args[0]))){
   const floor=Math.round(this.maxHp*threshold(s));
   const cap=Math.max(1,this.hp-floor+Math.max(0,Number(this.shield)||0));
   args[0]=Math.min(Number(args[0]),cap);
  }
  const result=prev.apply(this,args);
  if(s.phase<3&&!this.dead&&this.hp<=Math.round(this.maxHp*threshold(s)))shift(this,s);
  return result;
 });
 wrap('die',function(prev,args){
  const s=bossState(this);if(!s||!owns(s)||this.dead)return prev.apply(this,args);
  if(locked(s)){this.hp=Math.max(1,this.hp);return;}
  if(s.phase<3){if(this.hp<=Math.round(this.maxHp*threshold(s)))shift(this,s);return;}
  if(this.hp>0)return;
  const result=prev.apply(this,args);
  if(this.dead&&this.hp<=0&&!s.completed){
   s.completed=true;cancelHazards(s);
   // Native one-per-actor death still supplies its normal coin/item drop.
   // Two ordinary ticket pickups are the extra event reward per victory.
   // No direct wallet writes, no new permanent receipt or egg grant.
   if(!s.rewarded){
    s.rewarded=true;
    for(const dx of [-22,22])G.Pickups.drop('ticket',this.x+dx,this.y-14,1);
   }
   say('VUA TUYẾT BẠI TRẬN! Nhặt 2 vé thưởng Noel!','SNOW KING DEFEATED! Collect 2 Christmas bonus tickets!');
  }
  return result;
 });
 wrap('update',function(prev,args){
  const s=bossState(this),dt=Number(args[0]);
  if(s&&owns(s)&&!this.dead&&Number.isFinite(dt)&&dt>0){
   s.lock=Math.max(0,s.lock-dt);
   if(s.phase===2&&s.guardTime>0){
    s.guardTime=Math.max(0,s.guardTime-dt);
    if(!protectedByGuards(s)){s.guardTime=0;this.shield=this.shieldT=0;
     say('Khiên Băng đã vỡ! Tấn công Vua Tuyết!','Ice Shield broken! Attack the Snow King!');}
   }
  }
  return prev.apply(this,args);
 });
 wrap('bossMove',function(prev,args){const s=bossState(this);return s&&owns(s)&&s.lock>0?[0,0,'Idle']:prev.apply(this,args);});
 wrap('hazard',function(prev,args){const s=bossState(this);if(s&&owns(s)&&args[0])args[0]={...args[0],pkmsvvWinterOwner:this.id};return prev.apply(this,args);});
 wrap('bossStart',function(prev,args){
  const s=bossState(this),pl=args[1];
  if(!s||!owns(s)||this.dead||!pl||!this.ai||s.lock>0||++s.casts%2===0)return prev.apply(this,args);
  const wind=s.phase===3?1.1:1.35,ang=Math.atan2(pl.y-this.y,pl.x-this.x);
  this.ai.cast={id:'pkmsvv-winter-ice',t:0,wind,after:.65,ang};
  const base={delay:wind,dmg:Math.max(1,this.dmg*1.05),type:'ice',color:'#91dbff',cat:'special'};
  if(s.phase===3&&s.casts%4===1){
   this.hazard({...base,kind:'beam',x:this.x,y:this.y,angle:ang,len:410,w:54});
   this.anim.play('Charge',{speed:1});
  }else{
   const offsets=s.phase===1?[0]:[-105,0,105];
   for(const d of offsets)this.hazard({...base,kind:'zone',x:pl.x-Math.sin(ang)*d,y:pl.y+Math.cos(ang)*d,r:s.phase===1?60:42});
   this.anim.play('Shoot');
  }
 });
 // Prevent permanent crowd-control lock without granting status immunity.
 wrap('applyStun',function(prev,args){const s=bossState(this);if(s&&owns(s))args[0]=Math.min(.6,Math.max(0,Number(args[0])||0));return prev.apply(this,args);});
 wrap('applySlow',function(prev,args){const s=bossState(this);if(s&&owns(s)){args[0]=Math.min(.40,Math.max(0,Number(args[0])||0));args[1]=Math.min(1.2,Number(args[1]??1.2));}return prev.apply(this,args);});
 function status(){const s=encounter;return s?{id:s.boss?.id,dex:s.boss?.dex,phase:s.phase,lock:s.lock,guards:guards(s).map(e=>e.id),scouts:s.scouts.filter(alive).map(e=>e.id),guardTime:s.guardTime,completed:s.completed,retired:s.retired,rewarded:s.rewarded}:null;}
 G.PKMSVVWinterBoss=Object.freeze({CONFIG,stats,assetsReady,tick,end,isActor,allowsDefinition,status});
})();
