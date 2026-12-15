/* Isolated V4 Hammer family. Fixed wind-up telegraph, then one authoritative
 * native hit per visible, in-range victim. No movement or persistent data. */
G.PKMSVVV4Hammer=(()=>{
 'use strict';
 const old=G.PKMSVV3DSCombatFX,api=G.PKMSVVDecemberMovesQA;
 if(!old||!api?.v4Ids?.length)throw Error('Hammer requires isolated Alpha registry');
 const kind='pkmsvv-v4-hammer',isField=f=>f?.kind===kind;
 const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,Number.isFinite(Number(v))?Number(v):lo));
 const isHammer=m=>m?.kind==='hammer'&&m.def?.pkmsvvV4Alpha===true&&m.def===G.Moves.BY_ID[m.id];
 const hostile=e=>!!e&&!e.dead&&!e.remote&&!e.friendly&&!e.pkmsvvFriendly&&!e.isSupport;
 function clear(x,y,tx,ty){
  const d=Math.hypot(tx-x,ty-y);
  if(!Number.isFinite(d)||d>650)return false;
  const n=Math.max(1,Math.ceil(d/6));
  for(let i=1;i<=n;i++)if(G.World?.isWall?.(x+(tx-x)*i/n,y+(ty-y)*i/n))return false;
  return true;
 }
 function plan(p,m){
  if(!isHammer(m)||!api.allowsEffect(p,m)||!Number.isFinite(p.x)||!Number.isFinite(p.y))return null;
  const range=clamp(m.range,8,160),r=clamp(m.radius,8,180);
  let a=Number(p.aim)||0,d=range;
  if(!p.manualAim){
   const e=p.target;
   if(!hostile(e)||!Number.isFinite(e.x)||!Number.isFinite(e.y))return null;
   const dx=e.x-p.x,dy=e.y-p.y,len=Math.hypot(dx,dy);
   if(len>range+r+Math.min(20,Number(e.r)||0)||!clear(p.x,p.y,e.x,e.y))return null;
   if(len>.001)a=Math.atan2(dy,dx);
   d=Math.min(range,len);
  }
  const x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d;
  if(!clear(p.x,p.y,x,y))return null;
  return {x,y,r};
 }
 function canCast(p,m){return !!plan(p,m);}
 function spawn(fields,p,m,ghost=false){
  if(!isHammer(m))return old.spawn(fields,p,m,ghost);
  if(ghost||!Array.isArray(fields)||fields.length>=250||fields.filter(isField).length>=24)return false;
  const at=plan(p,m);if(!at)return false;
  const delay=clamp(m.charge,.1,3),dmg=Math.max(0,Number(m.dmg)||0)*Math.max(0,Number(p.atkFor(m))||0);
  if(!(dmg>0))return false;
  const f={kind,owner:p,m,ghost:false,...at,ox:p.x,oy:p.y,t:0,delay,life:delay+.25,
   col:G.U?.TYPE_COLOR?.[m.type]||'#fff',dmg,done:false};
  fields.push(f);
  G.FX?.ring?.(f.x,f.y,4,f.r,f.col,delay,2);
  return true;
 }
 function update(f,dt,hooks={}){
  if(!isField(f))return old.update(f,dt,hooks);
  const p=f.owner,m=f.m;
  if(f.done||!api.allowsEffect(p,m))return true;
  if(f.t+1e-9<f.delay)return false;
  f.done=true;
  if(f.ghost||!clear(f.ox,f.oy,f.x,f.y))return true;
  G.FX?.ring?.(f.x,f.y,4,f.r,f.col,.35,4);
  G.FX?.burst?.(f.x,f.y-6,f.col,12,140);
  const hit=new Set();
  for(const e of (G.EnemyMgr?.queryCircle?.(f.x,f.y,f.r)||[]).slice(0,100)){
   if(!hostile(e)||hit.has(e)||!Number.isFinite(e.x)||!Number.isFinite(e.y)||
      Math.hypot(e.x-f.x,e.y-f.y)>f.r+Math.min(20,Number(e.r)||0)||
      !clear(f.x,f.y,e.x,e.y)||!clear(f.ox,f.oy,e.x,e.y))continue;
   hit.add(e);hooks.hit?.(p,e,f.dmg,f.col,e.x-f.x,e.y-f.y,clamp(m.knock,0,400),m);
  }
  for(const prop of (G.World?.propsInCircle?.(f.x,f.y,f.r)||[]).slice(0,64))
   if(prop&&!prop.gone&&clear(f.ox,f.oy,prop.x,prop.y))G.World?.damageProp?.(prop,f.dmg,f.col);
  return true;
 }
 function draw(ctx,f,now){
  if(!isField(f))return old.draw(ctx,f,now);
  if(!ctx||f.done)return;
  const k=clamp(f.t/f.delay,0,1);
  ctx.save();ctx.fillStyle=f.col;ctx.strokeStyle=f.col;ctx.globalAlpha=.12+.22*k;
  ctx.beginPath();ctx.ellipse(f.x,f.y,f.r,f.r*.62,0,0,Math.PI*2);ctx.fill();
  ctx.globalAlpha=.75;ctx.lineWidth=2+k*2;ctx.stroke();ctx.restore();
 }
 G.PKMSVV3DSCombatFX={...old,isPortField:f=>isField(f)||!!old.isPortField?.(f),spawn,update,draw};
 return Object.freeze({canCast,plan,spawn,update,draw,isField});
})();
