'use strict';
/* PKMSVV local save protection: NO external upload, no cache-based save storage.
 * Keeps extra snapshots of the existing ps.save.* payload. Never auto-overwrites
 * a valid primary save with a backup from a different origin or profile.
 */
(function(){
 // Cloudflare may preload the guardian before the shared Web/PC/Android bundle.
 // Never register duplicate timers or mutate two backup slots twice.
 if(window.PKMSVVSaveGuardian?.compare)return;
 const PROFILE='pkmsvv_offline',SAVE='ps.save.'+PROFILE;
 const HEAD='pkmsvv.safe.v1.'+PROFILE;
 const PRIMARY=HEAD+'.latest',PREVIOUS=HEAD+'.previous';
 // Keep v1 backup slots, so a v1 player can still recover after an upgrade.
 // v2 adds only bounded, metadata-only transaction history.
 const JOURNAL='pkmsvv.safe.v2.'+PROFILE+'.journal';
 const MAX_JOURNAL=40;
 const ARCHIVE='pkmsvv.preimport.'+PROFILE,OLDER_ARCHIVE='pkmsvv.preimport.previous.'+PROFILE;
 const now=()=>Date.now();
 const safeRead=k=>{try{return localStorage.getItem(k);}catch(_){return null;}};
 const safeWrite=(k,v)=>{try{localStorage.setItem(k,v);return true;}catch(_){return false;}};
 const good=text=>{
  if(typeof text!=='string'||text.length<30||text.length>8*1024*1024)return false;
  try{const s=JSON.parse(text);return !!s&&!Array.isArray(s)&&typeof s==='object'&&
   s.owned&&typeof s.owned==='object'&&s.stats&&typeof s.stats==='object'&&
   Number.isFinite(Number(s.coins));}catch(_){return false;}
 };
 // Only permanent achievements are monotonic. Quantities in bag, tms,
 // Berry bag and Arena Points legitimately decrease when players spend them.
 const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 const keys=v=>record(v)?Object.keys(v):[];
 const earned=v=>v===true||v===1||Number(v)>0||
   (record(v)&&v.unlocked===true);
 const retained=(oldMap,newMap,valid=earned)=>keys(oldMap).every(k=>
   !valid(oldMap[k])||valid(record(newMap)?newMap[k]:undefined));
 const taught=s=>record(s?.ptm)?s.ptm:{};
 const tmEdits=s=>s.pkmsvvTMEdits??[];
 function editDelta(a,b){
  const old=tmEdits(a),next=tmEdits(b),ids=new Set(),fields=['dex','move','instance','legacy','action','id'];
  if(!Array.isArray(old)||!Array.isArray(next)||next.length>4096||old.length>next.length)return null;
  for(const e of next){
   if(!record(e)||!Number.isInteger(e.dex)||e.dex<1||e.dex>1025||typeof e.move!=='string'||!/^[-_a-zA-Z0-9]{1,80}$/.test(e.move)||
      !['teach','erase'].includes(e.action)||typeof e.legacy!=='boolean'||
      !(e.instance===null&&e.legacy||typeof e.instance==='string'&&/^[-_a-zA-Z0-9]{1,128}$/.test(e.instance))||
      (e.legacy&&e.instance!==null&&e.instance!=='b1-'+e.dex+'-n'&&e.instance!=='b1-'+e.dex+'-s')||
      typeof e.id!=='string'||!/^[-_a-zA-Z0-9]{1,100}$/.test(e.id)||ids.has(e.id))return null;
   ids.add(e.id);
  }
  if(old.some((e,i)=>!record(e)||!fields.every(k=>e[k]===next[i][k])))return null;
  return next.slice(old.length);
 }
 function learnedRetained(a,b){
  const delta=editDelta(a,b);if(!delta)return false;
  const justified=(dex,move,instance=null)=>{
   const e=delta.filter(x=>x.dex===Number(dex)&&x.move===move&&(instance===null?x.legacy:x.instance===instance)).at(-1);
   return e?.action==='erase';
  };
  if(!keys(taught(a)).every(dex=>{
   const older=taught(a)[dex],newer=taught(b)[dex];
   return !Array.isArray(older)||older.every(id=>Array.isArray(newer)&&newer.includes(id)||justified(dex,id));
  }))return false;
  // Existing original copies cannot silently lose learned TMs; legitimate
  // Rank consumption of a duplicate is a separate operation.
  for(const x of Array.isArray(a.pkmsvvBox)?a.pkmsvvBox:[]){
   const next=Array.isArray(b.pkmsvvBox)?b.pkmsvvBox.find(v=>v.id===x.id):null;
   if(next&&Array.isArray(x.taughtMoves)&&!x.taughtMoves.every(id=>Array.isArray(next.taughtMoves)&&next.taughtMoves.includes(id)||justified(x.dex,id,x.id)))return false;
  }
  return true;
 }
 const incubatorLoss=(a,b)=>{
  const old=a.pkmsvvIncubator,next=b.pkmsvvIncubator;
  if(!record(old))return false;
  if(!record(next)||Number(next.serial||0)<Number(old.serial||0)||Number(next.level??1)<Number(old.level??1))return true;
  for(const key of keys(old.prizes)){
   const p=old.prizes[key],n=next.prizes?.[key];
   if(!record(n)||n.count!==p.count||!Array.isArray(n.claimed)||!Array.isArray(p.claimed)||p.claimed.some((id,j)=>n.claimed[j]!==id))return true;
   if(n.claimed.length>n.count||new Set(n.claimed).size!==n.claimed.length)return true;
   for(const id of n.claimed){
    const e=next.eggs?.[id],dex=next.hatched?.[id];
    if(e){if(e.from!=='egg-rush-baby'||e.prize!==key)return true;}
    else if(!dex||!b.owned?.[dex])return true;
   }
  }
  if(old.winter2026||next.winter2026){
   const w=old.winter2026,n=next.winter2026;
   if(!record(n)||Object.keys(n).length!==2||typeof n.proof!=='string'||!/^[a-f0-9]{32}$/.test(n.proof)||
      (w&&(n.proof!==w.proof||(w.egg!==null&&n.egg!==w.egg))))return true;
   if(n.egg!==null){
    const e=next.eggs?.[n.egg],dex=next.hatched?.[n.egg],baby=[172,173,174,175,236,238,239,240,298,360,406,433,438,439,440,446,447,458,848];
    if(typeof n.egg!=='string'||!/^egg-[1-9][0-9]*$/.test(n.egg))return true;
    if(e){if(e.from!=='winter-baby'||!baby.includes(Number(e.dex)))return true;}
    else if(!baby.includes(Number(dex))||!b.owned?.[dex])return true;
   }
  }
  if(old.gacha||next.gacha){
   const p=old.gacha||{pulls:0,claimed:[]},n=next.gacha;
   if(!record(n)||!Number.isSafeInteger(n.pulls)||n.pulls<p.pulls||!Array.isArray(n.claimed)||!Array.isArray(p.claimed)||
      n.claimed.length>Math.floor(n.pulls/100)||new Set(n.claimed).size!==n.claimed.length||p.claimed.some((id,j)=>n.claimed[j]!==id))return true;
   for(const [j,id] of n.claimed.entries()){
    const e=next.eggs?.[id],dex=next.hatched?.[id];
    if(e){if(e.from!=='gacha-baby'||e.gachaMilestone!==(j+1)*100||e.prize!==undefined)return true;}
    else if(!dex||!b.owned?.[dex])return true;
   }
  }
  for(const id of keys(old.hatched))if(Number(next.hatched?.[id])!==Number(old.hatched[id]))return true;
  for(const id of keys(old.eggs)){
   const prev=old.eggs[id],current=next.eggs?.[id];
   if(current){if(Number(current.dex)!==Number(prev.dex)||Number(current.kills||0)<Number(prev.kills||0)||
    current.from!==prev.from||current.region!==prev.region||!!current.shiny!==!!prev.shiny||(current.goal??500)!==(prev.goal??500)||current.prize!==prev.prize||current.gachaMilestone!==prev.gachaMilestone)return true;}
   else if(Number(next.hatched?.[id])!==Number(prev.dex)||!b.owned?.[prev.dex]||(prev.shiny===true&&!b.shiny?.[prev.dex]))return true;
  }
  return false;
 };
 const score=text=>{
  try{
   const s=JSON.parse(text),berry=s.pkmsvvBerry||{},arena=s.arenas?.pkmChampion||{};
   return {owned:keys(s.owned).length,shiny:keys(s.shiny).length,
    runs:Number(s.stats?.runs)||0,best:Number(s.stats?.bestTime)||0,
    mega:keys(s.megaStones).filter(k=>earned(s.megaStones[k])).length,
    megaForms:keys(s.megaForms).filter(k=>earned(s.megaForms[k])).length,
    berryUsed:keys(berry.used).filter(k=>earned(berry.used[k])).length,
    berryWins:Number(berry.rescueWins)||0,
    items:keys(s.itemsFound).length,learnedTms:keys(taught(s))
     .reduce((n,k)=>n+(Array.isArray(taught(s)[k])?taught(s)[k].length:0),0),
    championSeals:keys(arena.seals).filter(k=>earned(arena.seals[k])).length};
  }catch(_){return null;}
 };
 // Regional receipt history and per-form Mastery are permanent.
 // Validate the bounded existing schema independently of the game runtime:
 // Guardian may run before regional assets/modules are loaded. Do not guess
 // forms or modify current save/receipts, even when a stale write is detected.
 function regionalReceipts(raw){
  if(raw===undefined)return new Map();
  if(!record(raw)||raw.schema!==1||Object.keys(raw).length!==2||!Array.isArray(raw.entries)||raw.entries.length>2048)return null;
  const result=new Map();
  for(const e of raw.entries){
   if(!record(e)||Object.keys(e).length!==4||typeof e.receipt!=='string'||!/^regional:[A-Za-z0-9_-]{1,64}:[1-9][0-9]{0,8}$/.test(e.receipt)||
     !Number.isSafeInteger(e.baseDex)||e.baseDex<1||!Number.isSafeInteger(e.formId)||e.formId<1||
     typeof e.shiny!=='boolean'||result.has(e.receipt))return null;
   result.set(e.receipt,e.baseDex+':'+e.formId+':'+(e.shiny?'s':'n'));
  }
  return result;
 }
 function regionalMastery(raw){
  if(raw===undefined)return {};
  if(!record(raw)||keys(raw).length>2048)return null;
  for(const [k,v] of Object.entries(raw))
   if(!/^[1-9][0-9]*$/.test(k)||!Number.isSafeInteger(v)||v<0||v>1000000)return null;
  return raw;
 }
 function regionalProgressRows(raw,kind){
  if(raw===undefined)return {};
  if(!record(raw)||raw.schema!==1||Object.keys(raw).length!==2||!record(raw.forms)||keys(raw.forms).length>2048)return null;
  for(const [id,row] of Object.entries(raw.forms)){
   if(!/^[1-9][0-9]*$/.test(id)||!record(row))return null;
   if(kind==='rank'){
    if(keys(row).some(k=>!['rank','used','branch','base'].includes(k))||!Number.isInteger(row.rank)||row.rank<0||row.rank>5||!Array.isArray(row.used)||row.used.length!==row.rank*(row.rank+1)/2||new Set(row.used).size!==row.used.length||row.used.some(x=>typeof x!=='string'||!/^regional:[A-Za-z0-9_-]{1,64}:[1-9][0-9]{0,8}$/.test(x))||row.branch!==undefined&&row.branch!==null&&typeof row.branch!=='string')return null;
   }else{
    if(keys(row).length!==3||!record(row.levels)||keys(row.levels).length>20||Object.values(row.levels).some(n=>!Number.isSafeInteger(n)||n<0||n>100)||row.start!==null&&typeof row.start!=='string'||!Array.isArray(row.banned)||row.banned.length>3||row.banned.some(x=>typeof x!=='string')||new Set(row.banned).size!==row.banned.length)return null;
   }
  }
  return raw.forms;
 }
 function regionalProgressLoss(a,b){
  for(const [field,kind] of [['pkmsvvRegionalRanksQA','rank'],['pkmsvvRegionalUpgradesQA','upgrades']]){
   const old=regionalProgressRows(a[field],kind),next=regionalProgressRows(b[field],kind);if(!old||!next)return true;
   for(const [id,row] of Object.entries(old)){
    const n=next[id];if(!n)return true;
    if(kind==='rank'){
     if(n.rank<row.rank||row.base&&n.base!==row.base||row.used.some(k=>!n.used.includes(k))||row.branch&&n.branch!==row.branch)return true;
    }else if(Object.entries(row.levels).some(([key,value])=>(n.levels[key]||0)<value))return true;
   }
  }
  return false;
 }
 function regionalDelta(a,b){
  const before=regionalReceipts(a.pkmsvvRegionalOwnershipQA),after=regionalReceipts(b.pkmsvvRegionalOwnershipQA);
  const m0=regionalMastery(a.pkmsvvRegionalMasteryQA),m1=regionalMastery(b.pkmsvvRegionalMasteryQA);
  if(!before||!after||!m0||!m1)return {invalid:true,loss:true};
  const lost=[...before].filter(([id,identity])=>after.get(id)!==identity).map(([id])=>id);
  const gained=[...after].filter(([id])=>!before.has(id)).map(([id])=>id);
  const masteryLost=keys(m0).filter(k=>(m1[k]??0)<m0[k]);
  return {invalid:false,loss:lost.length>0||masteryLost.length>0||regionalProgressLoss(a,b),before:before.size,after:after.size,lost,gained,masteryLost,m0,m1};
 }

 function giftReceipts(raw){
  if(raw===undefined)return {};
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length>2048)return null;
  const hashes=new Set(),nonces=new Set();
  for(const [k,v] of Object.entries(raw)){
   if(!/^[a-z][a-z0-9_-]{0,47}$/.test(k)||['constructor','prototype','__proto__'].includes(k)||typeof v!=='string'||!(/^[a-f0-9]{64}:[a-f0-9]{32}$/).test(v))return null;
   const [h,n]=v.split(':');if(hashes.has(h)||nonces.has(n))return null;hashes.add(h);nonces.add(n);
  }
  return raw;
 }
 function megaCompensationRows(s){
  const r=s?.pkmsvvMegaCompensationV1;
  if(r===undefined)return undefined;
  if(!r||typeof r!=='object'||Array.isArray(r)||r.schema!==1||!r.paid||typeof r.paid!=='object'||Array.isArray(r.paid)||Object.keys(r.paid).length>92||
   Object.entries(r.paid).some(([k,v])=>!/^[a-z0-9]{1,48}$/.test(k)||v!==200))return null;
  return r.paid;
 }
 // The migration is a fixed once-only receipt. Do not merge it with a
 // pre-compensation wallet or a divergent receipt from a stale branch.
 function megaCompensationRetains(newer,older){
  const a=megaCompensationRows(newer),b=megaCompensationRows(older);
  if(a===null||b===null)return false;
  if(b===undefined)return true;
  return a!==undefined&&Object.keys(a).length===Object.keys(b).length&&Object.entries(b).every(([k,v])=>a[k]===v);
 }
 function giftDelta(a,b){
  const old=giftReceipts(a?.pkmsvvGiftClaimsV1),next=giftReceipts(b?.pkmsvvGiftClaimsV1);
  const profile=s=>s?.pkmsvvGiftProfileV1===undefined||typeof s.pkmsvvGiftProfileV1==='string'&&/^[a-f0-9]{32}$/.test(s.pkmsvvGiftProfileV1);
  if(!old||!next||!profile(a)||!profile(b))return {loss:true,before:1,after:0,lost:[],gained:[]};
  const lost=Object.keys(old).filter(k=>next[k]!==old[k]),gained=Object.keys(next).filter(k=>!Object.hasOwn(old,k));
  if(a?.pkmsvvGiftProfileV1!==undefined&&a.pkmsvvGiftProfileV1!==b?.pkmsvvGiftProfileV1)lost.push('profile-id');
  return {loss:lost.length>0,before:Object.keys(old).length,after:Object.keys(next).length,lost,gained};
 }
 function winterReceipts(raw){
  if(raw===undefined)return {};
  if(!record(raw))return null;
  const seen=new Set();
  for(const [k,v] of Object.entries(raw)){
   if(!/^(?:[1-9]|1[0-9]|2[0-4])$/.test(k)||typeof v!=='string'||!/^[a-f0-9]{32}$/.test(v)||seen.has(v))return null;
   seen.add(v);
  }
  return raw;
 }
 function winterDelta(a,b){
  const old=winterReceipts(a.pkmsvvWinterCalendar2026),next=winterReceipts(b.pkmsvvWinterCalendar2026);
  if(!old||!next)return {invalid:true,loss:true,before:1,after:0,lost:[],gained:[]};
  const lost=Object.keys(old).filter(k=>next[k]!==old[k]),gained=Object.keys(next).filter(k=>!Object.hasOwn(old,k));
  return {invalid:false,loss:lost.length>0,before:keys(old).length,after:keys(next).length,lost,gained};
 }
 function raidLedger(s){
  const legacy=s?.pkmsvvLegendaryRaidV1===undefined?{}:s.pkmsvvLegendaryRaidV1;
  const expansion=s?.pkmsvvLegendaryRaidExpansionV1===undefined?{}:s.pkmsvvLegendaryRaidExpansionV1;
  const validObject=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  if(!validObject(legacy)||!validObject(expansion))return null;
  if(Object.keys(legacy).some(d=>!['150','384'].includes(d))||
     Object.keys(expansion).some(d=>!['144','145','146','249','250','382','383','483','484','487','643','644','646','716','717','718','791','792','800','888','889','890','1024','1007','1008'].includes(d)))return null;
  const raw={...legacy,...expansion};
  if(Object.keys(raw).length&&s.pkmsvvChapter10Done!==true)return null;
  const ids=new Set(),valid=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
  for(const [d,row] of Object.entries(raw)){
   if(!row||typeof row!=='object'||Array.isArray(row)||(Object.keys(row).length!==2&&!(Object.keys(row).length===3&&row.unlockOnly===true&&valid(row.normal)))||
      (Object.hasOwn(row,'unlockOnly')&&(row.unlockOnly!==true||!valid(row.normal)))||
      !(row.normal===null||valid(row.normal))||!Array.isArray(row.hunts)||row.hunts.length>15||
      (row.normal&&ids.has(row.normal))||((row.normal&&!row.unlockOnly||row.hunts.length&&!row.normal)&&!s.owned?.[d]))return null;
   if(row.normal)ids.add(row.normal);
   for(let i=0;i<row.hunts.length;i++){
    const h=row.hunts[i];
    if(!h||typeof h!=='object'||Array.isArray(h)||Object.keys(h).length!==2||!valid(h.id)||ids.has(h.id)||
       typeof h.won!=='boolean'||(h.won&&(i!==row.hunts.length-1||!s.owned?.[d]||!s.shiny?.[d]))||(i===14&&!h.won))return null;
    ids.add(h.id);
   }
  }
  return raw;
 }
 function raidRetains(a,b){
  if(!a||!b)return false;
  for(const [d,old] of Object.entries(b)){
   const row=a[d];
   if(!row||(old.normal!==null&&(row.normal!==old.normal||!!row.unlockOnly!==!!old.unlockOnly))||row.hunts.length<old.hunts.length||
      old.hunts.some((h,i)=>row.hunts[i].id!==h.id||row.hunts[i].won!==h.won))return false;
  }
  return true;
 }

 function coinRows(s){
  const raw=s?.pkmsvvRaidCoinReceipts;
  if(raw===undefined)return {};
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length>4096||
     Object.entries(raw).some(([k,v])=>!(/^[a-f0-9]{32}$/).test(k)||![200,300].includes(v)))return null;
  return raw;
 }
 function coinRetains(newer,older){
  const a=coinRows(newer),b=coinRows(older);
  return !!a&&!!b&&Object.entries(b).every(([k,v])=>a[k]===v);
 }
 function raidDelta(a,b){
  const x=raidLedger(a),y=raidLedger(b);
  const count=o=>Object.values(o||{}).reduce((n,r)=>n+(r.normal?1:0)+r.hunts.length,0);
  return {before:count(x),after:count(y),loss:!raidRetains(y,x)||!coinRetains(b,a)};
 }
 const regress=(oldText,next)=>{
  const a=score(oldText),b=score(next);
  if(!a||!b)return true;
  for(const key of ['owned','shiny','runs','best','mega','megaForms','berryUsed',
   'berryWins','items','championSeals'])
   if(b[key]<a[key])return true;
  const older=JSON.parse(oldText),newer=JSON.parse(next);
  if(raidDelta(older,newer).loss)return true;
  // A swapped collection entry with the same count is still lost progress.
  for(const path of ['owned','shiny','itemsFound','evoMoves','ach','legends'])
   if(!keys(older[path]).every(k=>Object.hasOwn(newer[path]||{},k)))return true;
  for(const path of ['megaStones','megaForms','megaStoryCleared','pkmsvvPowerItems','pkmsvvEggEvolutions','pkmsvvDefeatedDex','pkmsvvExploreFinals'])
   if(!retained(older[path],newer[path]))return true;
  for(const path of ['seals','trophies'])
   if(!retained(older.arenas?.pkmChampion?.[path],
                newer.arenas?.pkmChampion?.[path]))return true;
  if(!retained(older.pkmsvvBerry?.used,newer.pkmsvvBerry?.used))return true;
  // Purchased cosmetics are permanent; equipped choices and currency are not.
  if(!retained(older.pkmsvvCoopLab?.stationSkins?.owned,newer.pkmsvvCoopLab?.stationSkins?.owned))return true;
  for(const id of keys(older.pkmsvvResearchRanks))if((Number(newer.pkmsvvResearchRanks?.[id])||0)<(Number(older.pkmsvvResearchRanks[id])||0))return true;
  if(!retained(older.arenaGacha?.championPaid,newer.arenaGacha?.championPaid))return true;
  if(!retained(older.arenaGacha?.trophyPaid,newer.arenaGacha?.trophyPaid))return true;
  if((Number(newer.arenaGacha?.pulls)||0)<(Number(older.arenaGacha?.pulls)||0))return true;
  if(older.pkmsvvBerryChapterDone===true&&newer.pkmsvvBerryChapterDone!==true)return true;
  for(const k of keys(older))if(/^pkmsvvChapter\d+(?:Done|Seen|Unlocked|Cleared|Completed)$/.test(k)&&
     older[k]===true&&newer[k]!==true)return true;
  for(const flag of ['pkmsvvRayquazaDefeated','pkmsvvChapter10Done','pkmsvvChapter10Seen'])
   if(older[flag]===true&&newer[flag]!==true)return true;
  for(const dex of keys(older.pkmsvvMastery))
   if((Number(newer.pkmsvvMastery?.[dex])||0)<(Number(older.pkmsvvMastery[dex])||0))return true;
  if(incubatorLoss(older,newer))return true;
  for(const dex of keys(older.pkmsvvSupportBond))
   if((Number(newer.pkmsvvSupportBond?.[dex])||0)<(Number(older.pkmsvvSupportBond[dex])||0))return true;
  if(!retained(older.pkmsvvSupportShiny,newer.pkmsvvSupportShiny))return true;
  const priorCoop=older.pkmsvvCoopProgress,currentCoop=newer.pkmsvvCoopProgress;
  for(const id of keys(priorCoop)){
   const prior=priorCoop[id],next=currentCoop?.[id];
   if(Number(next?.serial)>=Number(prior?.serial))continue;
   if(next||keys(currentCoop).length<128||!Object.values(currentCoop).every(v=>Number(v?.at)>=Number(prior?.at)))return true;
  }
  if(!learnedRetained(older,newer))return true;
  // A successful sale may shrink the Box and coins may subsequently be
  // spent; receipts must not disappear or coexist with a sold instance.
  const cashRows=s=>{
   const rows=s.pkmsvvRankCashSales;
   if(rows===undefined)return {};
   if(!record(rows)||Object.entries(rows).some(([id,d])=>!/^b2-[1-9][0-9]*$/.test(id)||!Number.isSafeInteger(Number(id.slice(3)))||!Number.isInteger(d)||d<1||d>1025))return null;
   if(Array.isArray(s.pkmsvvBox)&&s.pkmsvvBox.some(x=>Object.prototype.hasOwnProperty.call(rows,x.id)))return null;
   return rows;
  };
  const oldCash=cashRows(older),newCash=cashRows(newer);
  if(!oldCash||!newCash||Object.entries(oldCash).some(([id,d])=>newCash[id]!==d))return true;
  if(regionalDelta(older,newer).loss||winterDelta(older,newer).loss||giftDelta(older,newer).loss||!megaCompensationRetains(newer,older))return true;
  // Removing an entire inventory field is a schema/data-loss regression,
  // unlike ordinary consumption that can reduce individual item counts.
  for(const name of ['bag','tms'])
   if(keys(older[name]).length&& !record(newer[name]))return true;
  if(keys(older.pkmsvvBerry?.bag).length&&
     !record(newer.pkmsvvBerry?.bag))return true;
  return false;
 };

 // Comparisons distinguish permanent progression from expendable balances.
 // Never rank candidates by spendable item quantities. Do not store save payloads
 // inside the journal; only short summaries of completed snapshot transitions.
 const parse=text=>{try{return good(text)?JSON.parse(text):null;}catch(_){return null;}};
 const qty=v=>Number.isFinite(Number(v))?Number(v):0;
 const total=v=>keys(v).reduce((n,k)=>n+Math.max(0,qty(v[k])),0);
 const getAt=(o,path)=>path.reduce((x,k)=>x?.[k],o);
 const balancePaths=[
  ['PokéCoins',['coins']],['Vé x1',['tickets','t1']],
  ['Vé x10',['tickets','t10']],['Điểm Arena',['arenaGacha','points']],
  ['Berry trong túi',['pkmsvvBerry','bag']],['Đá Mega',['megaStones']],
  ['Xu Đồng Đội',['pkmsvvCoopLab','coopCoins']]
 ];
 function compare(aText,bText){
  const a=parse(aText),b=parse(bText);
  if(!a||!b)return {compatible:false,reason:'Invalid or incompatible save',permanent:[],balances:[],warnings:['Save is damaged or incomplete']};
  const permanent=[],intentionalTM=[];
  const note=(name,oldV,newV)=>{
   if(oldV===newV)return;
   permanent.push({name,before:oldV,after:newV,change:newV>oldV?'gain':'loss'});
  };
  const nameMaps=[
   ['Pokémon',['owned']],['Shiny',['shiny']],['Pokédex',['pkmsvvDefeatedDex']],['Hoàn thành vùng 30 phút',['pkmsvvExploreFinals']],['Mega đã mở',['megaForms']],
   ['Vật phẩm đã tìm',['itemsFound']],['TM đã học',['ptm']],
   ['Berry đã sử dụng',['pkmsvvBerry','used']],
   ['Skin máy nghiên cứu',['pkmsvvCoopLab','stationSkins','owned']],
   ['Ấn Chứng',['arenas','pkmChampion','seals']],
   ['Cúp vô địch',['arenas','pkmChampion','trophies']]
  ];
  for(const [name,path] of nameMaps){
   const before=getAt(a,path),after=getAt(b,path);
   const list=path[0]==='ptm'?v=>keys(v).flatMap(k=>Array.isArray(v[k])?v[k].map(id=>k+':'+id):[]):
    v=>keys(v).filter(k=>earned(v[k])||path[0]==='owned'||path[0]==='shiny'||path[0]==='itemsFound');
   const older=new Set(list(before)),newer=new Set(list(after));
   let lost=[...older].filter(k=>!newer.has(k));const gained=[...newer].filter(k=>!older.has(k));
   if(path[0]==='ptm'){
    const delta=editDelta(a,b)||[];
    const allowed=lost.filter(k=>delta.filter(e=>e.legacy&&e.dex+':'+e.move===k).at(-1)?.action==='erase');
    intentionalTM.push(...allowed);lost=lost.filter(k=>!allowed.includes(k));
   }
   if(lost.length||gained.length)permanent.push({name,before:older.size,after:newer.size,change:lost.length?'loss':'gain',lost:lost.slice(0,12),gained:gained.slice(0,12)});
  }
  const chapterFlags=[...new Set([...keys(a),...keys(b)].filter(k=>
   /^pkmsvvChapter\d+(?:Done|Seen|Unlocked|Cleared|Completed)$/.test(k)||
   k==='pkmsvvBerryChapterDone'||k==='pkmsvvRayquazaDefeated'))];
  const chapters={lost:chapterFlags.filter(k=>a[k]===true&&b[k]!==true),
   gained:chapterFlags.filter(k=>a[k]!==true&&b[k]===true)};
  for(const flag of chapters.lost)permanent.push({name:flag,before:1,after:0,change:'loss'});
  for(const flag of chapters.gained)permanent.push({name:flag,before:0,after:1,change:'gain'});
  for(const [name,path] of [['Số trận',['stats','runs']],['Kỷ lục',['stats','bestTime']],
   ['Số Berry cứu thành công',['pkmsvvBerry','rescueWins']],['Lượt Gacha',['arenaGacha','pulls']]])
   note(name,qty(getAt(a,path)),qty(getAt(b,path)));
  const balances=balancePaths.map(([name,path])=>{
   const before=getAt(a,path),after=getAt(b,path),asNumber=path[0]==='coins'||path[0]==='tickets'||path[0]==='arenaGacha'||(path[0]==='pkmsvvCoopLab'&&path[1]==='coopCoins');
   return {name,before:asNumber?qty(before):total(before),after:asNumber?qty(after):total(after)};
  }).filter(x=>x.before!==x.after).map(x=>({...x,delta:x.after-x.before}));
  for(const id of new Set([...keys(a.pkmsvvResearchRanks),...keys(b.pkmsvvResearchRanks)]))note('Nghiên cứu '+id,qty(a.pkmsvvResearchRanks?.[id]),qty(b.pkmsvvResearchRanks?.[id]));
  for(const id of new Set([...keys(a.pkmsvvMastery),...keys(b.pkmsvvMastery)]))
   note('Tinh thông #'+id,qty(a.pkmsvvMastery?.[id]),qty(b.pkmsvvMastery?.[id]));
  const regional=regionalDelta(a,b);
  if(regional.invalid)permanent.push({name:'Dữ liệu hình thái vùng không hợp lệ',before:1,after:0,change:'loss'});
  else{
   if(regional.lost.length||regional.gained.length)permanent.push({name:'Lịch sử thu phục hình thái vùng',before:regional.before,after:regional.after,change:regional.lost.length?'loss':'gain',lost:regional.lost.slice(0,12),gained:regional.gained.slice(0,12)});
   for(const id of new Set([...keys(regional.m0),...keys(regional.m1)]))note('Tinh thông hình thái #'+id,qty(regional.m0[id]),qty(regional.m1[id]));
  }
  const oldMega=megaCompensationRows(a),newMega=megaCompensationRows(b),megaLoss=!megaCompensationRetains(b,a);
  if(megaLoss||oldMega===undefined&&newMega!==undefined)permanent.push({name:'Bồi thường Mega',before:Object.keys(oldMega||{}).length,after:Object.keys(newMega||{}).length,change:megaLoss?'loss':'gain'});
  const gift=giftDelta(a,b);
  if(gift.loss||gift.gained.length)permanent.push({name:'Giftcode',before:gift.before,after:gift.after,change:gift.loss?'loss':'gain',lost:gift.lost,gained:gift.gained});
  const winter=winterDelta(a,b);
  if(winter.invalid||winter.loss||winter.gained.length)permanent.push({name:'Lịch quà Giáng sinh 2026',before:winter.before,after:winter.after,change:winter.loss?'loss':'gain',lost:winter.lost,gained:winter.gained});
  const raid=raidDelta(a,b);
  if(raid.loss||raid.before!==raid.after)permanent.push({name:'Lịch sử Raid và bảo hiểm Shiny',before:raid.before,after:raid.after,change:raid.loss?'loss':'gain'});
  if(incubatorLoss(a,b))permanent.push({name:'Tiến độ ấp trứng',before:1,after:0,change:'loss'});
  if(!retained(a.pkmsvvEggEvolutions,b.pkmsvvEggEvolutions))permanent.push({name:'Tiến hóa mở Chiêu mộ',before:1,after:0,change:'loss'});
  const risk=permanent.some(x=>x.change==='loss');
  const warnings=[];
  if(intentionalTM.length)warnings.push('Intentional Blank TM erase: '+intentionalTM.join(', '));
  if(risk)warnings.push('Permanent progress or chapter flags may be lost');
  if(balances.some(x=>x.delta<0))warnings.push('Spendable balance is lower; this can be a valid purchase');
  if(balances.some(x=>x.delta>0))warnings.push('Higher inventory is not proof this save is newer');
  return {compatible:true,permanent,chapters,balances,warnings,risk};
 }
 const fingerprint=text=>{
  // Lightweight change fingerprint, not a security signature.
  let n=2166136261;
  for(let i=0;i<text.length;i++)n=Math.imul(n^text.charCodeAt(i),16777619);
  return (n>>>0).toString(16).padStart(8,'0');
 };
 const readJournal=()=>{
  try{
   const data=JSON.parse(safeRead(JOURNAL)||'[]');
   return Array.isArray(data)?data.filter(x=>record(x)&&typeof x.id==='string').slice(-MAX_JOURNAL):[];
  }catch(_){return [];}
 };
 function addJournal(type,oldText,nextText,extra={}){
  if(!good(nextText))return false;
  const changes=good(oldText)?compare(oldText,nextText):null;
  const entry={id:now()+'-'+fingerprint(nextText),at:now(),type,
   before:good(oldText)?fingerprint(oldText):null,after:fingerprint(nextText),
   progress:score(nextText),permanent:changes?.permanent?.slice(0,20)||[],
   balances:changes?.balances||[],warnings:changes?.warnings||[],
   ...extra};
  // Oldest entries roll off; failure to persist journal NEVER mutates a save.
  return safeWrite(JOURNAL,JSON.stringify([...readJournal(),entry].slice(-MAX_JOURNAL)));
 }
 let pending=null;
 function beginTransaction(kind='save'){
  if(pending)return null;
  const token=now()+'-'+Math.random().toString(36).slice(2);
  pending={token,kind:String(kind).slice(0,48),startedAt:now()};
  return token;
 }
 function endTransaction(token,success=false){
  if(!pending||pending.token!==token)return false;
  const kind=pending.kind;pending=null;
  if(success)snapshot('transaction:'+kind);
  return true;
 }
 function previews(){
  const current=safeRead(SAVE);
  return [PRIMARY,PREVIOUS].map((key,i)=>{
   const value=safeRead(key);
   return {slot:i?'previous':'latest',available:good(value),
    comparison:good(value)&&good(current)?compare(current,value):null,
    fingerprint:good(value)?fingerprint(value):null};
  });
 }
 // A device-local storage key is not a portable save identity.
 const creation=s=>Number.isSafeInteger(s?.created)&&s.created>0?s.created:null;
 const giftID=s=>typeof s?.pkmsvvGiftProfileV1==='string'&&/^[a-f0-9]{32}$/.test(s.pkmsvvGiftProfileV1)?s.pkmsvvGiftProfileV1:null;
 function sameLineage(a,b){return !!((creation(a)!==null&&creation(a)===creation(b))||(giftID(a)!==null&&giftID(a)===giftID(b)));}
 function independentProfile(a,b){return creation(a)!==null&&creation(b)!==null&&creation(a)!==creation(b)&&!sameLineage(a,b);}
 function sameImportState(a,b){
  if(a===b)return good(a);
  if(!good(a)||!good(b))return false;
  const x=JSON.parse(a),y=JSON.parse(b);delete x.updated;delete y.updated;
  return JSON.stringify(x)===JSON.stringify(y);
 }
 function validImportReceipts(s){return record(s)&&!giftDelta(s,s).loss&&!!raidLedger(s)&&!!coinRows(s)&&megaCompensationRows(s)!==null&&!!winterReceipts(s.pkmsvvWinterCalendar2026);}
 function importReceiptsRetain(next,old){return validImportReceipts(next)&&!giftDelta(old,next).loss&&!raidDelta(old,next).loss&&megaCompensationRetains(next,old)&&!winterDelta(old,next).loss;}
 function replaceImportedProfile(next,expected,confirmed=false){
  if(!confirmed||pending)return {ok:false,reason:'confirmation'};
  const current=safeRead(SAVE);
  if(current!==expected)return {ok:false,reason:'changed'};
  if(safeRead('ps.session')!==JSON.stringify(PROFILE)||!good(current)||!good(next))return {ok:false,reason:'invalid'};
  const a=JSON.parse(current),b=JSON.parse(next);
  if(!independentProfile(a,b)||!validImportReceipts(b))return {ok:false,reason:'invalid'};
  // Protect receipts from a more recent archived copy of the incoming save.
  for(const key of [PRIMARY,PREVIOUS,ARCHIVE,OLDER_ARCHIVE]){
   const raw=safeRead(key);if(!good(raw))continue;
   const prior=JSON.parse(raw);
   if(sameLineage(prior,b)&&!importReceiptsRetain(b,prior))return {ok:false,reason:'stale-profile'};
  }
  const before=new Map([ARCHIVE,OLDER_ARCHIVE,PRIMARY,PREVIOUS,SAVE].map(k=>[k,safeRead(k)])),changed=[];
  const put=(k,v)=>{
   changed.push(k);
   if(v===null){localStorage.removeItem(k);if(safeRead(k)!==null)throw Error('remove failed');}
   else if(!safeWrite(k,v)||safeRead(k)!==v)throw Error('write failed');
  };
  try{
   if(before.get(ARCHIVE)!==null)put(OLDER_ARCHIVE,before.get(ARCHIVE));
   put(ARCHIVE,current);
   // Reset automatic recovery lineage. Preserve the outgoing active
   // profile in its explicit downloadable archive, not an auto fallback.
   put(PREVIOUS,null);
   put(PRIMARY,next);
   if(safeRead(SAVE)!==expected)throw Error('active save changed');
   put(SAVE,next);
  }catch(_){
   let ok=true;
   for(const k of changed.reverse()){
    try{const v=before.get(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);if(safeRead(k)!==v)ok=false;}catch(_){ok=false;}
   }
   return {ok:false,reason:ok?'storage':'rollback'};
  }
  last=next;lastSaved=now();window.PKMSVV_SAVE_GUARD_WARNING=false;
  try{addJournal('manual-profile-replacement',current,next);}catch(_){}
  return {ok:true};
 }
 function restoreSnapshot(slot,confirmed=false){
  if(!confirmed||pending)return {ok:false,reason:'explicit confirmation required'};
  const key=slot==='latest'?PRIMARY:slot==='previous'?PREVIOUS:null;
  if(!key)return {ok:false,reason:'invalid snapshot slot'};
  const next=safeRead(key),current=safeRead(SAVE);
  if(!good(next))return {ok:false,reason:'snapshot missing or invalid'};
  if(good(current)&&(giftDelta(JSON.parse(current),JSON.parse(next)).loss||!coinRetains(JSON.parse(next),JSON.parse(current))||!megaCompensationRetains(JSON.parse(next),JSON.parse(current))))return {ok:false,reason:'Giftcode, Mega compensation or profile receipt loss'};
  // Do not overwrite the only good save if backup of current cannot persist.
  const safety='pkmsvv.safe.v2.'+PROFILE+'.prerestore';
  if(good(current)&&!safeWrite(safety,current))return {ok:false,reason:'unable to preserve current save'};
  if(!safeWrite(SAVE,next))return {ok:false,reason:'restore write failed'};
  addJournal('manual-restore',current,next,{slot});
  return {ok:true,comparison:good(current)?compare(current,next):null};
 }
 const backupEnvelope=(save)=>JSON.stringify({source:'pkmsvv-local',createdAt:now(),profile:PROFILE,save});
 function startRecovery(){
  const current=safeRead(SAVE);
  if(!good(current)){
   const main=safeRead(PRIMARY),fallback=safeRead(PREVIOUS);
   const candidate=good(main)?main:fallback;
   if(good(candidate)){
    if(safeWrite(SAVE,candidate)){
     safeWrite('pkmsvv.safe.v1.restoredAt',String(now()));
     addJournal('recovery-invalid-primary',current,candidate,{slot:candidate===main?'latest':'previous'});
    }
   }
  }
  const existing=safeRead(SAVE);
  if(good(existing)){
   let accounts={};
   try{accounts=JSON.parse(safeRead('ps.accounts')||'{}')||{};}catch(_){}
   if(!accounts[PROFILE]){
    try{const s=JSON.parse(existing);accounts[PROFILE]={name:String(s.name||'Người chơi').slice(0,24),
     created:now(),localOnly:true};}catch(_){}
    safeWrite('ps.accounts',JSON.stringify(accounts));
   }
   let session=null;try{session=JSON.parse(safeRead('ps.session'));}catch(_){}
   // Never switch the active profile if another existing account was selected.
   if(!session)safeWrite('ps.session',JSON.stringify(PROFILE));
  }
 }
 let last='',lastSaved=0;
 function installCommitHook(){
  // A confirmed local DB commit is the most reliable moment to record item
  // purchases. Periodic snapshots remain a fallback if G.DB loads later.
  try{
   const db=typeof G!=='undefined'?G.DB:null;
   if(!db||typeof db.commit!=='function'||db._pkmsvvGuardianV2Hook)return false;
   const commit=db.commit;
   db.commit=function(...args){
    const outcome=commit.apply(this,args);
    // Wait for an asynchronous commit if the storage implementation uses one.
    // Rejections or false results must never enter the journal.
    if(outcome&&typeof outcome.then==='function')
     return outcome.then(value=>{if(value!==false)snapshot('db-commit');return value;});
    if(outcome!==false)snapshot('db-commit');
    return outcome;
   };
   db._pkmsvvGuardianV2Hook=true;
   return true;
  }catch(_){return false;}
 }
 function snapshot(reason='periodic'){
  installCommitHook();
  if(pending)return false;
  const save=safeRead(SAVE);if(!good(save))return false;
  if(save===last)return;
  // Keep the previous strong save, never silently replace it with an empty/newer reset.
  const prior=safeRead(PRIMARY);
  if(prior&&good(prior)&&prior!==save){
   if(regress(prior,save)){
    safeWrite(PREVIOUS,prior);
    window.PKMSVV_SAVE_GUARD_WARNING=true;
    return false;
   }
   safeWrite(PREVIOUS,prior);
  }
  if(safeWrite(PRIMARY,save)){
   if(prior!==save)addJournal(reason,prior,save);
   last=save;lastSaved=now();return true;
  }
  return false;
 }
 try{startRecovery();snapshot();}catch(e){console.warn('PKMSVV save safety init:',e);}
 // Separate from the Cache API. Offline assets can be evicted independently.
 document.addEventListener('visibilitychange',()=>{if(document.hidden)snapshot();});
 window.addEventListener('pagehide',snapshot);
 setInterval(snapshot,15000);
 window.PKMSVVSaveGuardian={snapshot,good,score,regress,compare,
  journal:readJournal,beginTransaction,endTransaction,previewRecovery:previews,restoreSnapshot,
  independentProfile,sameImportState,validImportReceipts,importReceiptsRetain,replaceImportedProfile,
  keys:[SAVE,PRIMARY,PREVIOUS,JOURNAL],currentProfile:PROFILE,
  exportSnapshot:()=>backupEnvelope(safeRead(SAVE))};
})();
