/* Local regional encounter QA. Explicit fixture spawning only: no public
 * map spawn rate, shop, network, capture item, or release enablement.
 */
(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root&&root.G)root.G.PKMSVVRegionalEncountersQA=api.forGame(root.G);
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const REGION=Object.freeze({alola:6,galar:7,hisui:7,paldea:8});
 const fail=msg=>{throw Error('Regional encounter: '+msg);};
 function forGame(G){
  const records=new WeakMap(),pending=new Map(),MAX_PENDING=32;
  const actors=()=>G.PKMSVVRegionalActorsQA,ownership=()=>G.PKMSVVRegionalOwnershipQA;
  function local(){return G.DB?.mode==='local'&&!G.DB?.guest&&!!G.DB?.save;}
  function context(){
   const region=G.PKMSVVQuickRegion,index=region?.selectedRegion,p=G.Game?.player;
   if(!local()||G.Game?.state!=='playing'||region?.active!==true||!Number.isInteger(index)||!p||p.dead||p.remote||
      G.Coop?.active||G.Rift?.inArena||G.Judgment?.active||G.PKMSVVChampionArena?.active||
      G.PKMSVVArenaSolo?.active||G.PKMSVVArenaPvp?.active||G.Arena?.active||G.Royale?.active||G.EggRush?.active)
    return null;
   return {index,p,profile:G.DB.save};
  }
  function validActor(e,r){
   const i=r.identity;
   return actors()?.isEnemy(e)===true&&e.regionalIdentity===r.actorIdentity&&e.dex===i.formId&&e.def?.dex===i.formId&&
     e.anim?.dex===i.formId&&e.shiny===i.shiny&&e.anim?.shiny===i.shiny&&
     !e.remote&&!e.boss&&!e.legend&&!e.judge&&!e.friendly&&!e.pkmsvvFriendly;
  }
  function isRegionEnemy(e,index){
   const r=records.get(e),c=context();
   return !!r&&!!c&&r.index===index&&c.index===index&&r.profile===c.profile&&r.player===c.p&&validActor(e,r);
  }
  function spawn(identity,x,y){
   const c=context();if(!c)fail('active solo Explore required');
   const f=actors().resolve(identity);
   if(REGION[f.region]!==c.index)fail('wrong region');
   if(pending.size>=MAX_PENDING)fail('retry unsaved captures first');
   if(!Number.isFinite(x)||!Number.isFinite(y)||Math.hypot(x-c.p.x,y-c.p.y)>360)fail('invalid encounter position');
   // Provisional controlled QA encounter, not a balanced wild spawn table.
   const def={hp:Math.max(25,Math.round(f.mon.hp)),spd:f.mon.spd*.55,dmg:Math.max(1,f.mon.atk*4),xp:0,behavior:'chase'};
   const e=actors().createEnemy(identity,def,x,y,{hp:1,spd:1,dmg:1});
   if(!G.World.isFree(x,y,Math.max(12,e.r)))fail('blocked encounter position');
   const uuid=globalThis.crypto?.randomUUID?.();
   if(typeof uuid!=='string'||!/^[a-f0-9-]{36}$/.test(uuid))fail('receipt entropy unavailable');
   const event={receipt:'regional:'+uuid+':1',baseDex:f.baseDex,formId:f.id,shiny:identity.shiny};
   const r={index:c.index,profile:c.profile,player:c.p,identity:{baseDex:f.baseDex,formId:f.id,shiny:identity.shiny},
     actorIdentity:e.regionalIdentity,event,state:'armed'};
   records.set(e,r);
   try{
    G.EnemyMgr.add(e);
    if(G.EnemyMgr.get(e.id)!==e||!isRegionEnemy(e,c.index))fail('native manager identity changed');
    return e;
   }catch(err){records.delete(e);throw err;}
  }
  function settle(r){
   if(r.profile!==G.DB?.save||!local())return false;
   try{
    const result=ownership().persistLocalReceipt(r.event);
    r.state='settled';pending.delete(r.event.receipt);return result;
   }catch(_){r.state='pending';pending.set(r.event.receipt,r);return false;}
  }
  // Called only at native Enemy.die after dead=true, before generic loot
  // and onShinyCaught. A tagged regional enemy must NEVER fall through to
  // national ownership, even when a capture fails or is out of scope.
  function onDeath(e){
   if(actors()?.isEnemy(e)!==true)return false;
   const r=records.get(e),c=context();
   if(!r||r.state!=='armed'||!c||!validActor(e,r)||c.profile!==r.profile||
      c.p!==r.player||c.index!==r.index||e.dead!==true||!(e.hp<=0)||G.EnemyMgr?.get(e.id)!==e)
    return true;
   if(pending.size>=MAX_PENDING){r.state='rejected';return true;}
   r.state='defeated';settle(r);return true;
  }
  function retryPending(){
   if(!local())return {saved:0,pending:0};
   let saved=0,left=0;
   for(const r of [...pending.values()]){
    if(r.profile!==G.DB.save)continue;
    if(settle(r))saved++;else left++;
   }
   return {saved,pending:left};
  }
  function status(e){return records.get(e)?.state||null;}
  return Object.freeze({spawn,isRegionEnemy,onDeath,retryPending,status});
 }
 return {REGION,forGame};
});
