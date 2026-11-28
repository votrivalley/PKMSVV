/* Big Update QA — signature evolution for actual Legendary/Mythical moves.
 * Local first-pass damage-only calibration; NOT a reconstruction of the
 * original Web's unpublished numerical balance. No new saved move IDs.
 */
G.PKMSVVSignaturePlusQA=(()=>{
 'use strict';
 const ownerMap={
  'plasma-fists':[807],'seed-flare':[492],'judgment':[493],'shadow-force':[487],
  'dragon-ascent':[384],'sunsteel-strike':[791],'sacred-fire':[244,250],
  'diamond-storm':[719],'doom-desire':[385],'glacial-lance':[898],'thousand-arrows':[718],
  'blue-flare':[643],'aeroblast':[249],'moongeist-beam':[792],'psystrike':[150],
  'origin-pulse':[382],'roar-of-time':[483],'photon-geyser':[800],'dynamax-cannon':[890],
  'behemoth-blade':[888],'secret-sword':[647],'malignant-chain':[1025],
  'relic-song':[648],'dark-void':[491],'glaciate':[646],'precipice-blades':[383]
 };
 const OWNERS=Object.freeze(Object.fromEntries(Object.entries(ownerMap).map(([id,dex])=>[id,Object.freeze(dex)])));
 const FACTOR=1.7,NEEDS='atk',moves=G.Moves;
 const tr=(vi,en)=>G.I18n?.lang==='en'?en:vi;
 const known=id=>Object.prototype.hasOwnProperty.call(OWNERS,id);
 function definition(id){
  if(!known(id))return null;
  const d=moves.BY_ID[id],owners=OWNERS[id];
  if(!d?.pkmsvv3dsNative||!Array.isArray(d.only)||d.only.length!==owners.length||
     !owners.every(dex=>d.only.includes(dex))||!['physical','special'].includes(d.cat)||
     !Number.isFinite(d.dmg)||d.dmg<=0||!Number.isInteger(d.maxLvl)||d.maxLvl<2)return null;
  return d;
 }
 function preview(m,statsTaken={}){
  const d=definition(m?.id);
  if(!d||m.def!==d||m.evolved||m.pkmsvvSignaturePlus||m.lvl!==d.maxLvl||
     !Number.isFinite(m.dmg)||m.dmg<=0||!Number.isFinite(m.dmg*FACTOR))return null;
  return {name:d.name+' +',needs:NEEDS,needName:tr('Sức mạnh','Power'),
   text:tr('+70% sát thương chiêu đặc trưng; giữ nguyên hồi chiêu và hiệu ứng.','+70% signature move damage; cooldown and effects unchanged.'),
   ready:!!(Number(statsTaken?.[NEEDS])>0),signaturePlus:true,factor:FACTOR};
 }
 function allowed(p=G.Game?.player){
  if(!p||p!==G.Game?.player||p.dead||p.remote||p.lanBot||G.Coop?.active||
     G.Royale?.active||G.EggRush?.active||G.PKMSVVArenaPvp?.active||
     G.PKMSVVBerryRescue?.active||G.PKMSVVFossilExpedition?.session||
     G.Judgment?.active||['ui','over','ended','idle'].includes(G.Game?.state))return false;
  if(G.PKMSVVArenaSolo?.active)return G.PKMSVVArenaSolo.stage==='prep';
  if(G.PKMSVVChampionArena?.active)return G.PKMSVVChampionArena.stage==='prep';
  if(G.Arena?.active)return false;
  return G.PKMSVVQuickRegion?.active===true;
 }
 function ownedMove(p,m){
  const d=definition(m?.id);
  return !!(d&&allowed(p)&&p.moves?.includes(m)&&d.only.includes(Number(p.mon?.dex??p.dex)));
 }
 function info(m,p=G.Game?.player){return ownedMove(p,m)?preview(m,p.statsTaken):null;}
 function evolve(m,p=G.Game?.player){
  const ev=info(m,p);if(!ev?.ready)return false;
  m.baseName=m.name;m.name=ev.name;m.dmg*=FACTOR;m.evolved=true;m.pkmsvvSignaturePlus=true;
  return true;
 }
 // Catalogue-only prediction for the read-only audit; never mutates a run
 // or claims a real evolution. The native card callback calls evolve().
 function project(m){
  const ev=preview(m,{atk:1});
  return ev?{...m,name:ev.name,dmg:m.dmg*FACTOR,evolved:true,pkmsvvSignaturePlus:true}:null;
 }
 function isEvolutionCard(card){
  return card?.type==='evo'&&typeof card.key==='string'&&card.key.startsWith('evo:')&&known(card.key.slice(4));
 }
 // Exact manifest, not a rarity heuristic; a changed upstream owner or an
 // already implemented official evolution must be reviewed, never overwritten.
 for(const id of Object.keys(OWNERS)){
  if(!definition(id)||moves.EVO?.[id])throw Error('Signature+ source mismatch: '+id);
 }
 const oldInfo=moves.evoInfo,oldEvolve=moves.evolve;
 moves.evoInfo=function(m,...args){return known(m?.id)?info(m):oldInfo.call(this,m,...args);};
 moves.evolve=function(m,...args){return known(m?.id)?evolve(m):oldEvolve.call(this,m,...args);};
 return Object.freeze({OWNERS,FACTOR,NEEDS,definition,preview,allowed,info,evolve,project,isEvolutionCard});
})();
