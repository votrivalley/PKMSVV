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
  const name=id=>forms().find(f=>f.id===id)?.mon?.name;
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
  function mergeSave(draft,newer,older){
   const next=merge(forms(),newer?.[FIELD],older?.[FIELD]);if(next!==undefined)draft[FIELD]=next;return draft;
  }
  return Object.freeze({FIELD,LEVELS,RULES,begin,context,routes,target,name,summary,settle,mergeSave});
 }
 return {FIELD,LEVELS,RULES,points,records,merge,forGame};
});
