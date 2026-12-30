/* December skill expansion, waves 1–4: original SVV implementation using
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
  const radius=(factor=1.3)=>step('+'+Math.round((factor-1)*100)+'% phạm vi','+'+Math.round((factor-1)*100)+'% radius',{radius:factor});
  const hits=n=>step('+'+n+' nhịp đánh','+'+n+' strikes',{count:n});
  const last=(vi,en,m)=>step(vi,en,m);
  // Reuse the established SVV family ladders; base numbers are the exact
  // upstream literal data, these ladders are not claimed December parity.
  if(d.kind==='punch')return [dmg(),hits(1),cd(),last('+50% sát thương và +20% tầm đánh','+50% damage, +20% reach',{dmg:1.5,radius:1.2})];
  if(d.kind==='cross')return [dmg(),radius(),cd(),last('+50% sát thương, +40% bề ngang','+50% damage, +40% width',{dmg:1.5,width:1.4})];
  if(d.kind==='storm')return [hits(2),step('+45% sát thương','+45% damage',{dmg:1.45}),cd(),last('+2 tia và +30% phạm vi','+2 strikes, +30% radius',{count:2,radius:1.3})];
  if(d.kind==='scissor')return [dmg(),radius(1.25),cd(),last('+50% sát thương, +30% góc chém','+50% damage, +30% arc',{dmg:1.5,arc:1.3})];
  if(d.kind==='blitz')return [hits(1),step('+45% sát thương','+45% damage',{dmg:1.45}),cd(),last('+2 đòn, +30% sát thương','+2 strikes, +30% damage',{count:2,dmg:1.3})];
  if(d.kind==='leap')return [dmg(),radius(),cd(),last('+50% sát thương, +30% tầm nhảy','+50% damage, +30% leap reach',{dmg:1.5,range:1.3})];
  if(d.kind==='charge')return [step('+45% sát thương','+45% damage',{dmg:1.45}),last('+30% tầm và bề ngang','+30% range and width',{radius:1.3,width:1.3}),last('-30% tụ lực, -20% hồi chiêu','-30% charge, -20% cooldown',{charge:.7,cd:.8}),step('+50% sát thương','+50% damage',{dmg:1.5})];
  if(d.kind==='meteor')return [hits(1),step('+45% sát thương','+45% damage',{dmg:1.45}),radius(),last('+2 đòn và -20% hồi chiêu','+2 strikes, -20% cooldown',{count:2,cd:.8})];
  if(d.kind==='quake')return [hits(2),step('+45% sát thương','+45% damage',{dmg:1.45}),radius(1.25),last('-25% hồi chiêu, +2 sóng','-25% cooldown, +2 waves',{cd:.75,count:2})];
  if(d.kind==='vortex')return [dmg(),radius(),last('+50% thời gian','+50% duration',{dur:1.5}),last('Hút mạnh hơn, +40% sát thương','Stronger pull, +40% damage',{pull:1.4,dmg:1.4})];
  if(d.kind==='shove')return [dmg(),radius(1.25),cd(),last('+50% sát thương và lực đẩy','+50% damage and knockback',{dmg:1.5,knock:1.5})];
  if(d.kind==='spin')return [dmg(),radius(1.25),hits(1),last('-25% hồi chiêu, +30% sát thương','-25% cooldown, +30% damage',{cd:.75,dmg:1.3})];
  if(d.kind==='tremor')return [dmg(),radius(1.2),cd(),last('+50% sát thương, +20% phạm vi','+50% damage, +20% radius',{dmg:1.5,radius:1.2})];
  if(d.kind==='stun')return [dmg(),radius(1.25),last('+50% thời gian choáng','+50% stun duration',{stun:1.5}),last('-25% hồi chiêu, +30% sát thương','-25% cooldown, +30% damage',{cd:.75,dmg:1.3})];
  // These additional native families are deliberately Alpha-only. Their
  // five-rank ladders are SVV balance adaptations, not upstream parity.
  if(d.pkmsvvV4Support){
   if(d.kind==='guard')return [last('+20% thời gian bảo vệ','+20% guard duration',{dur:1.2}),last('-10% hồi chiêu','-10% cooldown',{cd:.9}),last('+20% thời gian bảo vệ','+20% guard duration',{dur:1.2}),last('-10% hồi chiêu','-10% cooldown',{cd:.9})];
   if(d.kind==='rest')return [last('+20% lượng hồi','+20% healing',{amount:1.2}),last('-20% hồi chiêu','-20% cooldown',{cd:.8}),last('-20% thời gian nghỉ','-20% rest duration',{dur:.8}),last('+25% lượng hồi','+25% healing',{amount:1.25})];
   if(d.kind==='buff')return [last('+25% lượng hồi','+25% healing',{amount:1.25}),last('+25% thời gian','+25% duration',{dur:1.25}),last('-20% hồi chiêu','-20% cooldown',{cd:.8}),last('+25% lượng hồi','+25% healing',{amount:1.25})];
  }
  if(d.pkmsvvV4Alpha){
   if(d.kind==='nova')return [hits(2),dmg(),cd(),last('+2 đạn và +1 xuyên','+2 projectiles and +1 pierce',{count:2,pierce:1})];
   if(d.kind==='aura')return [dmg(),radius(1.25),cd(),last('+50% sát thương và +20% phạm vi','+50% damage and +20% radius',{dmg:1.5,radius:1.2})];
   if(d.kind==='beam')return [dmg(),last('+30% tầm tia','+30% beam reach',{radius:1.3}),cd(),last('+50% sát thương và +30% bề ngang','+50% damage and +30% width',{dmg:1.5,width:1.3})];
   if(d.kind==='chain')return [dmg(),hits(1),cd(),last('+50% sát thương và +25% tầm lan','+50% damage and +25% chain reach',{dmg:1.5,radius:1.25})];
   if(d.kind==='mine')return [dmg(),radius(),cd(),last('+50% sát thương và +1 bẫy','+50% damage and +1 trap',{dmg:1.5,count:1})];
   if(d.kind==='hitrun')return [dmg(),radius(1.2),cd(),last('+30% sát thương và +20% khoảng lùi','+30% damage and +20% retreat',{dmg:1.3,range:1.2})];
   if(d.kind==='dive')return [dmg(),radius(1.25),last('-20% tụ lực và -20% hồi chiêu','-20% windup and -20% cooldown',{dur:.8,cd:.8}),last('+40% sát thương và +20% tầm','+40% damage and +20% reach',{dmg:1.4,range:1.2})];
   if(['terrain','trail'].includes(d.kind))return [dmg(),radius(1.2),last('+30% thời gian tồn tại','+30% duration',{dur:1.3}),last('+40% sát thương và -20% hồi chiêu','+40% damage and -20% cooldown',{dmg:1.4,cd:.8})];
   if(d.kind==='geyser')return [dmg(),radius(1.25),last('+25% thời gian, phun nhanh hơn','+25% duration and faster pulses',{dur:1.25,rate:.8}),last('+50% sát thương và -20% hồi chiêu','+50% damage and -20% cooldown',{dmg:1.5,cd:.8})];
   if(d.kind==='hammer')return [dmg(),radius(1.25),last('-30% tụ lực và -20% hồi chiêu','-30% charge and -20% cooldown',{charge:.7,cd:.8}),last('+50% sát thương và +30% tầm','+50% damage and +30% reach',{dmg:1.5,range:1.3})];
   if(d.kind==='boomerang')return [dmg(),radius(),cd(),last('+1 đạn và +30% sát thương','+1 projectile and +30% damage',{count:1,dmg:1.3})];
   if(d.kind==='wave')return [dmg(),last('+20% bề ngang','+20% wave width',{width:1.2}),cd(),last('+30% tầm và +30% sát thương','+30% reach and +30% damage',{radius:1.3,dmg:1.3})];
   if(d.kind==='bounce')return [step('+1 lần nảy','+1 rebound',{bounce:1}),dmg(),cd(),last('+50% sát thương và +1 lần nảy','+50% damage and +1 rebound',{dmg:1.5,bounce:1})];
  }
  throw Error('Unsupported December family '+d.kind);
 }
 const v4Count=data?.v4Preview===true&&data.v4Count===84?84:0;
 if(!data||data.qaOnly!==true||data.schema!==1||data.baseline!==176||data.profiles.length!==105+v4Count||data.waveCounts?.join(',')!=='15,45,20,25'||!port||!moves||moves.ALL.length!==data.baseline)throw Error('December wave baseline unavailable');
 const v4Ids=new Set(v4Count?data.profiles.slice(105).map(p=>p.id):[]);
 const old=Object.fromEntries(moves.ALL.map(d=>[d.id,d]));
 const ids=new Set(),defs=data.profiles.map(p=>{
  if(ids.has(p.id)||moves.BY_ID[p.id]||!['physical','special'].includes(p.cat)||!p.stats||!(p.stats.cd>0)||!(p.support===true&&v4Ids.has(p.id)?['guard','rest','buff'].includes(p.kind)&&p.stats.dmg===0:p.stats.dmg>0))throw Error('Invalid December move '+p.id);
  ids.add(p.id);
  const d={id:p.id,name:p.name,type:p.type,kind:p.kind,cat:p.cat,...p.stats,pkmsvvDecemberQA:true,...(v4Ids.has(p.id)?{pkmsvvV4Alpha:true,...(p.support===true?{pkmsvvV4Support:true}:{})}:{}),get desc(){return tr(p.vi,p.en);}};
  if(p.only)d.only=p.only.slice();
  if(['projectile','homing'].includes(d.kind)){d.count??=1;d.spread??=.12;d.pierce??=0;}
  if(d.kind==='cone'||(d.pkmsvvV4Alpha&&['nova','bounce'].includes(d.kind)))d.pierce??=0;
  if(d.pkmsvvV4Alpha&&d.kind==='bounce'){d.count??=1;d.spread??=.12;}
  d.ups=ladder(d);return d;
 });
 const count=port.addDefs(defs);
 if(count!==defs.length||moves.ALL.length!==data.baseline+count||Object.entries(old).some(([id,d])=>moves.BY_ID[id]!==d))throw Error('December registration changed original catalogue');
 // QA-only Solo learning. Preserve original pool and existing 3DS restrictions.
 // No TM inventory or save schema changes in this wave.
 const restricted=()=>!!(G.Coop?.active||G.Royale?.active||G.EggRush?.active||G.Arena?.active||G.PKMSVVArenaPvp?.active||G.PKMSVVArenaSolo?.active||G.PKMSVVChampionArena?.active||G.PKMSVVBerryRescue?.active||G.PKMSVVFossilExpedition?.session||G.PKMSVVLegendaryRaidCombatQA?.active);
 const prior=moves.poolFor;
 moves.poolFor=function(mon,...args){
  const list=prior.call(this,mon,...args);
  return restricted()?list.filter(id=>!ids.has(id)):list;
 };
 // SVV recoil adaptation: use the existing Life Orb/Explosion nonlethal
 // HP-cost convention. Native Player.cast is called only after the cooldown
 // and target gates, once for each real cast (not per target/hit/field tick).
 // Charge pays when charging starts. Do not call hurt(): this is a self-cost,
 // not enemy damage, and must not trigger Pippi, Focus Sash, dodge or revive.
 const recoilRates=Object.freeze(Object.fromEntries(data.profiles.filter(p=>Object.hasOwn(p.stats,'recoil')).map(p=>[p.id,p.stats.recoil])));
 function recoilCost(pl,m){
  if(!pl||pl!==G.Game?.player||G.Game.state!=='playing'||pl.remote||pl.dead||restricted()||!m||!ids.has(m.id)||m.def!==moves.BY_ID[m.id])return 0;
  if(v4Ids.has(m.id)&&m.def.only&&!m.def.only.includes(Number(pl.mon?.dex??pl.dex)))return 0;
  const rate=recoilRates[m.id];
  if(!Number.isFinite(rate)||rate<=0||rate>.1||!Number.isFinite(pl.hp)||!Number.isFinite(pl.maxHp)||pl.hp<=1||pl.maxHp<=0)return 0;
  return Math.min(pl.hp-1,Math.max(1,pl.maxHp*rate));
 }
 const proto=G.Player?.prototype;
 if(!proto||typeof proto.cast!=='function'||proto.cast._pkmsvvDecemberRecoil)throw Error('December recoil requires native Player.cast once');
 // Trial SVV damage semantics, pending exact upstream runtime parity.
 // Use the existing native per-move attack snapshot: do not modify m.dmg,
 // the shared definition, global ATK, rank ladder, or other learned skills.
 const dynamics=new Map(data.profiles.filter(q=>['fullHp','lowHp','ramp','combo'].some(k=>Object.hasOwn(q.stats,k))).map(q=>[q.id,q]));
 const castStates=new WeakMap();
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 function allowsEffect(pl,m){
  if(!pl||pl!==G.Game?.player||G.Game.state!=='playing'||pl.remote||pl.dead||restricted()||!m||!ids.has(m.id)||m.def!==moves.BY_ID[m.id])return false;
  return !m.def.only||m.def.only.includes(Number(pl.mon?.dex??pl.dex));
 }
 function eligible(pl,m){return allowsEffect(pl,m)&&dynamics.has(m.id);}
 function fraction(pl){
  return Number.isFinite(pl.hp)&&Number.isFinite(pl.maxHp)&&pl.maxHp>0?clamp(pl.hp/pl.maxHp,0,1):1;
 }
 function now(){const t=G.Game?.st?.time;return Number.isFinite(t)&&t>=0?t:null;}
 function chainWindow(pl,m){
  const cd=G.PKMSVVBalance?.effectiveCooldown?.(pl,m)??Number(m.cd);
  return Math.max(2,3*(Number.isFinite(cd)&&cd>0?cd:1));
 }
 function recordCast(pl,m,hp,time){
  if(!eligible(pl,m))return;
  const q=dynamics.get(m.id),v=q.stats;
  let states=castStates.get(pl);
  if(!states){states=new WeakMap();castStates.set(pl,states);}
  const prev=states.get(m);
  const consecutive=prev&&time!==null&&prev.time!==null&&time>=prev.time&&time-prev.time<=chainWindow(pl,m)+1e-9;
  let streak=consecutive?prev.streak+1:1,factor=1;
  if(v.fullHp>0)factor=1-v.fullHp*(1-hp);
  else if(v.lowHp>1)factor=1+(v.lowHp-1)*(1-hp);
  else if(v.ramp>0&&Number.isInteger(v.rampMax)&&v.rampMax>0){
   streak=Math.min(streak,v.rampMax+1);
   factor=1+v.ramp*(streak-1);
  }else if(Number.isInteger(v.combo)&&v.combo>1&&v.comboK>1){
   if(streak>v.combo)streak=1;
   factor=streak===v.combo?v.comboK:1;
  }
  states.set(m,{time,streak,factor});
 }
 function castMultiplier(pl,m){return eligible(pl,m)?castStates.get(pl)?.get(m)?.factor??1:1;}
 if(typeof proto.atkFor!=='function'||proto.atkFor._pkmsvvDecemberDynamic)throw Error('December dynamic attacks require native atkFor once');
 const nativeAtkFor=proto.atkFor;
 function atkFor(m,...args){return nativeAtkFor.call(this,m,...args)*castMultiplier(this,m);}
 atkFor._pkmsvvDecemberDynamic=true;proto.atkFor=atkFor;
 const nativeCast=proto.cast;
 function cast(m,...args){
  const hp=fraction(this),time=now();
  const out=nativeCast.call(this,m,...args);
  recordCast(this,m,hp,time);
  const cost=recoilCost(this,m);
  if(cost>0)this.hp=Math.max(1,this.hp-cost);
  return out;
 }
 cast._pkmsvvDecemberRecoil=true;
 proto.cast=cast;
 // Public December move guide confirms the moving slash, execution threshold
 // and post-cannon recovery. Reuse the native collision and damage pipeline.
 const wakeIds=new Set(['aqua-tail','kowtow-cleave','shadow-claw']),recovery=new WeakMap();
 function bonusCrit(pl,m,roll=Math.random){
  if(!allowsEffect(pl,m)||!(['shadow-claw','cross-chop','cross-poison','dragon-rush'].includes(m.id)||(v4Ids.has(m.id)&&['slash','poison-tail','zen-headbutt','crabhammer','sky-attack','wicked-blow'].includes(m.id))))return false;
  // Called only after the native base crit roll missed. Conditional bonus
  // preserves additive +25 percentage points, without modifying player stats.
  const base=clamp(Number(pl.critChance)||0,0,1),extra=clamp(Number(m.def.critUp)||0,0,1);
  return base<1&&extra>0&&roll()<Math.min(1,extra/(1-base));
 }
 function spawnWake(pl,m){
  if(!allowsEffect(pl,m)||!wakeIds.has(m.id)||m.kind!=='melee'||!G.Projectiles?.spawn)return null;
  const d=m.def,aim=Number(pl.aim)||0,dx=Math.cos(aim),dy=Math.sin(aim),offset=Math.max(4,Math.min(20,m.radius*.3));
  if(!(d.wake>0&&d.speed>0&&d.life>0&&d.size>0))return null;
  // One forward slash per real cast. The guide establishes direction and
  // continuation, not a pierce count; cap at three targets for SVV QA.
  const vis=G.VFX?.forType?.(m.type)??G.VFX?.forMove?.(m);
  return G.Projectiles.spawn({x:pl.x+dx*offset,y:pl.y+dy*offset,vx:dx*d.speed,vy:dy*d.speed,
   dmg:m.dmg*pl.atkFor(m)*d.wake,r:d.size,life:d.life,pierce:2,color:G.U?.TYPE_COLOR?.[m.type]||'#fff',
   hits:new Set(),vis,ghost:false,owner:pl,friendly:true,mtype:m.type,mcat:m.cat,src:m,
   pkmsvvDecemberWake:true,pkmsvvPowerLaunchFactor:G.PKMSVVSpecialPowerQA?.projectileLaunchFactor?.(pl,false)});
 }
 function finisher(pl,shot,e){
  if(!shot||shot.ghost||shot.friendly!==true||shot.owner!==pl||!(shot.src?.id==='ruination'||(shot.src?.id==='brine'&&v4Ids.has('brine'))))return 1;
  return finishMultiplier(pl,shot.src,e);
 }
 function finishMultiplier(pl,m,e){
  if(!allowsEffect(pl,m)||!e||e.dead||!Number.isFinite(e.hp)||!Number.isFinite(e.maxHp)||e.maxHp<=0)return 1;
  const k=Number(m.def.finish);return e.hp<e.maxHp*.5&&k>1&&k<=3?k:1;
 }
 function directFinisher(pl,m,e){
  return ['fell-stinger','pursuit'].includes(m?.id)&&v4Ids.has(m.id)?finishMultiplier(pl,m,e):1;
 }
 function afterCharge(pl,m){
  if(!allowsEffect(pl,m)||!(m.id==='hydro-cannon'||(m.id==='overheat'&&v4Ids.has(m.id))))return false;
  const t=now(),seconds=Number(m.def.tired);
  if(t===null||!(seconds>0&&seconds<=5))return false;
  recovery.set(pl,{start:t,end:t+seconds});
  G.FX?.dmgText?.(pl.x,pl.y-(pl.bodyH||20)-8,tr('Hồi sức','Recovering')+' '+seconds+'s','#8dd8ff',false);
  return true;
 }
 function recoveryRemaining(pl){
  if(!pl||pl!==G.Game?.player||pl.dead||pl.remote||restricted())return 0;
  const r=recovery.get(pl),t=now();
  if(!r||t===null)return 0;
  if(t<r.start||t>=r.end-1e-9){recovery.delete(pl);return 0;}
  return Math.max(0,r.end-t);
 }
 return Object.freeze({count,ids:Object.freeze([...ids]),v4Ids:Object.freeze([...v4Ids]),sourceVersion:data.source.version,qaOnly:true,recoilRates,castMultiplier,allowsEffect,bonusCrit,spawnWake,finisher,directFinisher,afterCharge,recoveryRemaining});
})();
