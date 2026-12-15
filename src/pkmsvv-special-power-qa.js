'use strict';
/* Special Power Stage 6 — isolated G-Max prototype. QA only. One selection per owned species.
 * Required Notice: Copyright 2026 JPTER78 (https://github.com/JPTER78/pokesurvivor)
 * Noncommercial license: https://polyformproject.org/licenses/noncommercial/1.0.0
 * Dynamax, Z-Power and Terastal mechanics ported from PokéSurvivor3DS by juanluismm521,
 * 188afd16929e9c67dc0aa45d42a8e328d1888657 src/core/power.cpp.
 * SVV retains proportional HP, unchanged collision radius, Chapter 7 loadout
 * and shared charge; use native Web enemy/prop APIs, not 3DS GPU code.
 * G-Max is an original extension, not in the 3DS source. No audited G-Max sprites are shipped.
 */
G.PKMSVVSpecialPowerQA=(()=>{
 const catalog=Object.freeze([
  Object.freeze({id:'mega',name:'Mega Evolution',device:'Mega Stone',duration:30,plannedDuration:40,cooldown:200,ready:true,summary:'Hệ Mega hiện tại · giữ nguyên đá và mở khóa',summaryEn:'Existing Mega system · retains stones and unlocks'}),
  Object.freeze({id:'dynamax',name:'Dynamax',device:'Dynamax Band',duration:12,cooldown:80,ready:true,summary:'Khám phá Solo · HP x2, công +40%, giẫm quái và sát thương lan',summaryEn:'Solo Explore · double HP, +40% attack, crush and splash damage'}),
  Object.freeze({id:'gigantamax',name:'Gigantamax',device:'Max Soup',duration:12,cooldown:80,ready:true,summary:'Khám phá Solo · dạng G-Max riêng và tuyệt kỹ theo Pokémon',summaryEn:'Solo Explore · distinct G-Max form and species-specific signature move'}),
  Object.freeze({id:'zmove',name:'Z-Power',device:'Z-Crystal',duration:15,cooldown:60,ready:true,summary:'Khám phá Solo · sóng mở đầu, chữ Z xuyên quái, tuyệt chiêu kết thúc',summaryEn:'Solo Explore · opening wave, piercing Z projectiles and finishing move'}),
  Object.freeze({id:'terastal',name:'Terastal',device:'Tera Crystal',duration:30,cooldown:75,ready:true,summary:'Khám phá Solo · kỹ năng theo hệ Tera đã chọn x1,8',summaryEn:'Solo Explore · 1.8× damage for moves matching the chosen Tera type'})
 ]);
 const tr=(vi,en)=>(G?.PKMSVVLocale?.text?.(vi,en)??(G.I18n?.lang==='en'?en:vi));
 const byId=id=>catalog.find(x=>x.id===id);
 const save=()=>G.DB?.save;
 const player=()=>G.Game?.player;
 const dexOK=d=>Number.isInteger(d)&&d>=1&&d<=1025;
 const runs=new WeakMap();
 const COST=100;
 const GMAX=Object.freeze({6:Object.freeze({type:'fire',name:'G-Max Wildfire'}),25:Object.freeze({type:'electric',name:'G-Max Volt Crash'}),
  ...(G.PKMSVVWebGmaxWavesQA?.catalog||{})});
 function gmaxArt(dex,shiny=false){
  if(!Object.hasOwn(GMAX,dex))return null;
  const a=G.PKMSVV_GMAX_ART?.[dex],id=Number(a?.spriteId);
  if(a?.verified!==true||a.dex!==dex||!Number.isInteger(id)||id<=1025||
    (G.PKMSVV_MEGA_CATALOG||[]).some(f=>f.spriteId===id))return null;
  const m=G.SPRITE_META?.[id],anim=m?.a;
  // Missing distinct Hurt is legitimate only in the explicitly isolated
  // Web-art fixture, where the importer records every real action and alias.
  // The ordinary verified-art gate remains unchanged.
  const trial=a.qaOnly===true&&G.PKMSVV_WEB_GMAX_QA?.enabled===true&&
    G.PKMSVV_WEB_GMAX_QA.forms?.some(f=>f.dex===dex&&f.spriteId===id&&f.trialReady===true);
  if(!anim||!(trial?['Idle','Walk','Faint']:['Idle','Walk','Attack','Hurt']).every(k=>!!anim[k])||
    (trial&&!G.PKMSVVWebGmaxWavesQA?.catalog?.[dex])||
    (a.qaOnly===true&&!trial)||(shiny&&G.Sprites?.hasShiny?.(id)!==true)||typeof G.Sprites?.Animator!=='function')return null;
  return {id,def:GMAX[dex],qaOnly:trial};
 }
 const isGmaxReady=dex=>!!gmaxArt(dex);
 const object=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
 const itemOwned=(s,key)=>Object.hasOwn(object(s?.pkmsvvPowerItems),key)&&s.pkmsvvPowerItems[key]===true;
 const itemKey=(id,type)=>id==='dynamax'?'dynamax':id+':'+type;
 const typesFor=dex=>Array.from(new Set((G.DEX_BY?.[dex]?.types||[]).filter(t=>Object.hasOwn(Z_NAMES,t))));
 const availableTypes=(s,id,dex)=>(id==='zmove'?typesFor(dex):id==='terastal'?Object.keys(Z_NAMES):[]).filter(t=>itemOwned(s,itemKey(id,t)));
 function chosenType(s,id,dex){
  const list=availableTypes(s,id,dex),stored=s?.pkmsvvPowerTypes?.[dex]?.[id];
  return list.includes(stored)?stored:typesFor(dex).find(t=>list.includes(t))||list[0]||null;
 }
 // One source of truth for selection, UI and the frozen Raid roster.
 // Form compatibility, actual combat support (including Shiny art), and
 // the player's unlock are distinct. Never default every species to Mega.
 const selectedShiny=(s,dex)=>Number(s?.partner)===dex&&s?.partnerShiny===true;
 const megaForms=dex=>(G.PKMSVV_MEGA_CATALOG||[]).filter(f=>f.dex===dex);
 function powerStatus(s,id,dex,shiny=selectedShiny(s,dex)){
  if(!byId(id)||!dexOK(dex)||!G.DEX_BY?.[dex])return 'incompatible';
  if(id==='mega'){
   const forms=megaForms(dex),api=G.PKMSVVMegaPhase3;
   if(!forms.length)return 'incompatible';
   const ready=forms.filter(f=>api?.publicCombatSupported?.(f,!!shiny)===true);
   if(!ready.length)return 'unavailable';
   return s?.pkmsvvChapter7Seen===true&&owns(s,dex)&&ready.some(f=>api?.isUnlocked?.(f,s)===true)?'ready':'locked';
  }
  if(id==='gigantamax'){
   if(!Object.hasOwn(GMAX,dex))return 'incompatible';
   if(!gmaxArt(dex,!!shiny))return 'unavailable';
  }
  if(id==='zmove'&&!typesFor(dex).length)return 'incompatible';
  if(!owns(s,dex)||s?.pkmsvvChapter7Seen!==true)return 'locked';
  const item=id==='gigantamax'?itemOwned(s,'dynamax')&&itemOwned(s,'gigantamax:'+dex):
   id==='dynamax'?itemOwned(s,'dynamax'):!!chosenType(s,id,dex);
  return item?'ready':'locked';
 }
 const unlocked=(s,id,dex,shiny=selectedShiny(s,dex))=>powerStatus(s,id,dex,shiny)==='ready';
 function selected(s,dex,shiny=selectedShiny(s,dex)){
  const v=s?.pkmsvvPowerLoadout?.[String(dex)];
  // Preserve old saves verbatim; invalid explicit choices do not become
  // a different power. Only a genuinely unlocked Mega is a legacy default.
  if(v!=null)return unlocked(s,v,dex,shiny)?v:null;
  return unlocked(s,'mega',dex,shiny)?'mega':null;
 }
 function owns(s,dex){return !!(s&&dexOK(dex)&&(Number(s.partner)===dex||s.owned?.[dex]||s.shiny?.[dex]));}
 const balance=s=>{const v=s?.arenaGacha?.points;return Number.isSafeInteger(v)&&v>=0?v:0;};
 function gmaxProgress(s=save()){
  const eligible=Object.keys(GMAX).map(Number).filter(isGmaxReady).sort((a,b)=>a-b);
  const owned=eligible.filter(d=>itemOwned(s,'gigantamax:'+d));
  return {total:eligible.length,owned:owned.length,remaining:eligible.length-owned.length,band:itemOwned(s,'dynamax'),eligible};
 }
 const pool=(s,id)=>id==='gigantamax'?(itemOwned(s,'dynamax')?gmaxProgress(s).eligible.map(d=>'gigantamax:'+d).filter(k=>!itemOwned(s,k)):[]):id==='dynamax'?(itemOwned(s,'dynamax')?[]:['dynamax']):
  ['zmove','terastal'].includes(id)?Object.keys(Z_NAMES).map(t=>itemKey(id,t)).filter(k=>!itemOwned(s,k)):[];
 let saving=false;
 const busy=()=>saving;
 function canBuy(id,s=save()){return !!(s&&s.pkmsvvChapter7Seen===true&&!G.DB?.guest&&G.Game?.state==='ui'&&!saving&&balance(s)>=COST&&pool(s,id).length);}
 // Same atomic synchronous persistence contract as native Shop; the
 // fallback exists for minimal isolated power fixtures. No awaiting between
 // charging the Arena wallet and committing the awarded item.
 function transact(s,kind,change){
  if(saving||s!==save()||G.DB?.guest||G.Game?.state!=='ui')return null;
  saving=true;
  try{
   if(typeof G.Shop?.transaction==='function')return G.Shop.transaction(kind,change,s);
   if(typeof G.DB?.commit!=='function')return null;
   const before=JSON.parse(JSON.stringify(s));
   let guard,token,committed=false;
   try{
    guard=globalThis.window?.PKMSVVSaveGuardian;
    if(guard?.beginTransaction){token=guard.beginTransaction(kind);if(!token)return null;}
    const receipt=change(s);if(!receipt||G.DB.commit(true)!==true)throw Error('save');
    committed=true;return receipt;
   }catch(_){for(const k of Object.keys(s))delete s[k];Object.assign(s,before);return null;}
   finally{if(token)try{guard.endTransaction(token,committed);}catch(_){}}
  }finally{saving=false;}
 }
 async function buy(id,random=Math.random){
  const s=save();if(!canBuy(id,s))return null;
  const choices=pool(s,id);let roll;
  try{roll=id==='dynamax'?0:Number(random());}catch(_){return null;}
  if(!Number.isFinite(roll)||roll<0||roll>=1)return null;
  const key=choices[Math.floor(roll*choices.length)];
  // A callback or stale UI must not grant the same unlock or spend twice.
  if(s!==save()||!canBuy(id,s)||!pool(s,id).includes(key))return null;
  return transact(s,'power-buy-'+id,draft=>{
   if(draft.pkmsvvPowerItems!==undefined&&(!draft.pkmsvvPowerItems||typeof draft.pkmsvvPowerItems!=='object'||Array.isArray(draft.pkmsvvPowerItems)))return null;
   if(itemOwned(draft,key)||balance(draft)<COST)return null;
   const next=balance(draft)-COST;
   draft.pkmsvvPowerItems={...object(draft.pkmsvvPowerItems),[key]:true};
   draft.arenaGacha={...object(draft.arenaGacha),points:next};
   return {key,id,type:key.split(':')[1]||null,balance:next,dex:id==='gigantamax'?Number(key.split(':')[1]):null};
  });
 }
 async function equip(id,dex=Number(save()?.partner),type,shiny=selectedShiny(save(),dex)){
  const s=save(),def=byId(id);
  if(saving||G.Game?.state!=='ui'||!def?.ready||!owns(s,dex)||G.DB?.guest||s.pkmsvvChapter7Seen!==true||!unlocked(s,id,dex,shiny))return false;
  const typed=id==='zmove'||id==='terastal';
  if(typed){type=type??chosenType(s,id,dex);if(!availableTypes(s,id,dex).includes(type))return false;}
  return !!transact(s,'power-equip',draft=>{
   draft.pkmsvvPowerLoadout={...object(draft.pkmsvvPowerLoadout),[dex]:id};
   if(typed)draft.pkmsvvPowerTypes={...object(draft.pkmsvvPowerTypes),[dex]:{...object(draft.pkmsvvPowerTypes?.[dex]),[id]:type}};
   return {ok:true};
  });
 }
 function soloExplore(p){
  return !!(p&&p===player()&&G.PKMSVVQuickRegion?.active===true&&!G.Coop?.active&&
   !G.Royale?.active&&!G.EggRush?.active&&!G.Arena?.active&&!G.PKMSVVBerryRescue?.active&&!G.PKMSVVFossilExpedition?.session&&!G.Judgment?.active&&
   !G.PKMSVVArenaSolo?.active&&!G.PKMSVVChampionArena?.active&&!G.PKMSVVArenaPvp?.active);
 }
 const raidPower=p=>G.PKMSVVRaidPartyQA?.powerLoadout(p)||null;
 const powerScope=p=>soloExplore(p)||!!raidPower(p);
 function state(p){
  if(!p||p.regionalIdentity||!powerScope(p))return null;
  let r=runs.get(p);
  if(!r&&G.Game?.state==='playing'){
   r={id:raidPower(p)||(save()?.pkmsvvChapter7Seen===true?selected(save(),Number(p.dex),!!p.shiny):null),remaining:0,cooldown:0,bonusHp:0,atkApplied:false,aura:0,visual:null,crushClock:0,crushed:new WeakMap(),splashing:false,zClock:0,zShots:0};
   r.powerType=raidPower(p)?G.PKMSVVRaidPartyQA.powerType(p):chosenType(save(),r.id,Number(p.dex));
   if(r.id==='gigantamax'&&!gmaxArt(Number(p.dex),!!p.shiny)){if(raidPower(p))return null;r.id=null;}
   r.baseDex=Number(p.dex);
   runs.set(p,r);
  }
  return r||null;
 }
 function allowsMega(p){
  if(p?.regionalIdentity)return false;
  if(G.PKMSVVRaidPartyQA?.groupActive?.())return G.PKMSVVRaidPartyQA.selectedPower(p)==='mega';
  if(G.PKMSVVRaidPartyQA?.selectedPower(p))return false;
  const r=state(p),stored=save()?.pkmsvvPowerLoadout?.[String(p?.dex)];
  // Keep the native Mega engine's own locked HUD and isolated art previews;
  // an invalid explicit non-Mega selection must never activate Mega instead.
  return !r||r.id==='mega'||(r.id===null&&(save()?.pkmsvvChapter7Seen!==true||stored==null||stored==='mega'));
 }
 function canActivate(p=player()){
  const mirror=G.PKMSVVRaidPartyQA?.mirrorPower(p);
  if(mirror)return mirror.ready===true&&!p.dead&&G.Game?.state==='playing';
  if(p?.regionalIdentity)return false; // Regional power visuals/eligibility not yet approved.
  const r=state(p);
  if(r?.id==='mega'&&raidPower(p)==='mega')return G.PKMSVVMegaPhase3?.canActivate(p)===true;
  return !!(r&&['dynamax','gigantamax','zmove','terastal'].includes(r.id)&&!p.dead&&G.Game?.state==='playing'&&!p._megaActive&&!p._pkmsvvSpecialPowerActive&&
   r.remaining<=0&&r.cooldown<=0&&(r.id!=='gigantamax'||(r.baseDex===Number(p.dex)&&!!gmaxArt(r.baseDex,!!p.shiny)&&p.anim&&Number.isFinite(p.anim.scale)&&p.anim.scale>0))&&Number(G.PKMSVVMegaPhase3?.energy?.(p))>=100&&
   Number.isFinite(p.maxHp)&&p.maxHp>0&&Number.isFinite(p.hp)&&p.hp>0&&Number.isFinite(p.atkMul)&&p.atkMul>0);
 }
 function storyPowerUsed(p,id){
  try{G.PKMSVVStory?.onSpecialPowerUsed?.(p,id);}catch(e){console.warn('[Chapter 9]',e);}
 }
 function activate(p=player()){
  if(!canActivate(p))return false;
  if(G.PKMSVVRaidPartyQA?.mirrorPower(p))return G.PKMSVVRaidLanQA?.queuePower()===true;
  const r=state(p),fraction=Math.max(0,Math.min(1,p.hp/p.maxHp));
  if(r.id==='mega')return G.PKMSVVMegaPhase3.activate(p);
  if(r.id==='zmove'){
   const type=r.powerType||primaryType(p);
   r.remaining=15;r.zClock=.3;r.zShots=0;r.zType=type;
   p._pkmsvvSpecialPowerActive='zmove';p._megaEnergy=0;
   zWave(p,220,1,type);
   G.UI?.toast?.('Z-POWER · '+Z_NAMES[type]+'!');
   storyPowerUsed(p,'zmove');return true;
  }
  if(r.id==='terastal'){
   r.remaining=30;r.aura=0;r.teraTypes=r.powerType?[r.powerType]:[];
   p._pkmsvvSpecialPowerActive='terastal';p._megaEnergy=0;
   G.FX?.ring?.(p.x,p.y,8,100,'#7fe8ff',.6,6);
   G.UI?.toast?.(tr('TERASTAL · kỹ năng cùng hệ +80%','TERASTAL · matching moves +80%'));
   storyPowerUsed(p,'terastal');return true;
  }
  const form=r.id==='gigantamax'?gmaxArt(r.baseDex,!!p.shiny):null;
  let nextAnim=null;
  if(form){try{
   // Keep the original large art legible without expanding the collider;
   // apply existing native large-Pokémon visual scaling before the x1.8.
   const scale=form.qaOnly&&typeof G.Sprites.playerScale==='function'?Math.min(p.anim.scale,G.Sprites.playerScale(form.id)):p.anim.scale;
   nextAnim=new G.Sprites.Animator(form.id,scale,!!p.shiny);nextAnim.dir=p.anim.dir||0;
  }catch(_){return false;}}
  if(r.id==='gigantamax'&&!nextAnim)return false;
  r.bonusHp=p.maxHp;
  p.maxHp+=r.bonusHp;p.hp=p.maxHp*fraction;
  p.atkMul*=1.4;r.atkApplied=true;
  // Original 3DS power_start: grow visual sprite x1.8, not the collider.
  if(p.anim&&Number.isFinite(p.anim.scale)&&p.anim.scale>0){
   r.visual={anim:p.anim,scale:p.anim.scale,bodyH:p.bodyH};
   if(nextAnim){r.visual.gmaxAnim=nextAnim;p.anim=nextAnim;}
   p.anim.scale*=1.8;
   if(G.Sprites?.bodyHeight)p.bodyH=G.Sprites.bodyHeight(p.anim.dex??p.dex,p.anim.scale);
  }
  r.remaining=12;r.aura=0;r.crushClock=0;r.crushed=new WeakMap();r.gmaxNext=0;r.wildfire=null;p._pkmsvvSpecialPowerActive=r.id;p._megaEnergy=0;
  r.webGmax=!!(form?.qaOnly&&G.PKMSVVWebGmaxWavesQA?.begin(p,r.baseDex));
  G.FX?.ring?.(p.x,p.y,15,110,'#e883f8',.8,7);
  G.UI?.toast?.(form?'GIGANTAMAX · '+form.def.name:tr('DYNAMAX · 12 giây · HP x2, công +40%','DYNAMAX · 12s · double HP, +40% attack'));
  storyPowerUsed(p,r.id);return true;
 }
 function stop(p=player(),completed=false){
  const r=p&&runs.get(p);
  if(!r)return false;
  if(p._pkmsvvSpecialPowerActive==='zmove'){
   r.remaining=0;r.cooldown=60;
   delete p._pkmsvvSpecialPowerActive;
   // On natural expiry only. Death, quit, evolution and scene changes must
   // never trigger the finishing strike or leave projectiles in the next map.
   if(completed&&!p.dead&&powerScope(p)&&G.Game?.state==='playing'){
    zWave(p,420,3.2,r.zType);
    G.UI?.toast?.(Z_NAMES[r.zType]+'!');
   }else{
    for(const shot of [...(G.Projectiles?.all?.()||[])])
     if(shot.pkmsvvZRoll&&shot.owner===p)G.Projectiles.remove?.(shot);
   }
   return true;
  }
  if(p._pkmsvvSpecialPowerActive==='terastal'){
   r.remaining=0;r.cooldown=75;r.teraTypes=[];delete p._pkmsvvSpecialPowerActive;return true;
  }
  if(!r.atkApplied)return false;
  const fraction=Math.max(0,Math.min(1,p.hp/Math.max(1,p.maxHp)));
  // Remove only the owned bonus, not unrelated permanent or passive changes.
  p.maxHp=Math.max(1,p.maxHp-r.bonusHp);p.hp=p.dead?0:p.maxHp*fraction;
  p.atkMul/=1.4;r.atkApplied=false;r.bonusHp=0;r.remaining=0;r.cooldown=80;
  if(r.visual?.gmaxAnim&&p.anim===r.visual.gmaxAnim){const dir=p.anim.dir;if(Number(p.dex)===r.baseDex){p.anim=r.visual.anim;p.anim.dir=dir;}else{const scale=G.Sprites?.playerScale?.(p.dex)??r.visual.scale;p.anim=new G.Sprites.Animator(p.dex,scale,!!p.shiny);p.anim.dir=dir;p.bodyH=G.Sprites?.bodyHeight?.(p.dex,scale)??r.visual.bodyH;}}
  if(r.visual&&p.anim===r.visual.anim){p.anim.scale=r.visual.scale;p.bodyH=r.visual.bodyH;}
  r.wildfire=null;
  G.PKMSVVWebGmaxWavesQA?.end(p);r.webGmax=false;
  r.visual=null;delete p._pkmsvvSpecialPowerActive;return true;
 }
 // Port of power_dmg, power_update (Dyna), power_after_hit from upstream.
 const COL='#ff3a5a';
 const validEnemy=e=>!!(e&&!e.dead&&!e.remote&&!e.friendly&&!e.pkmsvvFriendly&&!e.isSupport&&!e.arceus&&!e.judge&&typeof e.hurt==='function');
 const nearby=(x,y,r)=>Array.from(G.EnemyMgr?.queryCircle?.(x,y,r)||[]);
 const powerDmg=(p,k)=>60*(Number(p.atk)||0)*k*(1+(Number(p.level)||0)*.04);
 function deal(p,e,dmg,dx,dy,knock){
  if(!validEnemy(e)||!Number.isFinite(dmg)||dmg<=0)return false;
  e.hurt(dmg,COL,dx,dy,knock,null);
  if(Number.isFinite(p.dmgDealt))p.dmgDealt+=dmg;
  return true;
 }
 // Upstream kZMoveName: English official generic move names by type.
 const Z_NAMES=Object.freeze({normal:'Breakneck Blitz',fire:'Inferno Overdrive',water:'Hydro Vortex',grass:'Bloom Doom',electric:'Gigavolt Havoc',ice:'Subzero Slammer',fighting:'All-Out Pummeling',poison:'Acid Downpour',ground:'Tectonic Rage',flying:'Supersonic Skystrike',psychic:'Shattered Psyche',bug:'Savage Spin-Out',rock:'Continental Crush',ghost:'Never-Ending Nightmare',dragon:'Devastating Drake',dark:'Black Hole Eclipse',steel:'Corkscrew Crash',fairy:'Twinkle Tackle'});
 const primaryType=p=>Object.hasOwn(Z_NAMES,p.mon?.types?.[0])?p.mon.types[0]:'normal';
 const Z_COL='#ffd23f';
 function zWave(p,radius,k,type){
  G.FX?.ring?.(p.x,p.y,8,radius,Z_COL,.5,6);
  G.FX?.burst?.(p.x,p.y-(p.bodyH||0)*.5,Z_COL,30,260);
  G.Camera?.kick?.(.8);
  for(const e of nearby(p.x,p.y,radius)){
   if(!validEnemy(e))continue;
   const mult=G.Types?.mult?.(type,e.types)||0;
   const dmg=powerDmg(p,k)*(G.Types?.mult?mult:1);
   if(!Number.isFinite(dmg)||dmg<=0)continue;
   const before=e.hp;
   e.hurt(dmg,Z_COL,e.x-p.x,e.y-p.y,200,G.Types?.label?.(mult));
   if(raidPower(p))G.PKMSVVLegendaryRaidCombatQA?.recordSkillHit(p,e,{id:'z-power-'+type,name:Z_NAMES[type]},before);
   if(Number.isFinite(p.dmgDealt))p.dmgDealt+=dmg;
  }
 }
 function zRoll(p,r){
  const targets=nearby(p.x,p.y,520).filter(validEnemy).sort((a,b)=>(a.x-p.x)**2+(a.y-p.y)**2-((b.x-p.x)**2+(b.y-p.y)**2));
  const t=targets[0],a=t?Math.atan2(t.y-p.y,t.x-p.x):Number(p.aim)||0,type=r.zType;
  const shot=G.Projectiles?.spawn?.({x:p.x,y:p.y,vx:Math.cos(a)*260,vy:Math.sin(a)*260,dmg:powerDmg(p,.6),r:18,life:2.4,pierce:999,color:G.U?.TYPE_COLOR?.[type]||Z_COL,mtype:type,mcat:null,owner:p,hits:new Set(),friendly:true,pkmsvvZRoll:true,...(raidPower(p)?{src:{id:'z-power-'+type,name:Z_NAMES[type],type,dealt:0}}: {})});
  if(shot)r.zShots++;
 }
 function crush(p,r){
  const radius=(p.r||18)*2.2;
  const t=r.crushClock;
  for(const e of nearby(p.x,p.y,radius)){
   if(!validEnemy(e)||e.boss||e.legend||e.legendary||e.eterna||e.ecore||e.pkmsvvFossilRotomBoss)continue;
   if(t-(r.crushed.get(e)??-Infinity)<.5)continue;
   r.crushed.set(e,t);
   deal(p,e,powerDmg(p,.8),e.x-p.x,e.y-p.y,300);
  }
  for(const prop of Array.from(G.World?.propsInCircle?.(p.x,p.y,radius)||[]).slice(0,32)){
   if(prop?.destructible&&!prop.gone&&prop.hp>0&&!prop.pkmsvvMission&&!prop.special)
    G.World.damageProp?.(prop,9999,COL);
  }
 }
 // Native 3DS power_move_mul adapted to equipped crystal type.
 function damageMultiplier(p,type,owner=p){
  if(raidPower(owner))p=owner;
  const r=p&&runs.get(p);
  return owner===p&&r?.id==='terastal'&&r.remaining>0&&p._pkmsvvSpecialPowerActive==='terastal'&&!p.dead&&powerScope(p)&&G.Game?.state==='playing'&&r.teraTypes?.includes(type)?1.8:1;
 }
 // The native engine snapshots ATK into shot.dmg at launch. Dynamax's
 // x1.4 is already baked into shots created during the power. Capture only
 // that component at the actual damage snapshot (turrets at placement).
 // At impact use current/launch factor. Never recompute the whole move,
 // since level, Signature+, item, Nature, Ability and Fusion may differ.
 function maxAttackFactor(p){
  const r=p&&runs.get(p);
  return r?.atkApplied&&r.remaining>0&&['dynamax','gigantamax'].includes(p._pkmsvvSpecialPowerActive)?1.4:1;
 }
 function projectileLaunchFactor(p,ghost=false){
  if(ghost||!powerScope(p)||p.dead||(p.remote||p.lanBot)&&!raidPower(p)||G.Game?.state!=='playing')return undefined;
  return maxAttackFactor(p);
 }
 function projectileMultiplier(p,shot){
  const owner=shot?.owner??p;
  if(raidPower(owner))p=owner;
  const tera=damageMultiplier(p,shot?.mtype,owner);
  const launch=shot?.pkmsvvPowerLaunchFactor;
  if(!shot||shot.friendly!==true||shot.ghost||shot.orb||shot.pkmsvvZRoll||owner!==p||
     !powerScope(p)||p.dead||G.Game?.state!=='playing'||![1,1.4].includes(launch))return tera;
  return tera*maxAttackFactor(p)/launch;
 }
 function afterHit(p,e,dmg,type,owner=p){
  if(raidPower(owner))p=owner;
  const r=state(p);
  if(owner!==p||!r?.atkApplied||r.splashing||!powerScope(p)||p.dead||G.Game?.state!=='playing'||!e||!Number.isFinite(dmg)||dmg<=0)return 0;
  // Upstream snapshots the first six entries, including original target.
  // Native hit / projectile hook already excludes ghost attacks.
  r.splashing=true;let n=0;
  try{
   for(const other of nearby(e.x,e.y,70).slice(0,6)){
    if(other!==e&&deal(p,other,dmg*.4,other.x-e.x,other.y-e.y,0))n++;
   }
  }finally{r.splashing=false;}
  if(r.id==='gigantamax'&&!r.webGmax&&type===GMAX[r.baseDex]?.type&&r.crushClock>=r.gmaxNext&&validEnemy(e)){
   r.gmaxNext=r.crushClock+4;
   if(r.baseDex===6){r.wildfire={x:e.x,y:e.y,damage:dmg*.35,left:3,next:r.crushClock};G.FX?.ring?.(e.x,e.y,8,125,'#ff7137',.65,5);}
   if(r.baseDex===25){G.FX?.ring?.(e.x,e.y,8,135,'#ffe86a',.55,5);for(const o of nearby(e.x,e.y,135).filter(validEnemy).slice(0,5)){const boss=o.boss||o.legend||o.legendary;if(deal(p,o,dmg*.45*(boss?0.5:1),0,0,0)){if(!o.dead)o.applyStun?.(boss?0.12:0.4);n++;}}}
  }
  return n;
 }
 function tick(p,dt){
  const r=p&&runs.get(p)||state(p);
  if(!r)return;
  if(p.dead||!powerScope(p)||(r.id==='gigantamax'&&r.baseDex!==Number(p.dex))||['ui','over'].includes(G.Game?.state)){stop(p);return;}
  if(G.Game?.state!=='playing')return;
  const d=Number.isFinite(dt)?Math.max(0,dt):0;
  if(p._pkmsvvSpecialPowerActive==='zmove'){
   const live=Math.min(r.remaining,d);
   r.remaining=Math.max(0,r.remaining-d);
   r.zClock-=live;
   // Original first delay .3s, then 1.2s. Bound catch-up to prevent bursts
   // after tab suspension. Game pause never advances the clock.
   if(r.zClock<=0&&r.remaining>0){zRoll(p,r);r.zClock=1.2;}
   if(r.remaining<=0)stop(p,true);
  }else if(p._pkmsvvSpecialPowerActive==='terastal'){
   r.remaining=Math.max(0,r.remaining-d);r.aura+=d;
   if(r.aura>=.5){r.aura=0;G.FX?.ring?.(p.x,p.y,8,Math.max(35,(p.r||18)*2),'#7fe8ff',.4,4);}
   if(r.remaining<=0)stop(p);
  }else if(r.atkApplied){
   const live=Math.min(r.remaining,d);
   if(r.webGmax)G.PKMSVVWebGmaxWavesQA?.tick(p,live);
   r.remaining=Math.max(0,r.remaining-d);r.aura+=d;r.crushClock+=d;
   if(r.remaining>0){crush(p,r);const z=r.wildfire;if(z&&z.left>0&&r.crushClock>=z.next){z.left--;z.next=r.crushClock+1;G.FX?.ring?.(z.x,z.y,8,125,'#ff7137',.5,4);for(const e of nearby(z.x,z.y,125).filter(validEnemy).slice(0,5))deal(p,e,z.damage*((e.boss||e.legend||e.legendary)?0.5:1),0,0,0);if(z.left<=0)r.wildfire=null;}}
   if(r.aura>=.5){r.aura=0;G.FX?.ring?.(p.x,p.y,8,Math.max(38,(p.r||18)*3),'#f191ef',.4,4);}
   if(r.remaining<=0)stop(p);
  }else r.cooldown=Math.max(0,r.cooldown-d);
 }
 let button=null;
 function sync(){
  if(!button||button.isConnected===false)mount();
  if(!button)return;
  const p=player(),mirror=G.PKMSVVRaidPartyQA?.mirrorPower(p);
  const mega=raidPower(p)==='mega'?{id:'mega',remaining:p._megaActive?p._megaRemaining||0:0,cooldown:p._megaCooldownRemaining||0}:null,r=mirror||mega||state(p);
  const show=!!(r&&(['dynamax','gigantamax','zmove','terastal'].includes(r.id)||r.id==='mega'&&!!(mirror||mega))&&p&&!p.dead&&G.Game?.state==='playing');
  button.style.display=show?'flex':'none';if(!show)return;
  const charge=Math.floor(mirror?.charge??(G.PKMSVVMegaPhase3?.energy?.(p)||0));
  const ready=canActivate(p);
  const kind=({zmove:'Z-POWER',terastal:'TERA',gigantamax:'GMAX',mega:'MEGA',dynamax:'DMAX'})[r.id];
  button.disabled=!ready;
  button.dataset.powerKind=r.id;
  button.className='pkmsvv-mega-btn'+(r.remaining>0?' is-active':r.cooldown>0?' is-cooling':ready?' is-ready':charge<100?' is-charging':' is-locked');
  button.querySelector('.pkmsvv-power-hud-kind').textContent=kind;
  button.querySelector('.pkmsvv-mega-btn__label').textContent=r.remaining>0?Math.ceil(r.remaining)+'s':r.cooldown>0?Math.ceil(r.cooldown)+'s':charge<100?charge+'%':ready?'100%':'🔒';
  button.title=byId(r.id).name+' · '+charge+'% · '+tr('Nút sức mạnh (5 / L1)','Power input (5 / L1)');
  button.setAttribute('aria-label',button.title);
 }
 function mount(){
  if((button&&button.isConnected!==false)||!document.body)return;
  button=document.createElement('button');button.id='pkmsvv-special-power-button';button.type='button';button.className='pkmsvv-mega-btn';
  button.style.display='none';button.style.zIndex='12020';
  button.innerHTML='<span class="pkmsvv-power-hud-kind">DMAX</span><span class="pkmsvv-mega-btn__label">0%</span>';
  button.onclick=e=>{e.preventDefault();e.stopPropagation();activate();sync();};document.body.append(button);
 }
 function close(){document.getElementById('pkmsvv-special-power-overlay')?.remove();}
 function gmaxPreview(card,dex,s,initialShiny=false){
  const form=gmaxArt(dex);if(!form)return;
  const progress=gmaxProgress(s),owned=itemOwned(s,'gigantamax:'+dex);
  card.dataset.gmaxOwned=String(owned);
  const status=document.createElement('p');status.dataset.gmaxStatus='';
  status.style.cssText='margin:0;font-size:12px;line-height:1.4;';
  status.textContent=!progress.band?tr('Cần Dynamax Band trước.','Dynamax Band required first.'):
   owned?tr('Đã mở khóa Max Soup · dùng chung Normal/Shiny.','Max Soup unlocked · shared by Normal/Shiny.'):
   tr('Cần Max Soup của loài này.','This species’ Max Soup is required.');
  card.append(status);
  const move=document.createElement('strong');move.dataset.gmaxSignature='';move.textContent=form.def.name+' · '+tr('mỗi 3 giây','every 3s');card.append(move);
  const area=document.createElement('div');area.className='pkmsvv-power-gmax-art';area.style.cssText='display:grid;justify-items:center;gap:5px;background:#102833;border-radius:8px;padding:6px;';
  const frame=document.createElement('div');frame.dataset.gmaxPreview=String(dex);frame.setAttribute('role','img');
  frame.style.cssText='position:relative;display:block;width:176px;max-width:100%;height:132px;overflow:hidden;';
  const label=document.createElement('span');label.setAttribute('role','status');
  let variant=!!(initialShiny&&gmaxArt(dex,true)),seq=0;
  const toggle=document.createElement('button');toggle.type='button';toggle.className='btn small';toggle.dataset.gmaxVariant='';toggle.disabled=!gmaxArt(dex,true);
  function paint(){
   const n=++seq,shiny=variant,meta=G.Sprites.animMeta(form.id,'Idle',shiny);
   frame.setAttribute('aria-label',(G.DEX_BY?.[dex]?.name||dex)+' Gigantamax '+(shiny?'Shiny':'Normal'));
   toggle.textContent=shiny?'Shiny ✓':'Normal';toggle.setAttribute('aria-pressed',String(shiny));delete frame.dataset.ready;
   label.textContent=tr('Đang tải sprite…','Loading sprite…');
   const fail=()=>{if(n===seq&&frame.isConnected){label.textContent=tr('Không tải được sprite.','Sprite unavailable.');frame.dataset.previewError='idle-sheet';}};
   if(!meta?.w||!meta?.h){fail();return;}
   const scale=Math.min(1.5,160/meta.w,116/meta.h);
   const clip=document.createElement('div');clip.style.cssText='position:absolute;overflow:hidden;left:50%;top:50%;transform:translate(-50%,-50%);width:'+(meta.w*scale)+'px;height:'+(meta.h*scale)+'px;';
   const img=document.createElement('img');img.alt='';img.draggable=false;img.style.cssText='position:absolute;left:0;top:0;max-width:none;max-height:none;image-rendering:pixelated;pointer-events:none;width:'+(meta.w*meta.n*scale)+'px;height:'+(meta.h*meta.r*scale)+'px;';
   clip.append(img);frame.replaceChildren(clip);
   img.onload=()=>{if(n!==seq||!frame.isConnected)return;if(img.naturalWidth!==meta.w*meta.n||img.naturalHeight!==meta.h*meta.r){fail();return;}label.textContent=shiny?'Shiny':'Normal';delete frame.dataset.previewError;frame.dataset.ready='true';};
   img.onerror=fail;img.src='assets/pokemon/'+form.id+'/'+(shiny?'s/':'')+'Idle.png';if(img.complete&&img.naturalWidth)img.onload();
  }
  toggle.onclick=()=>{variant=!variant;paint();};area.append(frame,label,toggle);card.append(area);
  setTimeout(()=>{if(frame.isConnected)paint();},0);
 }

 // Compact offline item pictograms, drawn on the same pixel-like 32px grid.
 // These are original UI symbols, not substitute Pokemon sprite artwork.
 const TYPE_COLOR=Object.freeze({normal:'#adb2b5',fire:'#f58e47',water:'#54a9ed',grass:'#74ce79',electric:'#f6d84d',ice:'#83d8e4',fighting:'#d56363',poison:'#b478d2',ground:'#cba16b',flying:'#a9b8f8',psychic:'#ef84b4',bug:'#a4bb4e',rock:'#c4b076',ghost:'#927ccc',dragon:'#7a79e9',dark:'#777286',steel:'#a8c7cd',fairy:'#f0a4d1'});
 const POWER_COLOR=Object.freeze({mega:'#b99ae9',dynamax:'#e96a8e',gigantamax:'#e5a05c',zmove:'#efcd59',terastal:'#8bdeda'});
 const ICON_PATHS=Object.freeze({
  mega:'<path fill="#f6e9ff" d="M16 3 28 12 25 24 16 29 7 24 4 12Z"/><path fill="COLOR" d="m16 6 9 7-2 10-7 4-7-4-2-10Z"/><path fill="#fff1a4" d="m16 8 3 6 7 2-7 2-3 7-3-7-7-2 7-2Z"/>',
  dynamax:'<path fill="#e4e8ed" d="M7 2h18v5h-4v18h4v5H7v-5h4V7H7Z"/><path fill="#465166" d="M9 3h14v5H9zm0 21h14v5H9z"/><path fill="COLOR" d="M4 10h24v12H4z"/><path fill="#a83f62" d="M4 10h24v3H4zm0 10h24v2H4z"/><path fill="#fff" d="m16 11 6 5-6 5-6-5Z"/><path fill="#df486b" d="m16 13 4 3-4 3-4-3Z"/>',
  gigantamax:'<path fill="#f0d5aa" d="M4 14h24v4l-4 9H8l-4-9Z"/><path fill="#a4523c" d="M4 14h24v4H4z"/><path fill="COLOR" d="M7 11h18l3 3H4Z"/><path fill="#fdf3d7" d="M10 20h12v3H10z"/><path fill="#c84d5b" d="M11 8V5h4V3h3v4h3v4h-3v2h-4v-2h-3Z"/><path fill="#fff3b6" d="M8 28h16v2H8z"/>',
  zmove:'<path fill="#ffedba" d="m16 2 12 7v14l-12 7-12-7V9Z"/><path fill="COLOR" d="m16 5 9 6v10l-9 6-9-6V11Z"/><path fill="#fff8e3" d="M10 10h12v4l-8 8h8v3H10v-4l8-8h-8Z"/><path fill="#ffffff" opacity=".7" d="m6 10 10-6-4 6Z"/>',
  terastal:'<path fill="#f0ffff" d="m16 2 7 9 7 6-6 10-8 3-8-3-6-10 7-6Z"/><path fill="COLOR" d="m16 5 5 8 6 5-5 7-6 3-6-3-5-7 6-5Z"/><path fill="#fff" opacity=".62" d="m16 5 5 8-5 4-5-4Z"/><path fill="#406d8a" opacity=".48" d="m16 17 11 1-5 7-6 3Z"/><path fill="#dfffff" d="M15 10h2v8h6v2h-6v6h-2v-6H9v-2h6Z"/>'
 });
 function itemIcon(id,type,size=32){
  const node=document.createElement('span');node.className='pkmsvv-power-item-icon';node.dataset.powerIcon=id;
  node.style.cssText='display:inline-flex;align-items:center;justify-content:center;width:'+size+'px;height:'+size+'px;flex:none;';
  const color=TYPE_COLOR[type]||POWER_COLOR[id]||'#8bdeda';
  node.innerHTML='<svg aria-hidden="true" width="100%" height="100%" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges">'+(ICON_PATHS[id]||ICON_PATHS.mega).replace('COLOR',color)+'</svg>';
  node.setAttribute('aria-hidden','true');return node;
 }
 function catalogEntries(id,s=save()){
  if(id==='dynamax')return [{key:'dynamax',label:'Dynamax Band',owned:itemOwned(s,'dynamax')}];
  if(id==='gigantamax')return gmaxProgress(s).eligible.map(dex=>({key:'gigantamax:'+dex,dex,label:G.DEX_BY?.[dex]?.name||'Pokémon #'+dex,move:GMAX[dex]?.name,owned:itemOwned(s,'gigantamax:'+dex)}));
  if(id==='zmove'||id==='terastal')return Object.keys(Z_NAMES).map(type=>({key:itemKey(id,type),type,label:type[0].toUpperCase()+type.slice(1),move:id==='zmove'?Z_NAMES[type]:null,owned:itemOwned(s,itemKey(id,type))}));
  return [];
 }
 function dialog(titleText,backText,onBack){
  close();
  const overlay=document.createElement('div');overlay.id='pkmsvv-special-power-overlay';overlay.className='pkmsvv-power-dialog';
  overlay.style.cssText='position:fixed;inset:0;z-index:300001;display:flex;align-items:center;justify-content:center;padding:6px;box-sizing:border-box;background:rgba(0,12,22,.78);pointer-events:auto;';
  // All text is explicitly localized. Opt out before mounting any children.
  overlay.setAttribute('translate','no');overlay.lang=G.I18n?.lang==='en'?'en':'vi';
  overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label',titleText);
  const panel=document.createElement('section');panel.className='pkmsvv-power-panel';
  panel.style.cssText='box-sizing:border-box;width:min(880px,100%);max-height:calc(100dvh - 12px);display:flex;flex-direction:column;overflow:hidden;background:#183643;color:#fff;padding:0;border:2px solid #a2e5db;border-radius:14px;';
  const header=document.createElement('header');header.className='pkmsvv-power-header';
  const title=document.createElement('h2');title.textContent=titleText;
  const back=document.createElement('button');back.type='button';back.className='btn small';back.setAttribute('data-back','');back.textContent=backText;back.onclick=()=>{close();onBack?.();};
  header.append(title,back);
  const body=document.createElement('div');body.className='pkmsvv-power-body';body.style.cssText='min-height:0;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;overflow-anchor:none;touch-action:pan-y;padding:12px;';
  panel.append(header,body);overlay.append(panel);return {overlay,body};
 }
 function openCatalog(id,{onBack,backText}={}){
  const def=byId(id);if(!def)return false;
  if(id==='mega'){
   close();
   return G.PKMSVVMegaEntry?.open?.({fromResearchLab:true,returnToPower:onBack})||false;
  }
  const {overlay,body}=dialog(def.name+' · '+tr('Danh mục','Catalog'),backText||tr('← Sức mạnh Đặc biệt','← Special Powers'),onBack);
  overlay.dataset.powerCatalogKind=id;
  const entries=catalogEntries(id),owned=entries.filter(x=>x.owned).length;
  const intro=document.createElement('div');intro.className='pkmsvv-power-catalog-intro';
  const count=document.createElement('strong');count.textContent=def.device+' · '+tr('Đã sở hữu: ','Owned: ')+owned+'/'+entries.length;
  intro.append(itemIcon(id,null,40),count);body.append(intro);
  const tip=document.createElement('p');tip.textContent=id==='dynamax'?tr('Mở khóa Dynamax cho mọi Pokémon sở hữu. Không tiêu hao.','Unlocks Dynamax for all owned Pokémon. Reusable.'):
   id==='gigantamax'?tr('Mỗi Max Soup mở khóa một loài; cần Dynamax Band. Normal/Shiny dùng chung. Chỉ liệt kê dạng có sprite thật.','One Max Soup per species; requires Dynamax Band. Shared across Normal/Shiny. Only real available sprites.'):
   id==='zmove'?tr('Z-Crystal chỉ tương thích với hệ của Pokémon.','Z-Crystals must match a Pokémon type.'):tr('Tera Crystal cho phép chọn hệ Terastal tương ứng.','Tera Crystals unlock their matching Tera type.');
  body.append(tip);
  const grid=document.createElement('div');grid.className='pkmsvv-power-catalog-grid';body.append(grid);
  const pager=document.createElement('div');pager.className='pkmsvv-power-pager';
  const prev=document.createElement('button'),next=document.createElement('button'),pageLabel=document.createElement('span');
  prev.type=next.type='button';prev.className=next.className='btn small';prev.dataset.powerCatalogPrev='1';next.dataset.powerCatalogNext='1';
  prev.textContent=tr('‹ Trước','‹ Prev');next.textContent=tr('Sau ›','Next ›');pager.append(prev,pageLabel,next);body.append(pager);
  let page=0;const size=12,last=Math.max(0,Math.ceil(entries.length/size)-1);
  function render(){
   grid.replaceChildren();
   for(const entry of entries.slice(page*size,(page+1)*size)){
    const card=document.createElement('article');card.className='pkmsvv-power-catalog-cell'+(entry.owned?' is-owned':' is-locked');card.dataset.powerCatalogEntry=entry.key;card.dataset.powerOwned=String(entry.owned);
    const name=document.createElement('strong');name.textContent=entry.label;
    let art=null;
    if(entry.dex&&G.UI?.spriteCanvas){const form=gmaxArt(entry.dex);if(form)art=G.UI.spriteCanvas(form.id,84,72,{scale:1.5,hero:true,shadow:false,silhouette:!entry.owned});}
    if(!art)art=itemIcon(id,entry.type,46);
    art.classList.add('pkmsvv-power-catalog-art');card.append(art);
    card.append(name);
    if(entry.move){const skill=document.createElement('small');skill.textContent=entry.move;card.append(skill);}
    const badge=document.createElement('span');badge.className='pkmsvv-power-owned';badge.textContent=entry.owned?tr('✓ Đã sở hữu','✓ Owned'):tr('Chưa sở hữu','Not owned');card.append(badge);grid.append(card);
   }
   prev.disabled=page===0;next.disabled=page===last;pager.hidden=last===0;pageLabel.textContent=(page+1)+'/'+(last+1);
  }
  prev.onclick=()=>{if(page>0){page--;render();}};next.onclick=()=>{if(page<last){page++;render();}};
  render();document.body.append(overlay);return true;
 }
 // Research is an encyclopedia, never an alternate loadout editor.
 // Ownership belongs to the global collection, not the active/focused Pokemon.
 function openResearch(){
  const s=save();
  const {overlay,body}=dialog(tr('Sức mạnh Đặc biệt','Special Powers'),tr('← Phòng nghiên cứu','← Research Lab'),()=>G.PKMSVVWiki?.open?.());
  overlay.dataset.powerMode='research';
  const hint=document.createElement('p');
  hint.textContent=tr('Tra cứu cả 5 sức mạnh, điều kiện mở khóa và vật phẩm đã sở hữu. Muốn chọn sức mạnh cho từng Pokémon, vào Pokémon → PokéBox → Sức mạnh Đặc biệt.','Browse all five powers, requirements and collected items. To equip a specific Pokémon, use Pokémon → PokéBox → Special Power.');
  body.append(hint);
  const grid=document.createElement('div');grid.className='pkmsvv-power-card-grid pkmsvv-power-wiki-grid';
  for(const def of catalog){
   const card=document.createElement('article');card.dataset.powerKind=def.id;card.className='pkmsvv-power-card';
   const name=document.createElement('div');name.className='pkmsvv-power-card-title';
   const label=document.createElement('strong');label.textContent=def.name+' · '+def.device;
   name.append(itemIcon(def.id,null,36),label);
   const desc=document.createElement('span');
   desc.textContent=def.duration+'s / '+def.cooldown+'s · '+tr(def.summary,def.summaryEn);
   const requirement=document.createElement('small');requirement.className='pkmsvv-power-requirement';
   requirement.textContent=def.id==='mega'?tr('Cần Pokémon tương thích, Mega Stone hoặc điều kiện cốt truyện.','Requires a compatible Pokémon, Mega Stone or story unlock.'):
    def.id==='dynamax'?tr('Dynamax Band dùng chung cho mọi Pokémon đã sở hữu.','Dynamax Band is shared by all owned Pokémon.'):
    def.id==='gigantamax'?tr('Cần Dynamax Band và Max Soup đúng loài. Danh mục liệt kê mọi dạng G-Max khả dụng.','Requires Dynamax Band and species-specific Max Soup. The catalog lists all available G-Max forms.'):
    def.id==='zmove'?tr('Cần Z-Crystal phù hợp hệ Pokémon.','Requires a Z-Crystal matching a Pokémon type.'):
    tr('Cần Tera Crystal của hệ muốn chọn.','Requires a Tera Crystal for the chosen type.');
   card.append(name,desc,requirement);
   if(def.id!=='mega'){
    const entries=catalogEntries(def.id,s),count=document.createElement('small');count.dataset.powerWikiCount=def.id;
    count.textContent=tr('Đã sở hữu: ','Owned: ')+entries.filter(e=>e.owned).length+'/'+entries.length;
    card.append(count);
   }
   const index=document.createElement('button');index.type='button';index.className='btn small';index.dataset.powerCatalog=def.id;
   index.textContent=def.name;
   index.onclick=()=>openCatalog(def.id,{onBack:()=>openResearch()});card.append(index);grid.append(card);
  }
  const shop=document.createElement('button');shop.type='button';shop.className='btn gold';shop.dataset.powerShop='1';shop.textContent=tr('Quay sức mạnh','Draw Powers');
  shop.onclick=()=>{close();G.PKMSVVWiki?.close?.();G.GachaUI?.open?.();G.PKMSVVMegaGacha?.openPower?.('mega');};
  body.append(shop,grid);document.body.append(overlay);return true;
 }
 function open(options={}){
  // Legacy callers without an explicit PokéBox context always get the Wiki.
  if(options.fromBox!==true)return openResearch();
  const s=save(),dex=Number(options.dex);
  if(!owns(s,dex))return false;
  const shiny=options.shiny===true,current=selected(s,dex,shiny),monName=G.DEX_BY?.[dex]?.name||('Pokémon #'+dex);
  const {overlay,body:panel}=dialog(tr('Sức mạnh Đặc biệt','Special Power')+' · '+monName+(options.shiny?' ✨ Shiny':''),tr('← PokéBox','← PokéBox'),options.onBack);
  overlay.dataset.powerMode='loadout';overlay.dataset.powerDex=String(dex);
  const hint=document.createElement('p');hint.textContent=tr('Chọn một sức mạnh trước trận. Thiết lập dùng chung cho Normal/Shiny cùng loài. Mở khóa sau Champion đầu tiên; Dynamax, Gigantamax, Z-Power và Terastal hiện dùng trong Khám phá Solo.','Choose one power before a run. Normal/Shiny share the species loadout. First Champion victory required; Dynamax, Gigantamax, Z-Power and Terastal currently work in Solo Explore.');panel.append(hint);
  const grid=document.createElement('div');grid.className='pkmsvv-power-card-grid';
  for(const def of catalog){
   const card=document.createElement('div');card.dataset.powerKind=def.id;card.className='pkmsvv-power-card';
   const name=document.createElement('div');name.className='pkmsvv-power-card-title';const label=document.createElement('strong');label.textContent=def.name+' · '+def.device;name.append(itemIcon(def.id,null,36),label);
   const desc=document.createElement('span');desc.textContent=def.duration+'s / '+def.cooldown+'s · '+tr(def.summary,def.summaryEn);
   const b=document.createElement('button');b.className='btn';b.type='button';b.dataset.powerEquip=def.id;
   const status=powerStatus(s,def.id,dex,shiny),allowed=status==='ready',typed=def.id==='zmove'||def.id==='terastal',equippedType=chosenType(s,def.id,dex);
   let picker=null;
   card.append(name,desc);
   if(typed&&allowed){
    picker=document.createElement('select');picker.className='btn';picker.setAttribute('aria-label',def.name+' Type');
    for(const type of availableTypes(s,def.id,dex)){const opt=document.createElement('option');opt.value=type;opt.textContent=type.toUpperCase()+(def.id==='zmove'?' · '+Z_NAMES[type]:'');picker.append(opt);}
    picker.value=equippedType;card.append(picker);
   }
   function updateButton(){
    const active=current===def.id&&(!picker||picker.value===equippedType);
    b.textContent=status==='incompatible'?(def.id==='mega'?tr('🔒 Không có dạng Mega','🔒 No Mega form'):def.id==='gigantamax'?tr('🔒 Không có dạng G-Max','🔒 No G-Max form'):tr('🔒 Không tương thích','🔒 Incompatible')):
     status==='unavailable'?tr('🔒 Chưa khả dụng','🔒 Unavailable'):!def.ready?tr('Đang phát triển','In development'):!allowed?(def.id==='mega'?'🔒 '+tr('Chưa mở khóa','Not unlocked'):tr('🔒 Cần vật phẩm Arena','🔒 Arena item required')):active?tr('Đang chọn','Selected'):tr('Trang bị','Equip');
    b.dataset.powerStatus=status;
    b.disabled=!def.ready||!allowed||active||s?.pkmsvvChapter7Seen!==true||!!G.DB?.guest||busy();
   }
   if(picker)picker.onchange=updateButton;updateButton();
   b.onclick=async()=>{if(s!==save()||!overlay.isConnected)return;b.disabled=true;if(await equip(def.id,dex,picker?.value,shiny)){options.onChange?.();if(overlay.isConnected)open({...options,dex});}else{updateButton();G.UI?.toast?.(tr('Không lưu được lựa chọn.','Unable to save selection.'));}};
   card.append(b);
   grid.append(card);
  }
  panel.append(grid);
  // Keep the five selection cards compact and aligned. The optional real
  // Gigantamax preview is a separate section, and only exists for eligible species.
  if(isGmaxReady(dex)){
   const preview=document.createElement('section');preview.className='pkmsvv-power-gmax-preview';
   const title=document.createElement('strong');title.textContent=tr('Xem trước Gigantamax','Gigantamax preview')+' · '+(G.DEX_BY?.[dex]?.name||('Pokémon #'+dex));preview.append(title);
   gmaxPreview(preview,dex,s,options.shiny===true);panel.append(preview);
  }
  document.body.append(overlay);return true;
 }
 const oldUpdate=G.Player?.prototype?.update;
 if(typeof oldUpdate==='function')G.Player.prototype.update=function(dt){
  if(this===player()){
   const r=state(this);
   tick(this,dt);
   if(r&&(['dynamax','gigantamax','zmove','terastal'].includes(r.id)||r.id==='mega'&&raidPower(this)==='mega')&&(G.Input?.tap?.('digit5')||G.Input?.tap?.('numpad5')||G.Input?.tap?.('pkmsvv-mega')))activate(this);
  }
  return oldUpdate.call(this,dt);
 };
 for(const name of ['startRun','toUI','quit']){
  const prev=G.Game?.[name];if(typeof prev!=='function')continue;
  G.Game[name]=function(...args){stop(player());return prev.apply(this,args);};
 }
 if(typeof document!=='undefined'){mount();setInterval(sync,250);}
 return {catalog,GMAX,gmaxArt,isGmaxReady,gmaxProgress,COST,balance,pool,busy,canBuy,buy,itemOwned,availableTypes,chosenType,powerStatus,unlocked,selected,equip,state,allowsMega,canActivate,activate,tick,stop,afterHit,damageMultiplier,projectileLaunchFactor,projectileMultiplier,open,openResearch,close,Z_NAMES,itemIcon,catalogEntries,openCatalog};
})();
