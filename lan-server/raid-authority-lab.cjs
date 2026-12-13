/* Internal Co-op 2 Raid authority experiment. NOT loaded by the game.
 * The validator block is copied verbatim from the existing LAN server
 * except for cryptographic RNG portability; the parity test prevents drift.
 * Future integration must reuse a single shared implementation.
 * This trusts the chosen host as combat authority; it is not anti-cheat.
 * Callers must bind 'from' to a live authenticated peer, never packet data.
 */
(function(root,factory){
 'use strict';
 if(typeof module==='object'&&module.exports)module.exports=factory(require('node:crypto').webcrypto);
 else root.PKMSVVRaidAuthorityLab=factory(root.crypto);
})(globalThis,function(crypto){
 'use strict';
 const secureUint32=()=>crypto.getRandomValues(new Uint32Array(1))[0];
 const secureHex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('');
 // BEGIN LEGACY VALIDATORS
const RAID_STATE='pkmsvv-raid-state-v1',RAID_LIMIT=480;
const RAID_ANIMS=['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint'];
const between=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b;
const raidColor=c=>typeof c==='string'&&/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(c);
const raidType=t=>typeof t==='string'&&/^[a-z-]{1,24}$/.test(t);
const raidId=n=>Number.isSafeInteger(n)&&n>=1&&n<=1e9;
function raidVisuals(raw){
 if(!raw||typeof raw!=='object'||!RAID_ANIMS.includes(raw.anim)||!Number.isInteger(raw.dir)||raw.dir<0||raw.dir>7||
    !Array.isArray(raw.hazards)||raw.hazards.length>32||!Array.isArray(raw.projectiles)||raw.projectiles.length>128)return null;
 const hz=[],shots=[],seenH=new Set(),seenP=new Set();
 for(const h of raw.hazards){
  if(!h||!raidId(h.id)||seenH.has(h.id)||!['zone','beam'].includes(h.kind)||
     !between(h.x,-3000,3000)||!between(h.y,-3000,3000)||!between(h.delay,.01,10)||
     !between(h.t,0,h.delay+2)||typeof h.hit!=='boolean'||h.hit!==(h.t>=h.delay)||
     !raidColor(h.color)||!raidType(h.type)||![null,'pillar'].includes(h.vis))return null;
  const geo=h.kind==='zone'?between(h.r,1,500):between(h.angle,-10,10)&&between(h.len,1,1200)&&between(h.w,1,300);
  if(!geo)return null;
  seenH.add(h.id);hz.push({id:h.id,kind:h.kind,x:h.x,y:h.y,t:h.t,delay:h.delay,hit:h.hit,color:h.color,type:h.type,vis:h.vis,...(h.kind==='zone'?{r:h.r}:{angle:h.angle,len:h.len,w:h.w})});
 }
 for(const p of raw.projectiles){
  if(!p||!raidId(p.id)||seenP.has(p.id)||!between(p.x,-3000,3000)||!between(p.y,-3000,3000)||
     !between(p.vx,-10000,10000)||!between(p.vy,-10000,10000)||!between(p.r,1,128)||
     !between(p.t,0,480)||!between(p.life,0,120)||typeof p.orb!=='boolean'||(!p.orb&&(p.life===0||p.t>p.life))||
     !between(p.oa,-10000,10000)||typeof p.friendly!=='boolean'||!raidColor(p.color)||!raidType(p.type)||
     !(p.move===null||typeof p.move==='string'&&/^[a-zA-Z0-9_-]{1,96}$/.test(p.move))||
     p.zRoll!==undefined&&(p.zRoll!==true||!p.friendly||p.orb||!RAID_POWER_TYPES.has(p.type)))return null;
  seenP.add(p.id);shots.push({id:p.id,x:p.x,y:p.y,vx:p.vx,vy:p.vy,r:p.r,t:p.t,life:p.life,orb:p.orb,oa:p.oa,friendly:p.friendly,color:p.color,type:p.type,move:p.move,...(p.zRoll===true?{zRoll:true}: {})});
 }
 return {anim:raw.anim,dir:raw.dir,hazards:hz,projectiles:shots};
}
function raidConfig(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==2||
    !RANDOM_RAID_DEXES.includes(raw.dex)||!['normal','shiny'].includes(raw.variant))return null;
 return Object.freeze({dex:raw.dex,variant:raw.variant});
}
function readRaidKit(raw){
 const fields=['move','nature','ability'];
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==fields.length||
    !fields.every(fn=>Object.hasOwn(raw,fn)))return null;
 const id=value=>typeof value==='string'&&/^[a-z0-9-]{1,48}$/.test(value);
 if(!id(raw.move)||!id(raw.nature)||!(raw.ability===''||id(raw.ability)))return null;
 return {move:raw.move,nature:raw.nature,ability:raw.ability};
}
const RAID_UPGRADE_CAPS=Object.freeze({
 pokemon:Object.freeze({hp:10,atk:10,spd:8,cd:8,def:8,regen:5,crit:10,moves:1}),
 global:Object.freeze({power:10,rapid:8,vital:8,guard:8,area:5,duration:5,crit:6,opening:1})
});
function readRaidUpgradeRanks(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==2)return null;
 const out={};
 for(const group of ['pokemon','global']){
  if(!Object.hasOwn(raw,group))return null;
  const values=raw[group],caps=RAID_UPGRADE_CAPS[group];
  if(!values||typeof values!=='object'||Array.isArray(values)||Object.keys(values).length>Object.keys(caps).length)return null;
  const ranks={};
  for(const [key,value] of Object.entries(values)){
   if(!Object.hasOwn(caps,key)||!Number.isSafeInteger(value)||value<0||value>caps[key])return null;
  }
  for(const key of Object.keys(caps))if(values[key]>0)ranks[key]=values[key];
  out[group]=Object.freeze(ranks);
 }
 return Object.freeze(out);
}
function readRaidUpgrades(m,play){
 // A read-only room may be joined by a playable client. It gets no kit,
 // upgrades or authority and never participates in native combat.
 if(!play||m.raidUpgrades===undefined)return undefined;
 if(m.formId||!Number.isSafeInteger(m.dex)||m.dex<1||m.dex>1025)return null;
 return readRaidUpgradeRanks(m.raidUpgrades);
}
function readRaidForm(m,play){
 if(m.formId===undefined)return undefined;
 // The game resolves this pair against the compiled regional catalogue.
 if(!play||!Number.isSafeInteger(m.dex)||m.dex<1||m.dex>1025||
    !Number.isSafeInteger(m.formId)||m.formId<500000||m.formId>599999||typeof m.shiny!=='boolean')return null;
 return m.formId;
}
// Frozen native special-power selection and optional ordinary type.
 // Offline LAN has no remote account authority; never accept save blobs,
 // custom power stats, duration, charge or sprite IDs from a client.
 const RAID_POWER_LIMITS=Object.freeze({dynamax:[12,80],terastal:[30,75],zmove:[15,60],mega:[30,200],gigantamax:[12,80]});
 const RAID_POWER_TYPES=new Set('normal fire water grass electric ice fighting poison ground flying psychic bug rock ghost dragon dark steel fairy'.split(' '));
 const RAID_MEGA_OWNERS=Object.freeze({charizardmegax:6,lucariomega:448,excadrillmega:530,scizormega:212,swampertmega:260,garchompmega:445,greninjamega:658,dragonitemega:149,baxcaliburmega:998});
 const RAID_GMAX_OWNERS=new Set([3,6,9,12,25,52,68,94,99,131,133,143,569,809,812,815,818,823,826,834,839,841,842,844,849,851,858,861,869,879,884,892]);
 function readRaidPower(m,play){
  if(m.raidPower===undefined)return m.raidPowerType===undefined&&m.raidPowerForm===undefined?undefined:null;
  if(!play||m.formId||typeof m.raidPower!=='string'||!Object.hasOwn(RAID_POWER_LIMITS,m.raidPower))return null;
  if(m.raidPower==='mega'){
   if(m.raidPowerType!==undefined||typeof m.raidPowerForm!=='string'||!Object.hasOwn(RAID_MEGA_OWNERS,m.raidPowerForm)||RAID_MEGA_OWNERS[m.raidPowerForm]!==m.dex)return null;
  }else if(m.raidPowerForm!==undefined)return null;
  else if(m.raidPower==='gigantamax'){
   if(m.raidPowerType!==undefined||!RAID_GMAX_OWNERS.has(m.dex))return null;
  }else if(m.raidPower==='dynamax'?m.raidPowerType!==undefined:!RAID_POWER_TYPES.has(m.raidPowerType))return null;
  return m.raidPower;
 }
 function raidScope(r){return r.raidMatch&&{serial:r.matchSerial,seed:r.raidMatch.seed,roster:[...r.raidMatch.roster]};}
