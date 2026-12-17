'use strict';
// 4.0 Alpha: isolated Prestige rules, not yet connected to live saves or combat.
function createPrestigeCore(){
 'use strict';
 const MAX_LEVEL=100,MAX_RECEIPTS=512;
 const validId=v=>typeof v==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(v);
 const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
 const eligible=profile=>profile?.chapter10Done===true&&profile.rank===5;
 function tasks(level){
  if(!integer(level,0,MAX_LEVEL-1))return [];
  const n=level+1;
  const third=[
   {id:'explore-clear',goal:1+Math.floor((n-1)/20)},
   {id:'rift-win',goal:1+Math.floor((n-1)/15)},
   {id:'raid-win',goal:1+Math.floor((n-1)/25)},
   {id:'tower-floor',goal:Math.min(50,10+Math.floor((n-1)/10)*5)}
  ][(n-1)%4];
  return [{id:'defeats',goal:500+50*(n-1)},{id:'arena-win',goal:1+Math.floor((n-1)/20)},third];
 }
 function create(instanceId){
  if(!validId(instanceId))throw Error('Invalid Pokemon instance');
  return {schema:1,instanceId,level:0,progress:[0,0,0],receipts:[]};
 }
 function valid(r){
  if(!r||r.schema!==1||!validId(r.instanceId)||!integer(r.level,0,MAX_LEVEL)||!Array.isArray(r.progress)||r.progress.length!==3||!Array.isArray(r.receipts)||r.receipts.length>MAX_RECEIPTS||!r.receipts.every(validId)||new Set(r.receipts).size!==r.receipts.length)return false;
  const t=tasks(r.level);
  return r.level===MAX_LEVEL?r.progress.every(x=>x===0)&&r.receipts.length===0:r.progress.every((v,i)=>integer(v,0,t[i].goal));
 }
 const modes=Object.freeze({
  defeats:['explore','arena-ai','raid-ai','tower-solo'],
  'arena-win':['arena-ai'],
  'explore-clear':['explore'],
  'rift-win':['explore'],
  'raid-win':['raid-ai'],
  'tower-floor':['tower-solo']
 });
 // Caller MUST be a future authenticated/local simulation adapter. A UI,
 // network packet or imported receipt alone must never call this function.
 // Events summarize completed authoritative runs, not individual hit packets.
 function record(r,e){
  if(!valid(r)||r.level===MAX_LEVEL||!e||e.instanceId!==r.instanceId||e.targetLevel!==r.level+1||!validId(e.id)||r.receipts.includes(e.id)||r.receipts.length>=MAX_RECEIPTS)return null;
  const t=tasks(r.level),i=t.findIndex(x=>x.id===e.task);
  if(i<0||!modes[e.task]?.includes(e.mode))return null;
  const isFloor=e.task==='tower-floor',isKills=e.task==='defeats';
  if(!integer(e.amount,1,isKills?100000:isFloor?50:1))return null;
  const progress=r.progress.slice();
  const value=Math.min(t[i].goal,isFloor?Math.max(progress[i],e.amount):progress[i]+e.amount);
  if(value===progress[i])return null;
  progress[i]=value;
  return {...r,progress,receipts:[...r.receipts,e.id]};
 }
 function ready(r,profile){
  return valid(r)&&r.level<MAX_LEVEL&&eligible(profile)&&tasks(r.level).every((t,i)=>r.progress[i]===t.goal);
 }
 function advance(r,profile){
  if(!ready(r,profile))return null;
  return {...r,level:r.level+1,progress:[0,0,0],receipts:[]};
 }
 function bonusBasisPoints(level){
  if(!integer(level,0,MAX_LEVEL))throw Error('Invalid Prestige level');
  return level*20;
 }
 // Preview calculation only: no combat stat changes are wired in this phase.
 function multiplier(level,mode){
  const bp=bonusBasisPoints(level);
  return ['explore','arena-ai','raid-ai','tower-solo'].includes(mode)?1+bp/10000:1;
 }
 const towerCost=level=>level>=MAX_LEVEL?0:10+5*Math.floor(level/10);
 return Object.freeze({towerCost,MAX_LEVEL,MAX_RECEIPTS,eligible,tasks,create,valid,record,ready,advance,bonusBasisPoints,multiplier});
}
module.exports=createPrestigeCore();
