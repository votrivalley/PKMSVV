/* Persistent local Solo Explore regional partner.
 * Keep a validated independent identity in the native save. The national
 * partner remains the fallback for modes without regional support.
 */
(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root&&root.G)root.G.PKMSVVRegionalSelectionQA=api.forGame(root.G);
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 function forGame(G){
  const FIELD='pkmsvvRegionalPartner';
  const local=()=>G.DB?.mode==='local'&&!G.DB?.guest&&!!G.DB?.save;
  const competitive=()=>!!(G.Coop?.active||G.PKMSVVChampionArena?.active||G.PKMSVVArenaSolo?.active||
   G.PKMSVVArenaPvp?.active||G.Arena?.active||G.Royale?.active||G.EggRush?.active||G.PKMSVVBerryRescue?.active||
   G.PKMSVVFossilCoop?.active||G.Rift?.inArena||G.Judgment?.active);
  function checked(s,i){
   if(!local()||s!==G.DB.save)throw Error('Regional selection requires local solo Explore');
   const f=G.PKMSVVRegionalActorsQA.resolve(i),a=G.PKMSVVRegionalOwnershipQA;
   const r=a.owned(s[a.FIELD]).find(x=>x.formId===f.id);
   if(!r?.[i.shiny?'shiny':'normal'])throw Error('Regional variant not owned');
   return {baseDex:f.baseDex,formId:f.id,shiny:i.shiny};
  }
  function write(s,next){
   if(!local()||s!==G.DB.save)throw Error('Regional selection requires local solo Explore');
   const had=Object.hasOwn(s,FIELD),before=s[FIELD];
   if(next===null)delete s[FIELD];else s[FIELD]=next;
   try{
    if(G.DB.commit(true)!==true)throw Error('Regional selection save failed');
   }catch(err){if(had)s[FIELD]=before;else delete s[FIELD];throw err;}
  }
  function select(i){
   if(!['ui','over'].includes(G.Game?.state)||competitive())throw Error('Select regional form in menu');
   const s=G.DB.save,identity=checked(s,i);
   const next={...identity,partner:Number(s.partner),partnerShiny:!!s.partnerShiny};
   const old=current();
   if(!old||old.formId!==identity.formId||old.shiny!==identity.shiny)write(s,next);
   return {...identity};
  }
  function current(){
   const s=G.DB?.save,r=s?.[FIELD];
   if(!local()||!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).length!==5||
      r.partner!==Number(s.partner)||r.partnerShiny!==!!s.partnerShiny)return null;
   try{return checked(s,{baseDex:r.baseDex,formId:r.formId,shiny:r.shiny});}catch(_){return null;}
  }
  function clear(){
   const s=G.DB?.save;if(!s||!Object.hasOwn(s,FIELD))return false;
   write(s,null);return true;
  }
  // Normal modes keep the canonical partner without erasing the preferred
  // Explore form. No mutation while starting or finishing a run.
  function take(s,coop){
   const i=current(),region=G.PKMSVVQuickRegion,idx=region?.selectedRegion;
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
