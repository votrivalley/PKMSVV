/* Alpha-only transactional persistence adapter. No gameplay event producer yet. */
(function(){
 'use strict';
 const core=G.PKMSVVPrestigeV4,key='pkmsvvV4Prestige';
 function change(id,operation){
  const s=G.DB?.save,box=G.PKMSVVBoxHub;
  if(!box?.valid(s)||typeof G.DB.commit!=='function'||typeof id!=='string')return false;
  const it=box.item(s,id);if(!it)return false;
  const profile={chapter10Done:s.pkmsvvChapter10Done===true,rank:box.rankOverview(s,it).rank};
  if(!core.eligible(profile))return false;
  const old=s[key],had=Object.hasOwn(s,key);
  if(had&&(!old||typeof old!=='object'||Array.isArray(old)))return false;
  if(old&&Object.entries(old).some(([k,v])=>!core.valid(v)||v.instanceId!==k))return false;
  let row;try{row=Object.hasOwn(old||{},id)?old[id]:core.create(id);}catch(_){return false;}
  const next=operation(row,profile);if(!next||!core.valid(next))return false;
  const map={...old,[id]:next};
  try{
   const draft={...s,[key]:map};
   if(JSON.stringify(draft).length>(G.PKMSVVBox2?.MAX_SAVE_CHARS||1400000))return false;
   s[key]=map;
   if(G.DB.commit(true)===false)throw Error('commit failed');
   return true;
  }catch(_){if(had)s[key]=old;else delete s[key];return false;}
 }
 // Only future authoritative local run adapters may supply events.
 function recordLocalRun(event){return event&&change(event.instanceId,row=>core.record(row,event));}
 function advance(id){return change(id,(row,profile)=>core.advance(row,profile));}
 const arenaRuns=new WeakMap();
 function beginArena(player,id){
  const s=G.DB?.save,box=G.PKMSVVBoxHub,it=box?.item(s,id);
  if(!player||!it||G.Coop?.active||!core.eligible({chapter10Done:s.pkmsvvChapter10Done===true,rank:box.rankOverview(s,it).rank}))return false;
  const row=s[key]?.[id];if(row&&!core.valid(row))return false;
  if((row?.level||0)>=core.MAX_LEVEL)return false;
  const receipt=globalThis.crypto?.randomUUID?.();if(!receipt)return false;
  arenaRuns.set(player,{s,id,targetLevel:(row?.level||0)+1,receipt});return true;
 }
 function finishArena(player,id,win){
  const run=player&&arenaRuns.get(player);if(!run)return false;
  arenaRuns.delete(player);
  if(win!==true||G.Coop?.active||run.s!==G.DB?.save||run.id!==id)return false;
  return recordLocalRun({id:run.receipt,instanceId:id,targetLevel:run.targetLevel,task:'arena-win',mode:'arena-ai',amount:1});
 }
 function cancelArena(player){if(player)arenaRuns.delete(player);}
 G.PKMSVVV4PrestigeStore=Object.freeze({recordLocalRun,advance,beginArena,finishArena,cancelArena});
})();
