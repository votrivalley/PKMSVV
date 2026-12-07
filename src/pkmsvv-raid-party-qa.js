/* Isolated local Raid party: genuine native Player actors, no fake network
 * room, no shadow account, no direct scripted damage to the boss. */
(function(){
 'use strict';
 const ROSTER=Object.freeze([
  Object.freeze({dex:3,name:'Venusaur',range:105,color:'#83d59a'}),
  Object.freeze({dex:6,name:'Charizard',range:150,color:'#ffb37b'}),
  Object.freeze({dex:9,name:'Blastoise',range:165,color:'#8fc9ff'})
 ]);
 const INPUT_TTL=500,RESCUE_RANGE=56,RESCUE_TIME=3,PARTY_HP=1.6,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 function scaledHp(hp,party){return Math.round(hp*(party===true?PARTY_HP:1));}
 function goalFor(pl,boss,index,range){
  const heading=Math.atan2(pl.y-boss.y,pl.x-boss.x),d=dist(pl,boss);
  const a=Number.isFinite(heading)?heading:0;
  // A short lateral step within attack range rather than everyone
  // standing inside the same target point.
  const angle=a+(d>range*.83&&d<range*1.17?(index===1?-.22:.22):0);
  return {x:boss.x+Math.cos(angle)*range,y:boss.y+Math.sin(angle)*range};
 }
const RAID_UPGRADE_CAPS=Object.freeze({
 pokemon:Object.freeze({hp:10,atk:10,spd:8,cd:8,def:8,regen:5,crit:10,moves:1}),
 global:Object.freeze({power:10,rapid:8,vital:8,guard:8,area:5,duration:5,crit:6,opening:1})
});
function readRaidUpgradeRanks(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==2)return null;
 const out={};
 for(const group of ['pokemon','global']){
  if(!Object.hasOwn(raw,group))return null;
  const values=raw[group],caps=RAID_UPGRADE_CAPS[group];
  if(!values||typeof values!=='object'||Array.isArray(values)||Object.keys(values).length>Object.keys(caps).length)return null;
  const ranks={};
  for(const [key,value] of Object.entries(values)){
   if(!Object.hasOwn(caps,key)||!Number.isSafeInteger(value)||value<0||value>caps[key])return null;
  }
  for(const key of Object.keys(caps))if(values[key]>0)ranks[key]=values[key];
  out[group]=Object.freeze(ranks);
 }
 return Object.freeze(out);
}
 function sameUpgrades(a,b){
  const empty={pokemon:{},global:{}};
  const x=readRaidUpgradeRanks(a===undefined?empty:a),y=readRaidUpgradeRanks(b===undefined?empty:b);
  return !!x&&!!y&&JSON.stringify(x)===JSON.stringify(y);
 }
 function packUpgrades(personal,global){
  const clean=(raw,caps)=>Object.fromEntries(Object.keys(caps).flatMap(key=>{
   const n=Number(raw?.[key]),v=Number.isFinite(n)?Math.max(0,Math.min(caps[key],Math.floor(n))):0;
   return v?[[key,v]]:[];
  }));
  return readRaidUpgradeRanks({pokemon:clean(personal,RAID_UPGRADE_CAPS.pokemon),global:clean(global,RAID_UPGRADE_CAPS.global)});
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={ROSTER,PARTY_HP,scaledHp,goalFor,RAID_UPGRADE_CAPS,readRaidUpgradeRanks,sameUpgrades,packUpgrades};
 if(typeof G==='undefined'||typeof document==='undefined')return;
 let entries=[],session=null,ready=false,checking=null,configured=ROSTER;
 function choices(){return Object.values(G.DEX_BY||{}).filter(m=>Number.isInteger(m.dex)&&m.dex>0&&m.dex<=1025&&G.baseStartOf(m.dex)&&assets.every(a=>G.SPRITE_META?.[m.dex]?.a?.[a])).sort((a,b)=>a.dex-b.dex);}
 function configure(dexes){
  if(session||!Array.isArray(dexes)||dexes.length<1||dexes.length>3||new Set(dexes).size!==dexes.length)throw Error('Choose one to three different AI Pokémon');
  const valid=new Map(choices().map(m=>[m.dex,m]));
  const next=dexes.map(d=>{const m=valid.get(d);if(!m)throw Error('AI Pokémon unavailable');return Object.freeze(ROSTER.find(r=>r.dex===d)||{dex:d,name:Array.isArray(m.name)?m.name[0]:m.name,range:140,color:'#83d59a'});});
  configured=Object.freeze(next);ready=false;checking=null;return configured;
 }
 function roster(){return configured.map(x=>({...x}));}
 const assets=['Idle','Walk','Attack','Charge','Shoot','Hurt','Faint'];
 async function verify(){
  if(ready)return true;if(checking)return checking;
  const expected=configured;
  checking=(async()=>{
   try{
    await Promise.all(expected.map(async spec=>{
     if(!G.DEX_BY?.[spec.dex]||!G.baseStartOf(spec.dex)||!assets.every(a=>G.SPRITE_META?.[spec.dex]?.a?.[a]))throw Error('Incomplete native ally '+spec.dex);
     const verifySprite=G.PKMSVVLegendaryRaidQA?.verifySprite;
     if(typeof verifySprite!=='function')throw Error('Raid sprite verifier unavailable');
     const decoded=await Promise.all(assets.map(action=>verifySprite('assets/pokemon/'+spec.dex+'/'+action+'.png')));
     if(!decoded.every(Boolean))throw Error('Missing ally sprite '+spec.dex);
    }));
    if(configured===expected)ready=true;
   }catch(_){if(configured===expected)ready=false;}
   return configured===expected&&ready;
  })();
  const task=checking;
  try{return await task;}finally{if(checking===task)checking=null;}
 }
 function actors(){return entries.map(e=>e.player);}
 function stop(){
  if(session?.kind==='peers')for(const p of [session.human,...actors()]){G.PKMSVVSpecialPowerQA?.stop(p);G.PKMSVVMegaPhase3?.stop(p);}
  if(session?.kind==='mirror')for(const p of [session.human,...actors()])visualPower(p,null,true);
  entries=[];session=null;
 }
 function available(){return ready&&typeof G.Player==='function'&&typeof G.Combat?.tick==='function'&&typeof G.PKMSVVCombatTacticsQA?.evade==='function';}
 function free(pl,x,y){return G.World.isFree(x,y,pl.r+2,true);}
 function liquid(pl,x,y){
  if(!G.World.isLiquid(x,y)||pl.abil?.levitate)return 0;
  const effect=G.World.liquidEffect(pl.mon.types);
  return effect.dmg&&!pl.abil?.lavaProof?25:effect.slow?5:0;
 }
 function segment(pl,a,b){
  const n=Math.max(1,Math.ceil(dist(a,b)/9));
  for(let i=1;i<=n;i++)if(!free(pl,a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n))return false;
  return true;
 }
 function spawnPoint(pl,human,index){
  for(let ring=1;ring<=4;ring++){
   for(let k=0;k<12;k++){
    const a=(index*4+k)*Math.PI/6,d=42+ring*18;
    const x=human.x+Math.cos(a)*d,y=human.y+Math.sin(a)*d;
    if(free(pl,x,y)&&!liquid(pl,x,y)&&entries.every(e=>dist(e.player,{x,y})>34))return {x,y};
   }
  }
  return null;
 }
 function start(human,boss){
  stop();if(!available()||!human||!boss||G.Coop?.active)return false;
  try{
   for(const [i,spec] of configured.entries()){
    // Never read or change an account's owned forms to fill the team.
    // Fixed role roster and bounded baseline stats are provisional QA tuning.
    const p=new G.Player(G.DEX_BY[spec.dex],{atkMul:.8,regen:.2},false);
    p.remote=true;p.lanBot=true;p.pkmsvvRaidAlly=true;p.uid='raid-ally-'+i;
    p.tag=spec.name+' · AI';p.tagColor=spec.color;p.lanBotAxis=[0,0];
    p.maxHp=Math.round(clamp(Math.max(p.maxHp,Math.min(260,human.maxHp*.78)),90,320));p.hp=p.maxHp;
    const nativeAtk=Math.max(1,p.baseAtk),humanAtk=Math.max(1,human.baseAtk*(human.atkMul||1));
    p.atkMul=clamp(humanAtk*.65/nativeAtk,.65,1.5);
    p.maxMoves=Math.max(1,p.maxMoves);p.invuln=1.5;
    const move=G.baseStartOf(spec.dex);
    if(!p.addMove(move)||!p.moves.some(m=>m.id===move))throw Error('Native ally move unavailable: '+spec.dex);
    const ability=G.Mons?.abilityOf?.(spec.dex);
    if(ability?.id&&typeof p.setAbility==='function')p.setAbility(ability.id);
    const point=spawnPoint(p,human,i);if(!point)throw Error('No legal Raid ally spawn');
    p.x=point.x;p.y=point.y;
    entries.push({player:p,spec,index:i,think:0,axis:[0,0],evading:false});
    G.Sprites?.preload?.([spec.dex],8000,false);
   }
   session={human,boss};return entries.length===configured.length;
  }catch(err){console.warn('[Raid party] start failed',err);stop();return false;}
 }
 // Peer actors use the same tested native Player steering/projectile
 // ownership path as AI, but NEVER run the AI decision function.
 const powerLimits=Object.freeze({dynamax:[12,80],terastal:[30,75],zmove:[15,60],mega:[30,200],gigantamax:[12,80]});
 function validPower(m){
  if(m.raidPower===undefined)return m.raidPowerType===undefined&&m.raidPowerForm===undefined;
  if(m.formId||!Object.hasOwn(powerLimits,m.raidPower))return false;
  if(m.raidPower==='mega')return m.raidPowerType===undefined&&!!G.PKMSVVMegaPhase3?.raidBattleForm?.(m.dex,m.shiny,m.raidPowerForm);
  if(m.raidPowerForm!==undefined)return false;
  if(m.raidPower==='gigantamax')return m.raidPowerType===undefined&&!!G.PKMSVVSpecialPowerQA?.gmaxArt(m.dex,m.shiny);
  if(m.raidPower==='dynamax')return m.raidPowerType===undefined;
  if(!Object.hasOwn(G.PKMSVVSpecialPowerQA?.Z_NAMES||{},m.raidPowerType))return false;
  return m.raidPower==='terastal'||G.DEX_BY[m.dex].types.includes(m.raidPowerType);
 }
 function ownUpgrades(save,dex){
  return packUpgrades(save?.pupg?.[dex],G.GlobalPower.effectiveLevels(save));
 }
 function nativePerks(m){
  if(m.formId)return {};
  const ranks=readRaidUpgradeRanks(m.raidUpgrades===undefined?{pokemon:{},global:{}}:m.raidUpgrades);
  if(!ranks)throw Error('Invalid frozen Raid upgrade levels');
  return G.GlobalPower.combine(G.Upgrades.perks(ranks.pokemon),ranks.global);
 }
 function validUpgrades(m){
  return m.raidUpgrades===undefined||!m.formId&&!!readRaidUpgradeRanks(m.raidUpgrades);
 }
 function addOpening(p,perks){
  // Equal rule for Host and guest: a second NATURAL attack, from actual
  // native pool, never the Host account's TM list, bans or fixed slots.
  p.banned=new Set();
  if(perks.startMoves>=2){
   const pool=G.Moves.poolFor(p.mon,true).filter(id=>{
    const d=G.Moves.BY_ID[id];
    return d&&d.kind!=='buff'&&!p.hasMove(id)&&(!d.only?.length||d.only.includes(p.dex));
   });
   if(pool.length)p.addMove(G.U.pick(pool));
  }
  p.setActive(0);
 }
 function peerRoster(members,uid){
  return Array.isArray(members)&&members.length>=2&&members.length<=4&&
   new Set(members.map(m=>m?.uid)).size===members.length&&members.some(m=>m?.uid===uid)&&
   members.every(m=>typeof m?.uid==='string'&&m.uid&&m.bot!==true&&G.DEX_BY?.[m.dex]&&typeof m.shiny==='boolean'&&validPower(m)&&validUpgrades(m));
 }
 function peerKit(m){
  const base=G.DEX_BY[m.dex],starter=G.baseStartOf(m.dex);
  if(!m.raidKit)return {mon:base,move:starter,ability:G.Mons.slots(m.dex)[0]||''};
  const {move,nature,ability}=m.raidKit,def=G.Moves.BY_ID[move],n=G.NATURE_BY[nature];
  const slots=G.Mons.slots(m.dex).filter(Boolean);
  const natural=['normal',...base.types].some(type=>G.Moves.POOL[type]?.includes(move));
  const legal=move===starter||def?.kind!=='buff'&&(natural||G.TM_OF(m.dex).includes(move));
  if(!def||!legal||def.only?.length&&!def.only.includes(m.dex)||!Object.hasOwn(G.NATURE_BY,nature)||
     (slots.length?!slots.includes(ability):ability!==''))throw Error('Invalid native Raid peer kit');
  return {mon:G.Mons.monFor(m.dex,n),move,ability};
 }
 function actorPick(p){
  const form=p.regionalIdentity;
  return form?{dex:form.baseDex,formId:form.formId,shiny:form.shiny}:{dex:p.dex,shiny:!!p.shiny};
 }
 function matchesPick(p,m){
  const pick=actorPick(p);
  return pick.dex===m.dex&&pick.formId===m.formId&&pick.shiny===m.shiny;
 }
 function startPeers(human,boss,members,uid,mirror=false){
  stop();if(!human||!boss||G.Coop?.active||!peerRoster(members,uid))return false;
  try{
   const self=members.find(m=>m.uid===uid);
   if(!matchesPick(human,self))throw Error('Raid player selection changed');
   human.uid=uid;human.reviveT=0;human.revLabel=((typeof G!=='undefined'?G:globalThis.G)?.PKMSVVLocale?.text?.('Đứng cạnh để cứu','Stay nearby to rescue')??(G.I18n?.lang==='en'?'Stay nearby to rescue':'Đứng cạnh để cứu'));
   for(const m of members.filter(m=>m.uid!==uid)){
    const kit=m.formId?null:peerKit(m);
    const perks=kit&&!mirror?nativePerks(m):{};
    const p=kit?new G.Player(kit.mon,perks,m.shiny):G.PKMSVVRegionalActorsQA?.createPlayer({baseDex:m.dex,formId:m.formId,shiny:m.shiny});
    if(!p||!matchesPick(p,m))throw Error('Invalid native Raid peer identity');
    const mon=p.mon,move=kit?kit.move:G.Moves.startFor(mon);
    p.remote=true;p.lanBot=!mirror;p.pkmsvvRaidPeer=true;p.uid=m.uid;p.tag=String(m.name||mon.name).slice(0,24);
    p.tagColor='#83d7ff';p.lanBotAxis=[0,0];p.reviveT=0;p.revLabel=human.revLabel;
    if(!mirror){
     p.maxMoves=Math.max(1,p.maxMoves);
     if(!move||!p.addMove(move)||!p.moves.some(x=>x.id===move))throw Error('Native peer move unavailable');
     if(kit?.ability)p.setAbility(kit.ability);
     if(kit)addOpening(p,perks);
     const point=spawnPoint(p,human,entries.length);if(!point)throw Error('No legal Raid peer spawn');
     p.x=point.x;p.y=point.y;p.invuln=1.5;
    }
    entries.push({player:p,spec:{dex:m.dex,name:mon.name},peer:true,seq:0,inputAt:-Infinity,manualAt:-Infinity,powerAt:-Infinity,axis:[0,0]});
    G.Sprites?.preload?.([p.dex],8000,p.shiny);
   }
   session={human,boss,kind:mirror?'mirror':'peers',members:members.map(m=>({...m}))};
   for(const p of [human,...actors()]){
    const m=members.find(m=>m.uid===p.uid),form=m.raidPower==='mega'?G.PKMSVVMegaPhase3.raidBattleForm(m.dex,m.shiny,m.raidPowerForm):
     m.raidPower==='gigantamax'?G.PKMSVVSpecialPowerQA.gmaxArt(m.dex,m.shiny):null;
    if(form)G.Sprites?.preload?.([form.spriteId??form.id],8000,p.shiny);
   }
   return entries.length===members.length-1;
  }catch(err){console.warn('[Raid peers] start failed',err);stop();return false;}
 }
 function peerInput(uid,seq,ax,ay,manual=false,powerPress=false){
  if(!active()||session.kind!=='peers'||!Number.isSafeInteger(seq)||seq<1||
     !Number.isFinite(ax)||!Number.isFinite(ay)||Math.hypot(ax,ay)>1.000001)return false;
  const e=entries.find(x=>x.player.uid===uid);
  if(!e||seq<=e.seq||e.player.dead)return false;
  e.seq=seq;e.inputAt=performance.now();e.axis=[ax,ay];if(manual===true)e.manualAt=e.inputAt;if(powerPress===true)e.powerAt=e.inputAt;return true;
 }
 function peerAway(uid){
  if(session?.kind!=='peers')return false;
  const e=entries.find(x=>x.player.uid===uid);if(!e)return false;
  // Keep last accepted seq, actor identity, HP and cooldowns. Drop only
  // movement intent; existing in-flight attacks still belong to this actor.
  e.inputAt=-Infinity;e.manualAt=-Infinity;e.powerAt=-Infinity;e.axis=[0,0];e.player.lanBotAxis=[0,0];return true;
 }
 function fresh(e){return performance.now()-e.inputAt<=INPUT_TTL;}
 const peerAnims=['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint'];
 function groupActive(){return active()&&['peers','mirror'].includes(session.kind);}
 function rescue(dt){
  if(!active()||session.kind!=='peers'||!Number.isFinite(dt)||dt<=0||G.Game.state!=='playing')return false;
  const all=[session.human,...actors()];
  const helpers=all.filter(p=>!p.dead&&(p===session.human||entries.some(e=>e.player===p&&fresh(e))));
  if(all.every(p=>p.dead))return true;
  // Snapshot alive helpers before updating any downed actor; newly revived
  // teammates cannot chain-revive another until the next actual tick.
  for(const p of all){
   if(!p.dead){p.reviveT=0;continue;}
   p.hp=0;
   const nearby=helpers.some(h=>Math.hypot(h.x-p.x,h.y-p.y)<RESCUE_RANGE);
   const prev=Number.isFinite(p.reviveT)?Math.max(0,p.reviveT):0;
   p.reviveT=Math.max(0,Math.min(RESCUE_TIME,prev+(nearby?dt:-dt*.5)));
   if(p.reviveT>=RESCUE_TIME)p.revive(.5);
  }
  return false;
 }
 function rescueInfo(){
  if(!groupActive())return [];
  return [session.human,...actors()].map(p=>({uid:p.uid,name:p.mon.name,hp:p.hp,maxHp:p.maxHp,dead:!!p.dead,reviveT:p.dead?Math.min(RESCUE_TIME,Math.max(0,p.reviveT||0)):0}));
 }
 // Native queue/cooldown on Host only. Guest HUD has no local moves.
 function manualState(p){
  if(p.dead)return null;
  const pick=G.PKMSVVDash.preview(p,m=>G.PKMSVVDash.canTarget(p,m));
  if(!pick)return null;
  const remaining=Number.isFinite(pick.remaining)?clamp(pick.remaining,0,120):0;
  return {id:pick.move.id,ready:!!pick.ready,remaining,index:pick.index,total:pick.total};
 }
 function mirrorManual(p){
  if(session?.kind!=='mirror'||p!==session.human||p.dead)return null;
  return session.manual||null;
 }
 // Actor identity, never the local Host's account, owns the frozen selection.
 function authority(p){
  return active()&&session.kind==='peers'&&(p===session.human||entries.some(e=>e.player===p));
 }
 function selectedPower(p){
  if(!groupActive()||!p||(p!==session.human&&!entries.some(e=>e.player===p)))return null;
  return session.members.find(m=>m.uid===p.uid)?.raidPower||null;
 }
 function powerLoadout(p){return authority(p)?selectedPower(p):null;}
 function selectedForm(p){return groupActive()&&p&&(p===session.human||entries.some(e=>e.player===p))?session.members.find(m=>m.uid===p.uid)?.raidPowerForm||null:null;}
 function powerType(p){return authority(p)?session.members.find(m=>m.uid===p.uid)?.raidPowerType||null:null;}
 function mirrorPower(p){
  if(!groupActive()||session.kind!=='mirror'||p!==session.human||p.dead)return null;
  return session.special||null;
 }
 function specialState(p){
  if(!powerLoadout(p))return null;
  const api=G.PKMSVVSpecialPowerQA;
  if(powerLoadout(p)==='mega')return {id:'mega',remaining:!p.dead&&p._megaActive?Math.max(0,p._megaRemaining||0):0,cooldown:Math.max(0,p._megaCooldownRemaining||0),charge:G.PKMSVVMegaPhase3.energy(p),ready:!p.dead&&api.canActivate(p)};
  const r=api?.state(p);
  if(!r)return null;
  return {id:r.id,remaining:p.dead?0:r.remaining,cooldown:r.cooldown,charge:G.PKMSVVMegaPhase3.energy(p),ready:!p.dead&&api.canActivate(p)};
 }
 function visualDmax(p,on){
  // Presentation only. Never change HP/ATK/collider or run a local power.
  if(on&&!p._pkmsvvRaidDmaxVisual&&p.anim){
   p._pkmsvvRaidDmaxVisual={anim:p.anim,scale:p.anim.scale,bodyH:p.bodyH};
   p.anim.scale*=1.8;
   p.bodyH=G.Sprites.bodyHeight(p.anim.dex??p.dex,p.anim.scale);
  }else if(!on&&p._pkmsvvRaidDmaxVisual){
   const old=p._pkmsvvRaidDmaxVisual;
   if(p.anim===old.anim){p.anim.scale=old.scale;p.bodyH=old.bodyH;}
   delete p._pkmsvvRaidDmaxVisual;
  }
 }
 function visualTransform(p,id){
  const old=p._pkmsvvRaidFormVisual;
  if(old&&old.id!==id){
   if(p.anim===old.formAnim){const dir=p.anim.dir;p.anim=old.anim;p.anim.dir=dir;p.bodyH=old.bodyH;p.scale=old.scale;}
   delete p._pkmsvvRaidFormVisual;
  }
  if(!['mega','gigantamax'].includes(id)||p._pkmsvvRaidFormVisual||!p.anim)return;
  const f=id==='mega'?G.PKMSVVMegaPhase3.raidBattleForm(p.dex,!!p.shiny,selectedForm(p)):G.PKMSVVSpecialPowerQA.gmaxArt(p.dex,!!p.shiny);
  if(!f)return;
  const dex=f.spriteId??f.id;
  let scale=id==='mega'?G.Sprites.playerScale(dex):p.anim.scale;
  if(id==='gigantamax'&&f.qaOnly)scale=Math.min(scale,G.Sprites.playerScale(dex));
  if(id==='gigantamax')scale*=1.8;
  const anim=new G.Sprites.Animator(dex,scale,!!p.shiny);anim.dir=p.anim.dir||0;
  p._pkmsvvRaidFormVisual={id,anim:p.anim,formAnim:anim,bodyH:p.bodyH,scale:p.scale};
  p.anim=anim;p.bodyH=G.Sprites.bodyHeight(dex,scale);if(id==='mega')p.scale=scale;
 }
 function visualPower(p,special,dead){
  const id=!dead&&special?.remaining>0?special.id:null;
  visualDmax(p,id==='dynamax');visualTransform(p,id);
  if(!['terastal','zmove','mega','gigantamax'].includes(id)){delete p._pkmsvvRaidPowerVisual;return;}
  const now=performance.now(),prior=p._pkmsvvRaidPowerVisual;
  const wave=id==='gigantamax'?Math.floor((12-special.remaining)/3):0;
  if(prior?.id===id&&now<prior.next&&wave===prior.wave)return;
  p._pkmsvvRaidPowerVisual={id,next:now+500,wave};
  const def=id==='gigantamax'&&G.PKMSVVWebGmaxWavesQA?.catalog?.[p.dex],pulse=def&&wave>(prior?.wave||0);
  G.FX?.ring?.(p.x,p.y,8,pulse?def.radius:id==='zmove'&&!prior?220:Math.max(35,(p.r||18)*2),id==='zmove'?'#ffd23f':id==='terastal'?'#7fe8ff':'#e883f8',.4,4);
 }
 function team(){
  if(session?.kind!=='peers')return null;
  return [session.human,...actors()].map(p=>{
   const manual=manualState(p),special=specialState(p);
   return {uid:p.uid,...actorPick(p),x:p.x,y:p.y,hp:Math.max(0,p.hp),maxHp:p.maxHp,dead:!!p.dead,reviveT:p.dead?Math.min(RESCUE_TIME,Math.max(0,p.reviveT||0)):0,walking:!!p.walking,aim:Number.isFinite(p.aim)?p.aim:0,anim:peerAnims.includes(p.anim.cur)?p.anim.cur:'Idle',dir:Number.isInteger(p.anim.dir)&&p.anim.dir>=0&&p.anim.dir<=7?p.anim.dir:0,...(manual?{manual}: {}),...(special?{special}: {})};
  });
 }
 function applyTeam(rows){
  if(session?.kind!=='mirror'||!Array.isArray(rows)||rows.length!==entries.length+1)return false;
  const all=[session.human,...actors()],updates=[],seen=new Set();
  for(const a of rows){
   const p=all.find(p=>p.uid===a?.uid);
   if(!p||seen.has(p)||!matchesPick(p,a)||
      ![a.x,a.y,a.hp,a.maxHp,a.aim].every(Number.isFinite)||a.hp<0||a.maxHp<1||a.hp>a.maxHp||
      typeof a.dead!=='boolean'||typeof a.walking!=='boolean'||
      (a.reviveT!==undefined&&(!Number.isFinite(a.reviveT)||a.reviveT<0||a.reviveT>RESCUE_TIME||!a.dead&&a.reviveT!==0)))return false;
   const m=a.manual;
   if(m!==undefined&&(!m||a.dead||!G.PKMSVVDash.isActive(G.Moves.BY_ID[m.id])||typeof m.ready!=='boolean'||
      !Number.isFinite(m.remaining)||m.remaining<0||m.remaining>120||m.ready&&m.remaining!==0||
      !Number.isInteger(m.index)||!Number.isInteger(m.total)||m.total<1||m.total>16||m.index<0||m.index>=m.total))return false;
   const special=a.special,selection=selectedPower(p),limits=Object.hasOwn(powerLimits,selection)?powerLimits[selection]:null;
   if(special!==undefined&&(!special||!limits||special.id!==selection||
      !Number.isFinite(special.remaining)||special.remaining<0||special.remaining>limits[0]||
      !Number.isFinite(special.cooldown)||special.cooldown<0||special.cooldown>limits[1]||
      !Number.isFinite(special.charge)||special.charge<0||special.charge>100||typeof special.ready!=='boolean'||
      special.remaining>0&&(a.dead||special.cooldown>0)||
      special.ready&&(a.dead||special.remaining!==0||special.cooldown!==0||special.charge<100)))return false;
   seen.add(p);updates.push([p,a]);
  }
  for(const [p,a] of updates){
   if(p===session.human){
    if(a.manual){
     const m=a.manual,move=session.manual?.move?.id===m.id?session.manual.move:G.Moves.instance(m.id,1);
     session.manual={move,ready:m.ready,remaining:m.remaining,index:m.index,total:m.total};
    }else session.manual=null;
    session.special=a.special?{...a.special}:null;
   }
   const down=!p.dead&&a.dead,revived=p.dead&&!a.dead;
   Object.assign(p,{x:a.x,y:a.y,hp:a.hp,maxHp:a.maxHp,dead:a.dead,reviveT:a.dead?(a.reviveT||0):0,walking:a.walking,aim:a.aim});
   visualPower(p,a.special,a.dead);
   if(revived){
    // Release the native held Faint pose; copy Host HP exactly rather
    // than calling the gameplay revive path on the replica.
    p.anim._start('Idle',false);p.pkmsvvLastRaidAnim=null;
    G.FX.ring(p.x,p.y,6,70,'#5fe08a',.5,4);
   }
   if(down)p.anim.play('Faint',{hold:true});
   else if(!p.dead){
    const anim=peerAnims.includes(a.anim)?a.anim:null;
    p.anim.dir=Number.isInteger(a.dir)&&a.dir>=0&&a.dir<=7?a.dir:G.Sprites.dirFromAngle(a.aim);
    if(anim&&anim!==p.pkmsvvLastRaidAnim&&!['Idle','Walk','Faint'].includes(anim))p.anim.play(anim,{speed:1.2});
    p.pkmsvvLastRaidAnim=anim;p.anim.loop(a.walking?'Walk':'Idle');
   }
  }
  return true;
 }
 function active(){
  return !!session&&session.human===G.Game?.player&&G.PKMSVVLegendaryRaidCombatQA?.active&&!G.Coop?.active;
 }
 function choose(e,boss){
  const pl=e.player,range=e.spec.range,goal=goalFor(pl,boss,e.index,range);
  const hazards=G.Hazards.all.filter(h=>!h.hit);
  const evade=G.PKMSVVCombatTacticsQA.evade(pl,e.axis,goal,hazards,segment,liquid);
  if(evade){e.evading=true;return evade;}
  e.evading=false;
  const angle=Math.atan2(goal.y-pl.y,goal.x-pl.x),step=clamp(pl.spd*.32,18,72);
  let best=[0,0],score=Infinity;
  // Native collision and hazard geometry; bounded local decisions only.
  // No teleport, no invulnerability, no fixed hit-point subtraction.
  for(let i=-1;i<16;i++){
   const a=angle+i*Math.PI/8,axis=i<0?[0,0]:[Math.cos(a),Math.sin(a)];
   const p={x:pl.x+axis[0]*step,y:pl.y+axis[1]*step};
   if(!segment(pl,pl,p))continue;
   let n=dist(p,goal)+liquid(pl,p.x,p.y)*20;
   for(const h of hazards)if(G.Hazards.inside(h,p.x,p.y,pl.r+8))n+=220;
   for(const ally of [session.human,...actors()])if(ally!==pl&&!ally.dead&&dist(p,ally)<38)n+=(38-dist(p,ally))*3;
   if(dist(p,boss)<pl.r+boss.r+10)n+=100;
   if(n<score){score=n;best=axis;}
  }
  return best;
 }
 function move(dt){
  if(!active()||G.Game.state!=='playing'||session.boss.dead)return;
  for(const e of entries){
   const p=e.player;
   if(session.kind==='mirror'){p.anim.update(dt);continue;}
   if(e.peer){G.PKMSVVSpecialPowerQA?.tick(p,dt);if(powerLoadout(p)==='mega')G.PKMSVVMegaPhase3?.tick(p,dt);p.lanBotAxis=fresh(e)?e.axis:[0,0];p.update(dt);continue;}
   if(p.dead){p.update(dt);continue;}
   e.think-=dt;
   if(e.think<=0){
    e.axis=choose(e,session.boss);
    e.think=e.evading?.10:.23+e.index*.035;
   }
   p.lanBotAxis=e.axis;p.update(dt);
  }
 }
 function tick(dt,time){
  if(!active()||G.Game.state!=='playing'||session.boss.dead)return;
  if(session.kind==='mirror')return;
  for(const e of entries){
   const p=e.player;
   if(e.peer){
    const press=performance.now()-e.manualAt<=INPUT_TTL,powerPress=performance.now()-e.powerAt<=INPUT_TTL;
    e.manualAt=-Infinity;e.powerAt=-Infinity; // consume once, even if dead/on cooldown
    if(p.dead||!fresh(e))continue;
    if(powerPress&&powerLoadout(p))G.PKMSVVSpecialPowerQA?.activate(p);
    if(press){p.lanBotAxis=e.axis;G.Combat.manualDash(p);}
   }
   if(!p.dead)G.Combat.tick(dt,p,time);
  }
 }
 function info(){return entries.map(({player:p,spec,evading,peer,seq})=>({dex:p.dex,name:spec.name,hp:p.hp,maxHp:p.maxHp,dead:p.dead,x:p.x,y:p.y,damage:p.dmgDealt,evading,move:p.moves[0]?.id,...(peer?{uid:p.uid,peer:true,inputSeq:seq}: {})}));}
 G.PKMSVVRaidPartyQA=Object.freeze({ROSTER,PARTY_HP,scaledHp,available,verify,configure,choices,roster,start,startPeers,peerInput,peerAway,groupActive,rescue,rescueInfo,team,applyTeam,mirrorManual,authority,selectedPower,selectedForm,powerLoadout,powerType,mirrorPower,ownUpgrades,nativePerks,sameUpgrades,addOpening,stop,actors,move,tick,info});
})();
