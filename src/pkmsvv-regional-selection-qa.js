/* One-use, local Explore-only regional selection in isolated QA.
 * Do not replace save.partner, change national ownership or persist a
 * regional visual ID in a national species table. Selection is session-only.
 */
(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root&&root.G)root.G.PKMSVVRegionalSelectionQA=api.forGame(root.G);
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 function forGame(G){
  let selected=null;
  const local=()=>G.DB?.mode==='local'&&!G.DB?.guest&&!!G.DB?.save;
  const competitive=()=>!!(G.Coop?.active||G.PKMSVVChampionArena?.active||G.PKMSVVArenaSolo?.active||
   G.PKMSVVArenaPvp?.active||G.Arena?.active||G.Royale?.active||G.EggRush?.active||G.PKMSVVBerryRescue?.active||
   G.PKMSVVFossilCoop?.active||G.Rift?.inArena||G.Judgment?.active);
  function checked(s,i){
   if(!local()||s!==G.DB.save||competitive())throw Error('Regional selection requires local solo Explore');
   const f=G.PKMSVVRegionalActorsQA.resolve(i),a=G.PKMSVVRegionalOwnershipQA;
   const r=a.owned(s[a.FIELD]).find(x=>x.formId===f.id);
   if(!r?.[i.shiny?'shiny':'normal'])throw Error('Regional variant not owned');
   return {baseDex:f.baseDex,formId:f.id,shiny:i.shiny};
  }
  function select(i){
   if(!['ui','over'].includes(G.Game?.state))throw Error('Select regional form in menu');
   const s=G.DB.save,identity=checked(s,i);
   selected={profile:s,identity:Object.freeze(identity),partner:s.partner,partnerShiny:!!s.partnerShiny};
   return {...identity};
  }
  function current(){
   if(!selected)return null;
   const s=G.DB?.save;
   if(s!==selected.profile||s?.partner!==selected.partner||!!s?.partnerShiny!==selected.partnerShiny){
    selected=null;return null;
   }
   try{return checked(s,selected.identity);}catch(_){selected=null;return null;}
  }
  function clear(){const had=!!selected;selected=null;return had;}
  // Called at native startRun, after QuickRegion has armed the region and
  // any Berry modal has resolved. Other modes consume nothing, clear stale
  // selection, and retain their existing national partner.
  function take(s,coop){
   const i=current();clear();
   const region=G.PKMSVVQuickRegion,idx=region?.selectedRegion;
   if(!i||coop||s!==G.DB?.save||region?.active!==true||!Number.isInteger(idx)||idx<0||idx>9||competitive())return null;
   return i;
  }
  function create(i,perks){
   if(!i)return null;
   checked(G.DB.save,i);
   return G.PKMSVVRegionalActorsQA.createPlayer(i,perks);
  }
  return Object.freeze({select,current,clear,take,create});
 }
 return {forGame};
});
