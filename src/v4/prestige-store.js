/* Alpha-only Prestige persistence and authoritative local result adapters. */
(function(){
 'use strict';
 const core=G.PKMSVVPrestigeV4,key='pkmsvvV4Prestige';
 function change(id,operation,persist=true,spend=false){
  const s=G.DB?.save,box=G.PKMSVVBoxHub;
  if(G.DB?.guest||!box?.valid(s)||typeof G.DB.commit!=='function'||typeof id!=='string')return false;
  const it=box.item(s,id);if(!it)return false;
  const profile={chapter10Done:s.pkmsvvChapter10Done===true,rank:box.rankOverview(s,it).rank};
  if(!core.eligible(profile))return false;
  const old=s[key],had=Object.hasOwn(s,key);
  if(had&&(!old||typeof old!=='object'||Array.isArray(old)))return false;
  if(old&&Object.entries(old).some(([k,v])=>!core.valid(v)||v.instanceId!==k))return false;
  let row;try{row=Object.hasOwn(old||{},id)?old[id]:core.create(id);}catch(_){return false;}
  const next=operation(row,profile);if(!next||!core.valid(next))return false;
  const map={...old,[id]:next},tower=s.pkmsvvV4Tower,cost=spend?core.towerCost(row.level):0;
  if(spend&&(!Number.isSafeInteger(tower?.points)||tower.points<cost||!tower.met))return false;
  try{
   const draft={...s,[key]:map};
   if(JSON.stringify(draft).length>(G.PKMSVVBox2?.MAX_SAVE_CHARS||1400000))return false;
   s[key]=map;
   if(spend)s.pkmsvvV4Tower={...tower,points:tower.points-cost};
   if(persist&&G.DB.commit(true)===false)throw Error('commit failed');
   return true;
  }catch(_){if(spend)s.pkmsvvV4Tower=tower;if(had)s[key]=old;else delete s[key];return false;}
 }
 // Only future authoritative local run adapters may supply events.
 function recordLocalRun(event){return event&&change(event.instanceId,row=>core.record(row,event));}
 function advance(id){return change(id,(row,profile)=>core.advance(row,profile),true,true);}
 const arenaRuns=new WeakMap(),exploreRuns=new WeakMap();
 function receiptId(){
  try{
   const c=globalThis.crypto;
   return c?.randomUUID?.()||Array.from(c.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
  }catch(_){return null;}
 }
 function localPlayer(p,tower=false){return !!(p&&!p.remote&&!p.lanBot&&!G.DB?.guest&&(!G.Coop?.active||(tower&&G.V4Tower?.active&&p===G.Game?.player)));}
 // Snapshot the selected individual once, after the mode has built the fighter.
 const powers=new WeakMap();
 function awaken(p,n){
  const state={n,age:0,regen:0,active:0,cd:0,revived:false};
  powers.set(p,state);
  if(n>=5)p.spdMul=(p.spdMul??1)*(n>=60?1.15:1.05);
  if(n>=10)p.critChance=(p.critChance||0)+.05;
  if(n>=20)p.cdMul=(p.cdMul??1)*.95;
  if(n>=70)p.csCrit=1.25;
 }
 function tick(p,dt){
  const a=powers.get(p);if(!a||p.dead||!(dt>0))return;
  a.age+=dt;a.cd=Math.max(0,a.cd-dt);a.active=Math.max(0,a.active-dt);
  if(a.n===100&&!a.cd&&p.hp>0&&p.hp<p.maxHp*.3){a.active=12;a.cd=90;}
  if(a.active){p.slowT=0;p.stunT=0;p.freezeT=0;}
  if(a.n>=80&&p.hp>0){
   a.regen+=dt;
   while(a.regen>=5){a.regen-=5;p.hp=Math.min(p.maxHp,p.hp+Math.max(1,Math.round(p.maxHp*.01)));}
  }
 }
 function incoming(p){
  const a=powers.get(p);
  return (a?.n>=40 ? .92 : 1)*(a?.active ? .5 : 1);
 }
 function outgoing(p,e){
  const a=powers.get(p);
  return (e.boss&&a?.n>=30?(a.n>=90?1.25:1.1):1)*(a?.active?1.8:1);
 }
 function revive(p){
  const a=powers.get(p);if(!a||a.revived||a.n<50)return false;
  a.revived=true;p.hp=Math.max(1,Math.round(p.maxHp*.3));p.invuln=Math.max(1,p.invuln||0);return true;
 }
 function draw(ctx,p){
  const a=powers.get(p);if(!a||a.n<10||p.dead||G.DB?.save?.csHideFX)return;
  const r=Math.max(14,p.r||0)*(a.age<1?2-a.age:1);
  ctx.save();ctx.translate(p.x,p.y);
  ctx.strokeStyle=a.active?'#fff':a.n===100?'hsl('+Math.floor(a.age*90)%360+',95%,65%)':a.n>=75?'#ff5050':a.n>=50?'#ffcd36':a.n>=25?'#c088ff':'#56cfff';
  ctx.shadowColor=ctx.strokeStyle;ctx.shadowBlur=5;ctx.lineWidth=1.6;
  ctx.beginPath();ctx.ellipse(0,0,r,r*.44,0,0,Math.PI*2);ctx.stroke();
  if(a.n===100&&!G.DB?.save?.csHideCrown){
   ctx.translate(0,-Math.max(36,r*2.7));ctx.fillStyle='#ffdb42';ctx.strokeStyle='#633c18';
   ctx.beginPath();ctx.moveTo(-6,0);ctx.lineTo(-8,-8);ctx.lineTo(-3,-4);ctx.lineTo(0,-10);
   ctx.lineTo(3,-4);ctx.lineTo(8,-8);ctx.lineTo(6,0);ctx.closePath();ctx.fill();ctx.stroke();
  }
  ctx.restore();
 }
 const boosted=new WeakSet();
 function eligibleRun(s,p,id,mode){
  const box=G.PKMSVVBoxHub,it=box?.item(s,id);
  if(!localPlayer(p,mode==="tower-solo")||s!==G.DB?.save||!box?.valid(s)||!it||
     !core.eligible({chapter10Done:s.pkmsvvChapter10Done===true,rank:box.rankOverview(s,it).rank}))return null;
  const row=s[key]?.[id];if(row&&(!core.valid(row)||row.instanceId!==id))return null;
  if(row?.level&&!boosted.has(p)&&!G.PKMSVVArenaPvp?.active&&(!G.Social?.room||mode==="tower-solo")&&
     Number.isFinite(p.atkMul)&&p.atkMul>0&&Number.isFinite(p.maxHp)&&p.maxHp>0&&
     Number.isFinite(p.hp)&&p.hp>0&&!p.dead){
   const factor=core.multiplier(row.level,mode);
   if(factor>1){
    const hp=Math.round(p.maxHp*factor);
    p.hp=Math.min(hp,Math.round(p.hp*factor));p.maxHp=hp;
    p.atkMul*=factor;boosted.add(p);
    awaken(p,row.level);
   }
  }
  if((row?.level||0)>=core.MAX_LEVEL)return null;
  const receipt=receiptId();if(!receipt)return null;
  return {s,id,targetLevel:(row?.level||0)+1,receipt};
 }
 function beginExplore(s,p){
  if(!localPlayer(p)||s!==G.DB?.save)return false;
  exploreRuns.delete(p);
  const it=G.PKMSVVBoxHub?.active?.(s);
  if(!it||Number(it.dex)!==Number(p.dex)||!!it.shiny!==!!p.shiny)return false;
  const run=eligibleRun(s,p,it.id,'explore');if(!run)return false;
  exploreRuns.set(p,run);return true;
 }
 // Called only from native Solo result settlement. Stage the entire batch
 // in the same save as native mastery/egg results; native endRun commits it.
 function finishExplore(s,p,kills,clear,rift){
  const run=p&&exploreRuns.get(p);if(!run)return false;
  exploreRuns.delete(p);
  if(!localPlayer(p)||run.s!==s||s!==G.DB?.save)return false;
  if(!Number.isSafeInteger(kills)||kills<0)return false;
  const events=[];
  if(kills>0)events.push(['defeats',Math.min(kills,100000)]);
  if(clear===true)events.push(['explore-clear',1]);
  if(rift===true)events.push(['rift-win',1]);
  return change(run.id,row=>{
   let next=row;
   for(const [task,amount] of events)
    next=core.record(next,{id:run.receipt+':'+task,instanceId:run.id,targetLevel:run.targetLevel,task,mode:'explore',amount})||next;
   return next===row?null:next;
  },false);
 }
 function beginArena(player,id){
  if(!player)return false;
  arenaRuns.delete(player);
  const run=eligibleRun(G.DB?.save,player,id,'arena-ai');if(!run)return false;
  arenaRuns.set(player,run);return true;
 }
 function finishArena(player,id,win){
  const run=player&&arenaRuns.get(player);if(!run)return false;
  arenaRuns.delete(player);
  if(win!==true||!localPlayer(player)||run.s!==G.DB?.save||run.id!==id)return false;
  return recordLocalRun({id:run.receipt,instanceId:id,targetLevel:run.targetLevel,task:'arena-win',mode:'arena-ai',amount:1});
 }
 const raidRuns=new WeakMap();
 function beginRaid(p,s){
  if(!localPlayer(p))return false;
  raidRuns.delete(p);
  const it=G.PKMSVVBoxHub?.active?.(s);
  if(!it||Number(it.dex)!==Number(p.dex)||!!it.shiny!==!!p.shiny)return false;
  const run=eligibleRun(s,p,it.id,'raid-ai');if(!run)return false;
  raidRuns.set(p,run);return true;
 }
 function takeRaid(p,win){
  const run=p&&raidRuns.get(p);if(!run)return false;
  raidRuns.delete(p);
  if(win!==true||!localPlayer(p)||run.s!==G.DB?.save)return false;
  return draft=>{
   if(draft!==run.s||draft!==G.DB?.save)return false;
   return change(run.id,row=>{
   let next=row;
   for(const task of ['defeats','raid-win'])
    next=core.record(next,{id:run.receipt+':'+task,instanceId:run.id,targetLevel:run.targetLevel,task,mode:'raid-ai',amount:1})||next;
   return next===row?null:next;
  },false);
  };
 }
 function finishRaid(p,win){
  const stage=takeRaid(p,win);if(!stage)return false;
  const s=G.DB.save,had=Object.hasOwn(s,key),old=s[key];
  try{if(!stage(s))return false;if(G.DB.commit(true)===false)throw Error('commit failed');return true;}
  catch(_){if(had)s[key]=old;else delete s[key];return false;}
 }
 // Native Tower controller must call only after verified floor completion.
 const towerRuns=new WeakMap();
 function beginTower(p,s){
  if(!localPlayer(p,true))return false;
  towerRuns.delete(p);
  const it=G.PKMSVVBoxHub?.active?.(s);
  if(!it||Number(it.dex)!==Number(p.dex)||!!it.shiny!==!!p.shiny)return false;
  const run=eligibleRun(s,p,it.id,'tower-solo');if(!run)return false;
  towerRuns.set(p,run);return true;
 }
 function stageTowerFloor(p,s,floor){
  const run=p&&towerRuns.get(p);
  if(!run||!localPlayer(p)||run.s!==s||s!==G.DB?.save||
     !Number.isSafeInteger(floor)||floor<1||floor>50)return false;
  // Do not consume in-memory progress before the enclosing save commits.
  return change(run.id,row=>core.record(row,{id:run.receipt+':floor:'+floor,instanceId:run.id,targetLevel:run.targetLevel,task:'tower-floor',mode:'tower-solo',amount:floor}),false);
 }
 function cancelTower(p){if(p)towerRuns.delete(p);}
 function cancelArena(player){if(player)arenaRuns.delete(player);}
 G.PKMSVVV4PrestigeStore=Object.freeze({tick,draw,incoming,outgoing,revive,recordLocalRun,advance,beginArena,finishArena,cancelArena,beginExplore,finishExplore,beginRaid,finishRaid,takeRaid,beginTower,stageTowerFloor,cancelTower});
})();
