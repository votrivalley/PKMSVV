/* Isolated native Mewtwo and Rayquaza combat pilot. Uses actual Game/Enemy/Combat/Hazards.
 * Separate practice/reward routes and optional three native local AI allies.
 * Source-level endRun guard is installed only in QA build. */
(function(){
 'use strict';
 const LIMIT=480,LOCK=1.25,FLOORS=Object.freeze([.65,.30,0]);
 const PROFILES=Object.freeze({
  normal:Object.freeze({hp:4800,dmg:26,spd:92}),
  shiny:Object.freeze({hp:7200,dmg:34,spd:101})
 });
 // Fixed pilot roster. Each boss has its own arena and combat profile;
 // identical phase gates and receipt policy avoid species-specific exploits.
 const BOSSES=Object.freeze({
  150:Object.freeze({dex:150,name:'Mewtwo',type:'psychic',behavior:'ranged',profiles:PROFILES}),
  384:Object.freeze({dex:384,name:'Rayquaza',type:'dragon',behavior:'charger',profiles:Object.freeze({
   normal:Object.freeze({hp:6000,dmg:30,spd:104}),
   shiny:Object.freeze({hp:9000,dmg:39,spd:115})
  })})
 });
 function bossProfile(dex,variant){
  if(!Number.isSafeInteger(dex)||!Object.hasOwn(BOSSES,dex)||!Object.hasOwn(PROFILES,variant))return null;
  const b=BOSSES[dex];return {...b,...b.profiles[variant]};
 }
 // Real hazard geometry for Rayquaza's distinctive phase 2/3 signature.
 // All positions are frozen at cast start; no homing instant damage. Gaps
 // between zones/beams and >=1.15s warning leave a dodge route.
 function dragonPattern(phase,shiny,boss,target,damage){
  if(![2,3].includes(phase)||!Number.isFinite(damage)||damage<=0||
     ![boss?.x,boss?.y,target?.x,target?.y].every(Number.isFinite))return [];
  const angle=Math.atan2(target.y-boss.y,target.x-boss.x);
  const color='#bfa3ff',common={type:'dragon',color,pkmsvvRaidSignature:phase===2?'draco-meteor':'dragon-ascent'};
  if(phase===2){
   // A line of three/five fixed impact points, staggered warning times.
   const offsets=shiny?[-144,-72,0,72,144]:[-95,0,95];
   return offsets.map((d,i)=>({...common,kind:'zone',x:target.x-Math.sin(angle)*d,y:target.y+Math.cos(angle)*d,r:shiny?38:42,delay:1.2+Math.abs(i-(offsets.length-1)/2)*.18,dmg:damage*1.05,vis:'pillar'}));
  }
  const count=shiny?5:3;
  return Array.from({length:count},(_,i)=>({...common,kind:'beam',x:boss.x,y:boss.y,angle:angle+(i-(count-1)/2)*.46,len:440,w:shiny?33:30,delay:1.15,dmg:damage*1.17}));
 }
 const phaseHp=(max,phase)=>Math.round(max*(FLOORS[phase-1]??0));
 function boundedDamage(amount,hp,max,phase,shield=0){
  if(!Number.isFinite(amount)||amount<=0)return 0;
  return phase<3?Math.min(amount,Math.max(1,hp-phaseHp(max,phase)+Math.max(0,shield||0))):amount;
 }
 // Per-Raid ledger, keyed by actor identity instead of species.
 function createDamageBook(actors){
  const rows=new Map(actors.map((actor,index)=>[actor,{dex:actor.dex,name:String(actor.mon?.name||actor.dex),ally:index!==0,peer:actor.pkmsvvRaidPeer===true,uid:actor.pkmsvvRaidPeer?actor.uid:null,moves:new Map()}]));
  function record(actor,move,before,after){
   const row=rows.get(actor),id=move?.id;
   if(!row||typeof id!=='string'||!id||id.length>96||!Number.isFinite(before)||!Number.isFinite(after)||before<=0)return false;
   const damage=Math.max(0,before-Math.max(0,after));
   if(!damage)return false;
   let entry=row.moves.get(id);
   if(!entry){if(row.moves.size>=256)return false;entry={id,name:String(move.name||id),damage:0,hits:0};row.moves.set(id,entry);}
   entry.damage+=damage;entry.hits++;return true;
  }
  function snapshot(){
   return Array.from(rows.values(),row=>{
    const moves=Array.from(row.moves.values(),m=>({...m})).sort((a,b)=>b.damage-a.damage||a.id.localeCompare(b.id));
    return {dex:row.dex,name:row.name,ally:row.ally,...(row.peer?{peer:true,uid:row.uid}: {}),total:moves.reduce((sum,m)=>sum+m.damage,0),moves};
   });
  }
  return {record,snapshot};
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={LIMIT,LOCK,FLOORS,PROFILES,BOSSES,bossProfile,dragonPattern,phaseHp,boundedDamage,createDamageBook};
 if(typeof G==='undefined'||typeof document==='undefined'||!G.PKMSVVLegendaryRaidQA)return;
 const tr=(vi,en)=>G.I18n?.lang==='en'?en:vi;
 let run=null,last=null,pending=null,awaitingAward=false,lastLanSnapshot=null;
 const idleMenu=()=>G.Game?.state==='ui'&&G.UI?.isOpen?.('scr-menu')===true;
 const otherMode=()=>!!(G.Coop?.active||G.Coop?.isHost||G.Social?.room||G.Royale?.active||G.EggRush?.active||G.PKMSVVQuickRegion?.active||G.PKMSVVChampionArena?.active||G.PKMSVVArenaSolo?.active||G.PKMSVVArenaPvp?.active||G.PKMSVVBerryRescue?.active||G.PKMSVVFossilExpedition?.session);
 function canStart(dex,variant,reward=false,party=false,encounter=false){
  if(typeof party!=='boolean'||party&&!G.PKMSVVRaidPartyQA?.available())return false;
  if(run||pending||awaitingAward||!idleMenu()||otherMode()||G.DB?.mode!=='local'||G.DB?.guest||!G.PKMSVVStory?.endgameUnlocked?.()||!bossProfile(dex,variant))return false;
  const s=G.DB.save,c=G.PKMSVVLegendaryRaidQA.catalog().find(x=>x.dex===dex);
  if(!(s?.owned?.[s.partner]&&G.DEX_BY?.[s.partner]&&c?.normal&&(variant==='normal'||(encounter===true?c.shiny:c.hunt))))return false;
  if(reward===true){
   if(pending||!globalThis.crypto?.getRandomValues||!G.Shop?.transaction||!G.PKMSVVLegendaryRaidRewardsQA)return false;
   try{G.PKMSVVLegendaryRaidRewardsQA.validateProfile(s);}catch(_){return false;}
   return encounter===true||(variant==='normal'?c.progress==='normal':c.progress==='hunt');
  }
  return reward===false;
 }
 function clearCombat(){
  G.EnemyMgr?.clear?.();G.Pickups?.clear?.();G.Projectiles?.clear?.();G.Combat?.clearFields?.();G.Hazards?.clear?.();
 }
 function valid(s){return !!s&&s===run&&s.profile===G.DB?.save&&s.player===G.Game?.player;}
 // Called just after native Enemy.hurt, before other on-hit effects.
 function recordSkillHit(actor,enemy,move,before){
  const s=run;
  if(!valid(s)||s.boss!==enemy||s.ending||!s.damageBook)return false;
  const credited=s.damageBook.record(actor,move,before,enemy.hp);
  if(credited&&s.lan&&!s.mirror&&!String(move?.id||'').startsWith('z-power-')&&G.PKMSVVRaidPartyQA.authority(actor))G.PKMSVVMegaPhase3?.addEnergy(actor,G.PKMSVVMegaPhase3.HIT_ENERGY);
  return credited;
 }
 // Read-only, detached live ledger for native QA; never grants rewards.
 function liveSkillStats(){return valid(run)&&run.damageBook?run.damageBook.snapshot():[];}
 // Pure visual snapshot of native Host hazards/projectiles. No damage,
 // reward, owner object, arbitrary VFX config or executable event travels.
 const visualAnims=['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint'];
 const bounded=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
 const colorOf=c=>typeof c==='string'&&/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(c)?c:'#bfa3ff';
 const typeOf=(t,fallback='normal')=>typeof t==='string'&&/^[a-z-]{1,24}$/.test(t)?t:fallback;
 function captureVisuals(s){
  const e=s.boss;
  if(!s.hazardIds){s.hazardIds=new WeakMap();s.nextHazardId=0;}
  const hazards=[];
  for(const h of G.Hazards.all){
   if(hazards.length>=32)break;
   if(!['zone','beam'].includes(h.kind)||!bounded(h.x,-3000,3000)||!bounded(h.y,-3000,3000)||!bounded(h.delay,.01,10)||!bounded(h.t,0,h.delay+2)||
      (h.kind==='zone'?!bounded(h.r,1,500):!bounded(h.angle,-10,10)||!bounded(h.len,1,1200)||!bounded(h.w,1,300)))continue;
   if(!s.hazardIds.has(h))s.hazardIds.set(h,++s.nextHazardId);
   hazards.push({id:s.hazardIds.get(h),kind:h.kind,x:h.x,y:h.y,t:h.t,delay:h.delay,hit:!!h.hit,
    color:colorOf(h.color),type:typeOf(h.type,s.stats.type),vis:h.vis==='pillar'?'pillar':null,
    ...(h.kind==='zone'?{r:h.r}:{angle:h.angle,len:h.len,w:h.w})});
  }
  const projectiles=[];
  for(const p of G.Projectiles.all()){
   if(projectiles.length>=128)break;
   if(!Number.isSafeInteger(p.id)||p.id<1||p.id>1e9||!bounded(p.x,-3000,3000)||!bounded(p.y,-3000,3000)||
      !bounded(p.vx,-10000,10000)||!bounded(p.vy,-10000,10000)||!bounded(p.r,1,128)||
      !bounded(p.t,0,480)||(!p.orb&&(!bounded(p.life,.001,120)||p.t>p.life)))continue;
   const move=typeof p.src?.id==='string'&&/^[a-zA-Z0-9_-]{1,96}$/.test(p.src.id)?p.src.id:null;
   projectiles.push({id:p.id,x:p.x,y:p.y,vx:p.vx,vy:p.vy,r:p.r,t:p.t,life:p.orb?0:p.life,orb:!!p.orb,
    oa:bounded(p.oa,-10000,10000)?p.oa:0,friendly:!!p.friendly,color:colorOf(p.color),
    type:typeOf(p.mtype||p.src?.type,p.friendly?'normal':s.stats.type),move,...(p.pkmsvvZRoll===true&&p.friendly&&!p.orb?{zRoll:true}: {})});
  }
  return {anim:visualAnims.includes(e.anim.cur)?e.anim.cur:'Idle',dir:bounded(e.anim.dir,0,7)?Math.floor(e.anim.dir):0,hazards,projectiles};
 }
 function applyVisuals(s,v){
  if(!v||!Array.isArray(v.hazards)||v.hazards.length>32||!Array.isArray(v.projectiles)||v.projectiles.length>128)return;
  const e=s.boss,anim=G.Coop.ANIMS.indexOf(v.anim);
  if(anim>=0)e.net.anim=anim;
  if(Number.isInteger(v.dir)&&v.dir>=0&&v.dir<=7)e.net.dir=v.dir;
  if(!s.visualHits)s.visualHits=new Set();
  G.Hazards.clear();
  for(const h of v.hazards){
   // The LAN relay has already rebuilt the allowlisted descriptor.
   // No native hazard update runs in the mirror. Impacts invoke FX only.
   const visual={...h,dmg:0,pct:0,pure:false,pkmsvvRaidVisual:true};
   if(h.hit){
    if(!s.visualHits.has(h.id)&&s.visualHits.size<4096){
     s.visualHits.add(h.id);G.Hazards.raidVisualImpact?.(visual);
    }
   }else G.Hazards.add(visual,true);
  }
  G.Projectiles.clear();
  for(const p of v.projectiles){
   const move=p.move&&G.Moves.BY_ID[p.move],vis=move?G.VFX.forMove(move):G.VFX.forType(p.type);
   G.Projectiles.spawn({...p,life:p.orb?Infinity:p.life,dmg:0,ghost:true,vis,pkmsvvRaidVisual:true,...(p.zRoll===true?{pkmsvvZRoll:true}: {})});
  }
 }
 // Read-only host state of the actual native actor; never settlement proof.
 function nativeSnapshot(s,terminal=null){
  const e=s?.boss;
  if(!valid(s)||s.mirror||!e||e.remote||(!terminal&&(e.dead||e.hp<=0||s.elapsed>=LIMIT)))return null;
  return {dex:s.dex,variant:s.variant,bossId:e.id,hp:Math.max(0,e.hp),maxHp:e.maxHp,
   phase:s.phase,x:e.x,y:e.y,lock:s.lock,elapsed:Math.min(LIMIT,s.elapsed),terminal,...(s.lan?{team:G.PKMSVVRaidPartyQA.team()}: {}),...(G.PKMSVVRaidSocketQA?{visuals:terminal?{anim:'Idle',dir:0,hazards:[],projectiles:[]}:captureVisuals(s)}: {})};
 }
 function lanSnapshot(){return run?nativeSnapshot(run):lastLanSnapshot&&{...lastLanSnapshot};}
 // Guest view uses a genuine remote Enemy actor, not another autonomous
 // boss. Incoming snapshots own HP, status and the terminal outcome.
 function applyLanView(frame){
  const s=run,e=s?.boss;
  if(!valid(s)||!s.mirror||!e?.remote||s.ending||!frame||frame.dex!==s.dex||frame.variant!==s.variant||
     frame.bossId!==e.id||frame.maxHp!==e.maxHp||frame.seq<=s.mirrorSeq||frame.phase<s.phase||
     frame.hp>e.hp||frame.elapsed<s.elapsed)return false;
  if(s.lan&&!G.PKMSVVRaidPartyQA.applyTeam(frame.team))return false;
  s.mirrorSeq=frame.seq;s.phase=frame.phase;s.lock=frame.lock;s.elapsed=frame.elapsed;
  e.hp=frame.hp;e.x=frame.x;e.y=frame.y;
  Object.assign(e.net,{x:frame.x,y:frame.y,vx:0,vy:0,age:0});
  applyVisuals(s,frame.visuals);
  paint(s);
  if(frame.terminal)finish(s,frame.terminal);
  return true;
 }
 function startLanView(frame,lan=null){
  if(!frame||frame.terminal||!start(frame.dex,frame.variant,false,false,lan,true))return false;
  const s=run;
  try{
   s.mirror=true;s.mirrorSeq=0;
   G.EnemyMgr.clear();
   const e=G.EnemyMgr.addRemote({id:frame.bossId,dex:frame.dex,hp:frame.maxHp,x:frame.x,y:frame.y,
    boss:true,shiny:frame.variant==='shiny',dmg:0,beh:s.stats.behavior});
   if(!e||!e.remote||e.id!==frame.bossId||e.dex!==frame.dex)throw Error('Native Raid remote actor failed');
   s.boss=e;e.pkmsvvRaidPractice=true;e.pkmsvvRaidMirror=true;e.atkType=s.stats.type;
   for(const key of ['hurt','die','applyBurn','applyPoison','applySlow','applyStun','applySleep'])e[key]=()=>{};
   s.player.moves=[];s.player.slots=[];G.Projectiles.clear();G.Combat.clearFields();G.Hazards.clear();
   if(lan){
    if(!G.PKMSVVRaidPartyQA.startPeers(s.player,e,lan.members,lan.uid,true))throw Error('Native guest roster failed');
    // Guest renders Host coordinates and HP, never runs local movement or damage.
    s.player.update=function(dt){
     if(G.PKMSVVRaidPartyQA.mirrorPower(this)?.ready&&(G.Input?.tap?.('digit5')||G.Input?.tap?.('numpad5')||G.Input?.tap?.('pkmsvv-mega')))G.PKMSVVSpecialPowerQA.activate(this);
     this.anim.update(dt);
    };
    // Host snapshots own HP and revival; local passive or native callbacks
    // cannot change the replica between authoritative frames.
    for(const p of [s.player,...G.PKMSVVRaidPartyQA.actors()])for(const key of ['hurt','heal','revive'])p[key]=()=>{};
    document.getElementById('pkmsvv-raid-practice-hud')?.remove();makeHUD(s);
   }
   if(!applyLanView(frame))throw Error('Initial Raid view rejected');
   return true;
  }catch(err){console.warn('[Raid LAN view]',err);cleanup(s);G.Game.toUI();G.Flow.goMenu();return false;}
 }
 function cleanup(s){
  if(s!==run)return;
  G.PKMSVVRaidPartyQA?.stop();run=null;document.getElementById('pkmsvv-raid-practice-hud')?.remove();
  clearCombat();G.World?.setArena?.(null);
  if(Number.isFinite(s.biome))G.World?.setBiome?.(s.biome,true);
 }
 function secureDraw(encounter=false){
  const bytes=globalThis.crypto.getRandomValues(new Uint8Array(16));
  const receipt=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  return encounter?{receipt}:{receipt,roll:globalThis.crypto.getRandomValues(new Uint32Array(1))[0]/4294967296};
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
 function applyAward(outcome,profile,draw){
  if(!draw||G.DB.save!==profile)return;
  const request=Object.freeze({dex:outcome.dex,variant:outcome.variant,reason:'win',encounter:outcome.random===true,...draw});
  const reward=saveAward(profile,request);
  if(reward)outcome.reward=reward;
  else{outcome.rewardPending=true;pending={profile,request,result:{...outcome}};}
 }
 function finish(s,reason){
  if(!valid(s)||s.ending)return false;
  s.ending=true;
  // Finish outside the native simulation stack. Keep active guard true
  // until cleanup, so native death/quit callbacks never pay survival loot.
  queueMicrotask(()=>{
   if(s!==run)return;
   const earned=s.reward===true&&reason==='win'&&valid(s)&&s.phase===3&&s.boss?.dead===true&&s.boss.hp<=0&&!s.player.dead&&s.elapsed<LIMIT;
   const outcome={dex:s.dex,variant:s.variant,reason,random:s.random===true,seconds:s.elapsed,phase:s.phase,party:s.party,allies:G.PKMSVVRaidPartyQA?.info()||[],skillStats:s.damageBook?.snapshot()||[],rewardedMode:s.reward===true,reward:null,rewardPending:false};
   const lanVictory=reason==='win'&&s.lan?.award;
   if(lanVictory){outcome.rewardedMode=true;outcome.awaitingAward=true;awaitingAward=true;}
   lastLanSnapshot=nativeSnapshot(s,reason);
   cleanup(s);G.Game?.toUI?.();
   if(earned)applyAward(outcome,s.profile,s.draw);
   last=Object.freeze(outcome);
   G.Flow?.goMenu?.();
   void (s.random?G.PKMSVVLegendaryRaidQA.openResult():G.PKMSVVLegendaryRaidQA.open());
   if(lanVictory)void lanVictory.then(draw=>{
    awaitingAward=false;
    const settled={...outcome,awaitingAward:false};
    applyAward(settled,s.profile,draw);last=Object.freeze(settled);
    G.PKMSVVLegendaryRaidQA.refreshResult();
   });
  });
  return true;
 }
 function interceptEnd(dead){
  if(!run)return false;
  if(run.lan&&dead)return true; // Host team-wipe check, never single-player death.
  if(!run.ending)finish(run,dead?'lost':'quit');
  return true;
 }
 function paint(s){
  const bar=document.getElementById('pkmsvv-raid-practice-hud');
  if(!bar)return;
  const remaining=Math.max(0,Math.ceil(LIMIT-s.elapsed)),p=s.phase;
  const hp=Math.max(0,Math.ceil(s.boss?.hp||0)),max=s.boss?.maxHp||1;
  bar.querySelector('strong').textContent=s.stats.name+(s.variant==='shiny'?' Shiny':'')+' · '+tr('Giai đoạn ','Phase ')+p+'/3';
  bar.querySelector('small').textContent=Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')+' · '+(s.lock>0?tr('Chuyển phase','Transition'):hp.toLocaleString()+' / '+max.toLocaleString()+' HP');
  bar.querySelector('progress').value=hp/max;
  const team=bar.querySelector('[data-raid-ally-hud]');
  if(team){for(const [i,ally] of (s.lan?G.PKMSVVRaidPartyQA.rescueInfo():(G.PKMSVVRaidPartyQA?.info()||[])).entries()){
   const row=team.children[i];if(!row)continue;
   const rescue=s.lan&&ally.dead;
   row.querySelector('span').textContent=ally.name+' · '+(rescue?tr('Cứu ','Rescue ')+Math.round((ally.reviveT||0)/3*100)+'%':ally.dead?tr('Gục','Down'):Math.ceil(ally.hp)+'/'+ally.maxHp);
   row.dataset.down=String(!!ally.dead);
   row.querySelector('progress').value=rescue?Math.min(1,(ally.reviveT||0)/3):Math.max(0,ally.hp/ally.maxHp);
  }}
 }
 function makeHUD(s){
  const bar=document.createElement('div');bar.id='pkmsvv-raid-practice-hud';bar.setAttribute('translate','no');
  bar.innerHTML='<strong></strong><progress max="1" value="1"></progress><small></small>';
  if(s.party||s.lan){
   const team=document.createElement('div');team.dataset.raidAllyHud='1';
   if(s.lan)team.dataset.raidRescue='1';
   for(const _ of (s.lan?G.PKMSVVRaidPartyQA.rescueInfo():G.PKMSVVRaidPartyQA.info())){
    const row=document.createElement('div');row.innerHTML='<span></span><progress max="1" value="1"></progress>';team.append(row);
   }
   bar.append(team);
  }
  document.body.append(bar);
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
   G.Spawner?.say?.(s.dex===384?tr('Giai đoạn 2 · Draco Meteor! Né những điểm thiên thạch rơi!','Phase 2 · Draco Meteor! Dodge the impact zones!'):tr('Giai đoạn 2 · Vực Tâm Linh! Né các vùng Psychic!','Phase 2 · Psychic Domain! Dodge the psychic zones!'),3,true);
  }else{
   e.spd=s.stats.spd*1.12;e.dmg=s.stats.dmg*1.22;
   G.Spawner?.say?.(s.dex===384?tr('Giai đoạn 3 · Dragon Ascent! Cẩn thận chùm tia Rồng!','Phase 3 · Dragon Ascent! Watch the dragon beams!'):tr('Giai đoạn 3 · Cuồng Nộ! Cẩn thận chùm tia!','Phase 3 · Fury! Watch the beam fan!'),3,true);
  }
  G.FX?.ring?.(e.x,e.y,12,150,'#c9a4ff',.8,5);
  paint(s);return true;
 }
 function installActor(s,e){
  const originalHurt=e.hurt,originalUpdate=e.update,originalStart=e.bossStart,originalEnd=e.bossEnd;
  e.pkmsvvRaidPractice=true;e.atkType=s.stats.type;e.name=s.stats.name+(s.variant==='shiny'?' Shiny':'');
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
  let casts=0,lastCastPhase=0;
  e.bossStart=function(id,pl){
   if(!valid(s)||s.ending||s.lock>0)return;
   // Every new phase starts with its signature, then alternates with
   // the native boss moves. No carry-over parity from the previous phase.
   if(lastCastPhase!==s.phase){lastCastPhase=s.phase;casts=0;}
   casts++;
   if(s.dex===384){
    if(s.phase===1)return originalStart.call(this,casts%2===1?'dash':'beam',pl);
    if(casts%2===1){
     const hazards=dragonPattern(s.phase,s.variant==='shiny',this,pl,this.shotDmg());
     if(hazards.length&&this.ai){
      const wind=Math.max(...hazards.map(h=>h.delay));
      this.ai.cast={id:'pkmsvv-raid-dragon',t:0,wind,after:.35,ang:Math.atan2(pl.y-this.y,pl.x-this.x)};
      for(const hazard of hazards)this.hazard(hazard);
      this.anim.play('Charge',{speed:1.1});return;
     }
    }
    return originalStart.call(this,s.phase===2?'leap':'dash',pl);
   }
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
 function lobbyLoadout(){
  if(!run?.starting||!run.lan)return null;
  return run.lan.members.find(m=>m.uid===run.lan.uid)||null;
 }
 function regionalLoadout(){
  if(!run?.starting)return null;
  if(!run.lan)return run.random?G.PKMSVVRegionalSelectionQA?.current()||null:null;
  const member=run.lan.members.find(m=>m.uid===run.lan.uid);
  if(!member?.formId)return null;
  if(run.lan.lobby)return {baseDex:member.dex,formId:member.formId,shiny:member.shiny};
  const form=G.PKMSVVRegionalSelectionQA?.current();
  if(!form||form.baseDex!==member.dex||form.formId!==member.formId||form.shiny!==member.shiny)
   throw Error('Selected Raid form is no longer available');
  return form;
 }
 function start(dex,variant,reward=false,party=false,lan=null,mirror=false,encounter=false){
  const random=encounter===true||lan?.random===true;
  if(lan&&(reward!==false||party!==false||!G.PKMSVVRaidSocketQA||!Array.isArray(lan.members)||lan.members.length<2||lan.members.length>4))return false;
  if(!canStart(dex,variant,reward,party,random))return false;
  let draw=null;
  if(reward===true)try{draw=secureDraw(random);}catch(_){return false;}
  const s={dex,variant,reward,party,lan,draw,random,profile:G.DB.save,stats:bossProfile(dex,variant),phase:1,lock:0,elapsed:0,player:null,boss:null,ending:false,starting:true,biome:G.World.biome,lastPaint:-1};
  run=s;last=null;lastLanSnapshot=null;G.PKMSVVLegendaryRaidQA.close();
  try{
   G.Game.startRun(null);s.player=G.Game.player;s.starting=false;
   if(!s.player||G.Game.state!=='playing')throw Error('Native Raid start was deferred');
   G.World?.setArena?.({tx:0,ty:0,r:22,type:s.stats.type});
   if(G.Tiles?.arenaBiome)G.World.setBiome?.(G.Tiles.arenaBiome(s.stats.type),true);
   s.player.x=0;s.player.y=100;s.player.invuln=Math.max(3,s.player.invuln||0);
   clearCombat();
   const hp=lan?Math.round(s.stats.hp*(1+.2*(lan.members.length-1))):(G.PKMSVVRaidPartyQA?.scaledHp(s.stats.hp,s.party)||s.stats.hp);
   const e=new G.Enemy({dex,name:s.stats.name,hp,spd:s.stats.spd,dmg:s.stats.dmg,xp:0,behavior:s.stats.behavior,shotDmg:s.stats.dmg},s.player.x+195,s.player.y-100,{hp:1,spd:1,dmg:1},true);
   if(e.dex!==dex||e.remote)throw Error('Wrong native Raid actor');
   s.boss=e;installActor(s,e);G.EnemyMgr.add(e);
   if(G.EnemyMgr.get(e.id)!==e)throw Error('Native Raid actor not registered');
   G.Sprites?.preload?.([dex],8000,variant==='shiny');
   if(s.party&&!G.PKMSVVRaidPartyQA.start(s.player,e))throw Error('Native Raid party failed to spawn');
   if(lan&&!mirror&&!G.PKMSVVRaidPartyQA.startPeers(s.player,e,lan.members,lan.uid,false))throw Error('Native Raid peer party failed to spawn');
   s.damageBook=createDamageBook([s.player,...(G.PKMSVVRaidPartyQA?.actors()||[])]);
   makeHUD(s);paint(s);return true;
  }catch(err){
   console.warn('[Raid practice] startup failed',err);cleanup(s);
   G.Game?.toUI?.();G.Flow?.goMenu?.();return false;
  }
 }
 function status(){const s=run;return s?{dex:s.dex,variant:s.variant,random:s.random===true,bossId:s.boss?.id,phase:s.phase,lock:s.lock,seconds:s.elapsed,limit:LIMIT,ending:s.ending,party:s.party,partySize:1+(G.PKMSVVRaidPartyQA?.actors().length||0),rewardedMode:s.reward===true}:null;}
 function wrap(obj,key,fn){const old=obj?.[key];if(typeof old==='function')obj[key]=function(...args){return fn.call(this,old,args);};}
 // Native upgradesOf lazily writes an empty species upgrade bag. Raid must
 // only read the existing bag, so return a detached snapshot while active.
 wrap(G.DB,'upgradesOf',function(old,args){
  if(!run)return old.apply(this,args);
  const prior=G.DB.save?.pupg?.[args[0]];
  return prior&&typeof prior==='object'?JSON.parse(JSON.stringify(prior)):{};
 });
 // Native kill accounting calls refresh() even for a practice boss.
 // Never unlock permanent skill marks or commit an account upgrade from a
 // Raid; a 49/50-kill profile is covered by the new native regression.
 wrap(G.PKMSVVSkillTrack,'refresh',function(old,args){
  if(!run)return old.apply(this,args);
  return G.PKMSVVSkillTrack.progress(args[0],0);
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
 for(const key of ['tick','resolve'])wrap(G.Combat,key,function(old,args){return run?.mirror?undefined:old.apply(this,args);});
 // Existing native keyboard, controller and touch activation. A mirror
 // may only request execution of the Host actor's legal native move.
 wrap(G.PKMSVVDash,'preview',function(old,args){
  if(run?.mirror&&args[0]===run.player)return run.lan?G.PKMSVVRaidPartyQA.mirrorManual(run.player):null;
  return old.apply(this,args);
 });
 wrap(G.Combat,'manualDash',function(old,args){
  if(!run?.mirror)return old.apply(this,args);
  if(!run.lan||args[0]!==run.player||run.player.dead||G.Game.state!=='playing'||
     !G.PKMSVVRaidPartyQA.mirrorManual(run.player)?.ready)return false;
  return G.PKMSVVRaidLanQA?.queueManual()===true;
 });
 // Replicas are drawn by the original renderer, but NEVER advance or collide.
 for(const obj of [G.Hazards,G.Projectiles])wrap(obj,'update',function(old,args){return run?.mirror?undefined:old.apply(this,args);});
 wrap(G.EnemyMgr,'update',function(old,args){
  const out=old.apply(this,args),s=run,dt=Number(args[0]);
  if(!valid(s)||s.ending||!s.boss||G.Game.state!=='playing'||s.mirror)return out;
  if(s.lan){
   if(G.PKMSVVRaidPartyQA.rescue(dt)){finish(s,'lost');return out;}
  }else if(s.player.dead){finish(s,'lost');return out;}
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
 G.PKMSVVLegendaryRaidCombatQA=Object.freeze({LIMIT,PROFILES,BOSSES,bossProfile,canStart,start,interceptEnd,status,recordSkillHit,liveSkillStats,lanSnapshot,startLanView,applyLanView,regionalLoadout,lobbyLoadout,lanActive:()=>!!run?.lan,result:()=>last,retryAward,discardAward,get pendingAward(){return !!pending;},get active(){return !!run;}});
})();
