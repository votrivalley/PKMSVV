/* PKMSVV v1.5 — in-run support, affection and Ditto transformation cycles.
   Species and Shiny have independent chances, with rewards for max friendship. */
G.PKMSVVEggs=(()=>{
 const SPECIES=[
  {dex:172,role:'paralyze',period:10,power:1.1}, // Pichu — actual stun, not damage or slowdown
  {dex:447,role:'physical',period:13,power:.12}, // Riolu: physical attack buff
  {dex:173,role:'slow',period:10,power:.35}, // Cleffa: AoE slow
  {dex:360,role:'special',period:13,power:.12}, // Wynaut: special attack buff
  {dex:440,role:'heal',period:12,power:.035}, // Happiny: team healer
  {dex:438,role:'shield',period:15,power:.05}, // Bonsly
  {dex:175,role:'magnet',period:12,power:18}, // Togepi
  {dex:174,role:'sleep',period:12,power:1.6}, // Igglybuff: nearby sleep
  {dex:132,role:'ditto',period:1,power:1}, // Ditto 8%
  {dex:151,role:'mew',period:1,power:1}, // Mew 4%
  {dex:298,role:'speed',period:14,power:.15},
  {dex:433,role:'cleanse',period:18,power:1},
  {dex:406,role:'poison',period:12,power:1},
  {dex:240,role:'burn',period:12,power:1},
  {dex:236,role:'repel',period:13,power:140},
  {dex:446,role:'guard',period:20,power:.15},
  {dex:385,role:'wish',period:1,power:1} // Jirachi 4%
 ];
 const byDex=Object.fromEntries(SPECIES.map(x=>[x.dex,x]));
 const ADDED=Object.freeze([298,433,406,240,236,446,385]);
 const supportReady=dex=>!ADDED.includes(Number(dex))||!!(G.DEX_BY?.[dex]&&G.SPRITE_META?.[dex]?.a?.Idle&&G.SPRITE_META?.[dex]?.a?.Walk);
 const ordinarySpecies=()=>SPECIES.filter(x=>![132,151,385].includes(x.dex)&&supportReady(x.dex)).map(x=>x.dex);
 const isSuper=dex=>[151,385].includes(Number(dex));
 const COLLECT_TIME=2, NEST_RADIUS=38, HATCH_BASE=24, HATCH_MIN=32/3;
 const REPLACEMENT_MIN=20, REPLACEMENT_MAX=60;
 const SHINY_CAST_RATIO=2/3,SHINY_SKILL_POWER=2;
 const SHINY_CHANCE=.015, MIN_STAT=.5, MAX_STAT=.8, HIT_COOLDOWN=1.25, EGG_HIT_PENALTY=3, EGG_HIT_LOCKOUT=5;
 const DITTO_FORM=7,DITTO_REST=3;
 const SUPPORT_VISUAL_SCALE=.6, NEST_VISUAL_SCALE=.8;
 const FX_COLOR={attack:'#ffd472',physical:'#ffcf6f',special:'#b79bff',heal:'#66ffad',shield:'#6edaff',magnet:'#ffe078',slow:'#e99aff',sleep:'#7ac9ff',paralyze:'#ffdb55'};
 const tr=(vi,en)=>(G?.PKMSVVLocale?.text?.(vi,en)??(G.I18n?.lang==='en'?en:vi));
 let player=null,items=[],nests=[],trail=[],spawnAt=55,seq=0,kills=0,lv=1,runTime=0,lastDir={x:0,y:1},wasInArena=false;
 // Exactly two support slots from the first run, regardless of Chapter 3.
 // Preserve historical save flags but do not require or rewrite them.
 function limit(){return 2;}
 function unlocked(){return !!G.DB?.save;}
 function attackChannel(move){
  // Native move instances carry .cat, or keep category in .def/.move.
  const id=move?.id||move?.moveId||move?.def?.id;
  const data=G.Moves?.BY_ID?.[id]||G.Moves?.BY?.[id];
  const cat=move?.cat||move?.def?.cat||move?.move?.cat||data?.cat;
  return cat==='physical'?'pkmsvvSupportPhysical':
   cat==='special'?'pkmsvvSupportSpecial':null;
 }
 function applyAttackBuffs(pl){
  // The compiled engine calls pl.atkFor(move) for the real offensive
  // damage of every learned skill. Respect its category without globally
  // inflating both physical/special stats or changing any persistent save.
  if(!pl||typeof pl.atkFor!=='function')return false;
  if(pl.atkFor._pkmsvvSupportChannels)return true;
  const original=pl.atkFor;
  const wrapped=function(move,...args){
   const amount=original.call(this,move,...args);
   if(!(Number.isFinite(amount)&&amount>0))return amount;
   const channel=attackChannel(move),buff=channel&&this[channel];
   const now=Number(G.Game?.st?.time??0);
   const existing=buff&&Number.isFinite(now)&&now<Number(buff.until)?Math.max(0,Math.min(.6,Number(buff.amount)||0)):0;
   const wish=channel==='pkmsvvSupportPhysical'?timedValue(this,'physical',now):channel==='pkmsvvSupportSpecial'?timedValue(this,'special',now):0;
   return amount*(1+Math.max(existing,wish));
  };
  wrapped._pkmsvvSupportChannels=true;pl.atkFor=wrapped;return true;
 }
 const WISH_CHANNELS=Object.freeze(['physical','special','speed','guard']);
 const BUFF_MAX={physical:.30,special:.30,speed:.30,guard:.25};
 const clock=()=>Number(G.Game?.st?.time||0);
 function timedValue(pl,channel,now=clock()){
  const active=pl?.pkmsvvSupportTimed?.[channel],wish=pl?.pkmsvvWish;
  const value=b=>b&&Number.isFinite(now)&&now<b.until?Math.max(0,Math.min(BUFF_MAX[channel]||0,Number(b.amount)||0)):0;
  return Math.max(value(active),wish?.channel===channel?value(wish):0);
 }
 function speedFactor(pl){return 1+timedValue(pl,'speed');}
 function guardBonus(pl){return timedValue(pl,'guard');}
 function applyTimed(pl,dex,channel,amount,until,now=clock()){
  if(!pl||pl.dead||!Object.hasOwn(BUFF_MAX,channel)||!Number.isFinite(amount)||amount<=0||amount>BUFF_MAX[channel]||
     !Number.isFinite(until)||until<=now||until>now+10)return false;
  if(Number(dex)===385)pl.pkmsvvWish={channel,amount,until};
  else{
   if((dex===298&&channel!=='speed')||(dex===446&&channel!=='guard')||![298,446].includes(dex))return false;
   pl.pkmsvvSupportTimed=pl.pkmsvvSupportTimed||{};
   const old=pl.pkmsvvSupportTimed[channel];if(old?.until>now&&old.amount>amount)return false;
   pl.pkmsvvSupportTimed[channel]={amount,until};
  }
  if(channel==='physical'||channel==='special')applyAttackBuffs(pl);
  return true;
 }
 function extraCast(it,pl,send,now=clock(),random=Math.random){
  const dex=Number(it.dex),factor=Math.max(.5,Math.min(1,Number(it.statScale)||.65))*affinityMultiplier(dex)*(it.shiny?SHINY_SKILL_POWER:1);
  if([298,446,385].includes(dex)){
   let channel,amount,duration;
   if(dex===385){
    const roll=random();if(!Number.isFinite(roll)||roll<0||roll>=1)return false;
    channel=WISH_CHANNELS[Math.floor(roll*WISH_CHANNELS.length)];
    amount=Math.min(BUFF_MAX[channel],.18*factor);duration=castCooldown(it);
   }else{channel=dex===298?'speed':'guard';amount=Math.min(BUFF_MAX[channel],.15*factor);duration=dex===298?4:5;}
   const until=now+duration;if(!applyTimed(pl,dex,channel,amount,until,now))return false;
   send?.(channel,amount,until);
   const label={physical:tr('CÔNG VẬT LÝ','PHYSICAL UP'),special:tr('CÔNG ĐẶC BIỆT','SPECIAL UP'),speed:tr('TỐC ĐỘ','SPEED UP'),guard:tr('PHÒNG THỦ','GUARD UP')}[channel];
   const color={physical:'#ffd472',special:'#c4a4ff',speed:'#92e9ff',guard:'#ffe68a'}[channel];
   G.FX?.ring?.(pl.x,pl.y,7,52,color,.5,2);G.FX?.dmgText?.(pl.x,pl.y-36,label,color);
   it.effectFlash=.45;return true;
  }
  if(dex===433){
   if(!(pl.slowT>0))return false;pl.slowT=0;send?.('cleanse',0,now);
   G.FX?.ring?.(pl.x,pl.y,6,55,'#f6e7ff',.55,2);it.effectFlash=.45;return true;
  }
  if(![406,240,236].includes(dex))return false;
  const range=dex===236?115:130;
  const foes=(G.EnemyMgr?.all?.()||[]).filter(e=>!e.dead&&!e.remote&&G.U.dist2(e.x,e.y,pl.x,pl.y)<range*range)
    .sort((a,b)=>G.U.dist2(a.x,a.y,pl.x,pl.y)-G.U.dist2(b.x,b.y,pl.x,pl.y)).slice(0,6);
  let n=0;for(const e of foes){
   if(dex===406&&typeof e.applyPoison==='function'){e.applyPoison(it.shiny?2:1);n++;}
   else if(dex===240&&typeof e.applyBurn==='function'){e.applyBurn(it.shiny?2:1);n++;}
   else if(dex===236&&!e.boss&&!e.judge&&!e.pkmsvvBossGuard&&Number.isFinite(e.kx)&&Number.isFinite(e.ky)){
    const dx=e.x-pl.x,dy=e.y-pl.y,d=Math.hypot(dx,dy)||1,force=140*Math.min(1.5,affinityMultiplier(dex))*(it.shiny?1.25:1);
    e.kx+=dx/d*force;e.ky+=dy/d*force;n++;
   }
  }
  if(!n)return false;G.FX?.ring?.(pl.x,pl.y,8,range,dex===406?'#c78ce8':dex===240?'#ff9c62':'#d3f0ff',.55,2);
  it.effectFlash=.55;return true;
 }
 function begin(pl,coop){
  applyAttackBuffs(pl);
  player=pl;items=[];nests=[];trail=pl?[{x:pl.x,y:pl.y}]:[];spawnAt=55;seq=0;runTime=0;lastDir={x:0,y:1};wasInArena=!!G.Rift?.inArena;kills=pl?.kills||0;lv=pl?.level||1;
  if(!coop&&unlocked())G.Sprites?.preload?.(SPECIES.filter(s=>supportReady(s.dex)).map(s=>s.dex),7000);
 }
 const support=()=>items.filter(x=>x.hatched&&x.active&&x.hp>0);
 const occupied=()=>items.filter(x=>!x.hatched||(x.active&&x.hp>0)).length;
 const vacancy=()=>Math.max(0,limit()-occupied());
 function roleName(s){return {attack:tr('Tấn công','Attack'),physical:tr('Tăng công vật lý','Physical attack buff'),special:tr('Tăng công đặc biệt','Special attack buff'),sleep:tr('Gây ngủ','Sleep'),heal:tr('Hồi phục','Healing'),shield:tr('Tạo khiên','Shield'),magnet:tr('Hút vật phẩm','Magnet'),slow:tr('Làm chậm','Slow'),paralyze:tr('Tê liệt','Paralysis'),speed:tr('Tiếp sức','Speed boost'),cleanse:tr('Thanh tẩy','Cleanse'),poison:tr('Phấn độc','Poison'),burn:tr('Hơi nóng','Burn'),repel:tr('Hộ vệ','Repel'),guard:tr('Bảo vệ','Guard'),wish:tr('Điều ước','Wish')}[s.role]||s.role;}
 function nestSpawn(){
  if(!player||G.Rift?.inArena||nests.length>=1||vacancy()<=nests.length)return false;
  // At least one FULL camera diagonal from the player, plus a safety margin.
  // Also check the camera rectangle as its smooth follow can lag behind.
  const cam=G.Camera;
  const width=Number(cam?.w)>0?cam.w:768,height=Number(cam?.h)>0?cam.h:420;
  const screen=Math.hypot(width,height),minDistance=screen+80;
  for(let i=0;i<48;i++){
   const a=Math.random()*Math.PI*2,d=minDistance+Math.random()*screen*.65;
   const x=player.x+Math.cos(a)*d,y=player.y+Math.sin(a)*d;
   if(G.Camera?.sees?.(x,y,64))continue;
   if(G.World.isLiquid(x,y)||!G.World.isFree(x,y,18))continue;
   nests.push({id:++seq,x,y,age:0,collecting:0});
   G.Spawner?.say?.(tr('Một ổ trứng đã xuất hiện!','An egg nest has appeared!'),3);
   return true;
  }
  return false; // No valid ground: retry later; never force a nest into view.
 }
 function affinityFor(dex){return Math.min(999,Math.max(0,Math.floor(Number(G.DB?.save?.pkmsvvSupportBond?.[dex])||0)));}
 function affinityGoal(dex){return isSuper(dex)?25:Number(dex)===132?50:100;}
 function affinityPercent(dex){return Math.min(100,Math.floor(100*affinityFor(dex)/affinityGoal(dex)));}
 function maxAffinity(dex){return affinityFor(dex)>=affinityGoal(dex);}
 function affinityMultiplier(dex){return 1+.6*affinityPercent(dex)/100;}
 function castCooldown(it){return byDex[it.dex].period*(it.shiny?SHINY_CAST_RATIO:1)*
  (1-.45*affinityPercent(it.dex)/100);}
 function speciesChanceFor(dex){
  const mul=maxAffinity(dex)?2:1;
  return Number(dex)===132?.08*mul:isSuper(dex)&&supportReady(dex)?.04*mul:0;
 }
 function shinyChanceFor(dex){
  const base=Number(dex)===132||isSuper(dex)?.05:SHINY_CHANCE;
  return base*(maxAffinity(dex)?2:1);
 }
 function setDittoForm(it,transformed){
  if(it.dex!==132)return;
  it.dittoPhase=transformed?'transform':'rest';
  it.dittoTime=transformed?DITTO_FORM:DITTO_REST;
  const dex=transformed?(it.copyDex||132):132;
  const shiny=transformed?!!player?.shiny:!!it.shiny;
  G.Sprites?.preload?.([dex],5000,shiny);
  // Exact same sprites/animation engine as an ordinary Pokémon. Only appearance size differs.
  const normalScale=transformed?(G.Sprites.playerScale?.(dex)||1):1;
  it.anim=new G.Sprites.Animator(dex,SUPPORT_VISUAL_SCALE*normalScale,shiny);
  it.anim.loop('Idle');
  it.cooldown=0;
 }
 function tickDitto(it,dt){
  if(it.dex!==132||!it.hatched||!it.active)return;
  it.dittoTime=Math.max(0,(it.dittoTime||0)-dt);
  if(it.dittoTime<=0)setDittoForm(it,it.dittoPhase!=='transform');
 }
 function onHatch(it){
  const stats=G.DB.save.stats||(G.DB.save.stats={});
  stats.pkmsvvEggsHatched=Math.min(99999,(stats.pkmsvvEggsHatched||0)+1);
  const bonds=G.DB.save.pkmsvvSupportBond||(G.DB.save.pkmsvvSupportBond={});
  bonds[it.dex]=Math.min(999,(Number(bonds[it.dex])||0)+1);
  it.affinityBoost=affinityMultiplier(it.dex);
  it.bondHatches=bonds[it.dex];
  G.FX?.ring?.(it.x,it.y,6,62,'#ffe17b',.55,2);
  // Reserved egg slots prevent overflow; there is no replacement dialog.
  it.active=true;
  it.shiny=Math.random()<shinyChanceFor(it.dex);
  if(it.shiny){
   const discovered=G.DB.save.pkmsvvSupportShiny||(G.DB.save.pkmsvvSupportShiny={});
   discovered[it.dex]=true; // Separate from player-owned Shiny collection.
  }
  G.DB.commit(true); // Persist BOTH normal hatch discovery and special Shiny discovery.
  it.statScale=it.shiny?1:MIN_STAT+Math.random()*(MAX_STAT-MIN_STAT);
  if(it.shiny)it.cooldown=Math.max(0,it.cooldown||0)*SHINY_CAST_RATIO;
  it.maxHp=Math.max(1,Math.round((player.maxHp||100)*it.statScale*2));
  it.hp=it.maxHp;
  it.atk=Math.max(1,Number(player.atk||player.baseAtk||10)*it.statScale);
  it.def=Math.max(0,Number(player.reduction||0)*it.statScale);
  it.spdScale=it.shiny?1:.8+Math.random()*.1;
  it.spd=Math.max(25,Number(player.spd||player.baseSpd||120)*it.spdScale);
  it.shield=0;it.hitCooldown=1.2;it.hurtFlash=0;
  it.copiedSkills=[];
  if(it.dex===132){
   it.copyDex=player?.mon?.dex||player?.dex||G.DB?.save?.partner||132;
   updateDittoSkills(it,player);
   setDittoForm(it,true);
  }else{
   it.anim=new G.Sprites.Animator(it.dex,SUPPORT_VISUAL_SCALE,it.shiny);
   it.anim.loop('Idle');
   // Use the very same Idle/Walk PNG sheets and Animator as ordinary Pokémon.
   // Preload BOTH variants immediately: no static Idle sheet while Walk downloads.
   G.Sprites?.sheet?.(it.dex,'Idle',it.shiny);
   G.Sprites?.sheet?.(it.dex,'Walk',it.shiny);
  }
  if(it.shiny){
   G.Sprites?.preload?.([it.dex],5000,true);
   G.Spawner?.say?.(tr('Hỗ trợ Shiny: 100% chỉ số, hiệu quả kỹ năng ×2, hồi chiêu nhanh!','Shiny support: full stats, double skill effect and faster casts!'),4,true);
   G.FX?.ring?.(it.x,it.y,10,80,'#ffe773',.8,3);
  }else{
   G.Spawner?.say?.(tr('Pokémon hỗ trợ nở: '+Math.round(it.statScale*100)+'% chỉ số!',
                           'Support hatched: '+Math.round(it.statScale*100)+'% stats!'),2.5);
  }
 }
 function rollSpecies(roll=Math.random()){
  const dittoChance=speciesChanceFor(132),mewChance=speciesChanceFor(151),wishChance=speciesChanceFor(385);
  if(roll<dittoChance)return byDex[132];
  if(roll<dittoChance+mewChance)return byDex[151];
  const start=dittoChance+mewChance+wishChance;
  if(roll<start)return byDex[385];
  const pool=ordinarySpecies(),remaining=1-start;
  const idx=Math.min(pool.length-1,Math.max(0,Math.floor((roll-start)/remaining*pool.length)));
  return byDex[pool[idx]];
 }
 function collect(n){
  const chosen=rollSpecies();
  items.push({dex:chosen.dex,id:n.id,hatched:false,active:false,age:0,boost:0,penalty:0,eggHitLockout:0,cooldown:chosen.period,x:n.x,y:n.y,anim:null,step:0,moving:false,effectFlash:0,shiny:false,hp:0,maxHp:0,statScale:0,hitCooldown:0});
  G.FX?.ring?.(n.x,n.y,5,43,'#f7dc91',.35,2);
  G.Spawner?.say?.(tr('Đã tìm thấy trứng. Hãy chiến đấu để ấp nở!','Egg found. Keep fighting to hatch it!'),3,true);
 }
 function remaining(it){
  // Kills/levels speed up incubation; real minimum is 80% of old floor.
  return Math.max(0,HATCH_MIN+it.penalty-it.age,HATCH_BASE+it.penalty-it.age-it.boost);
 }
 function onHurt(actualDamage){
  if(!(actualDamage>0)||!unlocked()||!player||G.Coop?.active)return;
  let count=0;
  for(const it of items){
   if(it.hatched||(it.eggHitLockout||0)>0)continue;
   it.penalty=(it.penalty||0)+EGG_HIT_PENALTY;
   it.eggHitLockout=EGG_HIT_LOCKOUT;count++;
   G.FX?.dmgText?.(it.x,it.y-39,'+3s','#ff9fac');
  }
  if(count)G.Spawner?.say?.(tr('Trứng bị chậm ấp +3 giây!','Egg incubation delayed by 3 seconds!'),1.5);
 }
 function hurtSupport(it,raw){
  if(!it||!it.hatched||!it.active||it.hp<=0||it.hitCooldown>0||!(raw>0))return false;
  // They are followers, not tanks: incidental collision only; protected
  // by per-hit cooldown and capped damage to prevent instant deaths in swarms.
  const blocked=Math.min(Math.max(0,it.shield||0),raw);
  it.shield=Math.max(0,(it.shield||0)-blocked);
  const loss=Math.min(it.maxHp*.20,Math.max(0,(raw-blocked)*(1-Math.min(.65,it.def||0))));
  it.hitCooldown=HIT_COOLDOWN;
  if(loss<=0){
   G.FX?.ring?.(it.x,it.y,5,32,'#82dfff',.25,2);
   return false;
  }
  it.hp=Math.max(0,it.hp-loss);it.hurtFlash=.5;it.recentlyHit=3;
  G.FX?.dmgText?.(it.x,it.y-29,'-'+Math.ceil(loss),'#ff939c');
  G.FX?.burst?.(it.x,it.y-12,'#ff8c94',4,45);
  if(it.hp<=0){
   it.active=false;
   G.FX?.ring?.(it.x,it.y,10,61,it.shiny?'#fff1a3':'#ff8899',.6,2);
   const wait=REPLACEMENT_MIN+Math.random()*(REPLACEMENT_MAX-REPLACEMENT_MIN);
   G.Spawner?.say?.(tr('Pokémon đồng hành đã bị hạ! Ổ trứng mới sẽ xuất hiện sau khoảng '+Math.round(wait)+' giây.',
                          'A companion fainted! A new nest can appear in about '+Math.round(wait)+' seconds.'),3);
   items=items.filter(x=>x!==it); // dead followers never occupy slots
   // The lost slot gets its own 20–60s respawn window, not an instant refill.
   // An already visible nest for another empty slot is not removed.
   spawnAt=runTime+wait;
  }
  return true;
 }
 function hitByEnemies(dt){
  const enemies=G.EnemyMgr?.all?.()||[];
  if(!enemies.length)return;
  for(const it of support().slice()){
   if(it.hitCooldown>0)continue;
   for(const e of enemies){
    if(!e||e.dead||e.remote||!(e.dmg>0))continue;
    const radius=(Number(e.r)||12)+11;
    if(Math.abs(e.x-it.x)>radius||Math.abs(e.y-it.y)>radius)continue;
    if(G.U.dist2(e.x,e.y,it.x,it.y)>radius*radius)continue;
    // Enemy touch damage rather than adding support to enemy target AI.
    if(hurtSupport(it,e.dmg*.55))e.touchCd=Math.max(e.touchCd||0,.45);
    break;
   }
  }
 }
 // A lower share of enemies chase supports (player weight 1, support weight .4).
 function enemyTarget(e,pl,dt){
  if(!pl||pl.dead||!unlocked()||G.Coop?.active||e?.remote||e?.boss||e?.pkmsvvBossGuard)return pl;
  e.pkmsvvAggroT=Math.max(0,(e.pkmsvvAggroT||0)-Math.min(.25,Math.max(0,dt||0)));
  const team=support().filter(it=>G.U.dist2(it.x,it.y,e.x,e.y)<230*230);
  let chosen=team.find(it=>it.id===e.pkmsvvAggroId);
  if(e.pkmsvvAggroT<=0||!chosen){
   chosen=null;e.pkmsvvAggroId=null;e.pkmsvvAggroT=2+Math.random()*1.5;
   const pool=team.filter(it=>(G.EnemyMgr?.all?.()||[]).filter(m=>m!==e&&m.pkmsvvAggroId===it.id&&!m.dead).length<4);
   const threshold=pool.length*.4/(1+pool.length*.4);
   if(pool.length&&Math.random()<threshold){
    chosen=pool[Math.floor(Math.random()*pool.length)];
    e.pkmsvvAggroId=chosen.id;
   }
  }
  if(!chosen)return pl;
  let proxy=chosen.aggroProxy;
  if(!proxy){proxy=Object.create(pl);chosen.aggroProxy=proxy;}
  proxy.x=chosen.x;proxy.y=chosen.y;proxy.r=11;proxy.bodyH=25;
  proxy.dead=false;proxy.level=pl.level;proxy._vx=0;proxy._vy=0;
  proxy.maxHp=chosen.maxHp;proxy.hp=chosen.hp;
  proxy.hurt=(damage)=>hurtSupport(chosen,damage);
  return proxy;
 }
 function interceptProjectile(p){
  if(!p||p.friendly||G.Coop?.active||!unlocked())return false;
  for(const it of support()){
   if(it.hitCooldown>0)continue;
   const rr=(Number(p.r)||4)+11;
   if(G.U.dist2(it.x,it.y,p.x,p.y)<=rr*rr){
    hurtSupport(it,p.dmg);return true;
   }
  }
  return false;
 }
 function hitHazard(h){
  if(!h||G.Coop?.active||!unlocked())return;
  for(const it of support().slice()){
   if(it.hitCooldown>0)continue;
   let inside=false;
   if(h.kind==='zone')inside=G.U.dist2(it.x,it.y,h.x,h.y)<Math.pow((h.r||0)+7,2);
   else if(h.kind==='beam'){
    const ca=Math.cos(h.angle),sa=Math.sin(h.angle);
    const px=it.x-h.x,py=it.y-h.y,along=px*ca+py*sa;
    inside=along>=-11&&along<=(h.len||0)+11&&Math.abs(-px*sa+py*ca)<=(h.w||0)/2+7;
   }
   if(inside)hurtSupport(it,h.pct?Math.max(h.dmg||0,it.maxHp*h.pct):h.dmg);
  }
 }
 // Move instances may omit .kind: consult their original catalog definition.
 // In real player builds (Whirlwind/Body Slam/Hyper Beam included), filtering
 // only eight old kinds silently left Ditto with ZERO copied skills.
 const DITTO_NONATTACK=new Set(['buff','passive','dash','heal']);
 function dittoAttackKind(m){
  return m?.kind||m?.def?.kind||G.Moves?.BY_ID?.[m?.id]?.kind||
   G.Moves?.BY?.[m?.id]?.kind||'attack';
 }
 function updateDittoSkills(it,pl){
  if(!Array.isArray(pl?.moves))return;
  const known=new Set((it.copiedSkills||[]).map(x=>x.move.id||x.move.key||x.move.name));
  const pool=pl.moves.filter(m=>m&&m.id&&!DITTO_NONATTACK.has(dittoAttackKind(m))&&
   !known.has(m.id||m.key||m.name));
  it.copiedSkills=it.copiedSkills||[];
  while(pool.length&&it.copiedSkills.length<3){
   const i=Math.floor(Math.random()*pool.length);
   const learned=pool.splice(i,1)[0];
   it.copiedSkills.push({move:{...learned,kind:dittoAttackKind(learned)},timer:0});
  }
 }
 function dittoCast(it,pl){
  if(it.dittoPhase!=='transform')return false;
  updateDittoSkills(it,pl);let did=false;
  for(const entry of it.copiedSkills){
   if(entry.timer>0)continue;
   const original=G.Combat?.pkmsvvSupportCast?.(pl,it,entry.move);
   // Some imported attack shapes are not recognized by the original proxy.
   // If so, use a small REAL fallback hit against one nearby enemy instead
   // of reporting a cast that produced no projectile/damage.
   let hit=!!original;
   if(!hit){
    const nearest=(G.EnemyMgr?.all?.()||[]).filter(e=>e&&!e.dead&&!e.remote&&
     G.U.dist2(e.x,e.y,it.x,it.y)<360*360).sort((a,b)=>
      G.U.dist2(a.x,a.y,it.x,it.y)-G.U.dist2(b.x,b.y,it.x,it.y))[0];
    if(nearest){
     nearest.hurt?.(Math.max(1,(6+(Number(pl.level)||1)*.46)*
      (it.statScale||.65)*(it.affinityBoost||1)*(it.shiny?SHINY_SKILL_POWER:1)),
      '#bda0ff',0,0,0);
     hit=true;
    }
   }
   if(hit){
    entry.timer=Math.max(1.2,(entry.move.cd||3)*1.15)*(it.shiny?SHINY_CAST_RATIO:1);
    it.effectFlash=.65;
    G.FX?.ring?.(it.x,it.y,6,38,'#bd9aff',.44,2);
    did=true;
   }
  }
  return did;
 }
 function mewCast(it,pl){
  const pattern=Math.floor(Math.random()*3);
  const near=(G.EnemyMgr?.all?.()||[]).filter(e=>e&&!e.dead&&!e.remote&&G.U.dist2(e.x,e.y,it.x,it.y)<375*375);
  const cx=pattern===2&&near.length?near[0].x:it.x,cy=pattern===2&&near.length?near[0].y:it.y;
  const radius=[150,225,120][pattern],col=['#f7b5fa','#91ddff','#ffe68a'][pattern];
  // Denser, brighter FX at the true damage radius for readable Mew AOE.
  G.FX?.ring?.(cx,cy,13,radius,col,.90,5);
  G.FX?.ring?.(cx,cy,9,radius*.78,'#ffffff',.75,3);
  G.FX?.burst?.(cx,cy-15,col,17,radius*.82);
  for(const e of near)if(G.U.dist2(e.x,e.y,cx,cy)<=radius*radius){
   e.hurt?.(Math.max(1,(8+pl.level*.7)*it.statScale*(it.affinityBoost||1)*(it.shiny?SHINY_SKILL_POWER:1)),col,0,0,0);
  }
  it.effectFlash=.45;return true;
 }
 // Team heals include every living member of a cooperative party, while
 // offensive boosts and shields remain with the owner's support squad.
 // Never heal opponents in Royale / Egg Rush / Arena.
 function ownSquad(pl,heal=false){
  const members=[pl,...support().filter(a=>a!==pl)];
  const coop=G.Coop;
  if(heal&&coop?.active&&!G.Royale?.active&&!G.EggRush?.active&&
   !G.PKMSVVArenaSolo?.active&&!G.PKMSVVChampionArena?.active){
   const remote=typeof coop.players==='function'?coop.players():[];
   for(const mate of Array.isArray(remote)?remote:[]){
    if(!mate||mate.dead||mate.isEnemy||mate.enemy||mate.hostile||
       (pl.team!==undefined&&mate.team!==undefined&&pl.team!==mate.team)||
       (pl.teamId!==undefined&&mate.teamId!==undefined&&pl.teamId!==mate.teamId)||
       members.includes(mate))continue;
    members.push(mate);
   }
  }
  return members;
 }
 function teamBuff(pl,it,spec){
  const affected=[];
  for(const ally of ownSquad(pl,spec.role==='heal')){
   if(ally.dead||!Number.isFinite(ally.maxHp)||ally.maxHp<=0||!Number.isFinite(ally.hp))continue;
   const amount=Math.max(1,ally.maxHp*spec.power*it.statScale*(it.affinityBoost||1)*(it.shiny?SHINY_SKILL_POWER:1));
   if(spec.role==='heal'){
    if(ally.hp>=ally.maxHp)continue;
    const before=ally.hp;
    if(ally===pl&&typeof ally.heal==='function')ally.heal(amount);
    else ally.hp+=amount;
    ally.hp=Math.min(ally.maxHp,ally.hp);
    if(ally.hp>before)affected.push(ally);
   }else if(spec.role==='shield'){
    const key=ally===pl?'pkmsvvShield':'shield';
    const before=Math.max(0,Number(ally[key])||0);
    const next=Math.min(ally.maxHp*.25,before+amount);
    if(next<=before)continue;
    ally[key]=next;affected.push(ally);
   }
  }
  return affected;
 }
 // True paralysis: upstream Enemy.applyStun freezes movement and attacks.
 // Area 95, at most 4 affected; 7s per-target lockout prevents stun chaining.
 function paralyze(it,enemies){
  const eligible=enemies.filter(e=>!e.dead&&!e.remote&&typeof e.applyStun==='function'&&
   G.U.dist2(e.x,e.y,it.x,it.y)<=240*240&&runTime>=(e.pkmsvvPichuImmuneUntil||0));
  if(!eligible.length)return [];
  eligible.sort((a,b)=>G.U.dist2(a.x,a.y,it.x,it.y)-G.U.dist2(b.x,b.y,it.x,it.y));
  const center=eligible[0],affected=[];
  for(const e of eligible){
   if(affected.length>=4)break;
   if(G.U.dist2(e.x,e.y,center.x,center.y)>95*95)continue;
   const boss=!!(e.boss||e.judge||e.pkmsvvBossGuard);
   e.applyStun((boss ? 0.35 : 1.1)*(it.shiny?SHINY_SKILL_POWER:1));
   e.pkmsvvPichuImmuneUntil=runTime+7;
   affected.push(e);
  }
  return affected;
 }
 function boostAllyAttack(pl,it,spec){
  // Buffs are additive within each channel, finite, and reapply only after
  // expiration. Combat reads these two multipliers, not the sprite's stats.
  const key=spec.role==='physical'?'pkmsvvSupportPhysical':'pkmsvvSupportSpecial';
  const strength=Math.max(0,Math.min(.6,spec.power*it.statScale*
   affinityMultiplier(it.dex)*(it.shiny?SHINY_SKILL_POWER:1)));
  const old=pl[key];
  if(old&&Number(old.until)>runTime&&Number(old.amount)>=strength)return false;
  applyAttackBuffs(pl);
  pl[key]={amount:strength,until:runTime+8};
  return true;
 }
 function affectNearby(it,enemies,spec){
  const seen=[],range=190*190;
  for(const e of enemies){
   if(G.U.dist2(e.x,e.y,it.x,it.y)>range)continue;
   if(seen.length>=8)break;
   const factor=it.statScale*affinityMultiplier(it.dex)*
    (it.shiny?SHINY_SKILL_POWER:1);
   if(spec.role==='sleep'){
    const dur=Math.min(4,(e.boss?0.45:spec.power)*factor);
    if(typeof e.applySleep==='function')e.applySleep(dur);
    else if(typeof e.applyStun==='function')e.applyStun(dur);
    else continue;
   }else if(spec.role==='slow'){
    if(typeof e.applySlow!=='function')continue;
    e.applySlow(Math.min(.8,spec.power*factor),Math.min(6,2.8*factor));
   }else continue;
   seen.push(e);
  }
  return seen;
 }
 function effect(it,pl){
  const spec=byDex[it.dex];if(!spec||!it.active||it.hp<=0||pl.dead)return false;
  const enemies=(G.EnemyMgr?.all?.()||[]).filter(e=>e&&!e.dead&&!e.remote&&G.U.dist2(e.x,e.y,it.x,it.y)<260*260);
  const target=enemies.reduce((acc,e)=>!acc||G.U.dist2(e.x,e.y,it.x,it.y)<G.U.dist2(acc.x,acc.y,it.x,it.y)?e:acc,null);
  if(spec.role==='attack'&&!target)return false;
  if(spec.role==='ditto')return dittoCast(it,pl);
  if(spec.role==='mew')return mewCast(it,pl);
  if(ADDED.includes(it.dex))return extraCast(it,pl,undefined,runTime);
  let buffed=[],paralyzed=[],affected=[];
  if(spec.role==='attack')target.hurt(Math.max(1,(spec.power+pl.level*.55)*it.statScale*(it.shiny?SHINY_SKILL_POWER:1)),'#ffe8a1',0,0,0);
  else if(spec.role==='paralyze'){
   paralyzed=paralyze(it,enemies);
   if(!paralyzed.length)return false;
  }else if(spec.role==='heal'||spec.role==='shield'){
   buffed=teamBuff(pl,it,spec);
   if(!buffed.length)return false; // no full cooldown wasted on capped HP or shield
  }else if(spec.role==='slow'||spec.role==='sleep'){
   affected=affectNearby(it,enemies,spec);if(!affected.length)return false;
  }else if(spec.role==='physical'||spec.role==='special'){
   if(!boostAllyAttack(pl,it,spec))return false;
  }
  else if(spec.role==='magnet')G.Pickups?.pullAll?.();
  const c=FX_COLOR[spec.role];
  it.effectFlash=.85;
  G.FX?.ring?.(it.x,it.y,7,48,c,.48,2);
  if(spec.role==='paralyze'){
   const center=paralyzed[0];
   G.FX?.ring?.(center.x,center.y,9,95,c,.55,3);
   for(const e of paralyzed){
    G.FX?.burst?.(e.x,e.y-9,c,5,55);
    G.FX?.dmgText?.(e.x,e.y-27,tr('TÊ LIỆT!','PARALYZED!'),c);
   }
  }else if(spec.role==='slow'||spec.role==='sleep'){
   G.FX?.ring?.(it.x,it.y,6,190,c,.55,2);
   for(const enemy of affected)G.FX?.dmgText?.(enemy.x,enemy.y-26,
    spec.role==='sleep'?tr('NGỦ!','ASLEEP!'):tr('CHẬM!','SLOWED!'),c);
  }else if(buffed.length){
   for(const recipient of buffed){
    G.FX?.ring?.(recipient.x,recipient.y,8,56,c,.45,2);
    G.FX?.burst?.(recipient.x,recipient.y-12,c,4,45);
   }
   G.FX?.dmgText?.(it.x,it.y-38,
    spec.role==='heal'?tr('HỒI MÁU TOÀN ĐỘI','TEAM HEAL'):tr('KHIÊN TOÀN ĐỘI','TEAM SHIELD'),c);
  }else if(spec.role==='physical'||spec.role==='special'){
   G.FX?.ring?.(pl.x,pl.y,8,56,c,.45,2);
   G.FX?.dmgText?.(pl.x,pl.y-35,spec.role==='physical'?tr('TĂNG CÔNG VẬT LÝ','PHYSICAL UP'):tr('TĂNG CÔNG ĐẶC BIỆT','SPECIAL UP'),c);
  }else if(spec.role==='magnet'){
   G.FX?.ring?.(pl.x,pl.y,8,56,c,.45,2);
   G.FX?.burst?.(pl.x,pl.y-12,c,6,65);
   G.FX?.dmgText?.(pl.x,pl.y-38,tr('HÚT','MAGNET'),c);
  }else if(target)G.FX?.burst?.(target.x,target.y-10,c,5,52);
  return true;
 }
 function follow(it,j,pl,dt){
  const gap=48+j*30,stepIndex=6+j*4;
  const anchor=trail[stepIndex]||{
   x:pl.x-lastDir.x*gap,y:pl.y-lastDir.y*gap
  };
  // Stagger teammates beside their own trail; never glue sprites to player.
  const side=(j%2?1:-1)*12;
  const tx=anchor.x-lastDir.y*side,ty=anchor.y+lastDir.x*side;
  const dx=tx-it.x,dy=ty-it.y,dist=Math.hypot(dx,dy);
  const ox=it.x,oy=it.y;
  const move=dist>5;
  if(dist>310){
   // The previous navigation point is unreachable or from a teleported map.
   it.x=pl.x-lastDir.x*gap-lastDir.y*side;
   it.y=pl.y-lastDir.y*gap+lastDir.x*side;
  }else if(move){
   const maxStep=Math.min(dist,dt*Math.max(75,Math.min(230,it.hatched?it.spd*1.12:148)));
   const nx=it.x+dx/dist*maxStep,ny=it.y+dy/dist*maxStep;
   if(!G.World?.isFree||G.World.isFree(nx,ny,9)){it.x=nx;it.y=ny;}
   else if(G.World.isFree(nx,it.y,9))it.x=nx;
   else if(G.World.isFree(it.x,ny,9))it.y=ny;
  }
  // Match ordinary Enemy.update: animation from ACTUAL velocity, not px/frame.
  // Otherwise variable FPS constantly flickers back to Idle and Pokémon slide.
  const moved=dist>310?false:(Math.abs(it.x-ox)+Math.abs(it.y-oy))/Math.max(dt,1/120)>2;
  if(it.hatched&&it.anim){
   const faceA=moved?Math.atan2(it.y-oy,it.x-ox):Math.atan2(dy,dx);
   it.anim.dir=G.Sprites.dirFromAngle(faceA);
   it.anim.loop(moved?'Walk':'Idle',moved?Math.max(.6,it.spd/70):1);
   it.anim.update(dt);
  }
  it.moving=moved;it.effectFlash=Math.max(0,(it.effectFlash||0)-dt);
  it.hurtFlash=Math.max(0,(it.hurtFlash||0)-dt);
  it.recentlyHit=Math.max(0,(it.recentlyHit||0)-dt);
 }
 // Reanchor every teammate on map-to-rift and rift-to-map transitions.
 function syncArena(pl){
  const inArena=!!G.Rift?.inArena;
  if(inArena===wasInArena)return;
  wasInArena=inArena;
  trail=[{x:pl.x,y:pl.y}];lastDir={x:0,y:1};
  if(inArena)nests=[];
  for(let i=0;i<items.length;i++){
   const it=items[i];
   const a=2*Math.PI*(i+1)/(items.length+1);
   it.x=pl.x+Math.cos(a)*44;
   it.y=pl.y+Math.sin(a)*32;
   it.moving=false;
  }
 }
 function update(dt,pl,time,coop){
  if(!pl||!unlocked()||coop)return;
  player=pl;runTime=time;
  // Prevent long background frames from completing an 8-second capture instantly.
  dt=Math.max(0,Math.min(dt,.25));
  const stats=G.DB.save.stats||(G.DB.save.stats={});
  if(time>=900&&!stats.pkmsvvEgg15min){stats.pkmsvvEgg15min=true;G.DB.commit(true);}
  if(pl.dead)return;
  syncArena(pl);
  if(G.Rift?.inArena&&nests.length)nests=[];
  if(vacancy()<=0&&nests.length)nests.length=0;
  if(time>=spawnAt){
   const created=!G.Rift?.inArena&&vacancy()>nests.length?nestSpawn():false;
   spawnAt=time+(vacancy()>nests.length?(created?100:5):12);
  }
  for(let i=nests.length-1;i>=0;i--){
   const n=nests[i];n.age+=dt;
   if(vacancy()<=0){nests.splice(i,1);continue;}
   if(G.U.dist2(pl.x,pl.y,n.x,n.y)<=NEST_RADIUS*NEST_RADIUS){
    n.collecting=Math.min(COLLECT_TIME,n.collecting+dt);
    if(n.collecting>=COLLECT_TIME){nests.splice(i,1);collect(n);}
   }else n.collecting=0; // Leaving the nest interrupts the channel.
   if(n.age>180&&n.collecting===0)nests.splice(i,1);
  }
  const dk=Math.max(0,(pl.kills||0)-kills),dl=Math.max(0,(pl.level||1)-lv);
  kills=pl.kills||0;lv=pl.level||1;
  const head=trail[0];
  if(head){
   const dx=pl.x-head.x,dy=pl.y-head.y;
   if(dx*dx+dy*dy>=64){
    const length=Math.hypot(dx,dy);
    lastDir={x:dx/length,y:dy/length};
    trail.unshift({x:pl.x,y:pl.y});
    if(trail.length>90)trail.length=90;
   }
  }else trail.unshift({x:pl.x,y:pl.y});
  for(let j=0;j<items.length;j++){
   const it=items[j];
   it.hitCooldown=Math.max(0,(it.hitCooldown||0)-dt);
   it.eggHitLockout=Math.max(0,(it.eggHitLockout||0)-dt-1e-9); // exactly 5s, no FP residue
   follow(it,j,pl,dt);
   if(!it.hatched){
    it.age+=dt;it.boost+=dk*1.5+dl*5;
    if(it.age>=HATCH_MIN+it.penalty&&remaining(it)<=0){
     it.hatched=true;it.active=false;onHatch(it);
    }
   }else{
    if(it.dex===132){
     updateDittoSkills(it,pl);
     for(const entry of it.copiedSkills)entry.timer=Math.max(0,entry.timer-dt);
     tickDitto(it,dt);
    }
    it.cooldown-=dt;
    if(it.dex!==132||it.dittoPhase==='transform'){
     if(it.cooldown<=0){it.affinityBoost=affinityMultiplier(it.dex);
      it.cooldown=effect(it,pl)?castCooldown(it):.5;}
    }
   }
  }
  hitByEnemies(dt);
 }
 function bar(ctx,x,y,width,seconds,maxTime){
  // One discreet white 2px line. The right edge retreats as time runs out.
  // No frame, dark track, seconds label, glow or floating title.
  const ratio=Math.max(0,Math.min(1,seconds/Math.max(1,maxTime)));
  if(ratio<=0)return;
  ctx.save();
  ctx.globalAlpha=.92;
  ctx.fillStyle='#ffffff';
  ctx.fillRect(x-width/2,y,width*ratio,2);
  ctx.restore();
 }
 // Ground elements stay below entities; support sprites are Y-sorted in drawScene.
 function draw(ctx){
  if(!unlocked()||!player||G.Coop?.active||G.Rift?.inArena)return;
  ctx.save();
  for(const n of nests){
   if(!G.Camera.sees(n.x,n.y,60))continue;
   if(!G.PKMSVVEggArt?.nest(ctx,n.x,n.y,NEST_VISUAL_SCALE))egg(ctx,n.x,n.y-11,NEST_VISUAL_SCALE);
   if(n.collecting>0)bar(ctx,n.x,n.y-34,48,COLLECT_TIME-n.collecting,COLLECT_TIME);
  }
  ctx.restore();
 }
 function drawFollower(ctx,it){
  ctx.save();
  if(!it.hatched){
   const remainingTime=remaining(it);
   egg(ctx,it.x,it.y-10,.75,1-remainingTime/(HATCH_BASE+it.penalty));
   bar(ctx,it.x,it.y-31,42,remainingTime,HATCH_BASE+it.penalty);
  }else{
   if(it.anim)it.anim.draw(ctx,it.x,it.y,{alpha:it.hurtFlash>0?.72:1});
   if(it.shiny){
    ctx.textAlign='center';ctx.font='bold 14px sans-serif';
    ctx.shadowColor='#ffe581';ctx.shadowBlur=7;ctx.fillStyle='#ffdc71';
    ctx.fillText('★',it.x+18,it.y-28);ctx.shadowBlur=0;
   }
   const hpRatio=Math.max(0,Math.min(1,(it.hp||0)/Math.max(1,it.maxHp||1)));
   // Always-visible single thin HP line, even at 100% HP. No box or large HUD.
   ctx.save();ctx.globalAlpha=.95;
   const bx=it.x-14,by=it.y-35;
   ctx.fillStyle='#193942';ctx.fillRect(bx,by,28,2);
   ctx.fillStyle=hpRatio>.55?'#a3f2cd':hpRatio>.25?'#ffe08b':'#ff8395';
   ctx.fillRect(bx,by,28*hpRatio,2);
   ctx.restore();
   if(it.effectFlash>0&&it.active){
    const c=FX_COLOR[byDex[it.dex]?.role]||'#fff8a9';
    ctx.globalAlpha=Math.min(.55,it.effectFlash*.62);
    ctx.strokeStyle=c;ctx.lineWidth=3;
    ctx.beginPath();ctx.ellipse(it.x,it.y-6,20+(1-it.effectFlash)*14,10,0,0,Math.PI*2);ctx.stroke();
    ctx.globalAlpha=1;
   }
   if(it.hurtFlash>0){
    ctx.globalAlpha=it.hurtFlash*.5;ctx.strokeStyle='#ffb2bd';ctx.lineWidth=1;
    ctx.beginPath();ctx.ellipse(it.x,it.y-9,14,8,0,0,Math.PI*2);ctx.stroke();
   }
  }
  ctx.restore();
 }
 function drawables(cam){
  if(!unlocked()||!player||G.Coop?.active)return [];
  return items.filter(it=>cam.sees(it.x,it.y,55))
   .map(it=>({y:it.y,draw(ctx){drawFollower(ctx,it);}}));
 }
 function egg(ctx,x,y,scale,progress=0){
  if(G.PKMSVVEggArt?.egg(ctx,x,y,scale,progress))return;
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  ctx.fillStyle='#ffefbf';ctx.strokeStyle='#d9b879';ctx.lineWidth=2;
  ctx.beginPath();ctx.ellipse(0,0,10,13,0,0,6.283);ctx.fill();ctx.stroke();
  ctx.restore();
 }
 function arrow(ctx,w,h){
  if(!nests.length||!player)return;
  const n=nests.reduce((a,b)=>!a||G.U.dist2(player.x,player.y,b.x,b.y)<G.U.dist2(player.x,player.y,a.x,a.y)?b:a,null);
  if(!n||G.U.dist2(player.x,player.y,n.x,n.y)<=NEST_RADIUS*NEST_RADIUS)return;
  const cam=G.Camera;if(!cam?.scale)return;
  const sx=(n.x-cam.left())*cam.scale,sy=(n.y-44-cam.top())*cam.scale;
  const off=sx<38||sx>w-38||sy<72||sy>h-78;
  const x=off?Math.max(46,Math.min(w-46,sx)):sx;
  const y=off?Math.max(82,Math.min(h-86,sy)):sy-12;
  const pulse=Math.abs(Math.sin(runTime*5))*5;
  const angle=off?Math.atan2(sy-y,sx-x):Math.PI/2;
  ctx.save();ctx.translate(x,y);
  if(!off)ctx.translate(0,-pulse);
  ctx.rotate(angle);
  ctx.lineWidth=4;ctx.strokeStyle='#132039';ctx.fillStyle='#ffe28d';
  ctx.beginPath();ctx.moveTo(18,0);ctx.lineTo(-10,-10);ctx.lineTo(-6,0);ctx.lineTo(-10,10);ctx.closePath();
  ctx.stroke();ctx.fill();ctx.restore();
  ctx.save();ctx.textAlign='center';ctx.font='bold 11px sans-serif';
  ctx.lineWidth=3;ctx.strokeStyle='#09182c';ctx.fillStyle='#ffefb2';
  const label=tr('Ổ TRỨNG','EGG NEST')+(off?' · '+Math.round(Math.sqrt(G.U.dist2(player.x,player.y,n.x,n.y))/32)+'m':'');
  const textY=off?y-20:y-32-pulse;
  ctx.strokeText(label,x,textY);ctx.fillText(label,x,textY);ctx.restore();
 }
 function hud(ctx,w,h){
  if(!unlocked()||G.Coop?.active)return;
  arrow(ctx,w,h);
  const ready=support().length;
  ctx.save();ctx.fillStyle='rgba(13,48,57,.89)';ctx.strokeStyle='#80ddce';
  const x=Math.max(8,w-147),y=101;ctx.beginPath();ctx.roundRect(x,y,134,25,7);ctx.fill();ctx.stroke();
  ctx.fillStyle='#fff3bd';ctx.font='bold 11px sans-serif';ctx.textAlign='left';
  ctx.fillText(tr('Đồng hành','Companions')+' '+ready+'/'+limit(),x+8,y+16);ctx.restore();
 }
 return {SPECIES,ADDED,supportReady,ordinarySpecies,extraCast,applyTimed,speedFactor,guardBonus,timedValue,rollSpecies,affinityFor,affinityGoal,affinityPercent,maxAffinity,affinityMultiplier,castCooldown,
  attackChannel,applyAttackBuffs,speciesChanceFor,shinyChanceFor,DITTO_FORM,DITTO_REST,SUPPORT_VISUAL_SCALE,NEST_VISUAL_SCALE,SHINY_CHANCE,COLLECT_TIME,HATCH_BASE,HATCH_MIN,SHINY_CAST_RATIO,SHINY_SKILL_POWER,begin,update,onHurt,hurtSupport,enemyTarget,interceptProjectile,hitHazard,remaining,draw,drawables,hud,limit,unlocked,get followers(){return items;},get nests(){return nests;},get occupied(){return occupied();}};
})();
