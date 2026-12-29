'use strict';
/* Phase 3 — first 10 Champion roster and scarce Mega Stones. Never fake
 * tournament wins; only battle forms with authentic local sprite sheets.
 * Co-op Mega transforms propagate via Host-owned network events.
 */
G.PKMSVVMegaPhase3=(()=>{
 const CHAMPIONS=Object.freeze([
  {region:'Kanto',key:'charizardmegax'},{region:'Johto',key:'scizormega'},
  {region:'Hoenn',key:'swampertmega'},{region:'Sinnoh',key:'garchompmega'},
  {region:'Unova',key:'excadrillmega'},{region:'Kalos',key:'greninjamega'},
  {region:'Alola',key:'golisopodmega'},{region:'Galar',key:'falinksmega'},
  {region:'Paldea',key:'baxcaliburmega'},{region:'Votri Valley',key:'dragonitemega'}
 ]);
 const STONE_CHANCE=.01,DURATION=30,REUSE_COOLDOWN=200,CD_FACTOR=.7;
 const ENERGY_MAX=100,HIT_ENERGY=1,KILL_ENERGY=2,BOSS_ENERGY=3;
 const getSave=()=>G.DB?.save;
 const getForm=key=>(G.PKMSVV_MEGA_CATALOG||[]).find(f=>f.key===key);
 const stoneOwned=(s,key)=>{
  const v=s?.megaStones?.[key];
  return v===1||v===true||!!(v&&typeof v==='object'&&v.unlocked===true);
 };
 // Local, isolated Mega4 QA allows visual/gameplay preview of the four
 // imported genuine sprites without faking story completion or modifying saves.
 // Never active in public PC, Web, Android or ordinary LAN game builds.
 function privateQaPreview(f){
  return !!(f?.qa4dir===true&&f.artReady===true&&
   G.PKMSVV_MEGA_4DIR_QA?.enabled===true&&
   G.PKMSVV_MEGA_4DIR_QA.forms?.includes(f.key)&&
   G.SPRITE_META?.[f.spriteId]?.a?.Idle);
 }
 function isUnlocked(f){
  if(privateQaPreview(f))return true;
  const s=getSave();
  // Owner rule 2026-12-30: every form with real art opens with its Pokemon,
  // its stone and Chapters 3 and 7, legendary ones included. Mega Rayquaza has
  // no stone: beating Rayquaza in the Sky opens it.
  if(!f||!s?.owned?.[f.dex]||!s.pkmsvvChapter7Seen)return false;
  if(!f.stoneKey)return skyCleared(f,s);
  return stoneOwned(s,f.stoneKey)&&s.pkmsvvChapter3Seen===true;
 }
 const skyCleared=(f,s)=>s?.megaStoryCleared?.[f.key]===true||(f.key==='rayquazamega'&&s?.pkmsvvRayquazaDefeated===true);
 function progress(f){
  const s=getSave();
  return {
   pokemon:!!(f&&s?.owned?.[f.dex]),
   stone:!!(f&&(!f.stoneKey||stoneOwned(s,f.stoneKey))),
   story:!!(f&&s?.pkmsvvChapter7Seen===true&&
     (!f.stoneKey?skyCleared(f,s):s?.pkmsvvChapter3Seen===true))
  };
 }
 // Recovered art is only combat-testable on explicitly built private Solo QA.
 const RECOVERY_KEYS=new Set(['slowbromega','sharpedomega','scraftymega','hawluchamega']);
 const RELOADED_KEYS=new Set(['scizormega','swampertmega','garchompmega','greninjamega','dragonitemega','baxcaliburmega']);
 function recoveryCandidate(f){
  const a=f&&G.PKMSVV_MEGA_RECOVERY_PREVIEW?.[f.key];
  return !!(a&&a.spriteId===f.spriteId&&a.distinctCore===true&&((a.source==='spritecollab'&&RECOVERY_KEYS.has(f.key))||(a.source==='web-reloaded'&&G.PKMSVV_MEGA_RELOADED_PRIVATE_QA===true&&RELOADED_KEYS.has(f.key))));
 }
 const RECOVERY_PAUSED_STATES=new Set(['paused','levelup','choice','held']);
 function recoveryBattle(f,p=G.Game?.player,allowPaused=false){
  if(!f||f.artReady===true||!recoveryCandidate(f)||G.PKMSVV_MEGA_RECOVERY_BATTLE_QA!==true||
   !p||p!==G.Game?.player||p.dex!==f.dex||p.dead||p.remote||p.lanBot||
   (G.Game?.state!=='playing'&&!(allowPaused&&RECOVERY_PAUSED_STATES.has(G.Game?.state)))||G.PKMSVVQuickRegion?.active!==true||G.Coop?.active||
   G.Royale?.active||G.EggRush?.active||G.PKMSVVArenaSolo?.active||G.PKMSVVChampionArena?.active||G.PKMSVVArenaPvp?.active)return false;
  const a=G.PKMSVV_MEGA_RECOVERY_PREVIEW?.[f.key],m=G.SPRITE_META?.[f.spriteId];
  return !!(a&&
    ['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint'].every(k=>m?.a?.[k]?.r===8)&&
    (!p.shiny||(m.sh===true&&['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint'].every(k=>m.sa?.[k]?.r===8)&&G.Sprites?.hasShiny?.(f.spriteId)===true)));
 }
 // Explicit Solo weather-art pilot, never part of a public build. The
 // full SpriteCollab pack already contains normal Tyranitar. Unlike a
 // fabricated fixture this requires the exact imported pack and all actions.
 function weatherPilotBattle(f,p=G.Game?.player){
  if(G.PKMSVV_MEGA_WEATHER_BATTLE_QA!==true||!G.PKMSVVEngineP0||
   f?.key!=='tyranitarmega'||f.dex!==248||f.spriteId!==10248||f.ability!=='Sand Stream'||!f.artReady||
   !p||p!==G.Game?.player||p.dex!==248||p.dead||p.remote||p.lanBot||p.shiny||
   G.Game?.state!=='playing'||G.PKMSVVQuickRegion?.active!==true||G.Coop?.active||
   G.Royale?.active||G.EggRush?.active||G.PKMSVVArenaSolo?.active||G.PKMSVVChampionArena?.active||G.PKMSVVArenaPvp?.active)return false;
  const pack=G.PKMSVV_MEGA_READY?.find(x=>x.dex===248&&x.spriteId===10248&&
   x.source==='sprite/0248/0001'&&x.imported===true&&x.assetOnly===true&&x.qaRequired===true);
  const a=G.SPRITE_META?.[10248]?.a;
  return !!pack&&['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint'].every(k=>a?.[k]?.r>=8&&a[k].n>0);
 }
 const COMBAT_ACTIONS=['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint'];
 function completeArt(f,shiny=false){
  const m=f&&G.SPRITE_META?.[f.spriteId],a=shiny?m?.sa:m?.a;
  return !!(f?.artReady===true&&m&&(!shiny||(m.sh===true&&G.Sprites?.hasShiny?.(f.spriteId)===true))&&
   COMBAT_ACTIONS.every(k=>a?.[k]?.r>=8&&a[k].n>0));
 }
 // Content readiness is independent of a player's own stones or story.
 // Private QA previews and art-only catalog candidates are not prizes.
 function publicCombatSupported(f,shiny=false){
  return !!(f&&!f.qa4dir&&f.stats&&['atk','def','spa','spd','spe'].every(k=>Number.isFinite(f.stats[k])&&f.stats[k]>0)&&completeArt(f,shiny));
 }
 function isBattleReady(f,shiny=false){
  if(privateQaPreview(f)||recoveryBattle(f)||weatherPilotBattle(f))return isUnlocked(f)&&(!shiny||G.Sprites?.hasShiny?.(f.spriteId)===true);
  return publicCombatSupported(f,shiny)&&isUnlocked(f);
 }
 function rewardStone(save,results,random=Math.random){
  if(!save||!Array.isArray(results))return [];
  const bonuses=[];
  for(const result of results){
   if(random()>=STONE_CHANCE)continue;
   const pool=CHAMPIONS.map(c=>getForm(c.key)).filter(f=>f?.stoneKey&&!stoneOwned(save,f.stoneKey));
   if(!pool.length)break;
   const index=Math.min(pool.length-1,Math.floor(Math.max(0,random())*pool.length));
   const chosen=pool[index];save.megaStones=save.megaStones||{};
   save.megaStones[chosen.stoneKey]=1;
   result.megaStone=chosen.stone;bonuses.push(chosen.stone);
  }
  return bonuses;
 }
 // Mega Stones now use a dedicated Arena Point banner. Never silently
 // grant a Mega Stone from the regular Pokemon ticket Gacha.
 // Legacy helper rewardStone is retained solely for old test imports.
 // Ratio normalization uses the original species' official base stats.
 const BASE=Object.freeze({
  charizardmegax:{atk:84,def:78,spa:109,spd:85,spe:100},
  tyranitarmega:{atk:134,def:110,spa:95,spd:100,spe:61},
  excadrillmega:{atk:135,def:60,spa:50,spd:65,spe:88},
  // Verified base Lucario stats: the shared Phase 3 engine owns Co-op Mega,
  // while the legacy MegaLucario button remains the Solo-only controller.
  lucariomega:{atk:110,def:70,spa:115,spd:70,spe:90},
  // Authenticated base stats; these four are only available when explicitly
  // loaded from private four-direction PC QA art, never in public builds.
  scizormega:{atk:130,def:100,spa:55,spd:80,spe:65},
  swampertmega:{atk:110,def:90,spa:85,spd:90,spe:60},
  garchompmega:{atk:130,def:95,spa:80,spd:85,spe:102},
  dragonitemega:{atk:134,def:95,spa:100,spd:100,spe:80},
  // Original species base stats: use ratios, never divide by scaled mon.pa/sa.
  slowbromega:{atk:75,def:110,spa:100,spd:80,spe:30},
  sharpedomega:{atk:120,def:40,spa:95,spd:40,spe:95},
  scraftymega:{atk:90,def:115,spa:45,spd:115,spe:58},
  hawluchamega:{atk:92,def:75,spa:74,spd:63,spe:118},
  greninjamega:{atk:95,def:67,spa:103,spd:71,spe:122},
  baxcaliburmega:{atk:145,def:92,spa:75,spd:86,spe:87},
  // Original species stats: apply ratios to native scaled stats.
  steelixmega:{atk:85,def:200,spa:55,spd:65,spe:30},
  houndoommega:{atk:90,def:50,spa:110,spd:80,spe:95},
  sableyemega:{atk:75,def:75,spa:65,spd:65,spe:50},
  medichammega:{atk:60,def:75,spa:60,spd:75,spe:80},
  lopunnymega:{atk:76,def:84,spa:54,spd:96,spe:105},
  dragalgemega:{atk:75,def:90,spa:97,spd:123,spe:44}
 });
 const baseOf=f=>BASE[f.key]||f.base||null;
 const player=()=>G.Game?.player;
 // A species with two playable forms uses the one chosen in the encyclopedia.
 const formsOf=dex=>(G.PKMSVV_MEGA_CATALOG||[]).filter(f=>f.dex===dex);
 function choose(forms){
  const key=getSave()?.megaPick?.[forms[0]?.dex];
  return forms.find(f=>f.key===key)||forms[0]||null;
 }
 const readyForms=(dex,shiny=false)=>formsOf(dex).filter(f=>isBattleReady(f,shiny));
 const pickedForm=dex=>choose(readyForms(dex));
 function pickForm(key){
  const f=getForm(key),s=getSave();
  if(!f||!s||G.DB?.guest||!readyForms(f.dex).includes(f)||readyForms(f.dex).length<2)return false;
  const had=s.megaPick;
  s.megaPick={...(had&&typeof had==='object'&&!Array.isArray(had)?had:{}),[f.dex]:f.key};
  if(G.DB.commit?.(true)===false){s.megaPick=had;return false;}
  return true;
 }
 const HOVER_MEGA=new Set(['charizardmegax','charizardmegay','dragonitemega','scizormega','pidgeotmega','salamencemega','latiasmega','latiosmega','rayquazamega']);
 const AURA={charizardmegax:'#43baff',charizardmegay:'#ffb356',scizormega:'#f77f98',swampertmega:'#6fe1ee',garchompmega:'#af87ff',dragonitemega:'#ffe69b'};
 // Raid only permits native eight-direction art and known stat ratios.
 // Private recovered-art and four-direction previews stay Solo-only.
 function raidBattleForm(dex,shiny,key){
  const f=getForm(key);
  if(!f||f.dex!==dex||!baseOf(f)||!publicCombatSupported(f,shiny))return null;
  return f;
 }
 function raidOwnedForm(dex,shiny){
  return choose(formsOf(dex).filter(f=>raidBattleForm(dex,shiny,f.key)&&isUnlocked(f)&&!privateQaPreview(f)));
 }
 const raidAuthority=p=>G.PKMSVVRaidPartyQA?.powerLoadout?.(p)==='mega';
 function formFor(p){
  if(!p)return null;
  if(G.PKMSVVRaidPartyQA?.groupActive?.())return raidBattleForm(p.dex,!!p.shiny,G.PKMSVVRaidPartyQA.selectedForm(p));
  const forms=(G.PKMSVV_MEGA_CATALOG||[]).filter(f=>f.dex===p.dex&&f.stats&&(f.artReady||recoveryBattle(f,p))&&G.SPRITE_META?.[f.spriteId]?.a?.Idle&&
   (!p.shiny||G.Sprites.hasShiny?.(f.spriteId)===true));
  // An AI teammate never follows the player's own choice of form.
  return (p.lanBot?forms.find(f=>isBattleReady(f,!!p.shiny)):choose(forms.filter(f=>isBattleReady(f,!!p.shiny))))||
   forms.find(f=>publicCombatSupported(f,!!p.shiny))||forms[0];
 }
 function canActivate(p,ai=false){
  const f=formFor(p);
  return !!(p&&f&&!p.dead&&G.PKMSVVSpecialPowerQA?.allowsMega?.(p)!==false&&G.Game?.state==='playing'&&!p._megaActive&&!p._pkmsvvSpecialPowerActive&&
   !(p._megaCooldownRemaining>0)&&energy(p)>=ENERGY_MAX&&
   (G.PKMSVVRaidPartyQA?.groupActive?.()?raidAuthority(p)&&G.Sprites.sheet?.(f.spriteId,'Idle',!!p.shiny)?.ready===true:
    ai?G.Coop?.isHost&&p.lanBot&&publicCombatSupported(f,!!p.shiny):isBattleReady(f,!!p.shiny)));
 }
 function netMega(p,sprite){
  if(!G.Coop?.active||!p?.uid)return;
  if(G.Coop.isHost)G.Coop.broadcast?.(['mg',p.uid,sprite||0]);
  else if(p===player())G.Coop.toHost?.(['mg',sprite||0]);
 }
 function remoteMega(uid,sprite){
  const p=G.Coop?.players?.().find(x=>x&&x.uid===uid);
  if(!p||p===player())return false;
  const f=(G.PKMSVV_MEGA_CATALOG||[]).find(x=>x.dex===p.dex&&x.spriteId===sprite&&
   x.artReady&&G.SPRITE_META?.[x.spriteId]?.a?.Idle);
  if(sprite&&(!f||p.shiny&&G.Sprites.hasShiny?.(sprite)!==true))return false;
  appearance(p,f?.spriteId||p.dex);p._megaRemoteSprite=f?.spriteId||0;
  p._pkmsvvMegaIgnoresWater=!!(f&&(f.ignoreWaterSlow||HOVER_MEGA.has(f.key)));
  p._pkmsvvMegaAuraColor=f?(AURA[f.key]||'#d4a0ff'):null;return true;
 }
 let button=null,busy=false;
 const controlHint=()=>G.Pad?.name?G.PKMSVVPadOrb?.describe?.('mega')||'LB / L1':
  (String(G.Input?.bound?.('mega')||'digit5').replace(/^(digit|key|numpad)/,'').toUpperCase());
 function energy(p){
  if(!p)return 0;
  if(!Number.isFinite(p._megaEnergy))p._megaEnergy=0;
  p._megaEnergy=Math.max(0,Math.min(ENERGY_MAX,p._megaEnergy));
  return p._megaEnergy;
 }
 function addEnergy(p,points){
  if(!p||p.dead||p._megaActive||p._pkmsvvSpecialPowerActive||G.Game?.state!=='playing')return 0;
  if(!Number.isFinite(points)||points<=0)return energy(p);
  p._megaEnergy=Math.min(ENERGY_MAX,energy(p)+points);
  return p._megaEnergy;
 }
 function eligible(){return canActivate(player(),false);}
 function appearance(p,dex){
  const scale=G.Sprites.playerScale(dex),dir=p.anim?.dir||0;
  p.scale=scale;p.anim=new G.Sprites.Animator(dex,scale,
   !!p.shiny&&(dex===p.dex||G.Sprites.hasShiny?.(dex)===true));
  p.anim.dir=dir;p.r=G.Sprites.playerRadius(dex);
  p.bodyH=G.Sprites.bodyHeight(dex,scale);
 }
 function stop(p){
  if(!p?._megaPhase3Backup||!p._megaActive)return false;
  const old=p._megaPhase3Backup;
  // A stale backup must never overwrite a legitimately changed species.
  if(old.dex===undefined||old.dex===p.dex){
   p.mon=old.mon;p.baseAtk=old.atk;p.baseSpd=old.spd;
   p._pkmsvvMegaIgnoresWater=!!old.ignoreWater;
  }else p._pkmsvvMegaIgnoresWater=false;
  if(p._megaPhase3Cd){p.cdMul/=CD_FACTOR;p._megaPhase3Cd=false;}
  p._megaActive=false;p._megaRemaining=0;p._megaPhase3Backup=null;
  p._megaCooldownRemaining=REUSE_COOLDOWN; // Starts AFTER the 30-second transformation.
  appearance(p,p.dex);p._megaFormSprite=0;if(!old.recoveryKey)netMega(p,0);sync();return true;
 }
 function activate(p){
  const ai=!!p?.lanBot&&G.Coop?.isHost,f=formFor(p);
  if(!f||(!ai&&p!==player()&&!raidAuthority(p))||!canActivate(p,ai))return false;
  const mon=p.mon,stats=f.stats;
  const old=baseOf(f)||{atk:mon.pa,def:mon.df,spa:mon.sa,spd:mon.sd,spe:mon.spd};
  if(!stats||!old.atk||!old.spa||!old.def||!old.spd||!old.spe)return false;
  p._megaPhase3Backup={dex:p.dex,mon,atk:p.baseAtk,spd:p.baseSpd,ignoreWater:p._pkmsvvMegaIgnoresWater,recoveryKey:recoveryBattle(f,p)?f.key:null};
  p._pkmsvvMegaIgnoresWater=!!(f.ignoreWaterSlow||HOVER_MEGA.has(f.key));
  const pa=mon.pa*stats.atk/old.atk,sa=mon.sa*stats.spa/old.spa;
  p.mon={...mon,pa,sa,atk:Math.max(pa,sa),df:mon.df*stats.def/old.def,
   sd:mon.sd*stats.spd/old.spd,spd:mon.spd*stats.spe/old.spe,
   types:f.types?.length?[...f.types]:f.key==='charizardmegax'?['fire','dragon']:mon.types};
  p.baseAtk=p.mon.atk;p.baseSpd=p.mon.spd;
  p.cdMul*=CD_FACTOR;p._megaPhase3Cd=true;
  for(const move of p.moves||[])if(Number.isFinite(move.t)&&move.t>0)move.t*=CD_FACTOR;
  p._megaRemaining=DURATION;p._megaActive=true;p._pkmsvvMegaAuraClock=0;p._pkmsvvMegaAuraColor=AURA[f.key]||'#d4a0ff';
  p._megaEnergy=0;p._megaKillsSeen=Number(p.kills)||0;p._megaBossesSeen=Number(p.bosses)||0;
  appearance(p,f.spriteId);p._megaFormSprite=f.spriteId;if(!p._megaPhase3Backup.recoveryKey)netMega(p,f.spriteId);
  // Optional December engine pilot. No weather or unlock policy change in
  // ordinary builds; hook runs only after a successful native activation.
  if(!raidAuthority(p))G.PKMSVVEngineP0?.beginMegaWeather?.(p,f);
  G.FX?.ring?.(p.x,p.y,15,100,'#b49aff',.9,8);
  G.Audio?.sfx?.('shinyGet');
  G.UI?.toast?.('MEGA '+(G.DEX_BY?.[p.dex]?.name||'POKÉMON').toUpperCase()+'! 30 giây · Hồi chiêu -30%'+(f.qa4dir?' · QA sprite 4 hướng':''));
  // Chapter 9 counts the successful player's native activation, not a stone purchase or an AI.
  try{G.PKMSVVStory?.onSpecialPowerUsed?.(p,'mega',f);}catch(e){console.warn('[Chapter 9]',e);}
  sync();return true;
 }
 async function tryActivate(){
  if(busy||!eligible())return false;
  const p=player(),f=formFor(p),shiny=!!p.shiny;busy=true;
  try{
   await G.Sprites.preload([f.spriteId],3500,shiny);
   // Reject stale asynchronous activation after leaving/restarting a run or changing form.
   if(player()!==p||!!p.shiny!==shiny||formFor(p)?.spriteId!==f.spriteId||!canActivate(p))return false;
   const frame=G.Sprites.sheet?.(f.spriteId,'Idle',shiny);
   if(frame&&!frame.ready)return false;
   return activate(p);
  }finally{busy=false;sync();}
 }
 function tick(p,dt){
  if(!p)return;
  const elapsed=Number.isFinite(dt)?Math.max(0,dt):0;
  if(p.dead||(p._megaPhase3Backup?.dex!==undefined&&p._megaPhase3Backup.dex!==p.dex)){
   if(p._megaActive)stop(p);return;
  }
  if(p._megaActive&&p._megaPhase3Backup?.recoveryKey){
   const f=getForm(p._megaPhase3Backup.recoveryKey);
   if(!recoveryBattle(f,p,true)){stop(p);return;}
  }
  // All Phase3 forms, not only recovered-art pilots, freeze their active
  // timer AND cooldown while an actual choice/pause/hold is open.
  if(RECOVERY_PAUSED_STATES.has(G.Game?.state))return;
  if(G.Game?.state!=='playing'){if(p._megaActive)stop(p);return;}
  if(p._megaActive){
   // Mega Lucario BETA owns its own timer; Phase 3 must not tick it twice.
   if(!p._megaPhase3Backup)return;
   p._megaRemaining=Math.max(0,p._megaRemaining-elapsed);
   p._pkmsvvMegaAuraClock=(p._pkmsvvMegaAuraClock||0)+elapsed;
   if(p._pkmsvvMegaAuraClock>=.33){
    p._pkmsvvMegaAuraClock=0;
    G.FX?.ring?.(p.x,p.y,5,Math.max(30,(p.r||18)*2.5),p._pkmsvvMegaAuraColor||'#d4a0ff',.32,5);
   }
   if(p._megaRemaining<=0)stop(p);
   return;
  }
  // Credited kills and boss defeats are tracked on Player by the engine.
  // Count only positive deltas; never write back to the save or global DEX.
  const kills=Math.max(0,Number(p.kills)||0),bosses=Math.max(0,Number(p.bosses)||0);
  const previousKills=Number.isFinite(p._megaKillsSeen)?p._megaKillsSeen:0;
  const previousBosses=Number.isFinite(p._megaBossesSeen)?p._megaBossesSeen:0;
  addEnergy(p,Math.max(0,kills-previousKills)*KILL_ENERGY+
   Math.max(0,bosses-previousBosses)*BOSS_ENERGY);
  p._megaKillsSeen=kills;p._megaBossesSeen=bosses;
  if(p._megaCooldownRemaining>0)
   p._megaCooldownRemaining=Math.max(0,p._megaCooldownRemaining-elapsed);
 }
 function mount(){
  if(button||!document.body)return;
  button=document.createElement('button');
  button.id='pkmsvv-mega-champion-btn';button.type='button';
  button.className='pkmsvv-mega-btn';button.title='Tiến hóa Mega · '+controlHint();
  button.style.display='none';
  button.innerHTML='<span class="pkmsvv-mega-champion-gem">✧</span><span class="pkmsvv-mega-btn__label">MEGA</span>';
  button.addEventListener('click',event=>{
   event.preventDefault();event.stopPropagation();tryActivate();
  });
  document.body.append(button);
 }
 function sync(){
  if(!button)return;
  if(G.PKMSVVRaidPartyQA?.groupActive?.()){button.style.display='none';return;}
  const p=player(),f=formFor(p);
  const candidate=p?(G.PKMSVV_MEGA_CATALOG||[]).find(form=>form.dex===p.dex):null;
  // Mega stays visible for a Mega-capable species, even if it is locked or
  // the genuine combat sprite is not present. Never fake an animation.
  // The legacy Lucario module has its own genuine sprite/button in Solo:
  // avoid stacking two Mega circles at the same screen coordinates.
  const lucarioOwnsButton=!!(p&&p.dex===G.MegaLucario?.BASE&&
    (G.MegaLucario?.eligible?.()||p._megaBackup));
  const visible=!!(p&&candidate&&!p.dead&&G.PKMSVVSpecialPowerQA?.allowsMega?.(p)!==false&&G.Game?.state==='playing'&&
    !lucarioOwnsButton);
  // A Shiny player may have a real normal Mega sheet but no genuine Shiny
  // variation. Keep the HUD visible and say why activation is disabled.
  const normalArt=p?(G.PKMSVV_MEGA_CATALOG||[]).find(form=>
   form.dex===p.dex&&form.artReady&&G.SPRITE_META?.[form.spriteId]?.a?.Idle):null;
  const missingShinyArt=!!(p?.shiny&&normalArt&&
   G.Sprites?.hasShiny?.(normalArt.spriteId)!==true);
  const available=!!(f&&isBattleReady(f,!!p.shiny));
  document.body?.classList?.toggle?.('pkmsvv-mega-gamepad',!!G.Pad?.name);
  // Network peers also emit a subtle Mega aura; never mutate their stats.
  if(G.Game?.state==='playing'&&G.Coop?.active)for(const other of G.Coop.players?.()||[]){
   if(!other?._megaRemoteSprite||other===p||other.dead)continue;
   other._pkmsvvMegaRemoteAuraClock=(other._pkmsvvMegaRemoteAuraClock||0)+.25;
   if(other._pkmsvvMegaRemoteAuraClock<.75)continue;
   other._pkmsvvMegaRemoteAuraClock=0;
   G.FX?.ring?.(other.x,other.y,5,Math.max(30,(other.r||18)*2.5),
    other._pkmsvvMegaAuraColor||'#d4a0ff',.30,5);
  }
  button.style.display=visible?'flex':'none';
  if(!visible)return;
  const cooldown=Math.max(0,Math.ceil(p._megaCooldownRemaining||0));
  const charge=Math.floor(energy(p));
  button.disabled=busy||!available||!!p._megaActive||cooldown>0||charge<ENERGY_MAX;
  button.className='pkmsvv-mega-btn'+(!available?' is-locked':p._megaActive?' is-active':cooldown>0?' is-cooling':charge<ENERGY_MAX?' is-charging':' is-ready');
  const label=button.querySelector?.('.pkmsvv-mega-btn__label');
  if(label)label.textContent=!f?(missingShinyArt?'SHINY':'SPRITE'):!isUnlocked(f)?'🔒':
   !available?'CHƯA HỖ TRỢ':p._megaActive?Math.max(0,Math.ceil(p._megaRemaining))+'s':
   cooldown>0?cooldown+'s':charge<ENERGY_MAX?charge+'%':'MEGA';
  button.title=!f?(missingShinyArt?'Chưa có sprite Mega Shiny 8 hướng chính xác cho Pokémon này':
   'Mega chưa có sprite chiến đấu hợp lệ cho Pokémon này'):
   !isUnlocked(f)?'Mega chưa mở khóa: cần Pokémon, Mega Stone và cốt truyện':
   !available?'Mega chưa hỗ trợ chiến đấu ở bản này':
   p._megaActive?'Mega: '+Math.ceil(p._megaRemaining)+' giây':
   cooldown>0?'Mega hồi '+cooldown+' giây · Năng lượng '+charge+'%':
   charge<ENERGY_MAX?'Năng lượng Mega '+charge+'% / 100% · Đánh trúng và hạ quái để tích':'Mega đã sẵn sàng · '+controlHint();
  button.setAttribute?.('aria-label',button.title);
 }
 // Called from the pinned enemy.hurt patch; never credit invulnerable,
 // remote or competitive targets, and never alter their combat outcome.
 function onEnemyHurt(enemy,amount){
  // Playable Raid credits only effective hits to the actual actor via its
  // damage ledger. A Guest hit must not fill the Host's meter.
  if(G.PKMSVVRaidPartyQA?.groupActive())return;
  if(enemy&&!enemy.dead&&!enemy.remote&&!enemy.arceus&&
   Number.isFinite(amount)&&amount>0)addEnergy(player(),HIT_ENERGY);
 }
 const update=G.Player?.prototype?.update;
 if(typeof update==='function')G.Player.prototype.update=function(dt){
  if(this===player()){
   tick(this,dt);
   if(!G.PKMSVVRaidPartyQA?.groupActive?.()&&(G.Input?.tap?.('digit5')||G.Input?.tap?.('numpad5')||G.Input?.tap?.('pkmsvv-mega'))&&eligible())tryActivate();
  }else if(this.lanBot&&G.Coop?.isHost){
   tick(this,dt);
   if(formFor(this)&&!this._megaActive){
    addEnergy(this,dt*1.3);
    if(canActivate(this,true))activate(this);
   }
  }
  return update.call(this,dt);
 };
 for(const action of ['startRun','toUI','quit']){
  const original=G.Game?.[action];if(typeof original!=='function')continue;
  G.Game[action]=function(...args){
   stop(player());const result=original.apply(this,args);sync();return result;
  };
 }
 // Unified G.Input handles remappable keyboard 5 and controller Mega; touch uses on-screen button.
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});
 else mount();
 setInterval(sync,250);
 return {CHAMPIONS,STONE_CHANCE,DURATION,REUSE_COOLDOWN,CD_FACTOR,ENERGY_MAX,
  HIT_ENERGY,KILL_ENERGY,BOSS_ENERGY,rewardStone,isUnlocked,readyForms,pickedForm,pickForm,isBattleReady,publicCombatSupported,
  stoneOwned,privateQaPreview,recoveryCandidate,recoveryBattle,weatherPilotBattle,progress,formFor,raidBattleForm,raidOwnedForm,energy,addEnergy,onEnemyHurt,eligible,canActivate,activate,tryActivate,stop,tick,sync,remoteMega};
})();
