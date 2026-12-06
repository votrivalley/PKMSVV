/* Real Rift target: pick once before arena broadcast or Enemy construction.
 * e.legend is a legacy combat/reward role, NOT a species rarity. */
G.PKMSVVRiftRoster=(()=>{
 'use strict';
 const EPIC_RATE=.25,UNDISCOVERED_WEIGHT=1.5;
 const bounds=[[1,151],[152,251],[252,386],[387,493],[494,649],[650,721],[722,809],[810,905],[906,1025]];
 function region(){
  const q=G.PKMSVVQuickRegion;
  if(!q?.active)return -1; // Survival/Co-op without a selected Gen.
  const i=q.selectedRegion;return Number.isInteger(i)&&i>=0&&i<=9?i:-2;
 }
 function isAllowed(dex,index=region()){
  const id=Number(dex),p=G.DEX_BY?.[id],meta=G.SPRITE_META?.[id];
  if(!Number.isInteger(id)||id<1||id>1025||!p||![3,4].includes(Number(p.rarity))||p.leg||p.legendary||
     !meta?.a?.Idle||!meta?.a?.Walk||!Array.isArray(p.types)||!p.types.length||
     G.PKMSVVBigUpdateQA?.isEggOnly?.(id)||G.PKMSVVFossils?.isFossilDex?.(id))return false;
  if(index===-1)return true;
  if(!Number.isInteger(index)||index<0||index>9)return false;
  if(index<9&&(id<bounds[index][0]||id>bounds[index][1]))return false;
  return G.PKMSVVQuickRegion?.isAllowed?.(id,index)===true;
 }
 function pool(index=region(),tier){
  return (G.DEX||[]).filter(p=>p&&Number(p.rarity)===tier&&isAllowed(p.dex,index));
 }
 function pick(forceType=null,random=Math.random){
  const index=region(),tier=random()<EPIC_RATE?4:3;
  let list=pool(index,tier);
  if(!list.length)list=pool(index,tier===4?3:4);
  if(!list.length)return null; // Never import a different Gen or Legendary.
  const typed=forceType&&list.filter(p=>p.types.includes(forceType));if(typed?.length)list=typed;
  const s=G.DB?.save;
  // A small per-species bonus within the chosen tier, never a guaranteed new
  // encounter. Fully unlocked pools remain uniformly random; rarity stays 75/25.
  const weights=list.map(p=>G.PKMSVVDexDefeats?.unlocked?.(s,p.dex)?1:UNDISCOVERED_WEIGHT);
  let roll=random()*weights.reduce((a,b)=>a+b,0);
  for(let i=0;i<list.length;i++){roll-=weights[i];if(roll<0)return list[i];}
  return list[list.length-1];
 }
 function isArenaTarget(dex,index=region()){
  const a=G.Rift?.arena;
  return !!(G.Rift?.inArena&&a?.phase==='fight'&&Number(a.dex)===Number(dex)&&isAllowed(dex,index));
 }
 return Object.freeze({EPIC_RATE,UNDISCOVERED_WEIGHT,region,isAllowed,pool,pick,isArenaTarget});
})();
