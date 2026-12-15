/* Isolated V4 terrain/geyser/trail families. Native per-hit damage,
 * category, resistance and status hooks, with deterministic pulse timing.
 * Fields are local-run only; never serialize or execute a ghost field. */
G.PKMSVVV4Terrain=(()=>{
 'use strict';
 const old=G.PKMSVV3DSCombatFX,api=G.PKMSVVDecemberMovesQA;
 if(!old||!api?.v4Ids?.length)throw Error('V4 terrain requires Alpha registry');
 const kind='pkmsvv-v4-terrain',families=new Set(['terrain','geyser','trail']);
 const isField=f=>f?.kind===kind;
 const isMove=m=>families.has(m?.kind)&&m.def?.pkmsvvV4Alpha===true&&m.def===G.Moves.BY_ID[m.id];
 const number=(v,min,max,fallback=min)=>Number.isFinite(Number(v))?Math.max(min,Math.min(max,Number(v))):fallback;
 const point=e=>!!e&&Number.isFinite(e.x)&&Number.isFinite(e.y);
 const hostile=e=>point(e)&&!e.dead&&!e.remote&&!e.friendly&&!e.pkmsvvFriendly&&!e.isSupport;
 function clear(x,y,tx,ty){
  const d=Math.hypot(tx-x,ty-y);if(!Number.isFinite(d)||d>650)return false;
  const steps=Math.max(1,Math.ceil(d/8));
  for(let i=1;i<=steps;i++)if(G.World?.isWall?.(x+(tx-x)*i/steps,y+(ty-y)*i/steps))return false;
  return true;
 }
 function spawn(fields,p,m,ghost=false){
  if(!isMove(m))return old.spawn(fields,p,m,ghost);
  if(ghost||!api.allowsEffect(p,m)||!point(p)||!Array.isArray(fields)||fields.length>=250)return false;
  const r=number(m.radius,8,200),life=number(m.dur,.5,12),interval=m.kind==='geyser'?number(m.rate,.2,3,.7):.5;
  const self=m.kind==='trail'||m.id==='mud-sport';
  const e=p.target,aimTarget=!self&&hostile(e)&&Math.hypot(e.x-p.x,e.y-p.y)<=280&&clear(p.x,p.y,e.x,e.y);
  const x=aimTarget?e.x:p.x,y=aimTarget?e.y:p.y;
  if(G.World?.isWall?.(x,y))return false;
  const live=fields.filter(f=>isField(f)&&!f.gone&&!f.done&&f.t<f.life&&f.owner===p);
  const same=live.filter(f=>f.m.id===m.id);
  // A stationary trail does not pile a new field on top every cast.
  if(m.kind==='trail'&&same.some(f=>f.t<1&&Math.hypot(f.x-x,f.y-y)<r*.9))return true;
  const dmg=Math.max(0,Number(m.dmg)||0)*Math.max(0,Number(p.atkFor(m))||0);
  if(!(dmg>0))return false;
  const cap=m.kind==='trail'?12:2;
  for(const f of same.slice(0,Math.max(0,same.length-cap+1)))f.gone=true;
  const remaining=live.filter(f=>!f.gone);
  for(const f of remaining.slice(0,Math.max(0,remaining.length-15)))f.gone=true;
  const f={kind,owner:p,m,ghost:false,x,y,r,life,interval,next:interval,t:0,dmg,
   col:G.U?.TYPE_COLOR?.[m.type]||'#fff',done:false,pulses:0};
  fields.push(f);
  G.FX?.ring?.(x,y,4,r,f.col,.35,2);
  return true;
 }
 function update(f,dt,hooks={}){
  if(!isField(f))return old.update(f,dt,hooks);
  if(f.done||f.gone||f.ghost||!api.allowsEffect(f.owner,f.m)){f.done=true;return true;}
  if(!Number.isFinite(f.t)||f.t<0){f.done=true;return true;}
  const p=f.owner,m=f.m,until=Math.min(f.t,f.life);let steps=0;
  while(f.next<=until+1e-8&&steps++<3){
   f.next+=f.interval;f.pulses++;
   if(G.Camera?.sees?.(f.x,f.y,f.r)!==false)G.FX?.ring?.(f.x,f.y,4,f.r,f.col,.28,2);
   const hit=new Set();
   for(const e of (G.EnemyMgr?.queryCircle?.(f.x,f.y,f.r)||[]).slice(0,100)){
    if(!hostile(e)||hit.has(e)||Math.hypot(e.x-f.x,e.y-f.y)>f.r+Math.min(20,Number(e.r)||0)||!clear(f.x,f.y,e.x,e.y))continue;
    hit.add(e);hooks.hit?.(p,e,f.dmg,f.col,e.x-f.x,e.y-f.y,number(m.knock,0,160,0),m);
   }
  }
  // Do not allow an expired zone to produce more hits on later frames.
  if(f.t>=f.life-1e-8){f.done=true;return true;}
  return false;
 }
 function draw(ctx,f,now){
  if(!isField(f))return old.draw(ctx,f,now);
  if(!ctx||f.gone||f.done)return;
  const fade=number((f.life-f.t)/.5,0,1,0);
  ctx.save();ctx.fillStyle=f.col;ctx.strokeStyle=f.col;
  ctx.globalAlpha=.17*fade;ctx.beginPath();ctx.ellipse(f.x,f.y,f.r,f.r*.62,0,0,Math.PI*2);ctx.fill();
  ctx.globalAlpha=.6*fade;ctx.lineWidth=f.m.kind==='geyser'?3:2;ctx.stroke();ctx.restore();
 }
 G.PKMSVV3DSCombatFX={...old,isPortField:f=>isField(f)||!!old.isPortField?.(f),spawn,update,draw};
 return Object.freeze({isField,isMove,spawn,update,draw});
})();
