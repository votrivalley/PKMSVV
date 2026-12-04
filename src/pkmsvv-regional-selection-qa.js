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
  const FIELD='pkmsvvRegionalPartner',TEAM='pkmsvvRegionalTeam6';
  const local=()=>G.DB?.mode==='local'&&!G.DB?.guest&&!!G.DB?.save;
  const competitive=()=>!!(G.Coop?.active||G.PKMSVVChampionArena?.active||G.PKMSVVArenaSolo?.active||
   G.PKMSVVArenaPvp?.active||G.Arena?.active||G.Royale?.active||G.EggRush?.active||G.PKMSVVBerryRescue?.active||
   G.PKMSVVFossilCoop?.active||G.Rift?.inArena||G.Judgment?.active);
  function ownedIdentity(s,i){
   const f=G.PKMSVVRegionalActorsQA.resolve(i),a=G.PKMSVVRegionalOwnershipQA;
   const r=a.owned(s[a.FIELD]).find(x=>x.formId===f.id);
   if(!r?.[i.shiny?'shiny':'normal'])throw Error('Regional variant not owned');
   return {baseDex:f.baseDex,formId:f.id,shiny:i.shiny};
  }
  function checked(s,i){
   if(!local()||s!==G.DB.save)throw Error('Regional selection requires local solo Explore');
   return ownedIdentity(s,i);
  }
  function refreshHome(){
   try{G.PKMSVVMenuCleanQA?.restorePartner?.();}
   catch(err){console.warn('[Regional home portrait]',err);}
  }
  function write(s,next,field=FIELD){
   if(!local()||s!==G.DB.save)throw Error('Regional selection requires local solo Explore');
   const had=Object.hasOwn(s,field),before=s[field];
   if(next===null)delete s[field];else s[field]=next;
   try{
    if(G.DB.commit(true)!==true)throw Error('Regional selection save failed');
   }catch(err){if(had)s[field]=before;else delete s[field];throw err;}
  }
  const identityKey=i=>i.formId+':'+Number(i.shiny);
  function readTeam(s){
   const raw=s?.[TEAM];if(raw===undefined)return [];
   if(!Array.isArray(raw)||raw.length>6)throw Error('Invalid regional ready team; keep save unchanged');
   const seen=new Set();
   return raw.map(i=>{
    if(!i||Object.keys(i).length!==3)throw Error('Invalid regional team identity');
    const v=ownedIdentity(s,i),k=identityKey(v);
    if(seen.has(k))throw Error('Duplicate regional team identity');
    seen.add(k);return v;
   });
  }
  function team(s=G.DB?.save){
   try{return readTeam(s);}catch(_){return [];}
  }
  const FAVORITES='pkmsvvRegionalFavorites';
  function favorites(s=G.DB?.save){const raw=s?.[FAVORITES];if(raw===undefined)return [];if(!Array.isArray(raw)||raw.length>57||new Set(raw).size!==raw.length||raw.some(id=>!G.PKMSVV_REGIONAL_FORMS_QA?.forms?.some(f=>f.id===id)))throw Error('Invalid regional favorites');return raw.slice();}
  function toggleFavorite(id){
   if(!['ui','over'].includes(G.Game?.state)||G.Coop?.active)throw Error('Favorite requires menu');
   const s=G.DB?.save,list=favorites(s);if(!G.PKMSVVRegionalOwnershipQA.owned(s?.[G.PKMSVVRegionalOwnershipQA.FIELD]).some(f=>f.formId===id))throw Error('Form not owned');
   const idx=list.indexOf(id);if(idx<0)list.push(id);else list.splice(idx,1);write(s,list,FAVORITES);return idx<0;
  }
  function toggleTeam(i){
   if(!['ui','over'].includes(G.Game?.state)||G.Coop?.active)throw Error('Select regional form in menu');
   const s=G.DB.save,v=checked(s,i),list=readTeam(s),idx=list.findIndex(x=>identityKey(x)===identityKey(v));
   if(idx>=0)list.splice(idx,1);
   else{
    if(list.length+(G.PKMSVVBoxHub?.team(s).length||0)>=6)throw Error('Team of six is full');
    list.push(v);
   }
   write(s,list,TEAM);
   return {team:list,added:idx<0};
  }
  function select(i){
   // A stale end-of-match arena/Rift flag must not prevent a menu choice.
   // Actual native run dispatch below still excludes unsupported modes.
   if(!['ui','over'].includes(G.Game?.state)||G.Coop?.active)throw Error('Select regional form in menu');
   const s=G.DB.save,identity=checked(s,i);
   const next={...identity,partner:Number(s.partner),partnerShiny:!!s.partnerShiny};
   const old=current();
   if(!old||old.formId!==identity.formId||old.shiny!==identity.shiny)write(s,next);
   refreshHome();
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
   write(s,null);refreshHome();return true;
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
   return G.PKMSVVRegionalActorsQA.createPlayer(i,G.PKMSVVRegionalProgressionQA?.actorPerks?.(i.formId,perks)||perks);
  }
  return Object.freeze({select,current,clear,take,create,team,toggleTeam,favorites,toggleFavorite});
 }
 return {forGame};
});