const RANDOM_RAID_DEXES=Object.freeze([150,384,144,145,146,249,250,382,383,483,484,487,643,644,646,716,717,718,791,792,800,888,889,890,1024,1007,1008]),RANDOM_RAID_SHINY_RATE=.05;
function raidPity(raw){
 if(!Array.isArray(raw)||raw.length>RANDOM_RAID_DEXES.length||new Set(raw).size!==raw.length||raw.some(d=>!RANDOM_RAID_DEXES.includes(d)))return null;
 return [...raw].sort((a,b)=>a-b);
}
function randomRaidEncounter(pity=[],random=()=>secureUint32()/4294967296){
 const eligible=raidPity(pity);if(!eligible)throw Error('Invalid Raid pity');
 const roll=()=>{const v=random();if(!between(v,0,1)||v===1)throw Error('Invalid Raid RNG');return v;};
 const dex=RANDOM_RAID_DEXES[Math.floor(roll()*RANDOM_RAID_DEXES.length)],chance=roll();
 return Object.freeze({dex,variant:eligible.includes(dex)||chance<RANDOM_RAID_SHINY_RATE?'shiny':'normal'});
}
function beginRaid(r){
 if(r.mode!=='raid'||!r.open||r.members.size<2||r.members.size>4||
    [...r.members.values()].some(m=>m.bot||m.raidProtocol!==1||r.raidLobby&&!m.ready))return false;
 if(r.raidRandom){
  if([...r.members.values()].some(m=>!raidPity(m.raidPity)))return false;
  const pity=[...new Set([...r.members.values()].flatMap(m=>m.raidPity))];
  r.raid=randomRaidEncounter(pity);
 }
 r.raidMatch={seed:secureUint32(),roster:new Set(r.members.keys()),state:null,inputs:new Map()};return true;
}
// Scoped movement and optional one-shot active-skill press. No client
 // positions, damage, move IDs, rewards, actor IDs or elapsed time accepted.
 function raidInput(r,from,d){
  const match=r.raidMatch;
  if(r.mode!=='raid'||r.raidPlay!==true||r.open||!match?.state||match.state.terminal||
     from===r.host||!match.roster.has(from)||!d||typeof d!=='object'||Array.isArray(d)||
     Object.keys(d).length!==7+Number(Object.hasOwn(d,'manual'))+Number(Object.hasOwn(d,'powerPress'))||
     Object.hasOwn(d,'manual')&&d.manual!==true||
     Object.hasOwn(d,'powerPress')&&(d.powerPress!==true||!Object.hasOwn(RAID_POWER_LIMITS,r.members.get(from)?.raidPower))||d.k!=='pkmsvv-raid-input-v1'||d.room!==r.id||
     d.serial!==r.matchSerial||d.seed!==match.seed||
     !Number.isSafeInteger(d.seq)||d.seq<1||d.seq>1e7||d.seq<=(match.inputs.get(from)||0)||
     !Number.isFinite(d.ax)||!Number.isFinite(d.ay)||Math.hypot(d.ax,d.ay)>1.000001)return null;
  match.inputs.set(from,d.seq);
  return {k:d.k,room:r.id,serial:r.matchSerial,seed:match.seed,seq:d.seq,ax:d.ax,ay:d.ay,...(d.manual===true?{manual:true}: {}),...(d.powerPress===true?{powerPress:true}: {})};
 }
 // Optional Host-only HUD metadata, never a Guest-selected move.
 function raidManual(v){
  if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==5||
     typeof v.id!=='string'||!/^[a-z0-9-]{1,64}$/.test(v.id)||
     typeof v.ready!=='boolean'||!Number.isFinite(v.remaining)||v.remaining<0||v.remaining>120||
     !Number.isInteger(v.total)||v.total<1||v.total>16||
     !Number.isInteger(v.index)||v.index<0||v.index>=v.total||
     v.ready&&v.remaining!==0)return null;
  return {id:v.id,ready:v.ready,remaining:v.remaining,index:v.index,total:v.total};
 }
 function raidPowerState(v,m,dead){
  const limits=Object.hasOwn(RAID_POWER_LIMITS,m.raidPower)?RAID_POWER_LIMITS[m.raidPower]:null;
  if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==5||!limits||
     v.id!==m.raidPower||!between(v.remaining,0,limits[0])||
     !between(v.cooldown,0,limits[1])||!between(v.charge,0,100)||typeof v.ready!=='boolean'||
     v.remaining>0&&(v.cooldown>0||dead)||v.ready&&(dead||v.remaining!==0||v.cooldown!==0||v.charge<100))return null;
  return {id:v.id,remaining:v.remaining,cooldown:v.cooldown,charge:v.charge,ready:v.ready};
 }
 function raidTeam(r,raw){
  if(!Array.isArray(raw)||raw.length!==r.raidMatch.roster.size)return null;
  const seen=new Set(),out=[];
  for(const a of raw){
   const m=a&&r.members.get(a.uid);
   if(!m||!r.raidMatch.roster.has(a.uid)||seen.has(a.uid)||a.dex!==m.dex||a.shiny!==m.shiny||a.formId!==m.formId||
      !Number.isFinite(a.x)||Math.abs(a.x)>2000||!Number.isFinite(a.y)||Math.abs(a.y)>2000||
      !Number.isFinite(a.maxHp)||a.maxHp<1||a.maxHp>1e6||!Number.isFinite(a.hp)||a.hp<0||a.hp>a.maxHp||
      typeof a.dead!=='boolean'||a.dead!==(a.hp===0)||typeof a.walking!=='boolean'||
      !Number.isFinite(a.aim)||Math.abs(a.aim)>10)return null;
   if(a.anim!==undefined&&(!RAID_ANIMS.includes(a.anim)||!Number.isInteger(a.dir)||a.dir<0||a.dir>7))return null;
   if(a.reviveT!==undefined&&(!between(a.reviveT,0,3)||!a.dead&&a.reviveT!==0))return null;
   const manual=a.manual===undefined?null:raidManual(a.manual);
   if(a.manual!==undefined&&(!manual||a.dead))return null;
   const special=a.special===undefined?null:raidPowerState(a.special,m,a.dead);
   if(a.special!==undefined&&!special)return null;
   seen.add(a.uid);out.push({uid:a.uid,dex:a.dex,shiny:a.shiny,...(m.formId?{formId:m.formId}: {}),x:a.x,y:a.y,hp:a.hp,maxHp:a.maxHp,dead:a.dead,walking:a.walking,aim:a.aim,...(a.reviveT!==undefined?{reviveT:a.reviveT}: {}),...(a.anim!==undefined?{anim:a.anim,dir:a.dir}: {}),...(manual?{manual}: {}),...(special?{special}: {})});
  }
  return out;
 }
 function raidFrame(r,from,d){
 const match=r.raidMatch,prev=match?.state;
 if(r.mode!=='raid'||r.open||!match||from!==r.host||!match.roster.has(from)||prev?.terminal||
    !d||typeof d!=='object'||Array.isArray(d)||d.k!==RAID_STATE||d.room!==r.id||d.host!==r.host||
    d.serial!==r.matchSerial||d.seed!==match.seed||d.dex!==r.raid.dex||d.variant!==r.raid.variant)return null;
 const integer=Number.isSafeInteger,between=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b;
 if(!integer(d.seq)||d.seq<1||d.seq>1e7||!integer(d.bossId)||d.bossId<1||
    !integer(d.maxHp)||d.maxHp<1||d.maxHp>100000||
    !between(d.hp,0,d.maxHp)||![1,2,3].includes(d.phase)||
    !between(d.x,-2000,2000)||!between(d.y,-2000,2000)||!between(d.lock,0,1.25)||
    !between(d.elapsed,0,RAID_LIMIT)||![null,'win','lost','quit','timeout'].includes(d.terminal))return null;
 const floor=Math.round(d.maxHp*([.65,.30,0][d.phase-1]));
 const ceiling=d.phase===1?d.maxHp:Math.round(d.maxHp*([.65,.30][d.phase-2]));
 if(d.hp<floor||d.hp>ceiling||d.terminal==='win'&&(d.phase!==3||d.hp!==0||d.elapsed>=RAID_LIMIT)||
    d.terminal==='timeout'&&d.elapsed!==RAID_LIMIT||d.terminal===null&&(d.hp===0||d.elapsed>=RAID_LIMIT))return null;
 if(prev&&(d.seq<=prev.seq||d.bossId!==prev.bossId||d.maxHp!==prev.maxHp||d.phase<prev.phase||
    d.hp>prev.hp||d.elapsed<prev.elapsed))return null;
 // Rebuild an allowlisted packet; never relay a guest-provided roll, receipt,
 // grant intent, save, arbitrary event list, or extra host packet properties.
 const team=r.raidPlay===true?raidTeam(r,d.team):null;
 if(r.raidPlay===true&&!team)return null;
 const visuals=d.visuals===undefined?null:raidVisuals(d.visuals);
 if(d.visuals!==undefined&&!visuals)return null;
 return Object.freeze({k:RAID_STATE,room:r.id,host:r.host,serial:r.matchSerial,seed:match.seed,
  dex:r.raid.dex,variant:r.raid.variant,seq:d.seq,bossId:d.bossId,hp:d.hp,maxHp:d.maxHp,
  phase:d.phase,x:d.x,y:d.y,lock:d.lock,elapsed:d.elapsed,terminal:d.terminal,...(team?{team}: {}),...(visuals?{visuals}: {})});
}
 // END LEGACY VALIDATORS
 // The future host adapter owns r. Never send r or match.awards over RTC.
 function lock(r,from){
  if(!r||from!==r.host||!r.members?.has(from)||r.raidPlay!==true||r.raidLobby!==true||
     !Number.isSafeInteger(r.matchSerial)||r.matchSerial<0||r.matchSerial>=Number.MAX_SAFE_INTEGER||
     !r.raidRandom&&!raidConfig(r.raid))return false;
  if(!beginRaid(r))return false;
  r.matchSerial++;r.finishedSerial=0;r.open=false;return true;
 }
 function input(r,from,packet){
  return r?.raidMatch?.roster?.has(from)?raidInput(r,from,packet):null;
 }
 function state(r,from,packet){
  if(!r?.raidMatch)return false;
  const match=r.raidMatch,frame=raidFrame(r,from,packet);
  if(!frame)return false;
  if(r.raidPlay&&frame.terminal==='win'){
   if(!match.state||frame.team.every(p=>p.dead))return false;
   match.awards=new Map([...match.roster].map(uid=>[uid,Object.freeze({
    receipt:secureHex(16),...(r.raidRandom?{}:{roll:secureUint32()/4294967296})
   })]));
  }
  match.state=frame;return true;
 }
 function sync(r,from,serial,seed){
  const match=r?.raidMatch;
  if(r?.mode!=='raid'||r.open||!match?.roster.has(from)||serial!==r.matchSerial||seed!==match.seed)return null;
  const award=match.awards?.get(from);
  // Clone the recipient-only response so consumers cannot mutate authority.
  return JSON.parse(JSON.stringify({frame:match.state,...(award?{award}: {})}));
 }
 return Object.freeze({lock,input,state,sync,raidConfig,raidPity,readRaidKit,readRaidForm,readRaidPower,readRaidUpgrades,randomRaidEncounter});
});
