/* Isolated local Raid party: genuine native Player actors, no fake network
 * room, no shadow account, no direct scripted damage to the boss. */
(function(){
 'use strict';
 const ROSTER=Object.freeze([
  Object.freeze({dex:3,name:'Venusaur',range:105,color:'#83d59a'}),
  Object.freeze({dex:6,name:'Charizard',range:150,color:'#ffb37b'}),
  Object.freeze({dex:9,name:'Blastoise',range:165,color:'#8fc9ff'})
 ]);
 const PARTY_HP=1.6,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 function scaledHp(hp,party){return Math.round(hp*(party===true?PARTY_HP:1));}
 function goalFor(pl,boss,index,range){
  const heading=Math.atan2(pl.y-boss.y,pl.x-boss.x),d=dist(pl,boss);
  const a=Number.isFinite(heading)?heading:0;
  // A short lateral step within attack range rather than everyone
  // standing inside the same target point.
  const angle=a+(d>range*.83&&d<range*1.17?(index===1?-.22:.22):0);
  return {x:boss.x+Math.cos(angle)*range,y:boss.y+Math.sin(angle)*range};
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={ROSTER,PARTY_HP,scaledHp,goalFor};
 if(typeof G==='undefined'||typeof document==='undefined')return;
 let entries=[],session=null,ready=false,checking=null;
 const assets=['Idle','Walk','Attack','Charge','Shoot','Hurt','Faint'];
 async function verify(){
  if(ready)return true;if(checking)return checking;
  checking=(async()=>{
   try{
    await Promise.all(ROSTER.map(async spec=>{
     if(!G.DEX_BY?.[spec.dex]||!G.baseStartOf(spec.dex)||!assets.every(a=>G.SPRITE_META?.[spec.dex]?.a?.[a]))throw Error('Incomplete native ally '+spec.dex);
     await Promise.all(assets.map(async action=>{
      const img=new Image();img.src='assets/pokemon/'+spec.dex+'/'+action+'.png';
      await img.decode();if(!img.naturalWidth||!img.naturalHeight)throw Error('Missing ally sprite');
     }));
    }));
    ready=true;
   }catch(_){ready=false;}
   return ready;
  })();
  try{return await checking;}finally{checking=null;}
 }
 function actors(){return entries.map(e=>e.player);}
 function stop(){entries=[];session=null;}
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
   for(const [i,spec] of ROSTER.entries()){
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
   session={human,boss};return entries.length===3;
  }catch(err){console.warn('[Raid party] start failed',err);stop();return false;}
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
  for(const {player:p} of entries)if(!p.dead)G.Combat.tick(dt,p,time);
 }
 function info(){return entries.map(({player:p,spec,evading})=>({dex:p.dex,name:spec.name,hp:p.hp,maxHp:p.maxHp,dead:p.dead,x:p.x,y:p.y,damage:p.dmgDealt,evading,move:p.moves[0]?.id}));}
 G.PKMSVVRaidPartyQA=Object.freeze({ROSTER,PARTY_HP,scaledHp,available,verify,start,stop,actors,move,tick,info});
})();
