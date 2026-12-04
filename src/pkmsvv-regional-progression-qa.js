/* Exact regional-to-regional evolution and per-form Mastery.
 * Explicit isolated local QA only; no national Dex aliases, no cross-form
 * ownership, no economy/Ranks/eggs changes. Requirements follow canonical
 * regional rules adapted to the existing in-run evolution shards/clock.
 */
(function(root,factory){
 'use strict';const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root?.G)root.G.PKMSVVRegionalProgressionQA=api.forGame(root.G);
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const FIELD='pkmsvvRegionalMasteryQA',LEVELS=Object.freeze([0,20,60,150,350,750]),MAX=1000000;
 const RULES=Object.freeze([
  {from:500019,to:500020,trigger:'1',level:20,time:'night'},
  {from:500027,to:500028,trigger:'3',item:'ice-stone'},
  {from:500037,to:500038,trigger:'3',item:'ice-stone'},
  {from:500050,to:500051,trigger:'1',level:26},
  {from:500052,to:500053,trigger:'1',friendship:160},
  {from:500058,to:500059,trigger:'3',item:'fire-stone'},
  {from:500074,to:500075,trigger:'1',level:25},
  {from:500075,to:500076,trigger:'2'},
  {from:500077,to:500078,trigger:'1',level:40},
  {from:500079,to:500080,trigger:'3',item:'galarica-cuff'},
  {from:500079,to:500199,trigger:'3',item:'galarica-wreath'},
  {from:500088,to:500089,trigger:'1',level:38},
  {from:500100,to:500101,trigger:'3',item:'leaf-stone'},
  {from:500263,to:500264,trigger:'1',level:20},
  {from:500554,to:500555,trigger:'3',item:'ice-stone'},
  {from:500570,to:500571,trigger:'1',level:30},
  {from:500705,to:500706,trigger:'1',level:50,rain:true}
 ].map(r=>Object.freeze({...r,regional:true})));
 const plain=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 const fail=msg=>{throw Error('Regional Mastery: '+msg);};
 const int=(v,max)=>Number.isFinite(v)?Math.max(0,Math.min(max,Math.floor(v))):0;
 function points(time,kills,bosses){
  if(!Number.isFinite(time)||time<60)return 0;
  return Math.min(120,Math.floor(Math.min(time,1800)/60)+Math.floor(int(kills,1000000)/100)+Math.min(5,int(bosses,100))*5);
 }
 function records(forms,raw){
  if(raw===undefined)return {};
  if(!plain(raw)||Object.keys(raw).length>forms.length)fail('invalid data; preserve original save');
  const valid=new Set(forms.map(f=>String(f.id))),out={};
  for(const [k,v] of Object.entries(raw)){
   if(!valid.has(k)||!Number.isSafeInteger(v)||v<0||v>MAX)fail('invalid form or points');
   out[k]=v;
  }
  return out;
 }
 function merge(forms,a,b){
  if(a===undefined&&b===undefined)return undefined;
  const out=records(forms,a);for(const [k,v] of Object.entries(records(forms,b)))out[k]=Math.max(out[k]||0,v);
  return out;
 }
 function forGame(G){
  const runs=new WeakMap(),forms=()=>G.PKMSVV_REGIONAL_FORMS_QA?.forms||[],api=()=>G.PKMSVVRegionalActorsQA;
  const local=()=>G.PKMSVV_REGIONAL_FORMS_QA?.previewOnly===true&&G.DB?.mode==='local'&&!G.DB?.guest&&!!G.DB?.save;
  const competitive=()=>!!(G.Coop?.active||G.Royale?.active||G.EggRush?.active||G.Arena?.active||G.PKMSVVChampionArena?.active||
   G.PKMSVVArenaSolo?.active||G.PKMSVVArenaPvp?.active||G.PKMSVVBerryRescue?.active||G.PKMSVVFossilExpedition?.session||G.Rift?.inArena||G.Judgment?.active);
  const name=id=>{const f=forms().find(f=>f.id===id);return f?(G.I18n?.lang==='en'?api()?.name?.(f)||f.mon.name:f.mon.name):undefined;};
  function owned(s,i){
   const a=G.PKMSVVRegionalOwnershipQA;
   return !!a?.owned(s[a.FIELD]).find(x=>x.formId===i.formId&&x.baseDex===i.baseDex)?.[i.shiny?'shiny':'normal'];
  }
  function begin(s,p,coop){
   if(!local()||s!==G.DB.save||coop||competitive()||!G.PKMSVVQuickRegion?.active||!api()?.isPlayer(p)||runs.has(p))return false;
   const i=p.regionalIdentity;
   try{api().resolve(i);if(!owned(s,i))return false;records(forms(),s[FIELD]);}
   catch(_){return false;}
   runs.set(p,{profile:s,starter:Object.freeze({...i}),settled:false});return true;
  }
  function context(p){
   const r=p&&runs.get(p);
   return !!(r&&!r.settled&&local()&&r.profile===G.DB.save&&api()?.isPlayer(p)&&p===G.Game?.player&&!p.dead&&!p.remote&&!p.lanBot&&
    p.dex===p.regionalIdentity?.formId&&p.anim?.dex===p.dex&&p.shiny===p.regionalIdentity?.shiny&&G.PKMSVVQuickRegion?.active===true&&
    !competitive()&&['playing','choice'].includes(G.Game?.state));
  }
  function target(p,r){
   if(!context(p)||!RULES.includes(r)||r.from!==p.dex)return null;
   const src=forms().find(f=>f.id===r.from),dst=forms().find(f=>f.id===r.to);
   if(!src||!dst||src.region!==dst.region)return null;
   try{return api().resolve({baseDex:dst.baseDex,formId:dst.id,shiny:p.shiny});}catch(_){return null;}
  }
  function routes(p){return context(p)?RULES.filter(r=>target(p,r)):[];}
  function summary(s,id){
   const points=records(forms(),s?.[FIELD])[id]||0;let tier=0;
   for(let i=1;i<LEVELS.length;i++)if(points>=LEVELS[i])tier=i;
   return {points,tier,next:LEVELS[tier+1]??null};
  }
  function settle(s,p,time,coop){
   const r=p&&runs.get(p);
   if(!r||r.settled||!local()||s!==G.DB.save||r.profile!==s||coop||competitive()||G.Game?.state!=='over'||p!==G.Game?.player||!api()?.isPlayer(p))return null;
   r.settled=true;
   const gain=points(time,p.kills,p.bosses);if(!gain)return null;
   try{
    if(!owned(s,r.starter))return null;
    const next=records(forms(),s[FIELD]),id=r.starter.formId;
    next[id]=Math.min(MAX,(next[id]||0)+gain);
    s[FIELD]=next;
    // Native endRun owns its one commit and retry; never double-settle.
    return {formId:id,points:gain,total:next[id]};
   }catch(err){console.warn('[Regional Mastery] unchanged',err);return null;}
  }
  const RANK_FIELD='pkmsvvRegionalRanksQA';
  function rankState(s,id){
   const form=forms().find(f=>f.id===id);if(!form)fail('unknown Rank form');
   const own=G.PKMSVVRegionalOwnershipQA;
   const ledger=own?.read?.(s?.[own.FIELD])||[];
   const normal=ledger.filter(e=>e.formId===id&&!e.shiny);
   const all=s?.[RANK_FIELD];
   if(all!==undefined&&(!plain(all)||all.schema!==1||!plain(all.forms)||Object.keys(all).length!==2))fail('invalid Rank schema');
   if(all&&Object.keys(all.forms).some(k=>!forms().some(f=>String(f.id)===k)))fail('unknown saved Rank form');
   const row=all?.forms[id]||{rank:0,used:[]};
   if(!plain(row)||Object.keys(row).some(k=>!['rank','used','branch','base'].includes(k))||!Number.isInteger(row.rank)||row.rank<0||row.rank>5||!Array.isArray(row.used)||new Set(row.used).size!==row.used.length||row.used.length!==row.rank*(row.rank+1)/2)fail('invalid Rank receipts');
   const base=row.base||normal[0]?.receipt||null;
   if(row.rank>0&&(!base||!normal.some(x=>x.receipt===base)))fail('missing ordinary base receipt');
   const ids=new Set(normal.filter(x=>x.receipt!==base).map(x=>x.receipt));
   if(row.used.some(k=>!ids.has(k)))fail('Rank receipt missing or belongs to base/Shiny/another form');
   const branches=form.mon.types.length>=2?[...new Set(form.mon.types)].slice(0,2):['offense','defense'];
   if(row.branch!==undefined&&row.branch!==null&&(row.rank<3||!branches.includes(row.branch)))fail('invalid Rank branch');
   const used=new Set(row.used),available=normal.filter(x=>x.receipt!==base&&!used.has(x.receipt));
   const cost=row.rank<5?row.rank+1:0;
   return {rank:row.rank,base,branch:row.branch||null,branches,used:row.used.slice(),cost,available:available.map(x=>x.receipt),copies:normal.length-used.size,canRank:normal.length>0&&row.rank<5&&available.length>=cost};
  }
  function rankUp(id){
   const s=G.DB?.save;if(!local()||!['ui','over'].includes(G.Game?.state)||G.Coop?.active)fail('Rank requires local menu');
   const plan=rankState(s,id);if(!plan.canRank)fail('not enough ordinary copies of this exact regional form');
   const had=Object.hasOwn(s,RANK_FIELD),old=s[RANK_FIELD];
   const next=JSON.parse(JSON.stringify(old||{schema:1,forms:{}}));
   next.forms[id]={rank:plan.rank+1,base:plan.base,branch:plan.branch,used:[...plan.used,...plan.available.slice(0,plan.cost)]};
   s[RANK_FIELD]=next;
   try{if(JSON.stringify(s).length>1400000||G.DB.commit(true)!==true)fail('Rank save failed');}
   catch(e){if(had)s[RANK_FIELD]=old;else delete s[RANK_FIELD];throw e;}
   return rankState(s,id);
  }
  function chooseRankBranch(id,branch){
   const s=G.DB?.save;if(!local()||!['ui','over'].includes(G.Game?.state)||G.Coop?.active)fail('Rank requires local menu');
   const plan=rankState(s,id);if(plan.rank<3||plan.branch||!plan.branches.includes(branch))fail('invalid Rank branch choice');
   const before=s[RANK_FIELD],next=JSON.parse(JSON.stringify(before));next.forms[id].branch=branch;s[RANK_FIELD]=next;
   try{if(G.DB.commit(true)!==true)fail('Rank branch save failed');}catch(e){s[RANK_FIELD]=before;throw e;}return rankState(s,id);
  }
  function rankItem(s,id){const p=rankState(s,id);return {id:'regional:'+id,dex:id,rank:p.rank,rankBranch:p.branch};}
  function rankMon(mon,id){
   // Match the existing normal-species PvE Rank stat formula; no LAN/PvP advantage.
   if(competitive()||G.PKMSVVLegendaryRaidCombatQA?.lanActive?.())return mon;
   const rank=rankState(G.DB?.save,id).rank;
   return G.PKMSVVBox2?.statBonus?.(mon,{rank})||mon;
  }
  const UPGRADE_FIELD='pkmsvvRegionalUpgradesQA';
  function movePool(id){const f=forms().find(f=>f.id===id);if(!f)fail('unknown upgrade form');return [...new Set(nativePool?nativePool.call(G.Moves,f.mon):G.Moves?.poolFor?.(f.mon)||[])].filter(k=>G.Moves.BY_ID[k]&&(!G.Moves.BY_ID[k].only?.length||G.Moves.BY_ID[k].only.includes(id)));}
  function upgradeState(s,id){
   if(!forms().some(f=>f.id===id))fail('unknown upgrade form');
   const all=s?.[UPGRADE_FIELD];if(all!==undefined&&(!plain(all)||all.schema!==1||!plain(all.forms)||Object.keys(all).length!==2))fail('invalid upgrade schema');
   const row=all?.forms[id]||{levels:{},start:null,banned:[]};
   if(!plain(row)||Object.keys(row).length!==3||!plain(row.levels)||!Array.isArray(row.banned)||new Set(row.banned).size!==row.banned.length||row.start!==null&&typeof row.start!=='string')fail('invalid upgrade data');
   for(const [key,n] of Object.entries(row.levels)){const def=G.Upgrades?.BY?.[key];if(!def||!Number.isSafeInteger(n)||n<0||n>def.max)fail('invalid upgrade rank');}
   const pool=movePool(id);
   if(row.banned.length>(row.levels.ban||0)||row.banned.some(m=>!pool.includes(m))||row.start!==null&&(!(row.levels.start>0)||!pool.includes(row.start)||row.banned.includes(row.start)))fail('invalid move preferences');
   return {levels:{...row.levels},start:row.start,banned:row.banned.slice()};
  }
  function upgradeWrite(id,next,cost=0){
   const s=G.DB?.save;if(!local()||!['ui','over'].includes(G.Game?.state)||G.Coop?.active)fail('upgrade requires local menu');
   const form=forms().find(f=>f.id===id);if(!form||!G.PKMSVVRegionalOwnershipQA.owned(s[G.PKMSVVRegionalOwnershipQA.FIELD]).some(x=>x.formId===id))fail('form not owned');
   if(!Number.isSafeInteger(s.coins)||!Number.isSafeInteger(cost)||cost<0||s.coins<cost)fail('insufficient coins');
   const old=s[UPGRADE_FIELD],had=Object.hasOwn(s,UPGRADE_FIELD),coins=s.coins;
   const value=JSON.parse(JSON.stringify(old||{schema:1,forms:{}}));value.forms[id]=next;s[UPGRADE_FIELD]=value;s.coins-=cost;
   try{upgradeState(s,id);if(JSON.stringify(s).length>1400000||G.DB.commit(true)!==true)fail('upgrade save failed');}
   catch(e){s.coins=coins;if(had)s[UPGRADE_FIELD]=old;else delete s[UPGRADE_FIELD];throw e;}
   return upgradeState(s,id);
  }
  function buyUpgrade(id,key){const s=G.DB?.save,next=upgradeState(s,id),def=G.Upgrades.BY[key],level=next.levels[key]||0;if(!def||level>=def.max)fail('upgrade maximum');const cost=G.Upgrades.cost(key,level);next.levels[key]=level+1;return upgradeWrite(id,next,cost);}
  function setMovePreference(id,key,value){const next=upgradeState(G.DB?.save,id);if(key==='start')next.start=value;else if(key==='banned')next.banned=value;else fail('invalid move preference');return upgradeWrite(id,next);}
  function actorPerks(id,fallback){
   if(competitive()||G.PKMSVVLegendaryRaidCombatQA?.lanActive?.())return fallback;
   const s=G.DB.save,row=upgradeState(s,id),per=G.Upgrades.perks(row.levels);
   return G.GlobalPower.combine(per,G.GlobalPower.effectiveLevels?.(s)||s.globalUpgrades);
  }
  let nativeStart=null,nativePool=null;
  function installMovePreferences(){
   if(!G.Moves||nativeStart)return;
   nativeStart=G.Moves.startFor;nativePool=G.Moves.poolFor;
   const supported=mon=>forms().some(f=>f.id===mon?.dex)&&!competitive()&&!G.PKMSVVLegendaryRaidCombatQA?.lanActive?.();
   G.Moves.startFor=function(mon,...args){const base=nativeStart.call(this,mon,...args);return supported(mon)?upgradeState(G.DB?.save,mon.dex).start||base:base;};
   G.Moves.poolFor=function(mon,...args){const pool=nativePool.call(this,mon,...args);if(!supported(mon))return pool;const row=upgradeState(G.DB?.save,mon.dex);return pool.filter(k=>!row.banned.includes(k));};
  }
  installMovePreferences();
  function mergeSave(draft,newer,older){
   const next=merge(forms(),newer?.[FIELD],older?.[FIELD]);if(next!==undefined)draft[FIELD]=next;
   // Preserve one coherent, higher-rank receipt chain; never count a receipt twice.
   if(newer?.[RANK_FIELD]!==undefined||older?.[RANK_FIELD]!==undefined){
    const result={schema:1,forms:{}};
    for(const f of forms()){
     const a=rankState(newer,f.id),b=rankState(older,f.id),pick=a.rank>=b.rank?a:b;
     if(a.rank&&b.rank&&(a.base!==b.base||a.branch&&b.branch&&a.branch!==b.branch||
       !(a.used.every(k=>b.used.includes(k))||b.used.every(k=>a.used.includes(k)))))fail('conflicting Rank histories; keep both save exports');
     if(pick.rank)result.forms[f.id]={rank:pick.rank,base:pick.base,branch:a.branch||b.branch||null,used:pick.used};
    }
    draft[RANK_FIELD]=result;
   }
   if(newer?.[UPGRADE_FIELD]!==undefined||older?.[UPGRADE_FIELD]!==undefined){
    const result={schema:1,forms:{}};
    for(const f of forms()){
     const a=upgradeState(newer,f.id),b=upgradeState(older,f.id),levels={...b.levels};
     for(const [k,v] of Object.entries(a.levels))levels[k]=Math.max(v,levels[k]||0);
     // Preferences are one coherent selection. A deliberate clear in the newer
     // save must survive; mixing start/ban from different saves can be invalid.
     const preferences=Object.hasOwn(newer?.[UPGRADE_FIELD]?.forms||{},f.id)?a:b;
     if(Object.keys(levels).length)result.forms[f.id]={levels,start:preferences.start,banned:preferences.banned};
    }
    draft[UPGRADE_FIELD]=result;
    for(const f of forms())upgradeState(draft,f.id);
   }
   return draft;
  }
  return Object.freeze({FIELD,LEVELS,RULES,begin,context,routes,target,name,summary,settle,RANK_FIELD,rankState,rankUp,chooseRankBranch,rankItem,rankMon,UPGRADE_FIELD,upgradeState,movePool,buyUpgrade,setMovePreference,actorPerks,mergeSave});
 }
 return {FIELD,LEVELS,RULES,points,records,merge,forGame};
});
