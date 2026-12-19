'use strict';
/* Local-network room/signalling + game-frame router. No account, Firebase or cloud saves. */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {randomBytes,timingSafeEqual} = require('node:crypto');
const {WebSocketServer,WebSocket} = require('ws');
const QRCode=require('qrcode');
const BOT_ROSTER=require('./bot-roster.json');
function selectBot(members,requested,random=Math.random){
 const explicit=BOT_ROSTER.find(p=>p.dex===requested);
 if(explicit)return explicit;
 const used=new Set([...members].map(p=>p.dex));
 const pool=BOT_ROSTER.filter(p=>!used.has(p.dex));
 const choices=pool.length?pool:BOT_ROSTER;
 return choices[Math.min(choices.length-1,Math.floor(random()*choices.length))];
}

const MAX_ROOM=10, MAX_PACKET=256*1024;
// POSTGAME-07a: isolated LAN transport pilot. No game/save/award authority
// here. Only explicit QA startServer({raidPilot:true}) can open this mode.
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
function randomRaidEncounter(pity=[],random=()=>randomBytes(4).readUInt32BE(0)/4294967296){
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
 r.raidMatch={seed:randomBytes(4).readUInt32BE(0),roster:new Set(r.members.keys()),state:null,inputs:new Map()};return true;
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
function readPower(v){
 if(!v||typeof v!=='object'||Array.isArray(v))return null;
 const out={};
 for(const [key,min,max,def] of [['hp',0,2000,0],['atkMul',1,5,1],
  ['spdMul',1,4,1],['cdMul',.2,1,1],['dmgReduce',0,.8,0],['regen',0,30,0]]){
  const n=Number(v[key]);out[key]=Number.isFinite(n)?Math.max(min,Math.min(max,n)):def;
 }
 return out;
}
const MIMES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
 '.json':'application/json; charset=utf-8','.png':'image/png','.webp':'image/webp','.gif':'image/gif',
 '.svg':'image/svg+xml','.ico':'image/x-icon','.ogg':'audio/ogg','.mp3':'audio/mpeg','.woff2':'font/woff2'};
