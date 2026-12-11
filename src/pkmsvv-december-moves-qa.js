/* December skill expansion, wave 1: original SVV implementation using
 * reviewed numeric profiles; upstream JPTER78 credited. QA ONLY.
 * No remote code or third-party art. Existing five-rank native families,
 * preserved English names, bilingual descriptions, no old ID replacement.
 */
G.PKMSVVDecemberMovesQA=(()=>{
 'use strict';
 const data=/*PKMSVV_DECEMBER_PROFILE_DATA*/null;
 const moves=G.Moves,port=G.PKMSVV3DSMoveFamilies;
 const tr=(vi,en)=>G.PKMSVVLocale?.text?.(vi,en)??(G.I18n?.lang==='en'?en:vi);
 const step=(vi,en,m)=>({get t(){return tr(vi,en);},m});
 const dmg=()=>step('+40% sát thương','+40% damage',{dmg:1.4});
 const cd=()=>step('-25% hồi chiêu','-25% cooldown',{cd:.75});
 function ladder(d){
  if(d.kind==='projectile'||d.kind==='homing')return [
   step('+1 đạn, tăng độ tỏa','+1 projectile, wider spread',{count:1,spread:1.3}),dmg(),cd(),
   step('+1 đạn và +1 xuyên','+1 projectile and +1 pierce',{count:1,pierce:1})];
  if(d.kind==='cone')return [step('+3 đạn','+3 projectiles',{count:3}),dmg(),step('+30% tầm bay','+30% projectile lifetime',{life:1.3}),step('+3 đạn và +1 xuyên','+3 projectiles and +1 pierce',{count:3,pierce:1})];
  if(d.kind==='melee')return [dmg(),step('+25% tầm đánh','+25% reach',{radius:1.25}),cd(),step('+50% sát thương, quét 360°','+50% damage, 360° sweep',{dmg:1.5,arc:6.2832/d.arc})];
  if(d.kind==='dash')return [dmg(),step('+30% khoảng cách','+30% distance',{radius:1.3}),cd(),step('+60% sát thương, +40% bề ngang','+60% damage, +40% width',{dmg:1.6,width:1.4})];
  throw Error('Unsupported December family '+d.kind);
 }
 if(!data||data.qaOnly!==true||data.schema!==1||data.baseline!==176||data.profiles.length!==15||!port||!moves||moves.ALL.length!==data.baseline)throw Error('December wave 1 baseline unavailable');
 const old=Object.fromEntries(moves.ALL.map(d=>[d.id,d]));
 const ids=new Set(),defs=data.profiles.map(p=>{
  if(ids.has(p.id)||moves.BY_ID[p.id]||!['physical','special'].includes(p.cat)||!p.stats||!(p.stats.cd>0)||!(p.stats.dmg>0))throw Error('Invalid December move '+p.id);
  ids.add(p.id);
  const d={id:p.id,name:p.name,type:p.type,kind:p.kind,cat:p.cat,...p.stats,pkmsvvDecemberQA:true,get desc(){return tr(p.vi,p.en);}};
  if(p.only)d.only=p.only.slice();
  if(['projectile','homing'].includes(d.kind)){d.count??=1;d.spread??=.12;d.pierce??=0;}
  if(d.kind==='cone')d.pierce??=0;
  d.ups=ladder(d);return d;
 });
 const count=port.addDefs(defs);
 if(count!==defs.length||moves.ALL.length!==data.baseline+count||Object.entries(old).some(([id,d])=>moves.BY_ID[id]!==d))throw Error('December registration changed original catalogue');
 // QA-only Solo learning. Preserve original pool and existing 3DS restrictions.
 // No TM inventory or save schema changes in this wave.
 const prior=moves.poolFor;
 moves.poolFor=function(mon,...args){
  const list=prior.call(this,mon,...args);
  const restricted=G.Coop?.active||G.Royale?.active||G.EggRush?.active||G.Arena?.active||G.PKMSVVArenaPvp?.active||G.PKMSVVArenaSolo?.active||G.PKMSVVChampionArena?.active||G.PKMSVVBerryRescue?.active||G.PKMSVVFossilExpedition?.session||G.PKMSVVLegendaryRaidCombatQA?.active;
  return restricted?list.filter(id=>!ids.has(id)):list;
 };
 return Object.freeze({count,ids:Object.freeze([...ids]),sourceVersion:data.source.version,qaOnly:true});
})();
