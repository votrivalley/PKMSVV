/* Big Update progression QA: cosmetic mastery and permanent recruitment eggs.
 * Native result hook only; no damage/stat buffs, no alteration of support eggs.
 * Old saves are read lazily. Rewards do not forge Pokédex defeat history.
 */
(function(root){
 'use strict';
 const G=root.G;if(!G)return;
 const LEVELS=Object.freeze([0,20,60,150,350,750]),GOAL=500,CAP=6,MIN_TIME=60,MAX_POINTS=1000000;
 const TITLES=[['Tân binh','Rookie'],['Thân quen','Familiar'],['Thành thạo','Skilled'],['Tinh anh','Expert'],['Bậc thầy','Master'],['Huyền thoại','Legend']];
 // Canonical baby IDs. Existing Pikachu/Clefairy/Jigglypuff evolution
 // families remain available through their normal story/wild routes.
 // Mr. Rime and Toxtricity variant-specific gates await real variant IDs.
 const EGG_ONLY=Object.freeze([172,173,174,175,236,238,239,240,298,360,406,433,438,439,440,446,447,458,848]);
 const eggSet=new Set(EGG_ONLY);
 const EGG_PARENT=Object.freeze({176:175,468:176,106:236,107:236,237:236,124:238,125:239,466:125,
  126:240,467:126,183:298,184:183,202:360,315:406,407:315,358:433,185:438,122:439,
  113:440,242:113,143:446,448:447,226:458,849:848});
 // Standard Recruitment: 0.8% Legendary, 0.45% Shiny (base, before pity).
 // Permanent Mystery eggs use twice each base chance, rolled once at award.
 const LEGEND_RATE=.016,SHINY_RATE=.009;
 // Preserve all pre-existing egg thresholds. Only newly issued Baby eggs
 // carry an explicit target. All selected slots advance in parallel.
 const INCUBATOR_LEVELS=Object.freeze([
  {level:1,capacity:6,slots:1,cost:0},{level:2,capacity:8,slots:1,cost:120},
  {level:3,capacity:10,slots:2,cost:240},{level:4,capacity:12,slots:2,cost:360},
  {level:5,capacity:15,slots:3,cost:480}
 ].map(Object.freeze));
 const BABY_TIERS=Object.freeze([
  {name:['Thường','Common'],color:'#a7c39a',weight:55,goal:500,dex:[172,173,174,298,360,406]},
  {name:['Hiếm','Rare'],color:'#86bfff',weight:30,goal:750,dex:[239,240,238,438,439,433,458]},
  {name:['Cực hiếm','Super rare'],color:'#d6a6ff',weight:15,goal:1000,dex:[175,447,446,236,440,848]}
 ].map(t=>Object.freeze({...t,dex:Object.freeze(t.dex),name:Object.freeze(t.name)})));
 const tierFor=dex=>BABY_TIERS.find(t=>t.dex.includes(Number(dex)));
 const goalFor=e=>e?.goal??GOAL;
 const levelOf=i=>i?.level??1;
 const capacity=i=>INCUBATOR_LEVELS[levelOf(i)-1]?.capacity;
 const slots=i=>INCUBATOR_LEVELS[levelOf(i)-1]?.slots;
 const activeIds=i=>[...(i.active===null?[]:[i.active]),...(i.extra||[])];
 const prizeKey=(room,serial)=>room+'.'+serial;
 const GACHA_EGG_STEP=100;
 const gachaPending=i=>i.gacha?Math.floor(i.gacha.pulls/GACHA_EGG_STEP)-i.gacha.claimed.length:0;
 const prizeCount=i=>Object.values(i.prizes||{}).reduce((n,p)=>n+p.count-p.claimed.length,0)+gachaPending(i);
 function setActive(i,ids){
  i.active=ids[0]??null;
  if(ids.length>1)i.extra=ids.slice(1);else delete i.extra;
 }
 const isEggOnly=dex=>eggSet.has(Number(dex));
 const eggEvolutionParent=dex=>EGG_PARENT[Number(dex)]||null;
 const runs=new WeakMap(),riftBosses=new WeakMap(),coopRuns=new WeakMap();
 const MAX_COOP_ROOMS=128;
 const wall=()=>globalThis.performance?.now?.()??Date.now();
 const isObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 const own=(s,k)=>Object.prototype.hasOwnProperty.call(s||{},k);
 const copy=x=>JSON.parse(JSON.stringify(x));
 const n=(v,cap=MAX_POINTS)=>Number.isFinite(Number(v))?Math.max(0,Math.min(cap,Math.floor(Number(v)))):0;
 const dexId=v=>Number.isInteger(Number(v))&&Number(v)>0&&Number(v)<=1025?Number(v):null;
 const L=(vi,en)=>(G?.PKMSVVLocale?.text?.(vi,en)??(G.I18n?.lang==='en'?en:vi));
 function eggOddsLabel(){
  const lang=G.I18n?.lang||'vi';
  const labels={
   vi:'Trứng bí ẩn: chỉ ngẫu nhiên Pokémon đã mở Pokédex ở mọi Gen. Huyền thoại 1,6% · Shiny 0,9% (nếu có sprite). Trứng thưởng Baby/Munchlax giữ loại riêng.',
   en:'Mystery eggs: Pokédex-unlocked Pokémon from all generations only. Legendary 1.6% · Shiny 0.9% (if a sprite is available). Baby/Munchlax bonus eggs retain their specific pool.',
   fr:'Œufs mystère : uniquement les Pokémon déjà débloqués dans le Pokédex, toutes générations. Légendaire 1,6 % · Chromatique 0,9 % (si le sprite existe). Les œufs bonus Bébé/Goinfrex gardent leur catégorie.',
   it:'Uova misteriose: solo Pokémon già sbloccati nel Pokédex, di tutte le generazioni. Leggendario 1,6% · Cromatico 0,9% (se esiste lo sprite). Le uova bonus Baby/Munchlax mantengono il proprio gruppo.',
   'pt-BR':'Ovos misteriosos: apenas Pokémon já desbloqueados na Pokédex, de todas as gerações. Lendário 1,6% · Brilhante 0,9% (se houver sprite). Ovos bônus Baby/Munchlax mantêm seu grupo.',
   'zh-Hans':'神秘蛋：仅从所有世代已解锁图鉴的宝可梦中随机获得。传说 1.6% · 异色 0.9%（有对应素材时）。宝宝/小卡比兽奖励蛋保留专属奖池。',
   'zh-Hant':'神秘蛋：僅從所有世代已解鎖圖鑑的寶可夢中隨機獲得。傳說 1.6% · 異色 0.9%（有對應素材時）。寶寶/小卡比獸獎勵蛋保留專屬獎池。'
  };
  return labels[lang]||labels.en;
 }
 const save=()=>G.DB?.save;
 function eggDiscovered(s,dex){
  const id=dexId(dex);if(!id||!s)return false;
  if((isEggOnly(id)||!!eggEvolutionParent(id))&&(s.owned?.[id]||s.shiny?.[id]||s.pkmsvvEggEvolutions?.[id]===true))return true;
  // Hatch receipts are a real independent source of discovery, never forged
  // enemy deaths. A queued egg alone cannot reveal a species.
  if(!s.owned?.[id]&&!s.shiny?.[id])return false;
  if(s.owned?.[id]?.from==='incubator')return true;
  return Object.values(s.pkmsvvIncubator?.hatched||{}).some(d=>Number(d)===id);
 }
 // null means the normal defeat-based recruitment policy still applies.
 function eggGachaPolicy(s,dex){
  if(isEggOnly(dex))return false;
  if(eggEvolutionParent(dex))return !!(s?.owned?.[dex]||s?.shiny?.[dex]||s?.pkmsvvEggEvolutions?.[dex]===true);
  return null;
 }
 function eggHint(dex){
  if(isEggOnly(dex))return Number(dex)===446?
   L('Chỉ nhận qua ấp trứng thu phục. Có thể tìm trứng Munchlax khi thắng Giải cứu Berry Thường và hạ Munchlax.','Hatch recruitment eggs only. Defeat Munchlax and win Normal Berry Rescue for its egg.'):
   L('Chỉ nhận qua ấp trứng thu phục: boss vùng, Rift, nhiệm vụ tuần, Tranh Trứng hoặc thưởng mốc Chiêu mộ. Không quay trực tiếp.','Hatch recruitment eggs from region bosses, Rift, weekly missions, Egg Rush or Recruitment milestones. Cannot be pulled directly.');
  const parent=eggEvolutionParent(dex);
  return parent?L('Mở Chiêu mộ khi tự tiến hóa từ ','Unlock Recruitment by evolving from ')+(G.DEX_BY?.[parent]?.name||('#'+parent))+'.':null;
 }
 function summary(s,dex){
  const points=n(s?.pkmsvvMastery?.[dex]);let tier=0;
  for(let i=1;i<LEVELS.length;i++)if(points>=LEVELS[i])tier=i;
  return {points,tier,next:LEVELS[tier+1]??null,title:L(...TITLES[tier]),gold:tier>=4,aura:tier>=5};
 }
 function incubator(s){
  const raw=s?.pkmsvvIncubator;
  if(raw===undefined)return {serial:0,active:null,eggs:{},hatched:{}};
  if(!isObj(raw)||!Number.isSafeInteger(raw.serial)||raw.serial<0||!isObj(raw.eggs)||!isObj(raw.hatched)||
   !Number.isInteger(levelOf(raw))||levelOf(raw)<1||levelOf(raw)>5||
   Object.keys(raw.eggs).length>capacity(raw))throw Error('Invalid incubator save; keep original');
  const validId=id=>/^egg-[1-9][0-9]*$/.test(id)&&Number.isSafeInteger(Number(id.slice(4)))&&Number(id.slice(4))<=raw.serial;
  for(const [id,e] of Object.entries(raw.eggs)){
   if(!validId(id)||!dexId(e?.dex)||!Number.isInteger(e.kills)||e.kills<0||e.kills>goalFor(e)||own(raw.hatched,id)||
      (e.goal!==undefined&&e.goal!==(tierFor(e.dex)?.goal??GOAL))||
      (e.shiny!==undefined&&typeof e.shiny!=='boolean')||(['baby-egg','rift-baby','mission-baby','egg-rush-baby','gacha-baby'].includes(e.from)&&!isEggOnly(e.dex))||
      (e.from==='berry-boss'&&Number(e.dex)!==446))throw Error('Invalid egg record');
  }
  for(const [id,dex] of Object.entries(raw.hatched))if(!validId(id)||!dexId(dex))throw Error('Invalid hatch receipt');
  if(raw.extra!==undefined&&!Array.isArray(raw.extra))throw Error('Invalid slots');
  const active=activeIds(raw);
  if(active.length>slots(raw)||new Set(active).size!==active.length||active.some(id=>typeof id!=='string'||!own(raw.eggs,id))||
     (raw.active===null&&active.length))throw Error('Invalid active egg');
  if(raw.prizes!==undefined&&!isObj(raw.prizes))throw Error('Invalid prize journal');
  const claimed=new Set();
  for(const [key,p] of Object.entries(raw.prizes||{})){
   if(!/^[A-Za-z0-9_-]{1,128}\.[1-9][0-9]*$/.test(key)||!isObj(p)||![1,2].includes(p.count)||!Array.isArray(p.claimed)||p.claimed.length>p.count)throw Error('Invalid rank prize');
   for(const id of p.claimed){
    if(!validId(id)||claimed.has(id)||(!own(raw.eggs,id)&&!own(raw.hatched,id))||
       (own(raw.eggs,id)&&(raw.eggs[id].from!=='egg-rush-baby'||raw.eggs[id].prize!==key))||
       (own(raw.hatched,id)&&!isEggOnly(raw.hatched[id])))throw Error('Invalid prize redemption');
    claimed.add(id);
   }
  }
  if(raw.gacha!==undefined){
   const p=raw.gacha;
   if(!isObj(p)||!Number.isSafeInteger(p.pulls)||p.pulls<0||!Array.isArray(p.claimed)||p.claimed.length>Math.floor(p.pulls/GACHA_EGG_STEP))throw Error('Invalid recruitment milestones');
   for(const [j,id] of p.claimed.entries()){
    if(!validId(id)||claimed.has(id)||(!own(raw.eggs,id)&&!own(raw.hatched,id))||
       (own(raw.eggs,id)&&(raw.eggs[id].from!=='gacha-baby'||raw.eggs[id].gachaMilestone!==(j+1)*GACHA_EGG_STEP||raw.eggs[id].prize!==undefined))||
       (own(raw.hatched,id)&&!isEggOnly(raw.hatched[id])))throw Error('Invalid recruitment egg receipt');
    claimed.add(id);
   }
  }
  if(raw.winter2026!==undefined){
   const w=raw.winter2026;
   if(!isObj(w)||Object.keys(w).length!==2||typeof w.proof!=='string'||!/^[a-f0-9]{32}$/.test(w.proof)||
      !(w.egg===null||validId(w.egg)))throw Error('Invalid winter mission receipt');
   if(w.egg!==null){
    if(claimed.has(w.egg)||(!own(raw.eggs,w.egg)&&!own(raw.hatched,w.egg))||
       (own(raw.eggs,w.egg)&&(raw.eggs[w.egg].from!=='winter-baby'||!isEggOnly(raw.eggs[w.egg].dex)))||
       (own(raw.hatched,w.egg)&&!isEggOnly(raw.hatched[w.egg])))throw Error('Invalid winter egg receipt');
    claimed.add(w.egg);
   }
  }
  for(const [id,e] of Object.entries(raw.eggs)){
   if(e.from==='winter-baby'&&raw.winter2026?.egg!==id)throw Error('Unlinked winter egg');
   if(e.prize!==undefined&&(!claimed.has(id)||e.from!=='egg-rush-baby'))throw Error('Unlinked rank prize');
   if((e.from==='gacha-baby'||e.gachaMilestone!==undefined)&&(!raw.gacha?.claimed.includes(id)||e.from!=='gacha-baby'))throw Error('Unlinked recruitment milestone');
  }
  return raw;
 }
 function competitive(){return !!(G.Coop?.active||G.Royale?.active||G.EggRush?.active||G.Arena?.active||
  G.PKMSVVArenaSolo?.active||G.PKMSVVChampionArena?.active||G.PKMSVVArenaPvp?.active||
  G.PKMSVVBerryRescue?.active||G.PKMSVVFossilExpedition?.session);}
 // Normal survival Co-op only. Identity comes from the actual LAN/Wi-Fi
 // locked room and native begin configuration, never from an award packet.
 function party(members,mode='coop'){
  if(!Array.isArray(members)||members.length<2||members.length>(mode==='royale'?10:4))return null;
  const ids=new Set(),rows=[];
  for(const m of members){
   if(typeof m?.uid!=='string'||!m.uid||m.uid.length>128||ids.has(m.uid)||m.disconnected)return null;
   ids.add(m.uid);rows.push([m.uid,m.bot===true]);
  }
  return JSON.stringify(rows.sort((a,b)=>a[0].localeCompare(b[0])));
 }
 function roomId(v){return typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v)&&!['__proto__','constructor','prototype'].includes(v);}
 function receipts(s){
  const value=s.pkmsvvCoopProgress;
  if(value===undefined)return {};
  if(!isObj(value)||Object.keys(value).length>MAX_COOP_ROOMS)throw Error('Invalid Co-op receipts');
  for(const [k,v] of Object.entries(value))
   if(!roomId(k)||!isObj(v)||!Number.isSafeInteger(v.serial)||v.serial<1||!Number.isSafeInteger(v.at)||v.at<0)throw Error('Invalid Co-op receipt');
  return value;
 }
 function roomMatches(r){
  const room=G.Social?.room;
  return !!(r&&r.profile===save()&&!G.DB?.guest&&room?.id===r.room&&room.host===r.host&&
    room.mode===r.mode&&room.open===false&&room.matchSerial===r.serial&&party(room.members,r.mode)===r.roster&&
    G.Social?.uid===r.uid&&G.Net?.uid===r.uid);
 }
 function beginCoop(s,p,cfg,uid,host){
  if(!s||s!==save()||G.DB?.guest||!p||p.remote||p.lanBot||coopRuns.has(p))return false;
  const room=G.Social?.room,dex=dexId(p.dex),roster=party(room?.members,cfg?.mode);
  // The native start packet intentionally contains only UID/name/dex/Shiny;
  // the locked lobby roster is the canonical bot/human classification.
  const cfgParty=Array.isArray(cfg?.members)?party(cfg.members.map(m=>{
   const member=room?.members?.find(x=>x.uid===m?.uid);
   return member?{uid:m.uid,bot:member.bot===true,disconnected:member.disconnected}:null;
  }),cfg?.mode):null;
  const mode=cfg?.mode;
  if(!['coop','eggrush','royale','berry','berryeasy','fossil_lab'].includes(mode)||room?.mode!==mode||(['eggrush','berry','berryeasy'].includes(mode)&&room.members?.length!==4)||room.open!==false||!roomId(room.id)||
     !Number.isSafeInteger(room.matchSerial)||room.matchSerial<1||!Number.isSafeInteger(cfg.seed)||cfg.seed<0||
     cfg.host!==room.host||typeof uid!=='string'||uid!==G.Net?.uid||uid!==G.Social?.uid||
     host!==(uid===room.host)||!roster||roster!==cfgParty||
     !room.members.some(m=>m.uid===uid&&!m.bot)||!room.members.some(m=>m.uid===cfg.host&&!m.bot)||!dex||!s.owned?.[dex])return false;
  if(['berry','berryeasy','fossil_lab'].includes(mode)&&JSON.parse(roster).filter(x=>!x[1]).length<2)return false;
  let egg=[];
  try{if((receipts(s)[room.id]?.serial||0)>=room.matchSerial)return false;egg=activeIds(incubator(s));}catch(_){return false;}
  coopRuns.set(p,{profile:s,dex,egg,mode,room:room.id,serial:room.matchSerial,seed:cfg.seed,uid,host:cfg.host,
   isHost:host,roster,started:wall(),t:0,kills:0,bosses:0,frames:0,riftType:null,terminal:false,settled:false,invalid:false});
  return true;
 }
 function validType(v){return v===null||typeof v==='string'&&/^[a-z]{3,12}$/.test(v)&&(!G.U?.TYPE_NAME||own(G.U.TYPE_NAME,v));}
 function tag(r){return {room:r.room,serial:r.serial,seed:r.seed,host:r.host,rift:r.riftType,...(r.mode!=='coop'?{mode:r.mode}:{})};}
 function matchingTag(r,v){return !!(v&&v.room===r.room&&v.serial===r.serial&&v.seed===r.seed&&v.host===r.host&&(r.mode!=='coop'?v.mode===r.mode&&v.rift===null:!v.mode||v.mode==='coop')&&validType(v.rift));}
 function observeCoop(r,t,kills,bosses,rift){
  if(!r||r.invalid||r.terminal||r.settled)return false;
  if(!roomMatches(r)){r.invalid=true;return false;}
  if(!Number.isFinite(t)||t<0||t>86400||!Number.isSafeInteger(kills)||kills<0||kills>1000000||
     !Number.isSafeInteger(bosses)||bosses<0||bosses>10000||!validType(rift))return false;
  // Only the local host of a locked AI-only room can use the measured
  // authorized simulation-time allowance. Never accept extra time from peers.
  const elapsed=Math.max(0,(wall()-r.started)/1000);
  const extra=G.Game?.battleSpeedExtraTime;
  const soloHost=r.isHost&&G.Coop?.isHost===true&&JSON.parse(r.roster).every(([uid,bot])=>uid===r.uid||bot===true);
  const allowance=soloHost&&Number.isFinite(extra)&&extra>=0?Math.min(extra,elapsed*.5+1):0;
  if(t+0.2<r.t||kills<r.kills||bosses<r.bosses||t>elapsed+allowance+8)return false;
  if(r.riftType!==null&&rift!==r.riftType)return false;
  r.t=Math.max(r.t,t);r.kills=kills;r.bosses=bosses;r.riftType=rift;r.frames++;return true;
 }
 function observeCoopHost(p,stats){
  const r=coopRuns.get(p);
  if(!r?.isHost||!G.Coop?.isHost||p!==G.Game?.player)return false;
  return observeCoop(r,stats?.time,stats?.kills,stats?.bosses,r.riftType);
 }
 function coopFrameTag(p){
  const r=coopRuns.get(p);
  return r?.isHost&&!r.invalid&&roomMatches(r)?tag(r):null;
 }
 function observeCoopFrame(p,frame,from){
  const r=coopRuns.get(p);
  if(!r||r.isHost||from!==r.host||!matchingTag(r,frame?.pkmsvvProgressRun))return false;
  return observeCoop(r,frame.t,frame.ki,frame.bo,frame.pkmsvvProgressRun.rift);
 }
 // Validate the actual sealed pick-up ledger against the final Host result.
 // Do not accept UI reveal callbacks, locally fabricated ranks or a quit
 // summary. Every egg ID must have been seen in this locked four-slot room.
 function verifyEggRush(r,data){
  const out=data?.eggrush,mode=G.EggRush;
  if(r.mode!=='eggrush'||!mode?.active||!out||!Array.isArray(out.standings)||out.standings.length!==4||
     !Number.isSafeInteger(out.collected)||out.collected<1||out.collected>10||
     !Number.isFinite(out.finishedAt)||Math.abs(out.finishedAt-r.t)>1.5||
     (out.collected!==10&&out.finishedAt<720)||out.finishedAt>722||
     (r.isHost&&out!==mode.outcome))return null;
  const pets=mode.pets,expected=JSON.parse(r.roster).map(x=>x[0]),known=new Set((G.PKMSVVEggs?.SPECIES||[]).filter(x=>G.PKMSVVEggs.supportReady?.(x.dex)!==false).map(x=>x.dex));
  if(!Array.isArray(pets)||pets.length!==out.collected||!known.size)return null;
  const ids=new Set(),users=new Set(),rows=[];
  for(const row of out.standings){
   if(!expected.includes(row?.uid)||users.has(row.uid)||!Array.isArray(row.hatched)||row.eggs!==row.hatched.length||
      !Number.isSafeInteger(row.points)||row.points<0||!Number.isInteger(row.rank)||row.rank<1||row.rank>4)return null;
   users.add(row.uid);let points=0;
   for(const e of row.hatched){
    if(!Number.isSafeInteger(e?.id)||ids.has(e.id)||!known.has(e.dex)||typeof e.shiny!=='boolean'||
       !pets.some(p=>p.id===e.id&&p.uid===row.uid&&!p.hatch))return null;
    ids.add(e.id);
    const base=[151,385].includes(e.dex)?20:e.dex===132?10:5,score=base*(e.shiny?2:1);
    if(e.basePoints!==base||e.points!==score)return null;points+=score;
   }
   if(points!==row.points)return null;
   rows.push({uid:row.uid,rank:row.rank,points,eggs:row.eggs,hatched:copy(row.hatched),at:row.at||0});
  }
  if(ids.size!==out.collected||users.size!==4||out.standings.some((row,i)=>row.rank!==i+1||row.win!==(i===0))||out.winner!==rows[0].uid)return null;
  for(let i=1;i<rows.length;i++)if(rows[i-1].points<rows[i].points||
     (rows[i-1].points===rows[i].points&&rows[i-1].eggs<rows[i].eggs))return null;
  return rows.find(row=>row.uid===r.uid)||null;
 }

 function creditCoins(s,amount){
  if(!Number.isSafeInteger(amount)||amount<=0||s.pkmsvvCoopLab!==undefined&&!isObj(s.pkmsvvCoopLab))return 0;
  const w=s.pkmsvvCoopLab||{},before=w.coopCoins??0;
  if(!Number.isSafeInteger(before)||before<0||!Number.isSafeInteger(before+amount))return 0;
  s.pkmsvvCoopLab={...w,coopCoins:before+amount};return amount;
 }
 function royaleRank(r,data){
  const out=data?.royale,mode=G.Royale,roster=JSON.parse(r.roster).map(x=>x[0]);
  if(!mode?.active||!out||r.isHost&&out!==mode.outcome||
     !Array.isArray(out.standings)||out.standings.length!==roster.length||
     !Number.isSafeInteger(out.finishedAt)||Math.abs(out.finishedAt-r.t)>1.5||
     !(out.winner===null||roster.includes(out.winner)))return null;
  const seen=new Set();let last=Infinity,rank=0;
  for(const [i,row] of out.standings.entries()){
   if(!roster.includes(row?.uid)||seen.has(row.uid)||!Number.isSafeInteger(row.time)||
      row.time<0||row.time>out.finishedAt||row.win!==(row.uid===out.winner)||
      (row.win&&row.time!==out.finishedAt)||row.points!==row.time*10+(row.win?1000:0)||row.points>last)return null;
   seen.add(row.uid);last=row.points;if(row.uid===r.uid)rank=i+1;
  }
  if(out.winner!==null&&out.standings[0].uid!==out.winner)return null;
  return rank?{rank,winner:out.winner}:null;
 }

 function validateMission(r,data){
  if(JSON.parse(r.roster).filter(x=>!x[1]).length<2)return null;
  if(r.mode==='berry'||r.mode==='berryeasy'){
   const v=data?.berryRescue,m=G.PKMSVVBerryRescue;
   if(!v||v.success!==true||v.easy!==(r.mode==='berryeasy')||!Number.isSafeInteger(v.time)||
      v.time<480||v.time>512||Math.abs(v.time-r.t)>1.5||!Array.isArray(v.trees)||v.trees.length!==3||
      !v.trees.every(h=>Number.isInteger(h)&&h>=0&&h<=100)||!v.trees.some(h=>h>0)||
      v.bossStage!==2||!m||m.bossStage!==2||(r.isHost&&m.lastMissionProof!==v))return null;
   return {mode:r.mode,trees:v.trees.slice(),time:v.time};
  }
  const v=data?.fossilExpedition,m=G.PKMSVVFossilExpedition,q=m?.session;
  if(r.mode!=='fossil_lab'||!v||v.success!==true||!Number.isFinite(v.time)||v.time<480||v.time>482||Math.abs(v.time-r.t)>1.5||
     v.partySize!==JSON.parse(r.roster).length||v.fragments!==9||v.rotom!==true||
     !Number.isFinite(v.machineHp)||v.machineHp<=0||v.machineHp>360||
     !Number.isFinite(v.rotomHp)||v.rotomHp<0||v.rotomHp>100||v.verified!==true||
     v.optionalObjectives!==Number(v.machineHp>=216)+Number(v.rotomHp>=50)||!q||
     !q.rotom?.merged||!q.boss?.defeated||q.sites?.length!==3||!q.sites.every(x=>x.hits===3)||
     (r.isHost&&m.lastMissionProof!==v))return null;
  return {mode:r.mode,time:v.time,partySize:v.partySize,optionalObjectives:v.optionalObjectives};
 }
 function validateTerminalMode(r,data){
  if(r.mode==='eggrush'){r.eggRush=verifyEggRush(r,data);return !!r.eggRush;}
  if(r.mode==='royale'){r.royale=royaleRank(r,data);return !!r.royale;}
  if(['berry','berryeasy','fossil_lab'].includes(r.mode)){r.mission=validateMission(r,data);return !!r.mission;}
  return r.mode==='coop';
 }
 function markPaid(s,r,journal){
  const next={...journal,[r.room]:{serial:r.serial,at:Date.now()}};
  s.pkmsvvCoopProgress=Object.fromEntries(Object.entries(next).sort((a,b)=>b[1].at-a[1].at||a[0].localeCompare(b[0])).slice(0,MAX_COOP_ROOMS));
 }
 // Offline Arena uses real Enemy deaths, not the bracket's simulated wins.
 const arenaEggRuns=new WeakMap();
 function arenaEggMode(){return !G.Coop?.active&&(G.PKMSVVArenaSolo?.active||G.PKMSVVChampionArena?.active);}
 function beginArenaEggProgress(p=G.Game?.player){
  const s=save();if(!s||G.DB?.guest||G.Game?.state!=='playing'||!p||p!==G.Game?.player||p.remote||p.lanBot||!arenaEggMode()||arenaEggRuns.has(p))return false;
  try{arenaEggRuns.set(p,{profile:s,egg:activeIds(incubator(s)),kills:0,seen:new WeakSet(),settled:false});return true;}catch(_){return false;}
 }
 function recordArenaDefeat(e){
  const p=G.Game?.player,r=p&&arenaEggRuns.get(p);
  if(!r||r.settled||r.profile!==save()||G.DB?.guest||!arenaEggMode()||!e?.dead||!Number.isFinite(e.hp)||e.hp>0||
     e.remote||e.friendly||e.pkmsvvFriendly||e.isPlayer||e.def?.friendly||e.def?.pkmsvvFriendly||
     e.pkmsvvBossGuard||e.def?.pkmsvvBossGuard||!G.DEX_BY?.[dexId(e.dex??e.def?.dex)]||r.seen.has(e))return false;
  r.seen.add(e);r.kills=Math.min(1000000,r.kills+1);return true;
 }
 function finishArenaEggProgress(p=G.Game?.player){
  const s=save(),r=p&&arenaEggRuns.get(p);
  if(!r||r.settled||r.profile!==s||G.DB?.guest||p!==G.Game?.player||!arenaEggMode()||typeof G.DB?.commit!=='function')return 0;
  const had=own(s,'pkmsvvIncubator'),before=s.pkmsvvIncubator;
  r.settled=true;const progress=creditIncubatorProgress(s,r);if(!progress)return 0;
  try{if(G.DB.commit(true)===false)throw Error('Arena incubator commit failed');return progress;}
  catch(err){if(had)s.pkmsvvIncubator=before;else delete s.pkmsvvIncubator;r.settled=false;console.warn('[Arena incubator] preserved',err);return 0;}
 }
 function cancelArenaEggProgress(p=G.Game?.player){if(p)arenaEggRuns.delete(p);}
 function creditIncubatorProgress(s,r){
  try{const next=copy(incubator(s)),progress=advanceEggs(next,r.egg,r.kills);if(progress)s.pkmsvvIncubator=next;return progress;}
  catch(err){console.warn('[Incubator match progress] preserved',err);return 0;}
 }
 // Match-start snapshot: never credit eggs selected after the fight.
 function snapshotEggSlots(s=save()){
  if(!s||s!==save()||G.DB?.guest)return [];
  try{return activeIds(incubator(s));}catch(_){return [];}
 }
 function creditMatchEggProgress(s,ids,kills){
  if(!s||!Array.isArray(ids)||ids.length>3||new Set(ids).size!==ids.length||
     ids.some(id=>typeof id!=='string'||!/^egg-[1-9][0-9]*$/.test(id))||
     !Number.isSafeInteger(kills)||kills<1||kills>1000000)return 0;
  return creditIncubatorProgress(s,{egg:ids,kills});
 }
 // Human PvP: reuse authenticated locked-room high-water receipts.
 const pvpEggRuns=new WeakMap();
 function beginPvpEggProgress(p,cfg){
  const s=save(),room=G.Social?.room,uid=G.Social?.uid,mode=cfg?.mode;
  if(!s||G.DB?.guest||!p||p!==G.Game?.player||p.remote||p.lanBot||!G.Coop?.active||pvpEggRuns.has(p)||
     !['arena','champion'].includes(mode)||room?.mode!==mode||room.open!==false||!roomId(room.id)||
     !Number.isSafeInteger(room.matchSerial)||room.matchSerial<1||!Number.isSafeInteger(cfg.seed)||cfg.seed<0||
     cfg.host!==room.host||uid!==G.Net?.uid||!Array.isArray(room.members)||room.members.length!==2||
     !room.members.every(m=>!m.bot&&!m.disconnected)||!room.members.some(m=>m.uid===uid)||
     !room.members.some(m=>m.uid===room.host)||!Array.isArray(cfg.members)||cfg.members.length!==2)return false;
  const roster=party(room.members,mode);
  if(!roster||party(cfg.members,mode)!==roster)return false;
  try{
   if((receipts(s)[room.id]?.serial||0)>=room.matchSerial)return false;
   pvpEggRuns.set(p,{profile:s,room:room.id,host:room.host,uid,mode,serial:room.matchSerial,roster,egg:snapshotEggSlots(s),settled:false});
   return true;
  }catch(_){return false;}
 }
 function finishPvpEggProgress(p,kills,outcome=null){
  const s=save(),r=p&&pvpEggRuns.get(p);
  if(!r||r.settled||!G.Coop?.active||!G.PKMSVVArenaPvp?.active||p!==G.Game?.player||
     !roomMatches(r)||typeof G.DB?.commit!=='function'||!Number.isSafeInteger(kills)||kills<0||kills>(r.mode==='arena'?1:3))return 0;
  const hadEgg=own(s,'pkmsvvIncubator'),oldEgg=s.pkmsvvIncubator,hadReceipt=own(s,'pkmsvvCoopProgress'),oldReceipt=s.pkmsvvCoopProgress;
  const hadArena=own(s,'arenaGacha'),oldArena=hadArena?copy(s.arenaGacha):null;
  try{
   const journal=receipts(s);if((journal[r.room]?.serial||0)>=r.serial){r.settled=true;return 0;}
   const progress=creditMatchEggProgress(s,r.egg,kills);
   const points=G.PKMSVVMegaGacha?.creditDuelPoints?.(s,r.mode,outcome)||0;
   markPaid(s,r,journal);
   if(G.DB.commit(true)===false)throw Error('PvP settlement commit failed');
   r.settled=true;
   if(points)try{G.UI?.toast?.('✦ +'+points+' '+L('Điểm Arena','Arena Points'),4000);}catch(_){}
   return progress;
  }catch(err){
   if(hadEgg)s.pkmsvvIncubator=oldEgg;else delete s.pkmsvvIncubator;
   if(hadReceipt)s.pkmsvvCoopProgress=oldReceipt;else delete s.pkmsvvCoopProgress;
   if(hadArena)s.arenaGacha=oldArena;else delete s.arenaGacha;
   console.warn('[PvP settlement] preserved',err);return 0;
  }
 }
 function cancelPvpEggProgress(p){if(p)pvpEggRuns.delete(p);}
 function settleOther(s,r,journal){
  if(r.mode==='royale'){
   if(!r.royale)return null;
   const amount=r.royale.winner===r.uid?150:r.royale.winner!==null&&r.royale.rank<=3?100:50;
   const coins=creditCoins(s,amount);if(!coins)return null;const progress=creditIncubatorProgress(s,r);markPaid(s,r,journal);return {coopCoins:coins,rank:r.royale.rank,progress};
  }
  if(!r.mission)return null;
  const m=r.mission;
  if(m.mode==='fossil_lab'){
   const award=root.PKMSVVCoopLabMissionAward?.(s,m);
   if(!award?.ok)return null;const progress=creditIncubatorProgress(s,r);markPaid(s,r,journal);return {coopCoins:award.reward,firstClear:award.firstClear,progress};
  }
  const survivors=m.trees.filter(h=>h>0).length;
  const coins=creditCoins(s,(m.mode==='berryeasy'?40:60)+(m.mode==='berryeasy'?10:20)*survivors);
  if(!coins)return null;const progress=creditIncubatorProgress(s,r);markPaid(s,r,journal);return {coopCoins:coins,progress};
 }
 function finalizeCoopHost(p,data){
  const r=coopRuns.get(p);
  if(!r?.isHost||!G.Coop?.isHost||p!==G.Game?.player||!data||r.frames<2||
     !observeCoop(r,data.t,data.ki,data.bo,r.riftType))return data;
  if(r.t<MIN_TIME)return data;
  if(!validateTerminalMode(r,data))return data;
  r.terminal=true;
  return {...data,pkmsvvProgressRun:tag(r)};
 }
 function acceptCoopTerminal(p,data,from){
  const r=coopRuns.get(p);
  if(!r||r.isHost||from!==r.host||p!==G.Game?.player||r.frames<2||
     !matchingTag(r,data?.pkmsvvProgressRun)||
     !observeCoop(r,data.t,data.ki,data.bo,data.pkmsvvProgressRun.rift)||r.t<MIN_TIME)return false;
  if(!validateTerminalMode(r,data))return false;
  r.terminal=true;return true;
 }
 function settleEggRush(s,r,journal){
  const row=r.eggRush;if(!row)return null;
  const want=row.eggs>0?(row.rank===1?2:row.rank===2?1:0):0;
  const draft=copy(s),reward=[];
  // Friendship is a separate support collection, never permanent ownership.
  if(draft.pkmsvvSupportBond!==undefined&&!isObj(draft.pkmsvvSupportBond))return null;
  if(draft.pkmsvvSupportShiny!==undefined&&!isObj(draft.pkmsvvSupportShiny))return null;
  if(row.eggs){
   draft.pkmsvvSupportBond=draft.pkmsvvSupportBond||{};
   for(const e of row.hatched){
    draft.pkmsvvSupportBond[e.dex]=Math.min(999,n(draft.pkmsvvSupportBond[e.dex])+1);
    if(e.shiny){draft.pkmsvvSupportShiny=draft.pkmsvvSupportShiny||{};draft.pkmsvvSupportShiny[e.dex]=true;}
   }
   draft.stats=draft.stats||{};draft.stats.pkmsvvEggsHatched=Math.min(99999,n(draft.stats.pkmsvvEggsHatched)+row.eggs);
  }
  const progress=creditIncubatorProgress(draft,r);
  let blocked=false,pending=0;
  try{
   if(want){
    const next=copy(incubator(draft)),key=prizeKey(r.room,r.serial);
    next.prizes=next.prizes||{};
    if(own(next.prizes,key))return null;
    next.prizes[key]={count:want,claimed:[]};
    reward.push(...redeemPrize(draft,next,key));
    pending=want-reward.length;draft.pkmsvvIncubator=next;
   }
  }catch(err){blocked=true;reward.length=0;console.warn('[Egg Rush reward] incubator preserved',err);}
  const next={...journal,[r.room]:{serial:r.serial,at:Date.now()}};
  draft.pkmsvvCoopProgress=Object.fromEntries(Object.entries(next).sort((a,b)=>b[1].at-a[1].at||a[0].localeCompare(b[0])).slice(0,MAX_COOP_ROOMS));
  if(JSON.stringify(draft).length>(G.PKMSVVBox2?.MAX_SAVE_CHARS||1400000))return null;
  // Native endRun commits the full result together, including high-water
  // receipt, bond and eggs. Its run retry writes the SAME state on failure.
  const coopCoins=creditCoins(draft,[120,90,60,40][row.rank-1]);
  Object.assign(s,draft);
  const receipt={rank:row.rank,friendship:row.eggs,want,awarded:reward.length,pending,blocked,coopCoins,progress,defeats:r.kills};
  G.EggRush?.setLocalReward?.(receipt);
  return receipt;
 }
 function settleCoop(s,p,time){
  const r=coopRuns.get(p);
  if(!r||r.invalid||!r.terminal||r.settled||r.profile!==s||s!==save()||G.DB?.guest||p.remote||p.lanBot||
     !Number.isFinite(time)||time<MIN_TIME||Math.abs(time-r.t)>1.5)return null;
  r.settled=true;
  let journal;
  try{journal=receipts(s);if((journal[r.room]?.serial||0)>=r.serial)return null;}catch(_){return null;}
  if(r.mode==='eggrush')return settleEggRush(s,r,journal);
  if(r.mode!=='coop')return settleOther(s,r,journal);
  const points=Math.min(120,Math.floor(Math.min(r.t,1800)/60)+Math.floor(r.kills/100)+Math.min(5,r.bosses)*5);
  if(s.pkmsvvMastery!==undefined&&!isObj(s.pkmsvvMastery))return null;
  s.pkmsvvMastery={...(s.pkmsvvMastery||{}),[r.dex]:Math.min(MAX_POINTS,summary(s,r.dex).points+points)};
  let progress=0,riftReward=null;
  try{
   const next=copy(incubator(s));
   progress=advanceEggs(next,r.egg,r.kills);
   if(r.riftType!==null&&Object.keys(next.eggs).length<capacity(next)){
    const pool=eligibleDex(s,9,next);
    if(pool.length){
     const dex=pickReward(s,pool,.40);
     riftReward=createEgg(next,dex,9,isEggOnly(dex)?'rift-baby':'rift');
    }
   }
   if(progress||riftReward)s.pkmsvvIncubator=next;
  }catch(err){console.warn('[Co-op incubator] unchanged',err);}
  // Keep one high-water receipt per room; old closed rooms cannot rejoin.
  const next={...journal,[r.room]:{serial:r.serial,at:Date.now()}};
  const rows=Object.entries(next).sort((a,b)=>b[1].at-a[1].at||a[0].localeCompare(b[0]));
  s.pkmsvvCoopProgress=Object.fromEntries(rows.slice(0,MAX_COOP_ROOMS));
  const coopCoins=creditCoins(s,Math.min(200,Math.floor(r.t/60)*10));
  return {dex:r.dex,points,progress,riftReward,coopCoins};
 }
 function begin(s,p,coop){
  const region=G.PKMSVVQuickRegion,idx=region?.selectedRegion,dex=dexId(p?.dex);
  if(!s||s!==save()||G.DB?.guest||!p||p.remote||p.lanBot||coop||competitive()||
     region?.active!==true||!Number.isInteger(idx)||idx<0||idx>9||!dex||!s.owned?.[dex])return false;
  let egg=[];try{egg=activeIds(incubator(s));}catch(_){}
  runs.set(p,{profile:s,dex,region:idx,egg,badge:false,riftType:null,settled:false});
  G.PKMSVVV4PrestigeStore?.beginExplore(s,p);
  attachMasteryAura(s,p,dex);return true;
 }
 function markBadge(p,boss,region){
  const r=p&&runs.get(p);
  if(!r||r.settled||p!==G.Game?.player||r.region!==region||competitive()||!boss?.dead||
    !Number.isFinite(boss.hp)||boss.hp>0||!boss.pkmsvvExploreBoss&&!boss.def?.pkmsvvExploreBoss)return false;
  r.badge=true;
  // Only the native 15-minute regional actor, stamped winter solo Explore.
  const stamp=G.PKMSVVSeason?.state?.();
  if(G.PKMSVV_DECEMBER_EVENT_QA===true&&G.DB?.mode==='local'&&!G.DB?.guest&&r.profile===save()&&
     stamp?.active===true&&stamp.mode==='solo'&&stamp.seasonId==='winter-lights-2026'&&
     boss.pkmsvvExploreFinal===false&&boss.pkmsvvExploreRegion===region&&!boss.remote&&
     !G.Rift?.inArena&&!G.Judgment?.active)r.winterBadge=true;
  return true;
 }
 function markFinalClear(p,boss,region){
  const r=p&&runs.get(p);
  if(!r||r.settled||r.profile!==save()||G.DB?.guest||p!==G.Game?.player||
     r.region!==region||competitive()||!boss?.dead||boss.remote||
     !Number.isFinite(boss.hp)||boss.hp>0||boss.pkmsvvExploreBoss!==true||
     boss.pkmsvvExploreRegion!==region||boss.pkmsvvExploreFinal!==true)return false;
  r.prestigeClear=true;return true;
 }
 function registerRift(p,arena,boss){
  const r=p&&(runs.get(p)||coopRuns.get(p)),co=!!(r&&coopRuns.get(p)===r);
  if(!r||r.settled||r.profile!==save()||(co?(r.mode!=='coop'||!r.isHost||!G.Coop?.isHost||!roomMatches(r)):competitive())||G.DB?.guest||p!==G.Game?.player||
     arena!==G.Rift?.arena||arena?.phase!=='fight'||!boss||boss.dead||boss.remote||
     boss.id!==arena.bossId||!dexId(arena.dex)||Number(boss.dex)!==Number(arena.dex)||boss.legend!==true||riftBosses.has(arena))return false;
  riftBosses.set(arena,{run:r,boss});return true;
 }
 function markRiftWin(p,arena){
  const r=p&&(runs.get(p)||coopRuns.get(p)),proof=arena&&riftBosses.get(arena),co=!!(r&&coopRuns.get(p)===r);
  if(!r||r.settled||r.profile!==save()||r.riftType!==null||(co?(r.mode!=='coop'||!r.isHost||!G.Coop?.isHost||!roomMatches(r)):competitive())||G.DB?.guest||
     p!==G.Game?.player||arena!==G.Rift?.arena||arena?.phase!=='won'||proof?.run!==r||
     !proof.boss.dead||Number(proof.boss.dex)!==Number(arena.dex)||!Number.isFinite(proof.boss.hp)||proof.boss.hp>0||typeof arena.type!=='string')return false;
  r.riftType=arena.type;return true;
 }
 function spriteReady(dex){
  return !!(G.DEX_BY?.[dex]&&G.SPRITE_META?.[dex]?.a?.Idle&&G.SPRITE_META?.[dex]?.a?.Walk);
 }
 function babyEligible(s,dex,inc){
  return isEggOnly(dex)&&spriteReady(dex)&&
   (!s.owned?.[dex]||G.PKMSVVBox?.validBox?.(s)===true)&&
   !Object.values(inc.eggs).some(x=>Number(x.dex)===Number(dex));
 }
 function eligibleDex(s,region,inc){
  // Owner 2026-12-08: every Gen is allowed, but ordinary mystery eggs may
  // only contain already unlocked Dex entries. Dedicated Baby rewards have
  // their separate pool because some species can only be discovered by eggs.
  const reserved=new Set(Object.values(inc.eggs).map(x=>Number(x.dex)));
  const individualBox=G.PKMSVVBox?.validBox?.(s)===true;
  return Object.keys(G.DEX_BY||{}).map(dexId).filter(d=>{
   const mon=G.DEX_BY?.[d],rarity=Number(mon?.rarity);
   return !!d&&spriteReady(d)&&Number.isInteger(rarity)&&rarity>=1&&rarity<=5&&
    G.PKMSVVDexDefeats?.unlocked?.(s,d)===true&&!reserved.has(d)&&(!s.owned?.[d]||individualBox);
  }).sort((a,b)=>a-b);
 }
 function pickBaby(s,pool,random=Math.random){
  const groups=BABY_TIERS.map(t=>({...t,pool:pool.filter(d=>t.dex.includes(d))})).filter(t=>t.pool.length);
  if(!groups.length)return null;
  let roll=random()*groups.reduce((sum,t)=>sum+t.weight,0),group=groups.at(-1);
  for(const t of groups){if(roll<t.weight){group=t;break;}roll-=t.weight;}
  const missing=group.pool.filter(d=>!s.owned?.[d]),choices=missing.length?missing:group.pool;
  return choices[Math.min(choices.length-1,Math.floor(random()*choices.length))];
 }
 function pickReward(s,pool,chance,random=Math.random){
  const legends=pool.filter(d=>Number(G.DEX_BY?.[d]?.rarity)===5);
  const normal=pool.filter(d=>Number(G.DEX_BY?.[d]?.rarity)!==5);
  const choose=list=>list.length?list[Math.min(list.length-1,Math.floor(random()*list.length))]:null;
  // Roll Legendary independently of species counts and Baby weighting.
  if(legends.length&&(!normal.length||random()<LEGEND_RATE))return choose(legends);
  const baby=normal.filter(isEggOnly),ordinary=normal.filter(d=>!isEggOnly(d));
  if(baby.length&&(!ordinary.length||random()<chance))return pickBaby(s,baby,random);
  return choose(ordinary);
 }
 function advanceEggs(i,selected,kills){
  let progress=0;
  for(const id of selected||[]){
   const e=i.eggs[id];if(!e||!activeIds(i).includes(id))continue;
   const before=e.kills;e.kills=Math.min(goalFor(e),before+kills);progress+=e.kills-before;
  }
  return progress;
 }
 function createEgg(i,dex,region,source){
  if(Object.keys(i.eggs).length>=capacity(i)||!Number.isSafeInteger(i.serial+1))return null;
  const id='egg-'+(++i.serial);
  const e={dex,kills:0,region,from:source};
  if(isEggOnly(dex))e.goal=tierFor(dex)?.goal??GOAL;
  // Every newly awarded permanent egg has an independent Shiny roll,
  // regardless of rarity or source; immutable across hatch/reload/retry.
  e.shiny=!!G.Sprites?.hasShiny?.(dex)&&Math.random()<SHINY_RATE;
  i.eggs[id]=e;return id;
 }
 function redeemPrize(s,i,key){
  const p=i.prizes?.[key],reward=[];
  if(!p)return reward;
  while(p.claimed.length<p.count&&Object.keys(i.eggs).length<capacity(i)){
   const pool=EGG_ONLY.filter(d=>babyEligible(s,d,i));if(!pool.length)break;
   const dex=pickBaby(s,pool),id=createEgg(i,dex,9,'egg-rush-baby');
   if(!id)break;
   i.eggs[id].prize=key;p.claimed.push(id);reward.push(id);
  }
  return reward;
 }
 function redeemGacha(s,i){
  const reward=[],p=i.gacha;if(!p)return reward;
  while(gachaPending(i)>0&&Object.keys(i.eggs).length<capacity(i)){
   const pool=EGG_ONLY.filter(d=>babyEligible(s,d,i));if(!pool.length)break;
   const dex=pickBaby(s,pool),id=createEgg(i,dex,9,'gacha-baby');if(!id)break;
   i.eggs[id].gachaMilestone=(p.claimed.length+1)*GACHA_EGG_STEP;p.claimed.push(id);reward.push(id);
  }
  return reward;
 }
 // Called only from the real PokéBox Gacha draft after native pull and
 // clone generation, BEFORE the shared persistence transaction.
 // Old lifetime stats are not retroactive: count only successful new pulls.
 function recordGachaEggs(before,draft,count){
  if(before!==save()||draft===before||G.DB?.guest||G.Game?.state!=='ui'||G.Coop?.active||
     ![1,10,100].includes(count))throw Error('Invalid recruitment reward transaction');
  const oldPulls=before.stats?.pulls??0,newPulls=draft.stats?.pulls;
  if(!Number.isSafeInteger(oldPulls)||oldPulls<0||!Number.isSafeInteger(newPulls)||newPulls-oldPulls!==count)
   throw Error('Invalid native recruitment pull count');
  const i=copy(incubator(draft));i.gacha=i.gacha||{pulls:0,claimed:[]};
  if(!Number.isSafeInteger(i.gacha.pulls+count))throw Error('Recruitment counter overflow');
  const milestones=Math.floor((i.gacha.pulls+count)/GACHA_EGG_STEP)-Math.floor(i.gacha.pulls/GACHA_EGG_STEP);
  i.gacha.pulls+=count;
  const reward=milestones?redeemGacha(draft,i):[];
  draft.pkmsvvIncubator=i;
  incubator(draft);return {earned:milestones,awarded:reward.length,pending:gachaPending(i)};
 }
 function gachaStatus(s=save()){
  const i=incubator(s),total=i.gacha?.pulls||0;
  return {total,progress:total%GACHA_EGG_STEP,goal:GACHA_EGG_STEP,pending:gachaPending(i),earned:Math.floor(total/GACHA_EGG_STEP)};
 }
 function renderGachaProgress(){
  if(typeof document==='undefined')return;
  const anchor=document.getElementById('gacha-pity');if(!anchor)return;
  let panel=document.getElementById('pkmsvv-gacha-egg-progress');
  if(!panel){
   panel=document.createElement('div');panel.id='pkmsvv-gacha-egg-progress';panel.setAttribute('translate','no');panel.className='notranslate';
   panel.style.cssText='margin:6px 0;padding:8px 10px;border:1px solid #8e8052;border-radius:8px;background:#213949;color:#fff2cf;font-size:clamp(11px,1.5vw,14px);text-align:left';
   anchor.insertAdjacentElement('afterend',panel);
  }
  try{
   const v=gachaStatus(),label=L('🥚 Thưởng trứng Baby · ','🥚 Baby egg reward · ')+v.progress+'/'+v.goal+
    (v.pending?' · '+L('Chờ nhận: ','Pending: ')+v.pending:'');
   let name=panel.querySelector('strong'),bar=panel.querySelector('progress'),hint=panel.querySelector('small');
   if(!name){name=document.createElement('strong');bar=document.createElement('progress');hint=document.createElement('small');bar.style.cssText='display:block;width:100%;height:8px;margin:5px 0;accent-color:#e9bf54';panel.append(name,bar,hint);}
   if(name.textContent!==label)name.textContent=label;
   bar.max=v.goal;bar.value=v.progress;bar.setAttribute('aria-label',label);
   const note=L('Mỗi 100 lượt Chiêu mộ thành công ở mọi thế hệ. Nhận tại máy ấp; không đổi tỷ lệ Pokémon.','Every 100 successful pulls across all generations. Collect at the incubator; Pokémon odds unchanged.');
   if(hint.textContent!==note)hint.textContent=note;
  }catch(_){panel.textContent=L('Dữ liệu thưởng trứng cần kiểm tra.','Egg reward data needs checking.');}
 }
 function claimPrizes(s=save()){
  return atomic(s,d=>{
   const i=copy(incubator(d)),reward=[];
   for(const key of Object.keys(i.prizes||{})){
    reward.push(...redeemPrize(d,i,key));
    if(Object.keys(i.eggs).length>=capacity(i))break;
   }
   reward.push(...redeemGacha(d,i));
   if(!reward.length)throw Error(L('Chưa có chỗ trống hoặc chưa có Baby phù hợp.','No free slot or eligible Baby Pokémon.'));
   d.pkmsvvIncubator=i;return {awarded:reward.length,pending:prizeCount(i)};
  });
 }
 function upgradeIncubator(expected,s=save()){
  return atomic(s,d=>{
   const i=copy(incubator(d)),current=levelOf(i),next=INCUBATOR_LEVELS[current],wallet=d.pkmsvvCoopLab;
   if(expected!==current||!next)throw Error(L('Cấp máy đã thay đổi hoặc đạt tối đa.','Incubator level changed or is maxed.'));
   if(!isObj(wallet)||wallet.machineUnlocked!==true)
    throw Error(G.PKMSVVWiki?.researchLabel?.('requirement')||L('Cần mở Xây dựng và đủ Xu Đồng Đội.','Unlock construction and earn enough Co-op Coins.'));
   if(!Number.isSafeInteger(wallet.coopCoins)||wallet.coopCoins<next.cost)
    throw Error(G.PKMSVVWiki?.researchLabel?.('funds')||L('Cần mở Xây dựng và đủ Xu Đồng Đội.','Unlock construction and earn enough Co-op Coins.'));
   d.pkmsvvCoopLab={...wallet,coopCoins:wallet.coopCoins-next.cost};
   i.level=next.level;d.pkmsvvIncubator=i;return {level:next.level,capacity:next.capacity,slots:next.slots,remaining:d.pkmsvvCoopLab.coopCoins};
  });
 }
 function markEggEvolution(s,from,to,p){
  const target=dexId(to),source=dexId(from),r=p&&runs.get(p);
  if(!target||eggEvolutionParent(target)!==source||!r||r.settled||r.profile!==s||s!==save()||
     G.DB?.guest||competitive()||p!==G.Game?.player||p.remote||p.lanBot||Number(p.dex)!==target||
     !s.owned?.[r.dex]||(!isEggOnly(r.dex)&&!eggEvolutionParent(r.dex)))return false;
  const hist=p.pkmEvoHistory;if(!Array.isArray(hist)||!hist.length)return false;
  // Require a real uninterrupted chain from the owned starter in this run.
  let previous=r.dex;
  for(const row of hist){
   const next=dexId(row?.to);
   if(Number(row?.from)!==previous||eggEvolutionParent(next)!==previous)return false;
   previous=next;
  }
  if(previous!==target||Number(hist.at(-1)?.from)!==source)return false;
  if(s.pkmsvvEggEvolutions!==undefined&&!isObj(s.pkmsvvEggEvolutions))return false;
  if(s.pkmsvvEggEvolutions?.[target]===true)return false;
  const had=own(s,'pkmsvvEggEvolutions'),before=s.pkmsvvEggEvolutions;
  s.pkmsvvEggEvolutions={...(before||{}),[target]:true};
  try{if(typeof G.DB?.commit!=='function'||G.DB.commit(true)===false)throw Error('Evolution unlock save failed');return true;}
  catch(_){if(had)s.pkmsvvEggEvolutions=before;else delete s.pkmsvvEggEvolutions;return false;}
 }
 // Called only INSIDE the verified native solo-host + 3 bot Berry coin
 // settlement. If the egg cannot be added, don't prevent the ordinary coins.
 // A failed shared DB commit rolls back the egg, too.
 function commitBerryEgg(s,commit){
  if(typeof commit!=='function')throw Error('Missing save commit');
  if(!s||s!==save()||G.DB?.guest||G.Coop?.isHost!==true||!G.PKMSVVBerryRescue?.eggEligible)
   return {committed:commit(),egg:null};
  const had=own(s,'pkmsvvIncubator'),before=s.pkmsvvIncubator;let id=null;
  try{
   const next=copy(incubator(s));
   if(babyEligible(s,446,next))id=createEgg(next,446,3,'berry-boss');
   if(id)s.pkmsvvIncubator=next;
  }catch(err){console.warn('[Berry egg] original kept',err);}
  try{
   const committed=commit();
   if(committed===false&&id){if(had)s.pkmsvvIncubator=before;else delete s.pkmsvvIncubator;}
   return {committed,egg:committed===false?null:id};
  }catch(err){if(id){if(had)s.pkmsvvIncubator=before;else delete s.pkmsvvIncubator;}throw err;}
 }
 // Earn a permanent, unclaimed entitlement in the normal endRun save. A
 // full incubator never discards a completed winter mission.
 function winterStatus(s=save()){
  const w=incubator(s).winter2026;
  return w?(w.egg===null?'pending':'claimed'):'locked';
 }
 function claimWinterEgg(s=save()){
  if(G.PKMSVV_DECEMBER_EVENT_QA!==true||G.DB?.mode!=='local'||G.DB?.guest||
     !s||s!==save()||!menuOnly()||typeof G.Shop?.transaction!=='function')return null;
  return G.Shop.transaction('winter-boss-egg',d=>{
   const i=copy(incubator(d)),w=i.winter2026;
   if(!w||w.egg!==null||Object.keys(i.eggs).length>=capacity(i))return false;
   const pool=EGG_ONLY.filter(id=>babyEligible(d,id,i));if(!pool.length)return false;
   const egg=createEgg(i,pickBaby(d,pool),9,'winter-baby');if(!egg)return false;
   w.egg=egg;d.pkmsvvIncubator=i;incubator(d);
   return {ok:true,egg};
  })||null;
 }
 function settle(s,p,time,coop){
  if(coop)return settleCoop(s,p,time);
  const r=p&&runs.get(p);
  if(!r||r.settled||r.profile!==s||s!==save()||G.DB?.guest||coop||p.remote||p.lanBot||
    !Number.isFinite(time)||time<MIN_TIME||competitive())return null;
  r.settled=true;
  const kills=n(p.kills,1000000),bosses=n(p.bosses,100);
  // One species per run, credited to the owned starter even if it evolves.
  const points=Math.min(120,Math.floor(Math.min(time,1800)/60)+Math.floor(kills/100)+Math.min(5,bosses)*5);
  let reward=null,riftReward=null,progress=0;
  if(s.pkmsvvMastery===undefined||isObj(s.pkmsvvMastery))
   s.pkmsvvMastery={...(s.pkmsvvMastery||{}),[r.dex]:Math.min(MAX_POINTS,summary(s,r.dex).points+points)};
  try{
   const next=copy(incubator(s));
   progress=advanceEggs(next,r.egg,kills);
   if(r.badge&&time>=900&&Object.keys(next.eggs).length<capacity(next)){
    const pool=eligibleDex(s,r.region,next);
    if(pool.length){
     const dex=pickReward(s,pool,.25);
     reward=createEgg(next,dex,r.region,isEggOnly(dex)?'baby-egg':'region-boss');
    }
   }
   // One additional egg per real Rift victory per run, not per summary
   // packet. Preserve the original region-boss egg as first priority.
   if(r.riftType!==null&&Object.keys(next.eggs).length<capacity(next)){
    const pool=eligibleDex(s,r.region,next);
    if(pool.length){
     const dex=pickReward(s,pool,.40);
     riftReward=createEgg(next,dex,r.region,isEggOnly(dex)?'rift-baby':'rift');
    }
   }
   let winterEarned=false;
   if(r.winterBadge===true&&time>=900&&G.PKMSVV_DECEMBER_EVENT_QA===true&&G.DB?.mode==='local'&&!next.winter2026){
    try{
     const proof=Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
     next.winter2026={proof,egg:null};winterEarned=true;
    }catch(_){console.warn('[Winter mission] secure receipt unavailable');}
   }
   if(reward||riftReward||progress||winterEarned)s.pkmsvvIncubator=next;
  }catch(err){console.warn('[Big Update incubator] unchanged',err);}
  G.PKMSVVV4PrestigeStore?.finishExplore(s,p,kills,r.prestigeClear===true,r.riftType!==null);
  // Original native endRun owns the save commit, so no extra result commit.
  return {dex:r.dex,points,progress,reward,riftReward};
 }
 function menuOnly(){return ['ui','over'].includes(G.Game?.state)&&!competitive();}
 function atomic(s,fn){
  if(!s||s!==save()||G.DB?.guest||!menuOnly()||typeof G.DB?.commit!=='function')throw Error(L('Chỉ thao tác ngoài trận trên hồ sơ chính.','Use your main profile outside a run.'));
  const draft=copy(s),before=copy(s),result=fn(draft);
  if(JSON.stringify(draft).length>(G.PKMSVVBox2?.MAX_SAVE_CHARS||1400000))throw Error('Save too large');
  try{Object.assign(s,draft);if(G.DB.commit(true)===false)throw Error('Save failed');return result;}
  catch(e){for(const k of Object.keys(s))delete s[k];Object.assign(s,before);throw e;}
 }
 // The native mission claim calls this before changing the actual mission.
 // The weekly bonus is one baby egg per eligible weekly claim, never a
 // second payout for a stale mission reference. A full queue does not block
 // the original coins/tickets. Only sprite-ready babies can be offered.
 function claimMission(s,m,weekly,grant){
  if(!s||s!==save()||G.DB?.guest||!menuOnly()||typeof grant!=='function'||!m||
    m.claimed||!Number.isFinite(m.prog)||!Number.isFinite(m.goal)||m.goal<=0||m.prog<m.goal)return null;
  const ids=G.Ranking?.periodIds?.(),list=weekly?s.missions?.weekly:s.missions?.daily;
  if(!Array.isArray(list)||!list.includes(m)||!ids||(weekly?s.missions.week!==ids.w:s.missions.day!==ids.d)||!G.MissionDefs?.BY?.[m.id])return null;
  return G.Shop?.transaction?.('mission-claim',()=>{
   let egg=null;
   if(weekly)try{
    const next=copy(incubator(s));
    const pool=EGG_ONLY.filter(d=>babyEligible(s,d,next));
    if(pool.length&&Object.keys(next.eggs).length<capacity(next)){
     egg=createEgg(next,pickBaby(s,pool),9,'mission-baby');
     if(egg)s.pkmsvvIncubator=next;
    }
   }catch(err){console.warn('[Mission incubator] unchanged',err);}
   grant();if(m.claimed!==true)return false;
   return {ok:true,egg};
  },s)||null;
 }
 function activateEgg(id,s=save()){
  return atomic(s,d=>{
   const i=copy(incubator(d));if(id!==null&&!own(i.eggs,id))throw Error('Unknown egg');
   if(id!==null&&i.eggs[id].kills>=goalFor(i.eggs[id]))throw Error('Egg ready');
   let selected=activeIds(i);
   if(id===null)selected=[];
   else if(selected.includes(id))selected=selected.filter(x=>x!==id);
   else if(slots(i)===1)selected=[id];
   else{
    // A ready egg does not occupy a running slot. Keep its progress intact.
    selected=selected.filter(x=>i.eggs[x].kills<goalFor(i.eggs[x]));
    if(selected.length>=slots(i))throw Error(L('Hãy tạm dừng một trứng đang ấp.','Pause an active egg first.'));
    selected.push(id);
   }
   setActive(i,selected);d.pkmsvvIncubator=i;return id;
  });
 }
 function hatchDraft(d,id){
   const i=copy(incubator(d)),e=i.eggs[id];
   if(!e||e.kills!==goalFor(e))throw Error(L('Trứng chưa sẵn sàng.','Egg is not ready.'));
   const dex=Number(e.dex),special=isEggOnly(dex)&&(['baby-egg','rift-baby','berry-boss','mission-baby','egg-rush-baby','gacha-baby','winter-baby'].includes(e.from));
   const shiny=e.shiny===true,mystery=['region-boss','rift'].includes(e.from);
   // Preserve already queued eggs, progress and immutable shiny rolls. A
   // legacy locked mystery egg waits for real Dex discovery; never reroll it.
   if(!special&&G.PKMSVVDexDefeats?.unlocked?.(d,dex)!==true)
    throw Error(L('Cần mở Pokédex của '+(G.DEX_BY?.[dex]?.name||('#'+dex))+' trước khi nở trứng.','Unlock the Pokédex entry for '+(G.DEX_BY?.[dex]?.name||('#'+dex))+' before hatching.'));
   if(!spriteReady(dex)||
      (!mystery&&G.PKMSVVFossils?.isFossilDex?.(dex))||(shiny&&!G.Sprites?.hasShiny?.(dex)))
    throw Error('Hatch species unavailable');
   if(!isObj(d.owned))throw Error('Invalid owned collection');
   if(d.shiny!==undefined&&!isObj(d.shiny))throw Error('Invalid shiny collection');
   if(d.pkmsvvBoxSchema!==undefined){
    if(!G.PKMSVVBox?.validBox?.(d)||!G.PKMSVVBox2?.makeOne)throw Error('Invalid PokéBox');
    G.PKMSVVBox2.makeOne(d,{dex,shiny});
    if(!G.PKMSVVBox.validBox(d))throw Error('Invalid hatch copy');
   }else if(d.owned[dex]&&(!shiny||d.shiny?.[dex]))throw Error(L('Pokémon đã có. Hãy sao lưu và chuyển PokéBox để giữ bản sao từ trứng.','Already owned; back up and migrate PokéBox to retain a hatch duplicate.'));
   d.owned[dex]=d.owned[dex]||{at:Date.now(),from:'incubator'};
   if(shiny){d.shiny=d.shiny||{};d.shiny[dex]=d.shiny[dex]||{at:Date.now(),from:'incubator'};}
   delete i.eggs[id];i.hatched[id]=dex;setActive(i,activeIds(i).filter(x=>x!==id));d.pkmsvvIncubator=i;
   return {id,dex,shiny};
 }
 function hatch(id,s=save()){return atomic(s,d=>hatchDraft(d,id));}
 function hatchAll(s=save()){
  return atomic(s,d=>{
   const i=incubator(d),ids=Object.entries(i.eggs).filter(([,e])=>e.kills===goalFor(e)).map(([id])=>id);
   if(!ids.length)throw Error(L('Chưa có trứng sẵn sàng nở.','No eggs are ready.'));
   const results=[],skipped=[];
   for(const id of ids){
    const next=copy(d);
    try{const r=hatchDraft(next,id);Object.assign(d,next);results.push(r);}
    catch(err){skipped.push({id,reason:String(err.message||err)});}
   }
   if(!results.length)throw Error(skipped[0]?.reason||L('Chưa nở được trứng.','No eggs could hatch.'));
   return {results,skipped};
  });
 }
 // Cosmetic preferences stay on this device, not in the progression save.
 // Every display/start revalidates the real owned species and earned tier.
 const STYLE_KEY='pkmsvv.mastery.style.v1.',portraitDefaults=new WeakMap(),auraActors=new WeakSet();
 function masteryStyle(s,dex){
  const id=dexId(dex),m=summary(s,id),owned=!!(id&&s?.owned?.[id]);
  if(!owned)return {titleTier:0,title:L(...TITLES[0]),gold:false,glow:false,battleAura:false,tier:0};
  let raw=null;
  try{raw=JSON.parse(root.localStorage?.getItem(STYLE_KEY+id)||'null');}catch(_){}
  const titleTier=Number.isInteger(raw?.titleTier)&&raw.titleTier>=0&&raw.titleTier<=m.tier?raw.titleTier:m.tier;
  return {titleTier,title:L(...TITLES[titleTier]),gold:m.gold&&raw?.gold!==false,
   glow:m.aura&&raw?.glow!==false,battleAura:m.aura&&raw?.battleAura===true,tier:m.tier};
 }
 function setMasteryStyle(s,dex,change){
  const id=dexId(dex),now=masteryStyle(s,id);
  if(!id||!s?.owned?.[id]||s!==save()||G.DB?.guest||!menuOnly()||!isObj(change))throw Error(L('Chỉ đổi trang trí ngoài trận.','Customize outside a run.'));
  const next={titleTier:now.titleTier,gold:now.gold,glow:now.glow,battleAura:now.battleAura,...change};
  if(!Number.isInteger(next.titleTier)||next.titleTier<0||next.titleTier>now.tier||
     ['gold','glow','battleAura'].some(k=>typeof next[k]!=='boolean')||
     (next.gold&&now.tier<4)||((next.glow||next.battleAura)&&now.tier<5))throw Error(L('Chưa mở khóa mốc Tinh thông này.','This mastery milestone is locked.'));
  if(!root.localStorage?.setItem)throw Error(L('Không lưu được tùy chọn trên thiết bị này.','Device preferences unavailable.'));
  const value={titleTier:next.titleTier,gold:next.gold,glow:next.glow,battleAura:next.battleAura};
  root.localStorage.setItem(STYLE_KEY+id,JSON.stringify(value));
  return masteryStyle(s,id);
 }
 function drawMasteryAura(ctx,p){
  if(!ctx||!p||p.dead||p.remote||p.lanBot||p!==G.Game?.player||competitive()||
     !['playing','held','choice','levelup','paused','pause'].includes(G.Game?.state)||
     !Number.isFinite(p.x)||!Number.isFinite(p.y)||!Number.isFinite(p.r)||p.r<=0)return false;
  const r=Math.min(52,Math.max(8,p.r))*1.75;
  ctx.save();
  try{
   // A quiet broken gold ring, distinct from solid combat buff indicators.
   ctx.globalAlpha=.7;ctx.strokeStyle='#e9bf54';ctx.lineWidth=1.5;
   ctx.setLineDash([3,5]);ctx.beginPath();ctx.ellipse(p.x,p.y,r,r*.42,0,0,Math.PI*2);ctx.stroke();
   ctx.setLineDash([]);ctx.fillStyle='#ffe4a0';
   for(const side of [-1,1]){
    const x=p.x+side*r,y=p.y;
    ctx.beginPath();ctx.moveTo(x,y-3);ctx.lineTo(x+3,y);ctx.lineTo(x,y+3);ctx.lineTo(x-3,y);ctx.closePath();ctx.fill();
   }
  }finally{ctx.restore();}
  return true;
 }
 function attachMasteryAura(s,p,dex){
  if(!masteryStyle(s,dex).battleAura||typeof p.draw!=='function'||auraActors.has(p))return false;
  const original=p.draw;auraActors.add(p);
  p.draw=function(ctx,...args){
   // Evolution changes the species; do not inherit another species' cosmetic.
   if(this===p&&s===save()&&Number(p.dex)===dex&&s.owned?.[dex]&&!G.DB?.guest&&summary(s,dex).aura)drawMasteryAura(ctx,p);
   return original.call(this,ctx,...args);
  };return true;
 }
 function applyMasteryPortrait(portrait,dex){
  if(!portrait)return;
  const m=masteryStyle(save(),dex);
  if(!portraitDefaults.has(portrait))portraitDefaults.set(portrait,{borderColor:portrait.style.borderColor,filter:portrait.style.filter});
  const base=portraitDefaults.get(portrait);
  portrait.dataset.masteryTier=String(m.tier);
  portrait.style.borderColor=m.gold?'#e9bf54':base.borderColor;
  portrait.style.filter=m.glow?'drop-shadow(0 6px 4px #07151ea8) drop-shadow(0 0 8px #e9bf54)':base.filter;
  const title=portrait.closest?.('#pkmbx-profile')?.querySelector('#pkmbx-mastery-title');
  if(title){title.hidden=m.titleTier===0;title.textContent=' · ✦ '+m.title;}
 }
 function renderMastery(host,dex){
  if(!host||!save()?.owned?.[dex])return;
  const m=summary(save(),dex),el=document.createElement('section');el.className='pkmsvv-mastery-qa';el.dataset.masteryTier=String(m.tier);
  el.style.cssText='margin:9px 0;padding:12px;border:1px solid #a89661;border-radius:9px;background:#1e3445;color:#f8e8ac;overflow-wrap:anywhere';
  let style=masteryStyle(save(),dex);
  const h=document.createElement('h3');h.textContent=L('Tinh thông','Mastery')+' · '+style.title;h.style.cssText='margin:0 0 6px;color:#ffe28b';
  const p=document.createElement('p');p.textContent=m.next===null?m.points+' · MAX':m.points+' / '+m.next;
  const bar=document.createElement('progress');bar.max=m.next??Math.max(1,m.points);bar.value=m.points;bar.style.cssText='width:100%;accent-color:#e9bf54';bar.setAttribute('aria-label',L('Điểm tinh thông','Mastery points'));
  const note=document.createElement('p');note.textContent=L('Tích lũy khi chơi Khám phá hoặc Sống Sót Co-op có kết quả xác nhận. Thường và Shiny dùng chung tiến độ. Không cộng chỉ số.','Earned in Explore or confirmed Survival Co-op. Normal and Shiny share progress. No stat bonus.');
  const rewards=document.createElement('div');rewards.style.cssText='display:grid;gap:5px;margin-top:12px';
  const heading=document.createElement('strong');heading.textContent=L('Mốc tinh thông','Mastery milestones');rewards.append(heading);
  for(let tier=1;tier<LEVELS.length;tier++){
   const row=document.createElement('div');row.dataset.masteryReward=String(tier);row.dataset.unlocked=String(m.tier>=tier);
   row.style.cssText='display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px;border-top:1px solid #647c8b;color:'+(m.tier>=tier?'#ffe28b':'#d9e4ed');
   const label=document.createElement('span');label.textContent=(m.tier>=tier?'✓ ':'○ ')+L(...TITLES[tier])+(tier===4?' · '+L('Khung vàng','Gold frame'):tier===5?' · '+L('Hào quang chân dung và trong trận','Portrait and battle aura'):'');
   const value=document.createElement('strong');value.textContent=String(LEVELS[tier]);row.append(label,value);rewards.append(row);
  }
  const controls=document.createElement('fieldset');
  controls.style.cssText='display:grid;gap:10px;margin-top:14px;padding:10px;border:1px solid #647c8b;border-radius:8px;min-width:0';
  const legend=document.createElement('legend');legend.textContent=L('Trang trí Pokémon','Pokémon cosmetics');controls.append(legend);
  const titleLabel=document.createElement('label');titleLabel.textContent=L('Danh hiệu đang dùng','Equipped title');
  titleLabel.style.cssText='display:grid;gap:5px';
  const select=document.createElement('select');select.className='field';select.dataset.masteryStyle='titleTier';
  for(let tier=0;tier<LEVELS.length;tier++){
   const option=document.createElement('option');option.value=String(tier);
   option.textContent=L(...TITLES[tier])+(tier>m.tier?' · 🔒 '+LEVELS[tier]:'');
   option.disabled=tier>m.tier;select.append(option);
  }
  select.value=String(style.titleTier);select.disabled=!!G.DB?.guest;titleLabel.append(select);controls.append(titleLabel);
  const toggles=[];
  function change(key,value){
   try{style=setMasteryStyle(save(),dex,{[key]:value});}
   catch(e){G.UI?.toast?.(e.message,3000);}
   select.value=String(style.titleTier);h.textContent=L('Tinh thông','Mastery')+' · '+style.title;
   for(const [k,input] of toggles)input.checked=style[k];
   applyMasteryPortrait(host.closest?.('#pkmbx-profile')?.querySelector('#pkmbx-hero'),dex);
  }
  select.onchange=()=>change('titleTier',Number(select.value));
  for(const [key,tier,vi,en] of [['gold',4,'Khung vàng','Gold frame'],['glow',5,'Hào quang chân dung','Portrait glow'],['battleAura',5,'Hào quang trong Khám phá','Aura in Explore']]){
   const row=document.createElement('label');row.style.cssText='display:flex;align-items:center;gap:8px;min-height:30px';
   const input=document.createElement('input');input.type='checkbox';input.dataset.masteryStyle=key;input.checked=style[key];
   input.disabled=m.tier<tier||!!G.DB?.guest;input.onchange=()=>change(key,input.checked);
   const label=document.createElement('span');label.textContent=L(vi,en)+(m.tier<tier?' · 🔒 '+LEVELS[tier]:'');
   row.append(input,label);controls.append(row);toggles.push([key,input]);
  }
  const localNote=document.createElement('small');localNote.textContent=L('Tùy chọn lưu trên thiết bị này. Hào quang không ảnh hưởng chiến đấu; chỉ hiện ở Khám phá solo.','Preferences stay on this device. Aura is visual only, visible in solo Explore.');controls.append(localNote);
  el.append(h,p,bar,note,rewards,controls);host.append(el);
 }
 // Independent, offline assets. Reading the level never writes the save.
 function incubatorArt(level,compact=false){
  if(!Number.isInteger(level)||level<1||level>INCUBATOR_LEVELS.length)throw Error('Invalid incubator art level');
  const img=document.createElement('img');img.src='assets/eggs/incubator-level-'+level+'.svg?v='+(level>=4?3:2);
  img.alt=L('Máy ấp trứng cấp ','Incubator level ')+level;img.width=128;img.height=88;
  img.dataset.incubatorArtLevel=String(level);
  img.className='pkmsvv-incubator-sprite'+(compact?' compact':'');
  img.style.cssText=compact?'width:92px;height:auto;max-width:100%;image-rendering:pixelated;object-fit:contain;':'width:clamp(116px,25vw,224px);height:auto;max-width:100%;image-rendering:pixelated;object-fit:contain;';
  return img;
 }
 // Presentation only; the reward has already been committed by hatch/hatchAll.
 let hatchReveal=null;
 function hatchPortrait(r,size=96){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  canvas.style.cssText='width:'+size+'px;height:'+size+'px;max-width:100%;image-rendering:pixelated';
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label',G.DEX_BY?.[r.dex]?.name||('#'+r.dex));canvas.dataset.hatchPortrait=String(r.dex);
  try{
   const sh=G.Sprites?.sheet?.(r.dex,'Idle',r.shiny),m=G.Sprites?.animMeta?.(r.dex,'Idle',r.shiny);
   const draw=()=>{
    if(!sh?.img?.naturalWidth||!m?.w||!m?.h)return;
    const ctx=canvas.getContext('2d'),k=Math.min((size-8)/m.w,(size-8)/m.h),w=Math.max(1,Math.floor(m.w*k)),h=Math.max(1,Math.floor(m.h*k));
    ctx.clearRect(0,0,size,size);ctx.imageSmoothingEnabled=false;ctx.drawImage(sh.img,0,0,m.w,m.h,Math.floor((size-w)/2),Math.floor((size-h)/2),w,h);canvas.dataset.hatchSpriteReady='true';
   };
   if(sh?.img?.complete)draw();else sh?.img?.addEventListener('load',draw,{once:true});
  }catch(_){}
  return canvas;
 }
 const hatchName=r=>(r.shiny?'✨ Shiny ':'')+(G.DEX_BY?.[r.dex]?.name||('#'+r.dex));
 function hatchRarity(r){
  const labels=[['Thường','Common'],['Không phổ biến','Uncommon'],['Hiếm','Rare'],['Siêu hiếm','Super rare'],['Huyền thoại','Legendary']];
  return L(...labels[Math.max(0,Math.min(4,(Number(G.DEX_BY?.[r.dex]?.rarity)||1)-1))]);
 }
 function showHatchReveal(results,skipped=[],returnFocus=null){
  if(!Array.isArray(results)||!results.length||hatchReveal?.isConnected)return;
  const dialog=document.createElement('section');dialog.id='pkmsvv-egg-hatch-reveal';dialog.dataset.stage='egg';
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',L('Kết quả nở trứng','Egg hatch results'));dialog.setAttribute('translate','no');
  dialog.style.cssText='position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:12px;box-sizing:border-box;background:rgba(4,13,25,.91);color:#fff3d4';
  const css=document.createElement('style');css.textContent=`
   #pkmsvv-egg-hatch-reveal .pkmsvv-hatch-card{width:min(520px,100%);max-height:calc(100dvh - 24px);overflow:auto;box-sizing:border-box;padding:clamp(12px,3vw,24px);border:2px solid #d9c17b;border-radius:20px;background:radial-gradient(ellipse at 50% 36%,#365570,#142739 70%);text-align:center;box-shadow:0 16px 60px #0009;display:grid;gap:10px}
   #pkmsvv-egg-hatch-reveal h2{margin:0;font-size:clamp(19px,4vw,27px);color:#ffe5aa}
   #pkmsvv-egg-hatch-reveal .pkmsvv-hatch-stage{min-height:clamp(115px,30vh,210px);display:grid;place-items:center;align-content:center;gap:5px;position:relative}
   #pkmsvv-egg-hatch-reveal .pkmsvv-hatch-egg{width:clamp(75px,22vw,136px);height:clamp(85px,24vw,148px);object-fit:contain;image-rendering:pixelated;animation:pkmsvvEggRock .72s ease-in-out infinite}
   #pkmsvv-egg-hatch-reveal[data-stage=crack] .pkmsvv-hatch-egg{animation:pkmsvvEggGlow .65s ease-in-out 1 both;filter:drop-shadow(0 0 18px #f9e3a5)}
   #pkmsvv-egg-hatch-reveal[data-stage=reveal] .pkmsvv-hatch-stage{animation:pkmsvvEggAppear .35s ease-out both}
   #pkmsvv-egg-hatch-reveal[data-rare=true] .pkmsvv-hatch-stage{background:radial-gradient(ellipse,#c6a75044,transparent 70%);border-radius:16px}
   #pkmsvv-egg-hatch-reveal[data-shiny=true] .pkmsvv-hatch-stage{background:radial-gradient(ellipse,#aa9fff66,#f2cf5944,transparent 72%)}
   #pkmsvv-egg-hatch-reveal .pkmsvv-hatch-results{display:grid;grid-template-columns:repeat(auto-fit,minmax(108px,1fr));gap:8px;max-height:min(44dvh,350px);overflow:auto;padding:3px}
   #pkmsvv-egg-hatch-reveal .pkmsvv-hatch-result{display:grid;place-items:center;align-content:start;gap:4px;padding:8px 4px;border:1px solid #91a7bb;border-radius:10px;background:#091d30aa;overflow-wrap:anywhere}
   #pkmsvv-egg-hatch-reveal .pkmsvv-hatch-result[data-rare=true]{border-color:#e6c779}
   #pkmsvv-egg-hatch-reveal .pkmsvv-hatch-result[data-shiny=true]{border-color:#dbadff;background:#33264c}
   #pkmsvv-egg-hatch-reveal .pkmsvv-hatch-result small{color:#eed6a2}
   #pkmsvv-egg-hatch-reveal .pkmsvv-hatch-action{min-height:44px;justify-self:center;min-width:min(210px,100%)}
   @keyframes pkmsvvEggRock{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}
   @keyframes pkmsvvEggGlow{0%{opacity:1;transform:scale(1)}45%{opacity:.75;transform:scale(1.08);filter:brightness(1.7) drop-shadow(0 0 20px #ffe8b8)}100%{opacity:1;transform:scale(1)}}
   @keyframes pkmsvvEggAppear{from{transform:scale(.88);opacity:.4}to{transform:scale(1);opacity:1}}
   @media(prefers-reduced-motion:reduce){#pkmsvv-egg-hatch-reveal *{animation:none!important}}
  `;
  const card=document.createElement('div');card.className='pkmsvv-hatch-card';
  const title=document.createElement('h2'),counter=document.createElement('p');counter.style.cssText='margin:0;color:#e5dbc9;font-size:14px';
  const stage=document.createElement('div');stage.className='pkmsvv-hatch-stage';stage.setAttribute('aria-live','polite');
  const action=document.createElement('button');action.type='button';action.className='btn gold pkmsvv-hatch-action';action.dataset.back='';action.dataset.hatchSkip='1';
  const hint=document.createElement('small');hint.style.color='#d7d9db';hint.textContent=L('Enter / Space · Esc · Tay cầm A / B','Enter / Space · Esc · Controller A / B');
  card.append(title,counter,stage,action,hint);dialog.append(css,card);document.body.append(dialog);hatchReveal=dialog;
  let timer=null,index=0,finished=false;
  const clear=()=>{if(timer!==null){clearTimeout(timer);timer=null;}};
  const later=(fn,ms)=>{clear();timer=setTimeout(()=>{timer=null;if(dialog.isConnected&&!finished)fn();},ms);};
  const focus=()=>{G.PKMSVVModalNavQA?.invalidate?.();action.focus({preventScroll:true});};
  const close=()=>{clear();dialog.remove();hatchReveal=null;G.PKMSVVModalNavQA?.invalidate?.();if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});};
  function summary(){
   if(finished)return;
   finished=true;clear();dialog.dataset.stage='summary';delete dialog.dataset.shiny;delete dialog.dataset.rare;
   title.textContent=L('Nở trứng thành công!','Eggs hatched!');
   counter.textContent=L('Đã nhận ','Received ')+results.length+' Pokémon'+(skipped.length?' · '+L('Chưa nở: ','Not hatched: ')+skipped.length:'');
   stage.className='pkmsvv-hatch-results';stage.replaceChildren();
   for(const r of results){
    const tile=document.createElement('div');tile.className='pkmsvv-hatch-result';tile.dataset.hatchResult=r.id;tile.dataset.shiny=String(r.shiny);tile.dataset.rare=String(Number(G.DEX_BY?.[r.dex]?.rarity)===5);
    const name=document.createElement('strong');name.textContent=hatchName(r);const rarity=document.createElement('small');rarity.textContent=hatchRarity(r);
    tile.append(hatchPortrait(r,68),name,rarity);stage.append(tile);
   }
   if(skipped.length){const note=document.createElement('p');note.style.cssText='grid-column:1/-1;margin:0;color:#ffe0aa;font-size:12px;text-align:left';note.textContent=L('Trứng chưa nở vẫn giữ nguyên: ','Unhatched eggs remain in storage: ')+skipped.map(x=>x.reason).join(' · ');stage.append(note);}
   delete action.dataset.hatchSkip;action.dataset.hatchDone='1';action.textContent=L('Xong','Done');action.onclick=close;focus();
  }
  function play(){
   if(index>=results.length){summary();return;}
   const r=results[index];dialog.dataset.stage='egg';delete dialog.dataset.shiny;delete dialog.dataset.rare;
   title.textContent=L('Trứng đang nở…','Hatching…');counter.textContent=(index+1)+' / '+results.length;
   stage.className='pkmsvv-hatch-stage';stage.replaceChildren();
   const egg=document.createElement('img');egg.className='pkmsvv-hatch-egg';egg.src='assets/eggs/egg_follow.svg';egg.alt=L('Trứng Pokémon','Pokémon egg');stage.append(egg);
   const portrait=hatchPortrait(r,132);
   later(()=>{dialog.dataset.stage='crack';egg.src='assets/eggs/egg_crack.svg';later(()=>{
    dialog.dataset.stage='reveal';dialog.dataset.shiny=String(r.shiny);dialog.dataset.rare=String(Number(G.DEX_BY?.[r.dex]?.rarity)===5);
    title.textContent=hatchName(r);const rarity=document.createElement('strong');rarity.textContent=hatchRarity(r);
    stage.replaceChildren(portrait,rarity);later(()=>{index++;play();},r.shiny||dialog.dataset.rare==='true'?1350:900);
   },620);},560);
  }
  action.textContent=L('Bỏ qua hiệu ứng','Skip animation');action.onclick=summary;focus();
  if(root.matchMedia?.('(prefers-reduced-motion: reduce)').matches)summary();else play();
 }
 function renderIncubator(frame,fromLab){
  if(!frame)return;
  frame.querySelector('[data-recruit-egg-panel]')?.remove();
  if(!fromLab)return;
  const panel=document.createElement('section');panel.dataset.recruitEggPanel='1';panel.setAttribute('translate','no');panel.lang=G.I18n?.lang==='en'?'en':'vi';panel.style.cssText='display:grid;gap:10px;padding:12px;margin:8px 0;border:1px solid #a89661;border-radius:9px;background:#213949;color:#fff2cf;overflow-wrap:anywhere';
  const hero=document.createElement('div');hero.className='pkmsvv-incubator-hero';panel.append(hero);
  const info=document.createElement('p');info.className='pkmsvv-incubator-help';info.textContent=L('Boss vùng, Rift, nhiệm vụ tuần, Giải cứu Berry, Tranh Trứng và mỗi 100 lượt Chiêu mộ cho trứng thu phục. Hạ Pokémon trong Khám phá, Arena AI/PvP, Raid có thưởng hoặc các trận Co-op có kết quả hợp lệ để ấp; các ô đang ấp cùng tiến độ. Nâng máy tại Xây dựng.','Earn recruitment eggs from region bosses, Rift, weekly missions, Berry Rescue, Egg Rush and every 100 successful Recruitment pulls. Defeat Pokémon in Explore, AI/PvP Arena, rewarded Raid or validated Co-op matches; selected slots progress in parallel. Upgrade in Build Mode.');const help=document.createElement('details');help.className='pkmsvv-incubator-help-details';const helpTitle=document.createElement('summary');helpTitle.textContent=L('Cách nhận và ấp trứng','How to earn and hatch eggs');help.append(helpTitle,info);panel.append(help);
  const odds=document.createElement('p');odds.dataset.eggOdds='1';odds.setAttribute('translate','no');odds.style.cssText='margin:0;color:#ffe1a2;font-size:.9em;line-height:1.4';odds.textContent=eggOddsLabel();panel.append(odds);
  const say=msg=>G.UI?.toast?.(msg,3000);
  try{
   const i=incubator(save()),entries=Object.entries(i.eggs),selected=activeIds(i),pending=prizeCount(i);
   const level=levelOf(i),activeCount=selected.filter(id=>i.eggs[id].kills<goalFor(i.eggs[id])).length;
   const copy=document.createElement('div');copy.className='pkmsvv-incubator-copy';
   const heading=document.createElement('strong');heading.textContent=L('Máy ấp trứng · Cấp ','Incubator · Level ')+level+'/5';
   const status=document.createElement('p');status.dataset.incubatorStatus='1';status.textContent=L('Cấp ','Level ')+level+' · '+L('Kho ','Storage ')+entries.length+'/'+capacity(i)+' · '+L('Đang ấp ','Incubating ')+activeCount+'/'+slots(i);
   const storage=document.createElement('progress');storage.max=capacity(i);storage.value=entries.length;storage.dataset.incubatorStorage='1';storage.setAttribute('aria-label',L('Dung lượng kho trứng','Egg storage'));
   const slotRow=document.createElement('div');slotRow.className='pkmsvv-incubator-slots';slotRow.dataset.incubatorSlotCount=String(slots(i));
   for(let n=0;n<slots(i);n++){
    const id=selected[n],e=id?i.eggs[id]:null,ready=e&&e.kills===goalFor(e);
    const slot=document.createElement('div');slot.className='pkmsvv-incubator-slot';slot.dataset.incubatorSlot=String(n+1);slot.dataset.occupied=String(!!e);
    const art=document.createElement('img');art.src='assets/eggs/'+(ready?'egg_crack.svg':'egg_follow.svg');art.alt='';art.width=22;art.height=25;art.style.imageRendering='pixelated';
    if(!e)art.style.filter='brightness(0)';slot.append(art);
    const label=document.createElement('small');label.textContent=e?(ready?L('Sẵn sàng','Ready'):e.kills+'/'+goalFor(e)):L('Trống','Empty');slot.append(label);slotRow.append(slot);
   }
   copy.append(heading,status,storage,slotRow);hero.append(incubatorArt(level),copy);
   if(G.PKMSVV_DECEMBER_EVENT_QA===true&&i.winter2026&&(i.winter2026.egg===null||G.PKMSVV_WINTER_RETIRED!==true)){
    const winter=document.createElement('button');winter.type='button';winter.className='btn small gold';winter.dataset.winterEggClaim='1';
    winter.textContent=i.winter2026.egg===null?L('🎄 Nhận trứng Baby Giáng sinh','🎄 Claim Christmas Baby egg'):L('✓ Đã nhận trứng Giáng sinh','✓ Christmas egg claimed');
    winter.disabled=i.winter2026.egg!==null||G.DB?.mode!=='local'||!!G.DB?.guest||!menuOnly()||entries.length>=capacity(i);
    winter.onclick=()=>{if(!winter.isConnected||winter.disabled)return;try{const r=claimWinterEgg();say(r?L('Đã nhận trứng Giáng sinh!','Christmas egg received!'):L('Chưa nhận được. Kiểm tra kho trứng và save.','Could not claim. Check egg storage and save.'));renderIncubator(frame,true);}catch(err){say(String(err.message||err));}};
    panel.append(winter);
   }
   if(pending){
    const reward=document.createElement('button');reward.type='button';reward.className='btn small';reward.dataset.recruitPrizes='1';
    reward.textContent=L('Nhận trứng thưởng đang chờ: ','Claim pending prize eggs: ')+pending;
    reward.disabled=!!G.DB?.guest||!menuOnly()||entries.length>=capacity(i);
    reward.onclick=()=>{if(!reward.isConnected)return;try{const r=claimPrizes();say(L('Đã nhận ','Received ')+r.awarded+' '+L('trứng','eggs'));renderIncubator(frame,true);}catch(err){say(String(err.message||err));}};
    panel.append(reward);
   }
   const readyCount=entries.filter(([,e])=>e.kills===goalFor(e)).length;
   if(readyCount>1){
    const all=document.createElement('button');all.type='button';all.className='btn gold';all.dataset.hatchAll='1';all.textContent=L('Nở tất cả (','Hatch all (')+readyCount+')';
    all.disabled=!!G.DB?.guest||!menuOnly();
    all.onclick=()=>{if(!all.isConnected||all.disabled||hatchReveal?.isConnected)return;all.disabled=true;try{
     const batch=hatchAll();renderIncubator(frame,true);showHatchReveal(batch.results,batch.skipped,frame.querySelector('[data-hatch-all], [data-recruit-egg]'));
    }catch(err){say(String(err.message||err));all.disabled=false;}};
    panel.append(all);
   }
   if(!entries.length){const p=document.createElement('p');p.className='pkmsvv-incubator-empty';p.textContent=L('Chưa có trứng thu phục.','No recruitment eggs yet.');panel.append(p);}
   for(const [id,e] of entries){
    const row=document.createElement('div');row.style.cssText='display:flex;align-items:center;gap:8px;flex-wrap:wrap;border-top:1px solid #647c8b;padding:8px 0';
    const info=document.createElement('div');info.style.cssText='flex:1 1 150px;min-width:0';
    const goal=goalFor(e),ready=e.kills===goal,tier=e.goal!==undefined?tierFor(e.dex):null,active=selected.includes(id);
    const art=document.createElement('img');art.src='assets/eggs/'+(ready?'egg_crack.svg':'egg_follow.svg');art.alt='';art.width=32;art.height=36;art.style.cssText='image-rendering:pixelated;object-fit:contain;padding:4px;border-radius:6px;border:1px solid '+(tier?.color||'#a89661');row.append(art);
    const label=document.createElement('strong');label.textContent=(tier?L('Trứng Baby ','Baby egg ')+L(...tier.name):L('Trứng bí ẩn','Mystery egg'))+' · '+e.kills+'/'+goal;
    if(tier)label.style.color=tier.color;
    const state=document.createElement('small');state.style.cssText='display:block;color:#f8e8ac';state.textContent=ready?L('Sẵn sàng nở','Ready to hatch'):active?L('Đang ấp','Incubating'):L('Chờ ấp','Waiting');
    const bar=document.createElement('progress');bar.max=goal;bar.value=e.kills;bar.dataset.recruitEggProgress=id;bar.style.cssText='width:100%;accent-color:#e9bf54';bar.setAttribute('aria-label',L('Tiến độ ấp trứng','Egg progress'));
    info.append(label,state,bar);row.append(info);
    const btn=document.createElement('button');btn.className='btn small';btn.type='button';btn.dataset.recruitEgg=id;
    btn.textContent=ready?L('Nở trứng','Hatch'):active?L('Tạm dừng','Pause'):L('Chọn ấp','Incubate');
    btn.disabled=!!G.DB?.guest||!menuOnly();
    btn.onclick=()=>{if(!btn.isConnected||btn.disabled||hatchReveal?.isConnected)return;btn.disabled=true;try{
     if(ready){const r=hatch(id);renderIncubator(frame,true);showHatchReveal([r],[],frame.querySelector('[data-hatch-all], [data-recruit-egg]'));}
     else{activateEgg(id);renderIncubator(frame,true);}
    }catch(err){say(String(err.message||err));btn.disabled=false;}};
    row.append(btn);panel.append(row);
   }
   const count=document.createElement('small');count.className='pkmsvv-incubator-footer';count.textContent=L('Đã nở: ','Hatched: ')+Object.keys(i.hatched).length;panel.append(count);
  }catch(err){const note=document.createElement('small');note.textContent=L('Dữ liệu máy ấp không hợp lệ; không ghi đè save.','Invalid incubator data; save preserved.');panel.append(note);}
  frame.append(panel);
 }
 function renderIncubatorUpgrade(frame,refresh){
  if(!frame)return;
  try{
   const s=save(),i=incubator(s),current=levelOf(i),next=INCUBATOR_LEVELS[current],wallet=s.pkmsvvCoopLab;
   const row=document.createElement('div');row.className='pkmsvv-build-item';row.dataset.incubatorUpgrade='1';
   const label=document.createElement('strong');label.textContent=L('Máy ấp trứng · Cấp ','Incubator · Level ')+current+'/5';
   const desc=document.createElement('small');desc.textContent=capacity(i)+' '+L('chỗ chứa','storage')+' · '+slots(i)+' '+L('ô ấp','active slots')+(next?' → '+next.capacity+' / '+next.slots:'');
   const btn=document.createElement('button');btn.type='button';btn.className='pkmsvv-pc-close';btn.dataset.incubatorLevel=String(current);
   btn.disabled=!next||!menuOnly()||!!G.DB?.guest||wallet?.machineUnlocked!==true||!Number.isSafeInteger(wallet.coopCoins)||wallet.coopCoins<next.cost;
   btn.textContent=next?(wallet?.machineUnlocked===true?L('Nâng · ','Upgrade · '):'🔒 ')+next.cost+' '+L('Xu Đồng Đội','Co-op Coins'):'MAX';
   if(next&&wallet?.machineUnlocked!==true){const why=G.PKMSVVWiki?.researchLabel?.('requirement')||L('Cần mở Xây dựng và đủ Xu Đồng Đội.','Unlock construction and earn enough Co-op Coins.');btn.dataset.researchBlocked='mission';btn.title=why;desc.textContent+=' · '+(G.PKMSVVWiki?.researchLabel?.('locked')||why);}
   else if(next&&(!Number.isSafeInteger(wallet?.coopCoins)||wallet.coopCoins<next.cost)){const why=G.PKMSVVWiki?.researchLabel?.('funds')||L('Cần mở Xây dựng và đủ Xu Đồng Đội.','Unlock construction and earn enough Co-op Coins.');btn.dataset.researchBlocked='coins';btn.title=why;desc.textContent+=' · '+why;}
   btn.onclick=()=>{if(!btn.isConnected||btn.disabled||s!==save())return;btn.disabled=true;try{upgradeIncubator(current,s);G.UI?.refreshCoins?.();G.UI?.toast?.(L('Đã nâng máy ấp!','Incubator upgraded!'),2200);}catch(err){G.UI?.toast?.(String(err.message||err),3000);}refresh?.();};
   const art=document.createElement('div');art.className='pkmsvv-incubator-upgrade-art';
   art.append(incubatorArt(current,true));
   if(next){const arrow=document.createElement('span');arrow.textContent='→';arrow.setAttribute('aria-hidden','true');art.append(arrow,incubatorArt(next.level,true));}
   row.setAttribute('translate','no');
   row.append(label,desc,btn,art);frame.append(row);
  }catch(err){console.warn('[Incubator upgrade] preserved',err);}
 }
 G.PKMSVVBigUpdateQA=Object.freeze({LEVELS,GOAL,CAP,EGG_ONLY,LEGEND_RATE,SHINY_RATE,eligibleDex,INCUBATOR_LEVELS,BABY_TIERS,goalFor,capacity,slots,activeIds,prizeCount,pickBaby,pickReward,gachaStatus,recordGachaEggs,renderGachaProgress,claimPrizes,upgradeIncubator,renderIncubatorUpgrade,isEggOnly,eggEvolutionParent,eggDiscovered,eggGachaPolicy,eggHint,markEggEvolution,commitBerryEgg,registerRift,markRiftWin,summary,incubator,begin,beginArenaEggProgress,recordArenaDefeat,finishArenaEggProgress,cancelArenaEggProgress,snapshotEggSlots,creditMatchEggProgress,beginPvpEggProgress,finishPvpEggProgress,cancelPvpEggProgress,beginCoop,observeCoopHost,coopFrameTag,observeCoopFrame,finalizeCoopHost,acceptCoopTerminal,claimMission,markBadge,markFinalClear,settle,winterStatus,claimWinterEgg,activateEgg,hatch,hatchAll,masteryStyle,setMasteryStyle,applyMasteryPortrait,renderMastery,renderIncubator});
})(typeof globalThis==='object'?globalThis:this);