const privateAddress=addr=>{
 const ip=String(addr||'').replace(/^::ffff:/,'');
 if(ip==='::1'||ip==='127.0.0.1'||ip.startsWith('127.'))return true;
 if(/^10\.\d+\.\d+\.\d+$/.test(ip)||/^192\.168\.\d+\.\d+$/.test(ip))return true;
 const m=ip.match(/^172\.(\d+)\.\d+\.\d+$/);
 return !!m&&+m[1]>=16&&+m[1]<=31;
};
function lanAddresses(){
 const ips=[];
 for(const group of Object.values(os.networkInterfaces()))for(const entry of (group||[]))
  if(entry.family==='IPv4'&&!entry.internal&&privateAddress(entry.address))ips.push(entry.address);
 return [...new Set(ips)];
}
const NAME_RE=/^[\p{L}\p{N} _.-]{1,24}$/u;
function startServer({root,towerPilot=false,port=37816,host='0.0.0.0',raidPilot=false,raidAuto=false,raidResumeGraceMs=20000,raidDirectDirectory=null,raidDirectProtocol=2}={}){
 if(!root||!fs.statSync(root).isDirectory())throw Error('LAN site folder missing');
 const rootAbs=fs.realpathSync(root);
 const capabilityPath='/game/js/ui/pkmsvv-raid-local-capability.js';
 let hasRaidBuild=false;
 try{
  const marker=path.join(rootAbs,capabilityPath.slice(1));
  const real=fs.realpathSync(marker),rel=path.relative(rootAbs,real);
  hasRaidBuild=!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel)&&
   fs.readFileSync(real,'utf8')==='window.PKMSVVRaidHostCapability=null;\n';
 }catch(_){}
 if(raidAuto===true&&(raidPilot!==true||!hasRaidBuild))throw Error('Local Raid requires a compatible compiled QA game and explicit Raid enablement');
 // Only an explicitly started, loopback-bound QA server can advertise
 // the independent directory. Static files and default desktop startup
 // remain disabled. No arbitrary remote host, query parameter or LAN exposure.
 let directCapabilityPath=null;
 if(![2,3].includes(raidDirectProtocol)||raidDirectProtocol===3&&raidDirectDirectory===null)throw Error('Invalid loopback Raid directory protocol');
 if(raidDirectDirectory!==null){
  if(host!=='127.0.0.1'||typeof raidDirectDirectory!=='string'||!/^ws:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/pair$/.test(raidDirectDirectory)||
     Number(new URL(raidDirectDirectory).port)>65535)throw Error('Direct Raid preview requires loopback directory');
  for(const candidate of [capabilityPath,'/js/ui/pkmsvv-raid-local-capability.js']){
   const marker=path.resolve(rootAbs,'.'+candidate),app=path.resolve(rootAbs,'.'+candidate.replace('ui/pkmsvv-raid-local-capability.js','app.min.js'));
   try{
    if([marker,app].some(f=>!fs.realpathSync(f).startsWith(rootAbs+path.sep)))continue;
    if(fs.readFileSync(marker,'utf8')==='window.PKMSVVRaidHostCapability=null;\n'&&fs.readFileSync(app,'utf8').includes('PKMSVV_COOP2_RAID_PREVIEW_BUILD')){
     directCapabilityPath=candidate;break;
    }
   }catch(_){}
  }
  if(!directCapabilityPath)throw Error('Missing exact compiled Raid preview capability');
 }
 const rooms=new Map(),connections=new Map();
 const resumeGrace=Number.isFinite(raidResumeGraceMs)?Math.max(100,Math.min(20000,Math.floor(raidResumeGraceMs))):20000;
 let shuttingDown=false;
 const send=(ws,obj)=>{if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(obj));};
 const broadcast=(room,obj)=>{for(const uid of room.members.keys()){const c=connections.get(uid);if(c)send(c.ws,obj);}};
 const snapshot=room=>({id:room.id,mode:room.mode,host:room.host,open:room.open,matchSerial:room.matchSerial||0,finishedSerial:room.finishedSerial||0,
  visibility:room.visibility,...(room.towerKeys?{away:[...room.members.keys()].filter(u=>!connections.has(u))}:{}),members:[...room.members.values()],...(room.mode==='raid'?{raid:room.raid,...(room.raidRandom?{raidRandom:true}:{}),raidPlay:room.raidPlay===true,raidLobby:room.raidLobby===true,raidMatch:raidScope(room)||null}: {})});
 function closeRoom(r,reason){
  if(rooms.get(r.id)!==r)return;
  for(const away of r.raidAway?.values()||[])clearTimeout(away.timer);
  r.raidAway?.clear();r.raidTickets?.clear();
  broadcast(r,{t:'room-closed',id:r.id,reason});rooms.delete(r.id);
  for(const uid of r.members.keys()){const peer=connections.get(uid);if(peer)peer.room=null;}
 }
 function raidNotice(r,uid,t){
  const host=connections.get(r.host);
  if(host&&r.raidMatch)send(host.ws,{t,id:r.id,uid,serial:r.matchSerial,seed:r.raidMatch.seed});
 }
 function disconnect(c,closing=true){
  if(closing){
   if(connections.get(c.uid)!==c)return;
   connections.delete(c.uid);
  }
  const r=rooms.get(c.room);
  if(!r)return;
  if(r.towerKeys&&!shuttingDown){
   c.room=null;
   const alive=[...r.members.keys()].filter(u=>connections.get(u)?.room===r.id);
   if(!alive.length)return closeRoom(r,'tower-empty');
   if(r.host===c.uid)r.host=alive[0];
   broadcast(r,{t:'room',room:snapshot(r)});
   return;
  }
  const ticket=r.raidTickets?.get(c.uid);
  // Only real socket loss of an opted-in guest in a locked playable Raid
  // reserves the SAME slot. Explicit leave, Host loss and old clients
  // retain fail-closed behavior. No simulated protection or new actor.
  if(!shuttingDown&&closing&&r.mode==='raid'&&r.raidPlay&&!r.open&&
     r.host!==c.uid&&ticket&&r.raidMatch?.roster.has(c.uid)&&connections.has(r.host)){
   const away={until:Date.now()+resumeGrace,timer:null};
   away.timer=setTimeout(()=>{
    if(rooms.get(r.id)===r&&r.raidAway.get(c.uid)===away)closeRoom(r,'raid-resume-expired');
   },resumeGrace);
   away.timer.unref?.();r.raidAway.set(c.uid,away);
   raidNotice(r,c.uid,'raid-peer-away');c.room=null;return;
  }
  if(r.host===c.uid||r.mode==='raid'&&!r.open){
   closeRoom(r,r.host===c.uid?'host-left':'raid-peer-left');
  }else{
   r.members.delete(c.uid);r.raidTickets?.delete(c.uid);
   broadcast(r,{t:'room',room:snapshot(r)});
  }
  c.room=null;
 }
 function restoreRaid(c,m){
  const r=typeof m.id==='string'&&rooms.get(m.id),uid=m.uid;
  const match=r?.raidMatch,away=r?.raidAway?.get(uid),secret=r?.raidTickets?.get(uid);
  if(raidPilot!==true||c.room||r?.mode!=='raid'||!r.raidPlay||r.open||!match||
     !away||Date.now()>=away.until||!secret||typeof m.token!=='string'||!/^[0-9a-f]{64}$/.test(m.token)||
     m.serial!==r.matchSerial||m.seed!==match.seed||uid===r.host||
     !match.roster.has(uid)||connections.has(uid)||!connections.has(r.host)||
     !timingSafeEqual(Buffer.from(secret,'hex'),Buffer.from(m.token,'hex')))return null;
  const member=r.members.get(uid);if(!member)return null;
  clearTimeout(away.timer);r.raidAway.delete(uid);
  connections.delete(c.uid);c.uid=uid;c.room=r.id;c.name=member.name;c.member={...member};connections.set(uid,c);
  // Do not rotate on every retry: a lost response may require a second
  // reconnect after the replacement socket itself closes. The credential
  // is usable only while the original frozen slot is detached, within its
  // grace period, and never authorizes an occupied slot or another match.
  raidNotice(r,uid,'raid-peer-back');
  const award=match.awards?.get(uid);
  return {uid,room:snapshot(r),frame:match.state,inputSeq:match.inputs.get(uid)||0,...(award?{award}: {})};
 }
 const safeFile=async(req,res)=>{
  if(!privateAddress(req.socket.remoteAddress)){res.writeHead(403);res.end('Not RFC1918 address '+req.socket.remoteAddress);return;}
  const requestedCapability=new URL(req.url,'http://localhost').pathname;
  if(requestedCapability===capabilityPath&&hasRaidBuild||directCapabilityPath&&requestedCapability===directCapabilityPath){
   if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end();return;}
   let body='window.PKMSVVRaidHostCapability='+JSON.stringify(raidPilot===true?{protocol:1,auto:raidAuto===true}:null)+';\n';
   if(directCapabilityPath===requestedCapability)body+='(()=>{const m=document.createElement("meta");m.name="coop2-raid-lab";m.content='+JSON.stringify(raidDirectDirectory)+';m.dataset.protocol='+JSON.stringify(String(raidDirectProtocol))+';document.head.append(m);})();\n';
   res.writeHead(200,{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store','Content-Length':Buffer.byteLength(body),'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
   res.end(req.method==='HEAD'?'':body);return;
  }
  if(new URL(req.url,'http://localhost').pathname==='/lan/health'){
   const body=JSON.stringify({service:'pkmsvv-lan-v1',pair:2});
   res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
    'Access-Control-Allow-Origin':'*','Content-Length':Buffer.byteLength(body)});
   res.end(req.method==='HEAD'?'':body);return;
  }
  if(new URL(req.url,'http://localhost').pathname==='/lan/qr.png'){
   // Local QR lets iPhone/iPad join without typing any IP.
   const port=httpServer.address()?.port||37816,ip=lanAddresses()[0]||'127.0.0.1';
   const url='http://'+ip+':'+port+'/game/';
   const png=await QRCode.toBuffer(url,{type:'png',width:256,margin:2,errorCorrectionLevel:'M'});
   res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'no-store','Content-Length':png.length,
    'X-Content-Type-Options':'nosniff'});
   res.end(req.method==='HEAD'?'':png);return;
  }
  if(new URL(req.url,'http://localhost').pathname==='/lan/info'){
   const body=JSON.stringify({port:httpServer.address()?.port||37816,addresses:lanAddresses(),...(towerPilot?{towerProtocol:1}:{})});
   res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Content-Length':Buffer.byteLength(body)});
   res.end(req.method==='HEAD'?'':body);return;
  }
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end();return;}
  let pathname;
  try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch(_){res.writeHead(400);res.end();return;}
  if(pathname.includes('\0')||pathname.includes('\\')){res.writeHead(400);res.end();return;}
  const relative=pathname.endsWith('/')?pathname+'index.html':pathname;
  const filename=path.resolve(rootAbs,'.'+relative);
  const relPath=path.relative(rootAbs,filename);
  if(relPath==='..'||relPath.startsWith('..'+path.sep)||path.isAbsolute(relPath)){res.writeHead(403);res.end('Invalid path');return;}
  let stat;
  try{stat=await fs.promises.stat(filename)}catch(_){res.writeHead(404);res.end('Not found');return;}
  if(!stat.isFile()){res.writeHead(404);res.end();return;}
  const real=fs.realpathSync(filename);
  const finalRel=path.relative(rootAbs,real);
  if(finalRel==='..'||finalRel.startsWith('..'+path.sep)||path.isAbsolute(finalRel)){res.writeHead(403);res.end('Invalid canonical path');return;}
  let directorySource='';
  // Read only the installed build pin; never take a WSS host from HTTP input.
  try{const p=JSON.parse(fs.readFileSync(path.join(rootAbs,'game','coop2-directory.json'),'utf8')).endpoint;
   if(typeof p==='string'&&/^wss:\/\/pkmsvv-coop2-directory\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.workers\.dev\/pair$/.test(p)&&new URL(p).href===p)directorySource=' '+new URL(p).origin;
  }catch{}
  res.writeHead(200,{'Content-Type':MIMES[path.extname(filename).toLowerCase()]||'application/octet-stream',
   'Content-Length':stat.size,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
   'Content-Security-Policy':"default-src 'self' data: blob:; connect-src 'self' ws:"+directorySource+"; img-src 'self' data: blob:; media-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'","Referrer-Policy":"no-referrer"});
  if(req.method==='HEAD'){res.end();return;}
  fs.createReadStream(filename).pipe(res);
 };
 const httpServer=http.createServer((req,res)=>{safeFile(req,res).catch(()=>{if(!res.headersSent)res.writeHead(500);res.end();});});
 const wss=new WebSocketServer({noServer:true,maxPayload:MAX_PACKET,perMessageDeflate:false});
 const pair=new WebSocketServer({noServer:true,maxPayload:18000,perMessageDeflate:false});
 require('./pair.cjs')(pair);
 httpServer.on('upgrade',(req,socket,head)=>{
  const origin=req.headers.origin||'';
  const remote=req.socket.remoteAddress;
  const requestHost=req.headers.host||'';
  if(req.url==='/pair'&&privateAddress(remote)&&requestHost&&origin==='http://'+requestHost&&
     ['127.0.0.1','localhost',...lanAddresses()].includes(requestHost.split(':')[0])&&pair.clients.size<64){
   pair.handleUpgrade(req,socket,head,ws=>pair.emit('connection',ws,req));return;
  }
  if(!privateAddress(remote)||!/^\/lan\/ws$/.test(req.url||'')||
     !origin||!requestHost||origin!==('http://'+requestHost)){
   socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');socket.destroy();return;
  }
  wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req));
 });
 wss.on('connection',ws=>{
  const c={ws,uid:'lan-'+randomBytes(10).toString('hex'),name:'Trainer',room:null,
   member:{dex:25,shiny:false},count:0,limitAt:Date.now()};
  connections.set(c.uid,c);
  // Drop half-open Wi-Fi sessions so an unreachable peer cannot block a level vote.
  let live=true;
  const heartbeat=setInterval(()=>{
   if(!rooms.get(c.room)?.towerKeys)return;
   if(!live)return ws.terminate();
   live=false;ws.ping();
  },4000);
  heartbeat.unref?.();
  ws.on('pong',()=>{live=true;});ws.once('close',()=>clearInterval(heartbeat));
  send(ws,{t:'welcome',uid:c.uid});
  ws.on('message',(buf,isBinary)=>{
   if(isBinary||buf.length>MAX_PACKET){ws.close(1009,'Invalid message');return;}
   const now=Date.now();if(now-c.limitAt>1000){c.limitAt=now;c.count=0;}
   if(++c.count>220){ws.close(1008,'Rate limit');return;}
   let m;try{m=JSON.parse(String(buf));}catch(_){return;}
   if(!m||typeof m!=='object')return;
   if(m.t==='data'){
    const r=rooms.get(c.room);
    if(!r||typeof m.to!=='string'||!r.members.has(m.to)||!connections.has(m.to))return;
    if(r.towerKeys&&r.host===c.uid&&m.data?.k==='towerEnd'){closeRoom(r,'tower-end');return;}
    if(r.mode==='tower'&&(r.open||!(m.data?.k==='f'||m.data?.k==='speed41'||c.uid===r.host&&['towerState','towerClear','towerSync','towerEnd'].includes(m.data?.k))))return;
    if(r.mode==='raid')return; // pilot accepts only validated scoped Raid requests
    if(r.host!==c.uid && m.to!==r.host)return; // star topology, host relays.
    if(JSON.stringify(m.data||null).length>160000)return;
    send(connections.get(m.to).ws,{t:'data',from:c.uid,data:m.data});return;
   }
   if(m.t!=='req'||!Number.isInteger(m.rid))return;
   const reply=(result,error)=>send(ws,{t:'response',rid:m.rid,ok:!error,result:result||null,error:error||null});
   const room=()=>rooms.get(c.room);
   if(m.action==='towerResume'){
    const r=rooms.get(m.id);
    if(c.room||!r?.towerKeys||typeof m.key!=='string'||r.towerKeys.get(m.uid)!==m.key){
     reply(null,'Lượt leo này đã kết thúc.');return;
    }
    if(connections.has(m.uid)){reply(null,'Vị trí đang kết nối.');return;}
    connections.delete(c.uid);c.uid=m.uid;connections.set(c.uid,c);
    c.room=r.id;c.member=r.members.get(c.uid);c.name=c.member.name;
    reply({uid:c.uid,room:snapshot(r)});
    broadcast(r,{t:'room',room:snapshot(r)});
    return;
   }
   if(m.action==='hello'){
    const name=String(m.name||'').trim();
    if(NAME_RE.test(name))c.name=name;
    reply({uid:c.uid,name:c.name});return;
   }
   if(m.action==='list'){
    reply([...rooms.values()].filter(x=>x.open&&x.visibility==='public')
     .map(x=>({id:x.id,mode:x.mode,host:x.host,size:x.members.size,name:x.members.get(x.host)?.name||'Host'})));return;
   }
   if(m.action==='create'){
    if(c.room){reply(null,'Đã ở trong phòng khác.');return;}
    const isRaid=m.mode==='raid',random=isRaid&&m.raidRandom===true,raid=isRaid&&!random?raidConfig(m.raid):null;
    if(isRaid&&(raidPilot!==true||m.raidProtocol!==1||(random?(m.raid!==undefined||m.raidPlay!==true||m.raidLobby!==true):!raid))){reply(null,'Legendary Raid LAN chưa khả dụng.');return;}
    const kit=isRaid&&m.raidPlay===true?readRaidKit(m.raidKit):null;
    const formId=isRaid?readRaidForm(m,m.raidPlay===true):undefined;
    const raidPower=isRaid?readRaidPower(m,m.raidPlay===true):undefined;
    const raidUpgrades=isRaid?readRaidUpgrades(m,m.raidPlay===true):undefined;
    if(raidUpgrades===null){reply(null,'Nâng cấp Raid không hợp lệ.');return;}
    if(raidPower===null){reply(null,'Sức mạnh Raid không hợp lệ.');return;}
    if(formId===null||formId&&m.raidKit!==undefined){reply(null,'Hình thái Raid không hợp lệ.');return;}
    if(isRaid&&m.raidKit!==undefined&&!kit){reply(null,'Bộ kỹ năng Raid không hợp lệ.');return;}
    if(m.mode==='tower'&&(!towerPilot||m.towerProtocol!==1)){reply(null,'Cần cập nhật Tháp.');return;}
    const mode=m.mode==='tower'?'tower':isRaid?'raid':['coop','royale','eggrush','berry','berryeasy','fossil_lab','arena','champion'].includes(m.mode)?m.mode:'coop';
    let id=randomBytes(12).toString('base64url');
    if(mode==='tower')do{id=String(require('node:crypto').randomInt(100000,1000000));}while(rooms.has(id));
    const r={id,host:c.uid,mode,visibility:m.visibility==='public'?'public':'private',open:true,matchSerial:0,finishedSerial:0,members:new Map()};
    c.member={dex:Number.isInteger(m.dex)&&m.dex>0?m.dex:25,shiny:m.shiny===true,power:readPower(m.power)};
    if(mode==='tower')r.visibility='private';
    if(isRaid){r.visibility='private';r.raid=raid;r.raidRandom=random;r.raidPlay=m.raidPlay===true;r.raidLobby=r.raidPlay&&m.raidLobby===true;r.raidMatch=null;r.raidTickets=new Map();r.raidAway=new Map();c.member.raidProtocol=1;if(kit)c.member.raidKit=kit;if(formId)c.member.formId=formId;if(raidPower)c.member.raidPower=raidPower;if(raidPower&&m.raidPowerType)c.member.raidPowerType=m.raidPowerType;if(raidPower&&m.raidPowerForm)c.member.raidPowerForm=m.raidPowerForm;if(raidUpgrades)c.member.raidUpgrades=raidUpgrades;}
    r.members.set(c.uid,{uid:c.uid,name:c.name,...c.member});
    rooms.set(id,r);c.room=id;reply(snapshot(r));broadcast(r,{t:'room',room:snapshot(r)});return;
   }
   if(m.action==='join'){
    if(c.room){reply(null,'Đã ở trong phòng khác.');return;}
    const id=String(m.id||''),r=rooms.get(id);
    if(!r||!r.open){reply(null,'Không tìm thấy phòng đang chờ.');return;}
    if((r.mode==='tower')!==(m.towerProtocol===1)){reply(null,'Mã phòng không tương thích.');return;}
    if(r.mode==='raid'&&(raidPilot!==true||m.raidProtocol!==1||r.raidPlay&&m.raidPlay!==true)){reply(null,'Không hỗ trợ giao thức Raid QA.');return;}
    if(m.raidLobby===true&&!r.raidLobby||r.raidLobby&&m.raidLobby!==true||(r.mode==='raid'&&!!r.raidRandom!==(m.raidRandom===true))){reply(null,'Mã phòng không thuộc sảnh Raid tương thích.');return;}
    const kit=r.mode==='raid'&&r.raidPlay?readRaidKit(m.raidKit):null;
    const formId=r.mode==='raid'?readRaidForm(m,r.raidPlay):undefined;
    const raidPower=r.mode==='raid'?readRaidPower(m,r.raidPlay):undefined;
    const raidUpgrades=r.mode==='raid'?readRaidUpgrades(m,r.raidPlay):undefined;
    if(raidUpgrades===null){reply(null,'Nâng cấp Raid không hợp lệ.');return;}
    if(raidPower===null){reply(null,'Sức mạnh Raid không hợp lệ.');return;}
    if(formId===null||formId&&m.raidKit!==undefined){reply(null,'Hình thái Raid không hợp lệ.');return;}
    if(r.mode==='raid'&&r.raidPlay&&m.raidKit!==undefined&&!kit){reply(null,'Bộ kỹ năng Raid không hợp lệ.');return;}
    const max=r.mode==='royale'?10:(r.mode==='arena'||r.mode==='champion')?2:4;
    if(r.members.size>=max){reply(null,'Phòng đã đủ người.');return;}
    c.member={dex:Number.isInteger(m.dex)&&m.dex>0?m.dex:25,shiny:m.shiny===true,power:readPower(m.power)};
    if(r.mode==='raid'){c.member.raidProtocol=1;if(kit)c.member.raidKit=kit;if(formId)c.member.formId=formId;if(raidPower)c.member.raidPower=raidPower;if(raidPower&&m.raidPowerType)c.member.raidPowerType=m.raidPowerType;if(raidPower&&m.raidPowerForm)c.member.raidPowerForm=m.raidPowerForm;if(raidUpgrades)c.member.raidUpgrades=raidUpgrades;}
    c.room=id;r.members.set(c.uid,{uid:c.uid,name:c.name,...c.member});
    let resumeToken=null;
    if(r.mode==='raid'&&r.raidPlay&&m.raidResume===true){resumeToken=randomBytes(32).toString('hex');r.raidTickets.set(c.uid,resumeToken);}
    reply({...snapshot(r),...(resumeToken?{raidResumeToken:resumeToken}: {})});broadcast(r,{t:'room',room:snapshot(r)});return;
   }
   if(m.action==='raidResume'){
    const restored=restoreRaid(c,m);reply(restored,restored?null:'Không thể khôi phục lượt Raid.');return;
   }
   const r=room();
   if(m.action==='leave'){if(r)disconnect(c,false);reply(true);return;}
   if(!r){reply(null,'Chưa tham gia phòng.');return;}
   if(r.mode==='tower'){
    if(!r.open){reply(null,'Đã khóa phòng.');return;}
    if(m.action==='towerReady'&&typeof m.ready==='boolean'&&c.uid!==r.host){
     r.members.get(c.uid).ready=m.ready;
    }else if(m.action==='towerStart'&&r.host===c.uid&&r.members.size>=2&&r.members.size<=4&&
      [...r.members.values()].every(p=>p.uid===r.host||p.ready===true)){
     r.open=false;r.matchSerial=1;r.towerKeys=new Map();
     for(const uid of r.members.keys()){
      const key=randomBytes(32).toString('hex');r.towerKeys.set(uid,key);
      send(connections.get(uid).ws,{t:'towerTicket',uid,id:r.id,key});
     }
    }else{reply(null,'Cần 2–4 người sẵn sàng.');return;}
    reply(true);broadcast(r,{t:'room',room:snapshot(r)});return;
   }
   if(m.action==='raidReady'){
    if(!r.raidLobby||!r.open||typeof m.ready!=='boolean'){reply(null,'Sảnh Raid đã khóa hoặc không hợp lệ.');return;}
    const kit=readRaidKit(m.raidKit),formId=readRaidForm(m,true),raidPower=readRaidPower(m,true),raidUpgrades=readRaidUpgrades(m,true);
    const pity=r.raidRandom?raidPity(m.raidPity):undefined;if(pity===null){reply(null,'Bảo hiểm Raid không hợp lệ.');return;}
    if(!Number.isInteger(m.dex)||m.dex<1||m.dex>1025||typeof m.shiny!=='boolean'||
       formId===null||raidPower===null||raidUpgrades===null||(formId?m.raidKit!==undefined:!kit)){reply(null,'Pokémon Raid không hợp lệ.');return;}
    c.member={dex:m.dex,shiny:m.shiny,raidProtocol:1,ready:m.ready,...(r.raidRandom?{raidPity:pity}:{}),...(formId?{formId}:{raidKit:kit}),...(raidPower?{raidPower}: {}),...(raidPower&&m.raidPowerType?{raidPowerType:m.raidPowerType}: {}),...(raidPower&&m.raidPowerForm?{raidPowerForm:m.raidPowerForm}: {}),...(raidUpgrades?{raidUpgrades}: {})};
    r.members.set(c.uid,{uid:c.uid,name:c.name,...c.member});
    reply(true);broadcast(r,{t:'room',room:snapshot(r)});return;
   }
   if(m.action==='raidInput'){
    const input=raidInput(r,c.uid,m.input),peer=connections.get(r.host);
    if(!input||!peer){reply(null,'Raid input không hợp lệ.');return;}
    send(peer.ws,{t:'data',from:c.uid,data:input});reply(true);return;
   }
   if(m.action==='raidState'||m.action==='raidSync'){
    const match=r.raidMatch;
    if(r.mode!=='raid'||raidPilot!==true||r.open||!match||!match.roster.has(c.uid)){reply(null,'Không có trận Raid QA đang chạy.');return;}
    if(m.action==='raidSync'){
     if(m.serial!==r.matchSerial||m.seed!==match.seed){reply(null,'Sai lượt Raid.');return;}
     const award=match.awards?.get(c.uid);
     reply(award?{frame:match.state,award}:match.state);return;
    }
    const state=raidFrame(r,c.uid,m.state);
    if(!state){reply(null,'Khung Raid không hợp lệ.');return;}
    if(r.raidPlay&&state.terminal==='win'){
     if(!match.state||state.team.every(p=>p.dead)){reply(null,'Kết quả Raid không hợp lệ.');return;}
     // Only the server creates these. Store one draw per frozen slot for
     // reconnect and sync, separate from the shared combat snapshot.
     match.awards=new Map([...match.roster].map(uid=>[uid,{
      receipt:randomBytes(16).toString('hex'),...(r.raidRandom?{}:{roll:randomBytes(4).readUInt32BE(0)/4294967296})
     }]));
    }
    match.state=state;reply(match.awards?.get(c.uid)||true);
    for(const uid of match.roster)if(uid!==c.uid){
     const peer=connections.get(uid),award=match.awards?.get(uid);
     if(peer)send(peer.ws,{t:'data',from:r.host,data:state,...(award?{award}: {})});
    }
    return;
   }
   if(m.action==='addBot'){
     if(r.mode==='raid'){reply(null,'Raid LAN QA chỉ nhận người chơi thật.');return;}
     if(r.mode==='arena'||r.mode==='champion'){reply(null,'Arena 1v1 chỉ dành cho hai người chơi thật.');return;}
    if(r.host!==c.uid){reply(null,'Chỉ Host được thêm AI.');return;}
    if(!r.open){reply(null,'Phòng đã bắt đầu, không thêm AI.');return;}
    const max=r.mode==='royale'?10:(r.mode==='arena'||r.mode==='champion')?2:4;
    if(r.members.size>=max){reply(null,'Phòng đã đủ '+max+' người và AI.');return;}
    const species=selectBot(r.members.values(),m.dex);
    const bot={uid:'ai-'+randomBytes(8).toString('hex'),name:'AI · '+species.name,dex:species.dex,shiny:false,bot:true};
    r.members.set(bot.uid,bot);reply(snapshot(r));broadcast(r,{t:'room',room:snapshot(r)});return;
   }
   if(m.action==='setBot'){
    if(r.host!==c.uid||!r.open){reply(null,'Chỉ Host được chọn AI trong sảnh.');return;}
    const bot=r.members.get(m.uid),species=BOT_ROSTER.find(p=>p.dex===m.dex);
    if(!bot?.bot||!species){reply(null,'AI hoặc Pokémon không hợp lệ.');return;}
    Object.assign(bot,{dex:species.dex,name:'AI · '+species.name,shiny:false});
    reply(snapshot(r));broadcast(r,{t:'room',room:snapshot(r)});return;
   }
   if(m.action==='removeBot'){
    if(r.host!==c.uid){reply(null,'Chỉ Host được xóa AI.');return;}
    const bot=r.members.get(String(m.uid||''));
    if(!bot||bot.bot!==true){reply(null,'Không tìm thấy AI trong phòng.');return;}
    r.members.delete(bot.uid);reply(snapshot(r));broadcast(r,{t:'room',room:snapshot(r)});return;
   }
   if(m.action==='kick'){
    if(r.host!==c.uid){reply(null,'Chỉ Host được kick thành viên.');return;}
    if(!r.open){reply(null,'Hãy trở về sảnh trước khi kick thành viên.');return;}
    const uid=String(m.uid||'');
    if(uid===r.host||!r.members.has(uid)){reply(null,'Không thể kick Host hoặc thành viên không tồn tại.');return;}
    r.members.delete(uid);r.raidTickets?.delete(uid);
    const peer=connections.get(uid);
    if(peer){peer.room=null;send(peer.ws,{t:'room-closed',id:r.id,reason:'kicked'});}
    reply(snapshot(r));broadcast(r,{t:'room',room:snapshot(r)});return;
   }
   if(m.action==='finish'){
    if(r.host!==c.uid){reply(null,'Chỉ Host được kết thúc ván.');return;}
    if(!Number.isSafeInteger(m.matchSerial)||m.matchSerial!==r.matchSerial){reply(null,'Lượt trận đã thay đổi.');return;}
    for(const [uid,member] of r.members)if(member.bot)r.members.delete(uid);
    if(r.mode==='raid'&&r.raidAway.size){reply(null,'Đang giữ chỗ người chơi Raid mất kết nối.');return;}
    if(r.mode==='raid'){
     r.raidMatch=null;
     if(r.raidRandom){r.raid=null;for(const [uid,m] of r.members)r.members.set(uid,{...m,ready:false});}
    }
    r.finishedSerial=r.matchSerial;r.open=true;reply(snapshot(r));broadcast(r,{t:'room',room:snapshot(r)});return;
   }
   if(m.action==='update'){
    if(r.raidLobby){reply(null,'Dùng lựa chọn trong sảnh Raid.');return;}
    if(r.mode==='raid'&&!r.open){reply(null,'Đội Raid đã khóa.');return;}
    c.member={dex:Number.isInteger(m.dex)&&m.dex>0?m.dex:25,shiny:m.shiny===true,power:readPower(m.power)};
    if(r.mode==='raid')c.member.raidProtocol=1;
    r.members.set(c.uid,{uid:c.uid,name:c.name,...c.member});reply(true);
    broadcast(r,{t:'room',room:snapshot(r)});return;
   }
   if(m.action==='open'){
    if(r.host!==c.uid){reply(null,'Chỉ Host được mở/khóa phòng.');return;}
    if(r.mode==='raid'){
     if(typeof m.open!=='boolean'||m.open&&!r.open){reply(null,'Dùng finish để kết thúc Raid.');return;}
     if(r.raidLobby&&r.open&&m.open===false&&[...r.members.values()].some(p=>!p.ready)){reply(null,'Tất cả người chơi cần sẵn sàng.');return;}
     if(r.open&&m.open===false&&!beginRaid(r)){reply(null,'Raid cần 2–4 người chơi thật cùng giao thức QA.');return;}
    }
    if(r.open&&m.open===false){r.matchSerial=(r.matchSerial||0)+1;r.finishedSerial=0;}
    r.open=!!m.open;reply(true);broadcast(r,{t:'room',room:snapshot(r)});return;
   }
   reply(null,'Unknown request');
  });
  ws.on('close',()=>disconnect(c));
  ws.on('error',()=>{});
 });
 return new Promise((resolve,reject)=>{
  httpServer.once('error',reject);
  httpServer.listen(port,host,()=>{
   httpServer.removeListener('error',reject);
   resolve({httpServer,wss,port:httpServer.address().port,addresses:lanAddresses(),
    close:()=>new Promise(done=>{shuttingDown=true;for(const ws of pair.clients)ws.terminate();pair.close();for(const r of [...rooms.values()])closeRoom(r,'server-closed');for(const c of connections.values())c.ws.terminate();wss.close(()=>httpServer.close(done));})});
  });
 });
}
module.exports={startServer,privateAddress,lanAddresses,selectBot,RAID_UPGRADE_CAPS,readRaidUpgradeRanks,randomRaidEncounter};
