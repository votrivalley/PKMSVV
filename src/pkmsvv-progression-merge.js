/* Conservative progression merge for the native DB cloud transaction.
 * Never add two device totals, fabricate egg IDs or choose an incompatible
 * history just because its timestamp is newer. Old save fields are optional.
 */
(function(root){
 'use strict';
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o||{},k);
 const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 const copy=x=>JSON.parse(JSON.stringify(x));
 const conflict=()=>{throw Error('PKMSVV_PROGRESSION_CONFLICT: preserve both save exports');};
 const dex=n=>Number.isInteger(Number(n))&&Number(n)>=1&&Number(n)<=1025;
 const validKey=k=>/^[1-9][0-9]*$/.test(k)&&dex(k);
 function mastery(a,b){
  if(a===undefined&&b===undefined)return undefined;
  const out={};
  for(const row of [a,b]){
   if(row===undefined)continue;
   if(!obj(row))conflict();
   for(const [k,v] of Object.entries(row)){
    if(!validKey(k)||!Number.isSafeInteger(v)||v<0||v>1000000)conflict();
    out[k]=Math.max(out[k]||0,v);
   }
  }
  return out;
 }
 function evolutions(a,b){
  if(a===undefined&&b===undefined)return undefined;
  const out={};
  for(const row of [a,b]){
   if(row===undefined)continue;
   if(!obj(row))conflict();
   for(const [k,v] of Object.entries(row)){
    if(!validKey(k)||typeof v!=='boolean')conflict();
    if(v===true)out[k]=true;else if(!own(out,k))out[k]=false;
   }
  }
  return out;
 }
 function exploreFinals(a,b){
  if(a===undefined&&b===undefined)return undefined;
  const names=['Kanto','Johto','Hoenn','Sinnoh','Unova','Kalos','Alola','Galar','Paldea','Votri Valley'],out={};
  for(const row of [a,b]){
   if(row===undefined)continue;
   if(!obj(row))conflict();
   for(const [k,v] of Object.entries(row)){
    if(!names.includes(k)||typeof v!=='boolean')conflict();
    if(v===true)out[k]=true;else if(!own(out,k))out[k]=false;
   }
  }
  return out;
 }
 const caps=[6,8,10,12,15],slots=[1,1,2,2,3];
 const level=i=>i?.level??1;
 const goal=e=>e?.goal??500;
 const babyGoal=d=>[239,240,238,438,439,433,458].includes(Number(d))?750:[175,447,446,236,440,848].includes(Number(d))?1000:500;
 const babies=[172,173,174,175,236,238,239,240,298,360,406,433,438,439,440,446,447,458,848];
 function validate(i){
  if(i===undefined)return;
  if(!obj(i)||!Number.isSafeInteger(i.serial)||i.serial<0||!obj(i.eggs)||!obj(i.hatched)||!Number.isInteger(level(i))||level(i)<1||level(i)>5||Object.keys(i.eggs).length>caps[level(i)-1])conflict();
  const id=k=>/^egg-[1-9][0-9]*$/.test(k)&&Number.isSafeInteger(+k.slice(4))&&+k.slice(4)<=i.serial;
  for(const [k,e] of Object.entries(i.eggs)){
   if(!id(k)||!obj(e)||!dex(e.dex)||!Number.isInteger(e.kills)||e.kills<0||e.kills>goal(e)||own(i.hatched,k)||(e.goal!==undefined&&e.goal!==babyGoal(e.dex))||
      (e.shiny!==undefined&&typeof e.shiny!=='boolean'))conflict();
  }
  for(const [k,d] of Object.entries(i.hatched))if(!id(k)||!dex(d))conflict();
  if(i.extra!==undefined&&!Array.isArray(i.extra))conflict();
  const active=[...(i.active===null?[]:[i.active]),...(i.extra||[])];
  if(active.length>slots[level(i)-1]||new Set(active).size!==active.length||active.some(k=>typeof k!=='string'||!own(i.eggs,k))||(i.active===null&&active.length))conflict();
  if(i.prizes!==undefined&&!obj(i.prizes))conflict();
  const claimed=new Set();
  for(const [key,p] of Object.entries(i.prizes||{})){
   if(!/^[A-Za-z0-9_-]{1,128}\.[1-9][0-9]*$/.test(key)||!obj(p)||![1,2].includes(p.count)||!Array.isArray(p.claimed)||p.claimed.length>p.count)conflict();
   for(const k of p.claimed){
    if(!id(k)||claimed.has(k)||(!own(i.eggs,k)&&!own(i.hatched,k))||
       (own(i.eggs,k)&&(i.eggs[k].from!=='egg-rush-baby'||i.eggs[k].prize!==key))||
       (own(i.hatched,k)&&!babies.includes(Number(i.hatched[k]))))conflict();
    claimed.add(k);
   }
  }
  if(i.gacha!==undefined){
   const p=i.gacha;if(!obj(p)||!Number.isSafeInteger(p.pulls)||p.pulls<0||!Array.isArray(p.claimed)||p.claimed.length>Math.floor(p.pulls/100))conflict();
   for(const [j,k] of p.claimed.entries()){
    if(!id(k)||claimed.has(k)||(!own(i.eggs,k)&&!own(i.hatched,k))||
       (own(i.eggs,k)&&(i.eggs[k].from!=='gacha-baby'||i.eggs[k].gachaMilestone!==(j+1)*100||i.eggs[k].prize!==undefined))||
       (own(i.hatched,k)&&!babies.includes(Number(i.hatched[k]))))conflict();
    claimed.add(k);
   }
  }
  if(i.winter2026!==undefined){
   const w=i.winter2026;
   if(!obj(w)||Object.keys(w).length!==2||typeof w.proof!=='string'||!/^[a-f0-9]{32}$/.test(w.proof)||!(w.egg===null||id(w.egg)))conflict();
   if(w.egg!==null){
    if(claimed.has(w.egg)||(!own(i.eggs,w.egg)&&!own(i.hatched,w.egg))||
       (own(i.eggs,w.egg)&&(i.eggs[w.egg].from!=='winter-baby'||!babies.includes(Number(i.eggs[w.egg].dex))))||
       (own(i.hatched,w.egg)&&!babies.includes(Number(i.hatched[w.egg]))))conflict();
    claimed.add(w.egg);
   }
  }
  for(const [k,e] of Object.entries(i.eggs)){
   if(e.from==='winter-baby'&&i.winter2026?.egg!==k)conflict();
   if(e.prize!==undefined&&(!claimed.has(k)||e.from!=='egg-rush-baby'))conflict();
   if((e.from==='gacha-baby'||e.gachaMilestone!==undefined)&&(!i.gacha?.claimed.includes(k)||e.from!=='gacha-baby'||!babies.includes(Number(e.dex))))conflict();
  }
 }
 function retains(next,old,merged){
  if(old===undefined)return true;if(next===undefined||next.serial<old.serial||level(next)<level(old))return false;
  for(const [k,p] of Object.entries(old.prizes||{})){
   const n=next.prizes?.[k];
   if(!n||n.count!==p.count||p.claimed.some((id,j)=>n.claimed[j]!==id))return false;
  }
  if(old.winter2026&&(!next.winter2026||next.winter2026.proof!==old.winter2026.proof||
     (old.winter2026.egg!==null&&next.winter2026.egg!==old.winter2026.egg)))return false;
  if(old.gacha&&(!next.gacha||next.gacha.pulls<old.gacha.pulls||old.gacha.claimed.some((id,j)=>next.gacha.claimed[j]!==id)))return false;
  for(const [id,d] of Object.entries(old.hatched))if(Number(next.hatched[id])!==Number(d))return false;
  for(const [id,e] of Object.entries(old.eggs)){
   const n=next.eggs[id];
   if(n){
    if(Number(n.dex)!==Number(e.dex)||n.from!==e.from||n.region!==e.region||!!n.shiny!==!!e.shiny||goal(n)!==goal(e)||n.prize!==e.prize||n.gachaMilestone!==e.gachaMilestone||n.kills<e.kills)return false;
   }else if(Number(next.hatched[id])!==Number(e.dex)||!merged.owned?.[e.dex]||(e.shiny===true&&!merged.shiny?.[e.dex]))return false;
  }
  return true;
 }
 function coopReceipts(a,b){
  if(a===undefined&&b===undefined)return undefined;
  const out={};
  for(const row of [a,b]){
   if(row===undefined)continue;
   if(!obj(row)||Object.keys(row).length>128)conflict();
   for(const [k,v] of Object.entries(row)){
    if(!/^[A-Za-z0-9_-]{1,128}$/.test(k)||['__proto__','constructor','prototype'].includes(k)||!obj(v)||!Number.isSafeInteger(v.serial)||v.serial<1||!Number.isSafeInteger(v.at)||v.at<0)conflict();
    if(!own(out,k)||v.serial>out[k].serial||(v.serial===out[k].serial&&v.at>out[k].at))Object.defineProperty(out,k,{value:copy(v),enumerable:true,writable:true,configurable:true});
   }
  }
  return Object.fromEntries(Object.entries(out).sort((a,b)=>b[1].at-a[1].at||a[0].localeCompare(b[0])).slice(0,128));
 }
 // Append-only, per-edit receipts distinguish intentional TM erasure from
 // stale snapshots. Not a security signature or a replacement for backups.
 const EDIT_MAX=4096;
 function tmJournal(s){
  const list=s?.pkmsvvTMEdits??[];
  if(!Array.isArray(list)||list.length>EDIT_MAX)conflict();
  const ids=new Set();
  for(const e of list){
   if(!obj(e)||!Number.isInteger(e.dex)||!dex(e.dex)||typeof e.move!=='string'||!/^[-_a-zA-Z0-9]{1,80}$/.test(e.move)||
      !['teach','erase'].includes(e.action)||typeof e.legacy!=='boolean'||
      !(e.instance===null&&e.legacy||typeof e.instance==='string'&&/^[-_a-zA-Z0-9]{1,128}$/.test(e.instance))||
      (e.legacy&&e.instance!==null&&e.instance!=='b1-'+e.dex+'-n'&&e.instance!=='b1-'+e.dex+'-s')||
      typeof e.id!=='string'||!/^[-_a-zA-Z0-9]{1,100}$/.test(e.id)||ids.has(e.id))conflict();
   ids.add(e.id);
  }
  return list;
 }
 const sameEdit=(a,b)=>!!a&&!!b&&['dex','move','action','legacy','instance','id'].every(k=>a[k]===b[k]);
 const prefix=(a,b)=>a.length<=b.length&&a.every((e,i)=>sameEdit(e,b[i]));
 function recordTM(s,e){
  const history=tmJournal(s);
  if(history.length>=EDIT_MAX)throw Error('TM edit journal full; export save before continuing');
  const next=[...history,{...e,id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)+'-'+history.length}];
  tmJournal({pkmsvvTMEdits:next});s.pkmsvvTMEdits=next;
 }
 function clearMoveSettings(s,dex,move){
  if(Array.isArray(s.pban?.[dex]))s.pban[dex]=s.pban[dex].filter(x=>x!==move);
  if(s.pstart?.[dex]===move)delete s.pstart[dex];
  if(Array.isArray(s.pbind?.[dex]))s.pbind[dex]=s.pbind[dex].map(x=>x===move?null:x);
 }
 function eraseTM(s,{dex:species,move,instance=null,legacy=true}){
  if(!Number.isInteger(species)||!dex(species)||!s.owned?.[species]||typeof move!=='string'||
     !Number.isSafeInteger(s.bag?.blankTm)||s.bag.blankTm<1||s.bag.blankTm>999)throw Error('Blank TM unavailable');
  let target=null;
  if(instance!==null){
   target=s.pkmsvvBox?.find(x=>x.id===instance&&x.dex===species);
   if(!target)throw Error('Pokémon no longer available');
   const expected=instance==='b1-'+species+'-n'||(instance==='b1-'+species+'-s'&&!s.pkmsvvBox.some(x=>x.dex===species&&!x.shiny));
   if(legacy!==expected)throw Error('TM target changed');
  }else if(s.pkmsvvBoxSchema!==undefined||!legacy)throw Error('Select an individual in PokéBox');
  if(tmJournal(s).length>=EDIT_MAX)throw Error('TM edit journal full; export save before continuing');
  const old=target?(Array.isArray(target.taughtMoves)?target.taughtMoves:instance.startsWith('b1-')?s.ptm?.[species]||[]:[]):s.ptm?.[species]||[];
  if(!Array.isArray(old)||!old.includes(move))throw Error('Only a learned TM can be erased');
  if(target)target.taughtMoves=old.filter(x=>x!==move);
  if(legacy&&Array.isArray(s.ptm?.[species]))s.ptm[species]=s.ptm[species].filter(x=>x!==move);
  clearMoveSettings(s,species,move);
  if(--s.bag.blankTm===0)delete s.bag.blankTm;
  recordTM(s,{dex:species,move,instance,legacy,action:'erase'});
  return {ok:true,moveId:move,left:s.bag.blankTm||0};
 }
 function lastEdits(list,key){
  const out=new Map();for(const e of list){const k=key(e);if(k!==null)out.set(k,e);}return out;
 }
 function mergeTMs(merged,newer,older){
  const a=tmJournal(newer),b=tmJournal(older);
  // Native inventory and Box choose the newest snapshot; refuse divergent
  // histories or an apparently newer save missing paid erasures.
  if(!prefix(b,a))conflict();
  if(!a.length)return;
  for(const e of lastEdits(a,x=>x.legacy?x.dex+':'+x.move:null).values()){
   const current=Array.isArray(newer.ptm?.[e.dex])&&newer.ptm[e.dex].includes(e.move);
   if(e.action==='erase'){
    if(current)conflict();
    if(Array.isArray(merged.ptm?.[e.dex]))merged.ptm[e.dex]=merged.ptm[e.dex].filter(x=>x!==e.move);
    if(!newer.pstart?.[e.dex]&&merged.pstart?.[e.dex]===e.move)delete merged.pstart[e.dex];
   }else if(!current)conflict();
  }
  // Only enforce surviving individual records. Rank can consume duplicates;
  // a consumed record is never recreated from a TM receipt.
  for(const e of lastEdits(a,x=>x.instance?x.instance+':'+x.move:null).values()){
   const p=newer.pkmsvvBox?.find(x=>x.id===e.instance);
   if(!p)continue;
   if(p.dex!==e.dex)conflict();
   const moves=Array.isArray(p.taughtMoves)?p.taughtMoves:p.id.startsWith('b1-')?newer.ptm?.[p.dex]||[]:[];
   if(moves.includes(e.move)!==(e.action==='teach'))conflict();
  }
  for(const e of lastEdits(a,x=>x.dex+':'+x.move).values())if(e.action==='erase'&&
   !newer.pstart?.[e.dex]&&merged.pstart?.[e.dex]===e.move)delete merged.pstart[e.dex];
  merged.pkmsvvTMEdits=copy(a);
 }
 // A paid power unlock is inseparable from the Arena wallet snapshot.
 // Never union purchased items into an earlier pre-spend wallet. If a
 // newer save omits an earlier paid unlock, refuse the merge; keep exports.
 function checkPowerUnlocks(newer,older){
  const items=s=>s?.pkmsvvPowerItems;
  for(const row of [items(newer),items(older)]){
   if(row===undefined)continue;
   if(!obj(row)||Object.keys(row).length>200||Object.entries(row).some(([k,v])=>!(/^(dynamax|gigantamax:[1-9][0-9]{0,3}|(?:zmove|terastal):[a-z]{1,16})$/.test(k))||v!==true))conflict();
  }
  for(const k of Object.keys(items(older)||{}))if(!own(items(newer),k)||items(newer)[k]!==true)conflict();
 }
 // Unique one-time calendar receipts travel with the native currency ledger.
 // Divergent same-day grants or a missing old receipt must not be merged:
 // the native ledger can add contributions from two independent devices.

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
 function giftDelta(a,b){
  const old=giftReceipts(a?.pkmsvvGiftClaimsV1),next=giftReceipts(b?.pkmsvvGiftClaimsV1);
  const profile=s=>s?.pkmsvvGiftProfileV1===undefined||typeof s.pkmsvvGiftProfileV1==='string'&&/^[a-f0-9]{32}$/.test(s.pkmsvvGiftProfileV1);
  if(!old||!next||!profile(a)||!profile(b))return {loss:true,before:1,after:0,lost:[],gained:[]};
  const lost=Object.keys(old).filter(k=>next[k]!==old[k]),gained=Object.keys(next).filter(k=>!Object.hasOwn(old,k));
  if(a?.pkmsvvGiftProfileV1!==undefined&&a.pkmsvvGiftProfileV1!==b?.pkmsvvGiftProfileV1)lost.push('profile-id');
  return {loss:lost.length>0,before:Object.keys(old).length,after:Object.keys(next).length,lost,gained};
 }
 function winterClaims(raw){
  if(raw===undefined)return {};
  if(!obj(raw))conflict();
  const seen=new Set();
  for(const [k,v] of Object.entries(raw)){
   if(!/^(?:[1-9]|1[0-9]|2[0-4])$/.test(k)||typeof v!=='string'||!/^[a-f0-9]{32}$/.test(v)||seen.has(v))conflict();
   seen.add(v);
  }
  return raw;
 }
 function checkWinter(newer,older){
  const a=winterClaims(newer?.pkmsvvWinterCalendar2026),b=winterClaims(older?.pkmsvvWinterCalendar2026);
  if(Object.entries(b).some(([k,v])=>a[k]!==v))conflict();
  return newer?.pkmsvvWinterCalendar2026===undefined?undefined:copy(a);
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
 function rankCashRows(s){
  const rows=s?.pkmsvvRankCashSales;
  if(rows===undefined)return {};
  if(!obj(rows)||Object.entries(rows).some(([id,d])=>!/^b2-[1-9][0-9]*$/.test(id)||!Number.isSafeInteger(Number(id.slice(3)))||!Number.isInteger(d)||!dex(d)))return null;
  if(Array.isArray(s.pkmsvvBox)&&s.pkmsvvBox.some(x=>own(rows,x.id)))return null;
  return rows;
 }
 function apply(merged,newer,older){
  const cash=rankCashRows(newer),oldCash=rankCashRows(older);
  // Do not merge a stale wallet with a reintroduced previously sold copy.
  if(!cash||!oldCash||Object.entries(oldCash).some(([id,d])=>cash[id]!==d))conflict();
  if(Array.isArray(merged.pkmsvvBox)&&merged.pkmsvvBox.some(x=>own(cash,x.id)))conflict();
  const raid=raidLedger(newer),priorRaid=raidLedger(older);
  if(!raidRetains(raid,priorRaid)||!coinRetains(newer,older))conflict();
  if(giftDelta(older,newer).loss||!megaCompensationRetains(newer,older))conflict();
  const winter=checkWinter(newer,older);
  checkPowerUnlocks(newer,older);
  const a=newer?.pkmsvvIncubator,b=older?.pkmsvvIncubator;
  validate(a);validate(b);
  let eggs;
  if(a!==undefined||b!==undefined){
   if(retains(a,b,merged))eggs=a;
   else if(retains(b,a,merged))eggs=b;
   else conflict();
  }
  // A stale device must not receive a paid level from the other save while
  // retaining its pre-purchase Co-op wallet. No additive wallet merge exists.
  if(eggs===b&&level(b)>level(a)&&newer?.pkmsvvCoopLab?.coopCoins!==older?.pkmsvvCoopLab?.coopCoins)conflict();
  // Validate everything before modifying the draft passed by native DB.
  const m=mastery(newer?.pkmsvvMastery,older?.pkmsvvMastery),e=evolutions(newer?.pkmsvvEggEvolutions,older?.pkmsvvEggEvolutions);
  const c=coopReceipts(newer?.pkmsvvCoopProgress,older?.pkmsvvCoopProgress);
  const discovered=evolutions(newer?.pkmsvvDefeatedDex,older?.pkmsvvDefeatedDex);
  const finals=exploreFinals(newer?.pkmsvvExploreFinals,older?.pkmsvvExploreFinals);
  mergeTMs(merged,newer,older);
  if(c!==undefined)merged.pkmsvvCoopProgress=c;
  if(discovered!==undefined)merged.pkmsvvDefeatedDex=discovered;
  if(finals!==undefined)merged.pkmsvvExploreFinals=finals;
  if(m!==undefined)merged.pkmsvvMastery=m;
  if(e!==undefined)merged.pkmsvvEggEvolutions=e;
  if(eggs!==undefined)merged.pkmsvvIncubator=copy(eggs);
  if(winter!==undefined)merged.pkmsvvWinterCalendar2026=winter;
  for(const key of ['pkmsvvGiftClaimsV1','pkmsvvGiftProfileV1'])if(newer?.[key]!==undefined)merged[key]=copy(newer[key]);
  for(const key of ['pkmsvvLegendaryRaidV1','pkmsvvLegendaryRaidExpansionV1','pkmsvvRaidCoinReceipts'])if(newer?.[key]!==undefined)merged[key]=copy(newer[key]);
  if(newer?.pkmsvvRankCashSales!==undefined)merged.pkmsvvRankCashSales=copy(cash);
  if(newer?.pkmsvvMegaCompensationV1!==undefined)merged.pkmsvvMegaCompensationV1=copy(newer.pkmsvvMegaCompensationV1);
  return merged;
 }
 const api={apply,recordTM,eraseTM,tmJournal};if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(typeof G!=='undefined')G.PKMSVVProgressionMerge=api;
})(typeof globalThis!=='undefined'?globalThis:this);
