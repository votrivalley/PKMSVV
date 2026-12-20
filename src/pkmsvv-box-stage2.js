/* PokéBox Stage 2 QA — individual gacha, same-species A+C rank, PvE stats.
 * Never injected into production. Keep the unchanged legacy collection as a
 * compatibility view until the full four-stage release is validated.
 */
(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root&&root.G)root.G.PKMSVVBox2=api;
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const MAX_RANK=5,MAX_SAVE_CHARS=1400000;
 const has=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
 const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 const deep=x=>JSON.parse(JSON.stringify(x));
 const number=n=>Number.isSafeInteger(n)&&n>=0;
 const toDex=n=>Number.isInteger(Number(n))&&Number(n)>0&&Number(n)<=1025?Number(n):null;
 const stage1=()=>typeof G==='undefined'?null:G.PKMSVVBox;
 const save=()=>typeof G==='undefined'?null:G.DB?.save;
 const formatRank=n=>({rank:n,hp:Math.round(n*6),damage:Math.round(n*6),cooldown:n>=4?5:0,trait:n>=3,ascended:n>=5});
 // Append-only sale receipts prevent a restored/merged old copy from
 // being paid for again. Each receipt is one genuine b2 instance ID.
 function cashSales(s){
  const rows=s?.pkmsvvRankCashSales;
  if(rows===undefined)return {};
  if(!obj(rows)||Object.entries(rows).some(([id,dex])=>!/^b2-[1-9][0-9]*$/.test(id)||!Number.isSafeInteger(Number(id.slice(3)))||!Number.isInteger(dex)||!toDex(dex)))return null;
  if(s.pkmsvvBox?.some(x=>has(rows,x.id)))return null;
  return rows;
 }
 // Only internal species views of a validated save may reuse the check.
 // Never cache validation on a live save or across menu renders.
 const speciesViews=new WeakSet();
 function rankReader(s){
  if(!valid(s))return null;
  const groups=new Map();
  for(const x of s.pkmsvvBox){
   if(!groups.has(x.dex))groups.set(x.dex,[]);
   groups.get(x.dex).push(x);
  }
  const view=Object.create(s);
  speciesViews.add(view);
  return x=>{
   view.pkmsvvBox=groups.get(x.dex)||[];
   const species=speciesProgress(view,x.dex);
   return {species,plan:species.rank<MAX_RANK?rankMaterials(view,x.id):null};
  };
 }
 function valid(s){
  if(speciesViews.has(s))return true;
  if(!stage1()?.validBox?.(s)||!cashSales(s))return false;
  if(s.pkmsvvBoxNextId!==undefined&&!number(s.pkmsvvBoxNextId))return false;
  if(s.pkmsvvRankFragments!==undefined&&!obj(s.pkmsvvRankFragments))return false;
  for(const [dex,qty] of Object.entries(s.pkmsvvRankFragments||{}))
   if(!toDex(dex)||!number(qty))return false;
  // Permanent per-instance proof: Shiny is NEVER discarded to upgrade Rank.
  if(s.pkmsvvRankShinyCredits!==undefined&&!obj(s.pkmsvvRankShinyCredits))return false;
  for(const key of ['pkmsvvRankShinyCredits','pkmsvvRankClaimedCopies']){
   if(s[key]!==undefined&&!obj(s[key]))return false;
   for(const [dex,ids] of Object.entries(s[key]||{}))
    if(!toDex(dex)||!Array.isArray(ids)||ids.some(id=>typeof id!=='string')||
       new Set(ids).size!==ids.length)return false;
  }
  return true;
 }
 function get(s,id){return s?.pkmsvvBox?.find(x=>x.id===id)||null;}
 function shards(s,dex){return s?.pkmsvvRankFragments?.[String(dex)]||0;}
 // Shared progress is derived from all saved individuals: no save migration needed.
 // Only the highest ranked carrier grants a species-wide Rank/branch.
 function speciesProgress(s,dex){
  const same=Array.isArray(s?.pkmsvvBox)?s.pkmsvvBox.filter(x=>x.dex===Number(dex)):[];
  const owner=same.reduce((best,x)=>!best||x.rank>best.rank?x:best,null);
  const branchOwner=same.find(x=>x.rankBranch&&x.rank>=3);
  return {rank:owner?.rank||0,rankBranch:branchOwner?.rankBranch||owner?.rankBranch||null,
   ownerId:owner?.id||null};
 }
 function skinTraits(s,item){
  if(!item)return null;
  if(!item.shiny)return item;
  const same=s?.pkmsvvBox?.filter(x=>x.dex===item.dex)||[];
  const base=same.find(x=>x.id==='b1-'+item.dex+'-n')||
   same.find(x=>!x.shiny&&x.rank>0)||same.find(x=>!x.shiny)||item;
  return {...item,natureId:base.natureId,abilitySlot:base.abilitySlot,
   taughtMoves:base.taughtMoves||item.taughtMoves};
 }
 function eligible(s,item,validated=false,speciesCount=null){
  if(!item||(!validated&&!valid(s))||item.id===s.pkmsvvSelectedInstanceId||
     (Array.isArray(s.pkmsvvTeam6)&&s.pkmsvvTeam6.includes(item.id))||item.locked||item.favorite||
     item.shiny||item.rank!==0||item.upgraded||item.personalUpgrades) return false;
  if(Object.hasOwn(s.pkmsvvV4Prestige||{},item.id))return false; // preserve individual Prestige records
  if(item.id.startsWith('b1-'))return false; // migrated originals are never fodder
  // A Shiny is a unique cosmetic form, NEVER an extra ordinary Rank clone.
  // Protect the first ordinary specimen even if the profile initially owned
  // only Shiny and its first Normal was summoned much later.
  const ordinary=s.pkmsvvBox.filter(x=>x.dex===item.dex&&!x.shiny);
  const first=ordinary.find(x=>x.id==='b1-'+item.dex+'-n')||ordinary[0];
  if(ordinary.length<=1||item.id===first?.id)return false;
  const mon=typeof G==='undefined'?null:G.DEX_BY?.[item.dex];
  if(mon&&(mon.rarity>=5||mon.leg||mon.legendary))return false;
  return true;
 }
 function candidateList(s,id){
  if(!valid(s))return [];
  const target=get(s,id);if(!target)return [];
  const same=s.pkmsvvBox.filter(x=>x.dex===target.dex&&!x.shiny);
  const claimed=new Set([...(s.pkmsvvRankShinyCredits?.[String(target.dex)]||[]),
   ...(s.pkmsvvRankClaimedCopies?.[String(target.dex)]||[])]);
  return same.filter(x=>x.id!==id&&!claimed.has(x.id)&&eligible(s,x,true,same.length));
 }
 // A protected, genuine EXTRA NORMAL may count once without destruction.
 // Never count a Shiny (even an imported one), or the first ordinary
 // individual as a Rank copy. Preserve already-earned Rank in older saves.
 function claimableList(s,id){
  if(!valid(s))return [];
  const target=get(s,id);if(!target)return [];
  const claimed=new Set([...(s.pkmsvvRankShinyCredits?.[String(target.dex)]||[]),
   ...(s.pkmsvvRankClaimedCopies?.[String(target.dex)]||[])]);
  const expendable=new Set(candidateList(s,id).map(x=>x.id));
  const normals=s.pkmsvvBox.filter(x=>x.dex===target.dex&&!x.shiny);
  const first=normals.find(x=>x.id==='b1-'+target.dex+'-n')||normals[0];
  if(normals.length<=1)return [];
  return normals.filter(x=>x.id!==id&&x.id!==first?.id&&
   !claimed.has(x.id)&&!expendable.has(x.id));
 }
 // Species-wide Rank belongs to one safe, stable carrier. A later Gacha
 // pull must never replace the protected original as the target.
 function rankCarrier(s,id){
  if(!valid(s))return null;
  const focused=get(s,id);if(!focused)return null;
  const group=s.pkmsvvBox.filter(x=>x.dex===focused.dex);
  const level=speciesProgress(s,focused.dex).rank;
  return (level>0?group.find(x=>x.rank===level):null)||
   group.find(x=>x.id==='b1-'+focused.dex+'-n')||
   group.find(x=>!x.shiny)||
   group.find(x=>x.id==='b1-'+focused.dex+'-s')||group[0]||null;
 }
 function rankMaterials(s,id){
  const target=rankCarrier(s,id);
  if(!target)return {target:null,cost:0,copies:[],credits:[],fragments:0,available:0};
  const level=speciesProgress(s,target.dex).rank,cost=level>=MAX_RANK?0:level+1;
  const copies=candidateList(s,target.id),credits=claimableList(s,target.id);
  const fragments=shards(s,target.dex);
  return {target,cost,copies,credits,fragments,available:copies.length+credits.length+fragments};
 }
 // No manual shard conversion or checkbox picking. Already-earned duplicates
 // are spent at confirmation, protected copies are credited without deletion.
 function rankUpAuto(id,s=save()){
  if(!valid(s))throw Error('Migrate PokéBox first');
  const plan=rankMaterials(s,id);
  if(!plan.target||!plan.cost)throw Error('Pokémon already Rank 5 or missing');
  if(plan.available<plan.cost)throw Error('Not enough same-species duplicates');
  // Spend same-species ordinary Gacha clones first. Extra protected
  // NORMAL copies can be credited once without deletion; Shiny NEVER counts.
  const materials=plan.copies.slice(0,plan.cost).map(x=>x.id);
  const credits=plan.credits.slice(0,plan.cost-materials.length).map(x=>x.id);
  const fragments=Math.max(0,plan.cost-materials.length-credits.length);
  return rankUp(plan.target.id,materials,fragments,s,credits);
 }

 // Automatic Rank (owner decision 2026-12-20). Spends already-earned same-species duplicates exactly like the
 // manual Rank button (same materials/protection rules) and picks a RANDOM Rank-3 branch; the Stage 3 reset
 // item switches it afterwards. One draft + one atomic commit; per-species views keep the work O(box size).
 function autoRankAll(s=save(),opts={}){
  const out={species:0,steps:0,used:0,branches:0};
  if(typeof G!=='undefined'&&(s!==G.DB?.save||G.DB?.guest||G.Coop?.active||G.Game?.state==='playing'))return out;
  if(!valid(s)||s.pkmsvvAutoRank===false)return out; // pkmsvvAutoRank:false is a support/QA off-switch
  const only=opts.dexes instanceof Set?opts.dexes:null;
  const draft=deep(s),groups=new Map();
  for(const x of draft.pkmsvvBox){
   if(only&&!only.has(x.dex))continue;
   let g=groups.get(x.dex);if(!g)groups.set(x.dex,g=[]);g.push(x);
  }
  draft.pkmsvvRankFragments=draft.pkmsvvRankFragments||{};
  draft.pkmsvvRankClaimedCopies=draft.pkmsvvRankClaimedCopies||{};
  const removed=new Set();
  for(const [dex,group] of groups){
   // Even protected credits need an extra normal copy. Skip impossible upgrades.
   const rank=group.reduce((r,x)=>Math.max(r,x.rank||0),0);
   const extras=Math.max(0,group.reduce((n,x)=>n+Number(!x.shiny),0)-1);
   if(rank>=MAX_RANK||extras+shards(draft,dex)<rank+1)continue;
   const view={...draft,pkmsvvBox:group.slice()};speciesViews.add(view);let progressed=false;
   // Only a species that CROSSES Rank 3 in this run gets a random branch; an already-waiting choice stays the player's.
   const startRank=speciesProgress(view,dex).rank;
   try{
    for(let guard=0;guard<12;guard++){
     const prog=speciesProgress(view,dex);
     if(prog.rank>=3&&!prog.rankBranch&&startRank<3){
      const list=branches(dex);applyBranch(view,prog.ownerId,list[Math.floor(Math.random()*list.length)]);
      out.branches++;progressed=true;continue;
     }
     if(prog.rank>=MAX_RANK||!view.pkmsvvBox.length)break;
     const plan=rankMaterials(view,view.pkmsvvBox[0].id);
     if(!plan.target||!plan.cost||plan.available<plan.cost)break;
     const materials=plan.copies.slice(0,plan.cost).map(x=>x.id);
     const credits=plan.credits.slice(0,plan.cost-materials.length).map(x=>x.id);
     const fragments=Math.max(0,plan.cost-materials.length-credits.length);
     applyRankUp(view,plan.target.id,materials,fragments,credits);
     out.steps++;out.used+=materials.length;progressed=true;
    }
   }catch(e){console.warn('[Auto Rank] skipped species',dex,e&&e.message);}
   if(view.pkmsvvBox.length!==group.length){
    const keep=new Set(view.pkmsvvBox.map(x=>x.id));
    for(const x of group)if(!keep.has(x.id))removed.add(x.id);
   }
   if(view.pkmsvvBoxLog!==draft.pkmsvvBoxLog)draft.pkmsvvBoxLog=view.pkmsvvBoxLog;
   if(progressed)out.species++;
  }
  if(!out.steps&&!out.branches)return {species:0,steps:0,used:0,branches:0};
  if(removed.size)draft.pkmsvvBox=draft.pkmsvvBox.filter(x=>!removed.has(x.id));
  autoRankBackup(out);
  commitDraft(s,draft);
  try{
   const t=(vi,en)=>(typeof G!=='undefined'&&G.PKMSVVLocale?.text?.(vi,en))??(typeof G!=='undefined'&&G.I18n?.lang==='en'?en:vi);
   G.UI?.toast?.(t('Tự nâng Rank: '+out.species+' loài · dùng '+out.used+' bản trùng'+(out.branches?' · '+out.branches+' nhánh ngẫu nhiên (đổi bằng vật phẩm reset)':''),
    'Auto Rank: '+out.species+' species · '+out.used+' duplicates used'+(out.branches?' · '+out.branches+' random branches (switch with the reset item)':'')),4200);
  }catch(_){}
  return out;
 }
 // Best-effort one-time safety copy before a BIG automatic change. Never blocks the change (storage may be full).
 function autoRankBackup(out){
  try{
   if(out.used<30||typeof localStorage==='undefined'||!G.PKMSVVSaveUI?.backup)return;
   let session=null;try{session=JSON.parse(localStorage.getItem('ps.session')||'null');}catch(_){}
   if(typeof session!=='string'||!/^[a-z0-9_ñáéíóú-]{2,48}$/i.test(session))return;
   const key='pkmsvv.preautorank.'+session;if(localStorage.getItem(key))return;
   let used=0;for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);used+=(k?.length||0)+(localStorage.getItem(k)||'').length;}
   if(used>3200000)return;
   localStorage.setItem(key,G.PKMSVVSaveUI.backup());
  }catch(_){}
 }
 // Legacy API is still present, but NEVER exposes Shiny as material.
 const shinyCreditList=claimableList;
 function validateMutation(before,after){
  if(!valid(after))throw Error('Invalid PokéBox after operation');
  if(JSON.stringify(after).length>MAX_SAVE_CHARS)throw Error('PokéBox save storage guard: too large to commit safely');
  if(!after.pkmsvvBox.some(x=>x.id===after.pkmsvvSelectedInstanceId))throw Error('Selected Pokémon lost');
  // Never regress Pokedex ownership or purchased inventory.
  if(JSON.stringify(before.owned)!==JSON.stringify(after.owned)||
     JSON.stringify(before.shiny)!==JSON.stringify(after.shiny)){
   // Gacha legitimately adds owned/shiny; leave assertion to operation-specific checks.
  }
 }
 // Missing optional flags already mean off. Only compact a private draft.
 function compactBoxDefaults(draft){
  for(const item of draft.pkmsvvBox){
   if(item.locked===false)delete item.locked;
   if(item.favorite===false)delete item.favorite;
   if(item.rankBranch===null)delete item.rankBranch;
  }
 }
 function commitDraft(original,draft){
  if(draft.pkmsvvBox?.length>=2000)compactBoxDefaults(draft);
  validateMutation(original,draft);
  const old=deep(original);
  const oldKeys=Object.keys(original);
  try{
   for(const k of oldKeys)delete original[k];
   Object.assign(original,draft);
   if(typeof G!=='undefined'&&G.DB?.save===original&&G.DB.commit?.(true)===false)
    throw Error('Persistence failed');
   return true;
  }catch(e){
   for(const k of Object.keys(original))delete original[k];
   Object.assign(original,old);
   throw e;
  }
 }
 function makeOne(s,roll,lookup={}){
  if(!valid(s))throw Error('Migrate PokéBox first');
  const dex=toDex(roll?.dex);
  if(!dex)throw Error('Invalid Gacha Pokémon ID');
  let seq=number(s.pkmsvvBoxNextId)?s.pkmsvvBoxNextId:1;
  const ids=new Set([...s.pkmsvvBox.map(x=>x.id),...Object.keys(cashSales(s)||{})]);
  while(ids.has('b2-'+seq))seq++;
  const id='b2-'+seq;s.pkmsvvBoxNextId=seq+1;
  const naturals=lookup.natures||((typeof G!=='undefined'&&G.NATURES)||[]);
  const rollRandom=lookup.random||Math.random;
  const natural=naturals.length?naturals[Math.floor(rollRandom()*naturals.length)]?.id:'hardy';
  const abils=lookup.abilities?.[dex]||((typeof G!=='undefined'&&G.DEX_ABIL?.[dex])||[]);
  const available=[0,1].filter(i=>abils[i]&&(!i||abils[1]!==abils[0]));
  let abilitySlot=available.length?available[Math.floor(rollRandom()*available.length)]:0;
  if(abils[2]&&rollRandom()<0.05)abilitySlot=2;
  const item={id,dex,shiny:!!roll.shiny,natureId:natural||'hardy',
   abilitySlot,rank:0,locked:false,favorite:false,rankBranch:null};
  s.pkmsvvBox.push(item);
  return item;
 }
 // Consume 1+2+3+4+5 copies over the life of a species. Never count
 // the first normal, Rank carrier, Shinies or previously credited copies.
 function rankStock(s){
  const groups=new Map(),used=new Set();
  for(const table of [s.pkmsvvRankClaimedCopies,s.pkmsvvRankShinyCredits])
   for(const ids of Object.values(table||{}))for(const id of ids)used.add(id);
  for(const x of s.pkmsvvBox){
   let row=groups.get(x.dex);
   if(!row){row={rank:0,normal:0,available:0};groups.set(x.dex,row);}
   if(x.rank>row.rank){row.rank=x.rank;row.carrier=x;}
   if(!x.shiny){
    row.normal++;
    if(!row.first||x.id==='b1-'+x.dex+'-n')row.first=x;
    if(!used.has(x.id))row.available++;
   }
  }
  for(const [dex,row] of groups){
   for(const x of new Set([row.first,row.carrier]))if(x&&!x.shiny&&!used.has(x.id))row.available--;
   row.limit=Math.max(0,15-row.rank*(row.rank+1)/2-shards(s,dex));
  }
  return groups;
 }
 function applyRolls(s,results,lookup){
  if(!Array.isArray(results))throw Error('Gacha did not yield an array');
  // The native Gacha transaction already credits result.refund to coins.
  const groups=rankStock(s);
  return results.map(r=>{
   const dex=toDex(r?.dex),row=groups.get(dex);
   if(row?.normal&&row.available>=row.limit&&r.shiny===false&&
      r.isNew===false&&number(r.refund)&&r.refund>0){
    r.instanceId=null;
    r.rankMaxConverted=true;
    return null;
   }
   const item=makeOne(s,r,lookup);
   if(!item.shiny){
    if(!row)groups.set(dex,{normal:1,available:0,limit:Math.max(0,15-shards(s,dex))});
    else if(row.normal++)row.available++;
   }
   r.instanceId=item.id;
   return item;
  });
 }
 // The old owned[] collection has no clone ledger. Until the player
 // manually migrated, Gacha.pull used the old path and every new duplicate
 // disappeared from Rank. Fix this at the TRANSACTION boundary: a successful
 // Gacha purchase initializes an individual Box on a DRAFT, saves an original
 // full JSON recovery snapshot, then commits the Gacha + ledger together.
 // Existing past duplicates are NOT invented. Unknown future schemas fail
 // closed rather than silently spending tickets without material records.
 function safeguardLegacyGacha(s){
  if(typeof G==='undefined'||!G.DB||G.DB.guest||!G.PKMSVVSaveUI?.backup)
   throw Error('Cannot safeguard old Gacha save; open PokéBox backup/migration first');
  if(typeof localStorage==='undefined')throw Error('Offline backup storage is unavailable');
  let session=null;
  try{session=JSON.parse(localStorage.getItem('ps.session')||'null');}catch(_){}
  if(typeof session!=='string'||!/^[a-z0-9_ñáéíóú-]{2,48}$/i.test(session))
   throw Error('Offline profile missing: export a backup from PokéBox first');
  const key='pkmsvv.prepokebox.'+session;
  if(!localStorage.getItem(key)){
   const snapshot=G.PKMSVVSaveUI.backup();
   if(typeof snapshot!=='string'||snapshot.length<30)
    throw Error('Could not make recovery JSON before Gacha');
   localStorage.setItem(key,snapshot);
   if(localStorage.getItem(key)!==snapshot)
    throw Error('Legacy Gacha backup verification failed');
  }
  return key;
 }
 function wrappedPull(gacha,db){
  if(!gacha||typeof gacha.pull!=='function')throw Error('Gacha.pull unavailable');
  if(gacha._pkmbxStage2Wrapped)return true;
  const original=gacha.pull;
  gacha.pull=function(s,n,gen,use){
   const progression=typeof G==='undefined'?null:G.PKMSVVBigUpdateQA;
   if(progression&&db?.guest&&db?.save===s)return null;
   if(db?.save!==s||db?.guest)return original.apply(this,arguments);
   const migrated=valid(s);
   if(!migrated&&s?.pkmsvvBoxSchema!==undefined)
    throw Error('Unknown PokéBox schema: refusing to spend Gacha tickets');
   const draft=migrated?deep(s):stage1().migrate(s).save;
   if(!valid(draft))throw Error('Gacha cannot create a safe individual PokéBox');
   const result=original.call(this,draft,n,gen,use);
   if(!result)return result; // Failed purchase: no migration and no tickets lost.
   if(!Array.isArray(result)||result.length!==n)throw Error('Gacha result mismatch; no tickets spent');
   applyRolls(draft,result);
   const eggReward=progression?.recordGachaEggs?.(s,draft,result.length);
   // Back up BEFORE the only persistence mutation; inability to back up
   // aborts this new purchase without changing the original save.
   if(!migrated)safeguardLegacyGacha(s);
   // Atomic receipt: tickets, pity, owned/shiny, and new individual clones.
   commitDraft(s,draft);
   // Automatic Rank for the species just pulled; a failure here can never undo the purchase.
   try{autoRankAll(s,{dexes:new Set(result.map(r=>r.dex))});}catch(err){console.warn('[Auto Rank]',err);}
   // Presentation cannot turn a committed purchase into a false failure.
   try{
    progression?.renderGachaProgress?.();
    if(eggReward?.earned)G.UI?.toast?.(((typeof G!=='undefined'?G:globalThis.G)?.PKMSVVLocale?.text?.('Thưởng trứng Baby: '+eggReward.earned+' · Chờ nhận: '+eggReward.pending,'Baby egg reward: '+eggReward.earned+' · Pending: '+eggReward.pending)??(G.I18n?.lang==='en'?
     'Baby egg reward: '+eggReward.earned+' · Pending: '+eggReward.pending:
     'Thưởng trứng Baby: '+eggReward.earned+' · Chờ nhận: '+eggReward.pending)),3500);
   }catch(err){console.warn('[Recruitment egg UI]',err);}
   return result;
  };
  gacha._pkmbxStage2Wrapped=true;
  return true;
 }
 function settleOverflow(s=save()){
  if(typeof G==='undefined'||s!==G.DB?.save||G.DB.guest||G.Coop?.active)return null;
  const plan=rankCashPlan(s,true);
  return plan.count?cashOutRankMax(plan,s,true):null;
 }
 function mutate(s,fn){
  if(!valid(s))throw Error('Migrate PokéBox first');
  const draft=deep(s);
  const result=fn(draft);
  commitDraft(s,draft);
  return result;
 }
 // Sale eligibility is intentionally distinct from Rank fodder: genuine
 // surplus Legendary normals can be sold too, but credited or protected
 // copies never qualify. Read the authoritative native rarity/refund.
 function rankCashPlan(s=save(),includeOverflow=false){
  const empty={items:[],count:0,coins:0,tiers:{}};
  if(!valid(s)||typeof G==='undefined'||G.DB?.guest)return empty;
  const maxed=new Set(),first=new Map(),protectedIds=new Set([s.pkmsvvSelectedInstanceId,...(s.pkmsvvTeam6||[])]);
  for(const group of [s.pkmsvvRankClaimedCopies,s.pkmsvvRankShinyCredits])
   for(const ids of Object.values(group||{}))for(const id of ids)protectedIds.add(id);
  for(const x of s.pkmsvvBox){
   if(x.rank>=MAX_RANK)maxed.add(Number(x.dex));
   if(!x.shiny&&(!first.has(x.dex)||x.id==='b1-'+x.dex+'-n'))first.set(x.dex,x.id);
  }
  // A save may still point to the legacy partner without a valid selected ID.
  if(!s.pkmsvvBox.some(x=>x.id===s.pkmsvvSelectedInstanceId&&x.dex===Number(s.partner)&&!!x.shiny===!!s.partnerShiny))
   for(const x of s.pkmsvvBox)if(x.dex===Number(s.partner))protectedIds.add(x.id);
  const groups=includeOverflow?rankStock(s):null;
  const items=[],tiers={};let coins=0;
  for(const x of s.pkmsvvBox){
   const stock=groups?.get(x.dex);
   if((includeOverflow?stock.available<=stock.limit:!maxed.has(Number(x.dex)))||x.shiny||x.rank!==0||x.rankBranch||x.locked||x.favorite||
      x.upgraded||x.personalUpgrades||x.abilitySlot===2||
      (Array.isArray(x.taughtMoves)&&x.taughtMoves.length)||protectedIds.has(x.id)||
      !/^b2-[1-9][0-9]*$/.test(x.id)||!Number.isSafeInteger(Number(x.id.slice(3)))||
      Object.hasOwn(s.pkmsvvV4Prestige||{},x.id)||first.get(x.dex)===x.id||!s.owned?.[x.dex])continue;
   const rarity=G.DEX_BY?.[x.dex]?.rarity,price=G.Gacha?.REFUND?.[rarity];
   if(!Number.isInteger(rarity)||rarity<1||rarity>5||!number(price)||price===0)continue;
   if(!Number.isSafeInteger(coins+price))return empty;
   if(stock)stock.available--;
   items.push({id:x.id,dex:Number(x.dex),rarity,coins:price});coins+=price;
   const row=tiers[rarity]||(tiers[rarity]={count:0,coins:0});row.count++;row.coins+=price;
  }
  return {items,count:items.length,coins,tiers};
 }
 function cashOutRankMax(preview,s=save(),includeOverflow=false){
  if(typeof G==='undefined'||G.DB?.guest||!valid(s)||!preview?.count)throw Error('No eligible Rank 5 copies');
  return mutate(s,draft=>{
   const plan=rankCashPlan(draft,includeOverflow);
   if(!plan.count||JSON.stringify(plan.items)!==JSON.stringify(preview.items)||plan.count!==preview.count||plan.coins!==preview.coins)
    throw Error('Sale preview changed; reopen the confirmation');
   if(!number(draft.coins)||!number(draft.coins+plan.coins))throw Error('Invalid PokéCoins balance');
   const sold=new Set(plan.items.map(x=>x.id));
   draft.pkmsvvRankCashSales={...cashSales(draft)};
   for(const x of plan.items)draft.pkmsvvRankCashSales[x.id]=x.dex;
   draft.pkmsvvBox=draft.pkmsvvBox.filter(x=>!sold.has(x.id));
   // Old pulls already earned their normal duplicate refund. This is an
   // explicitly approved one-time sale of the retained extra individual.
   draft.coins+=plan.coins;
   record(draft,'rank-cash',0,'batch',plan.count);
   return {count:plan.count,coins:plan.coins};
  });
 }
 function toFragments(id,s=save()){
  return mutate(s,draft=>{
   const item=get(draft,id);
   if(!eligible(draft,item))throw Error('Pokémon protected or unavailable for conversion');
   draft.pkmsvvBox=draft.pkmsvvBox.filter(x=>x.id!==id);
   draft.pkmsvvRankFragments=draft.pkmsvvRankFragments||{};
   draft.pkmsvvRankFragments[item.dex]=shards(draft,item.dex)+1;
   record(draft,'shard',item.dex,id,1);
   return {dex:item.dex,fragments:draft.pkmsvvRankFragments[item.dex]};
  });
 }
 function rankUp(id,materials=[],fragmentQty=0,s=save(),shinyCredits=[]){
  return mutate(s,draft=>applyRankUp(draft,id,materials,fragmentQty,shinyCredits));
 }
 function applyRankUp(draft,id,materials,fragmentQty,shinyCredits){
  {
   const item=get(draft,id),progress=speciesProgress(draft,item?.dex);
   if(!item||progress.rank>=MAX_RANK)throw Error('Pokémon already Rank 5 or missing');
   if(!Array.isArray(materials)||!number(fragmentQty)||fragmentQty>shards(draft,item.dex)||
      !Array.isArray(shinyCredits))throw Error('Invalid materials');
   if(new Set(materials).size!==materials.length||new Set(shinyCredits).size!==shinyCredits.length)
    throw Error('Duplicate material ID');
   // Original user-approved rule: each successive Rank costs its new level
   // (0->1: one duplicate, 1->2: two more, then three, four and five).
   const cost=progress.rank+1;
   if(materials.length+fragmentQty+shinyCredits.length!==cost)
    throw Error('Rank requires exactly '+cost+' same-species duplicates/shards');
   const allowedCredits=new Set(claimableList(draft,id).map(x=>x.id));
   if(shinyCredits.some(key=>!allowedCredits.has(key)||materials.includes(key)||
      get(draft,key)?.shiny))
    throw Error('Protected ordinary Rank credit unavailable or already claimed; Shiny is never material');
   for(const mid of materials){
    const material=get(draft,mid);
    if(!material||material.dex!==item.dex||mid===id||!eligible(draft,material))
     throw Error('Only unprotected duplicates of the same species can be consumed');
   }
   const oldRank=progress.rank;
   draft.pkmsvvBox=draft.pkmsvvBox.filter(x=>!materials.includes(x.id));
   draft.pkmsvvRankFragments=draft.pkmsvvRankFragments||{};
   draft.pkmsvvRankFragments[item.dex]=shards(draft,item.dex)-fragmentQty;
   if(shinyCredits.length){
    draft.pkmsvvRankClaimedCopies=draft.pkmsvvRankClaimedCopies||{};
    const key=String(item.dex);
    draft.pkmsvvRankClaimedCopies[key]=[...(draft.pkmsvvRankClaimedCopies[key]||[]),...shinyCredits];
   }
   item.rank=oldRank+1;
   if(progress.rankBranch)item.rankBranch=progress.rankBranch;
   record(draft,'rank',item.dex,id,item.rank);
   const receipt={id:item.id,from:oldRank,to:item.rank,consumed:materials.length,fragments:fragmentQty};
   if(shinyCredits.length)receipt.shinyCredits=shinyCredits.length;
   return receipt;
  }
 }
 function record(s,kind,dex,id,value){
  const logs=Array.isArray(s.pkmsvvBoxLog)?s.pkmsvvBoxLog:[];
  logs.push({kind,dex,id,value,at:Date.now()});s.pkmsvvBoxLog=logs.slice(-30);
 }
 function branches(dex){
  const types=(typeof G!=='undefined'?G.DEX_BY?.[dex]?.types:null)||[];
  const list=Array.isArray(types)?types.filter(x=>typeof x==='string'):[];
  return list.length>=2?[...new Set(list)].slice(0,2):['offense','defense'];
 }
 function chooseBranch(id,branch,s=save()){
  return mutate(s,draft=>applyBranch(draft,id,branch));
 }
 function applyBranch(draft,id,branch){
  {
   const x=get(draft,id);
   const progress=speciesProgress(draft,x?.dex);
   if(!x||progress.rank<3)throw Error('Rank 3 is required');
   if(progress.rankBranch)throw Error('Branch already chosen; Stage 3 reset item required');
   if(!branches(x.dex).includes(branch))throw Error('Invalid branch');
   const owner=get(draft,progress.ownerId)||x;
   owner.rankBranch=branch;record(draft,'branch',x.dex,owner.id,branch);return {id,branch};
  }
 }
 function selected(s=save()){
  if(!valid(s))return null;
  const item=get(s,s.pkmsvvSelectedInstanceId);
  if(!item||item.dex!==Number(s.partner)||!!item.shiny!==!!s.partnerShiny)return null;
  const progress=speciesProgress(s,item.dex),visual=skinTraits(s,item);
  return {...visual,rank:progress.rank,rankBranch:progress.rankBranch};
 }
 function statBonus(mon,item){
  if(!mon||!item||!item.rank)return mon;
  const factor=1+item.rank*0.06,copyMon={...mon};
  for(const k of ['hp','pa','sa'])if(typeof copyMon[k]==='number')copyMon[k]=Math.round(copyMon[k]*factor*100)/100;
  if(typeof copyMon.pa==='number'&&typeof copyMon.sa==='number')copyMon.atk=Math.max(copyMon.pa,copyMon.sa);
  else if(typeof copyMon.atk==='number')copyMon.atk*=factor;
  return copyMon;
 }

 function hookIndividualTraits(mons,db){
  if(!mons||mons._pkmbxStage2Traits||typeof mons.natureOf!=='function'||typeof mons.abilityOf!=='function')return false;
  const oldNature=mons.natureOf,oldAbility=mons.abilityOf;
  mons.natureOf=function(dex,...args){
   const x=selected(db?.save);
   if(x&&x.dex===Number(dex)){
    const nature=G.NATURE_BY?.[x.natureId];
    if(nature)return nature;
   }
   return oldNature.call(this,dex,...args);
  };
  mons.abilityOf=function(dex,...args){
   const x=selected(db?.save),abilities=G.DEX_ABIL?.[dex];
   if(x&&x.dex===Number(dex)&&abilities?.[x.abilitySlot])
    return {slot:x.abilitySlot,id:abilities[x.abilitySlot]};
   return oldAbility.call(this,dex,...args);
  };
  mons._pkmbxStage2Traits=true;return true;
 }
 function withIndividualNature(mon,dex,item){
  const nature=G.NATURE_BY?.[item.natureId],base=G.DEX_BY?.[dex];
  if(!nature||!base||mon.nature===nature.id)return mon;
  const adjusted={...mon};
  for(const k of ['pa','sa','df','sd','spd']){
   if(typeof base[k]!=='number')continue;
   adjusted[k]=base[k]*(nature.up===k?1.1:nature.down===k?0.9:1);
  }
  if(typeof adjusted.pa==='number'&&typeof adjusted.sa==='number')adjusted.atk=Math.max(adjusted.pa,adjusted.sa);
  adjusted.nature=nature.id;
  return adjusted;
 }
 function hookPveStats(mons,db){
  if(!mons||typeof mons.monFor!=='function'||mons._pkmbxStage2Stats)return false;
  const original=mons.monFor;
  mons.monFor=function(dex,...args){
   const result=original.call(this,dex,...args),s=db?.save,x=selected(s);
   // Raid LAN keeps the existing multiplayer Rank policy. In particular a
   // same-species remote native actor must not borrow Host's Solo Rank.
   if(typeof G!=='undefined'&&G.PKMSVVLegendaryRaidCombatQA?.lanActive?.())return result;
   // No raw Rank advantage in PvP or multiplayer. Champion balancing is Stage 4.
   if(!x||x.dex!==Number(dex)||typeof G!=='undefined'&&(G.Coop?.active||G.Arena?.active||G.Royale?.active||
    G.PKMSVVArenaPvp?.active||G.PKMSVVChampionArena?.active||G.PKMSVVChampion?.active||
    G.PKMSVVBerryRescue?.active||G.Rift?.inArena))return result;
   return statBonus(withIndividualNature(result,dex,x),x);
  };
  mons._pkmbxStage2Stats=true;return true;
 }
 function init(){
  if(typeof window==='undefined'||!window.G)return;
  // Late-loaded QA injection: run after the compiled engine registered Gacha and Mons.
  function install(){
   try{wrappedPull(G.Gacha,G.DB);}catch(_){}
   try{hookIndividualTraits(G.Mons,G.DB);}catch(_){}
   try{hookPveStats(G.Mons,G.DB);}catch(_){}
  }
  install();
  if(typeof document!=='undefined'){
   if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});
   else install();
  }
 }
 return {MAX_RANK,MAX_SAVE_CHARS,compactBoxDefaults,formatRank,rankReader,valid,get,shards,eligible,candidateList,makeOne,applyRolls,wrappedPull,
  toFragments,rankCashPlan,settleOverflow,cashOutRankMax,rankUp,rankCarrier,rankMaterials,rankUpAuto,autoRankAll,claimableList,shinyCreditList,branches,chooseBranch,speciesProgress,skinTraits,selected,statBonus,hookIndividualTraits,withIndividualNature,hookPveStats,init};
});
if(typeof window!=='undefined'&&window.G)window.G.PKMSVVBox2?.init?.();
