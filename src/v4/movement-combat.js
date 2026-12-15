/* Isolated V4 Hitrun and Dive. Native hit, then safe retreat, or a
 * telegraphed landing. No extra i-frames, no wall/liquid crossing, no ghost
 * movement or hit, no manual dash queue modification. */
G.PKMSVVV4Movement=(()=>{
 'use strict';
 const old=G.PKMSVV3DSCombatFX,api=G.PKMSVVDecemberMovesQA;
 if(!old||!api?.v4Ids?.length)throw Error('V4 movement requires Alpha registry');
 const kind='pkmsvv-v4-movement',families=new Set(['hitrun','dive']);
 const isField=f=>f?.kind===kind;
 const isMove=m=>families.has(m?.kind)&&m.def?.pkmsvvV4Alpha===true&&m.def===G.Moves.BY_ID[m.id];
 const n=(v,lo,hi,d=lo)=>Number.isFinite(Number(v))?Math.max(lo,Math.min(hi,Number(v))):d;
 const point=e=>!!e&&Number.isFinite(e.x)&&Number.isFinite(e.y);
 const hostile=e=>point(e)&&!e.dead&&!e.remote&&!e.arceus&&!e.judge&&!e.friendly&&!e.pkmsvvFriendly&&!e.isSupport;
 const permitted=(p,m)=>isMove(m)&&api.allowsEffect(p,m)&&!G.Judgment?.active&&point(p);
 function free(p,x,y){return G.World?.isFree?.(x,y,n(p.r,6,40,12)*.8,false)===true;}
 function sweep(p,x,y,tx,ty){
  const dx=tx-x,dy=ty-y,d=Math.hypot(dx,dy);
  if(!Number.isFinite(d)||d>400||!free(p,x,y))return {x,y,complete:false};
  if(d<.001)return {x,y,complete:true};
  let last={x,y,complete:false};
  for(let s=Math.min(5,d);;s=Math.min(d,s+5)){
   const a=x+dx*s/d,b=y+dy*s/d;
   if(!free(p,a,b))return last;
   last={x:a,y:b,complete:s>=d-1e-8};
   if(last.complete)return last;
  }
 }
 function ray(x,y,tx,ty){
  const d=Math.hypot(tx-x,ty-y);if(!Number.isFinite(d)||d>400)return false;
  const steps=Math.max(1,Math.ceil(d/6));
  for(let i=1;i<=steps;i++)if(G.World?.isWall?.(x+(tx-x)*i/steps,y+(ty-y)*i/steps))return false;
  return true;
 }
 function plan(p,m){
  if(!permitted(p,m))return null;
  const e=p.target;if(!hostile(e))return null;
  const dx=e.x-p.x,dy=e.y-p.y,d=Math.hypot(dx,dy),a=d>.001?Math.atan2(dy,dx):Number(p.aim)||0;
  const range=n(m.range,8,280),radius=n(m.radius,8,200);
  if(!ray(p.x,p.y,e.x,e.y))return null;
  if(m.kind==='hitrun'){
   if(d>radius+n(e.r,0,20,0))return null;
   return {x:p.x,y:p.y,a,r:radius,range,delay:.08};
  }
  if(d>range)return null;
  const step=Math.max(0,d-n(p.r,6,40,12)-n(e.r,6,30,9)-4);
  const x=p.x+Math.cos(a)*step,y=p.y+Math.sin(a)*step;
  if(!sweep(p,p.x,p.y,x,y).complete)return null;
  return {x,y,a,r:radius,range,delay:n(m.dur,.1,2,.8)};
 }
 const canCast=(p,m)=>!!plan(p,m);
 function spawn(fields,p,m,ghost=false){
  if(!isMove(m))return old.spawn(fields,p,m,ghost);
  if(ghost||!Array.isArray(fields)||fields.length>=250||fields.some(f=>isField(f)&&!f.done&&f.owner===p))return false;
  const at=plan(p,m);if(!at)return false;
  const dmg=Math.max(0,Number(m.dmg)||0)*Math.max(0,Number(p.atkFor(m))||0);
  if(!(dmg>0))return false;
  fields.push({kind,owner:p,m,...at,t:0,life:at.delay+.25,ghost:false,dmg,done:false,col:G.U?.TYPE_COLOR?.[m.type]||'#fff'});
  G.FX?.ring?.(at.x,at.y,4,at.r,G.U?.TYPE_COLOR?.[m.type]||'#fff',at.delay,2);
  return true;
 }
 function update(f,dt,hooks={}){
  if(!isField(f))return old.update(f,dt,hooks);
  const p=f.owner,m=f.m;
  if(f.done||f.ghost||!permitted(p,m))return true;
  if(f.t+1e-8<f.delay)return false;
  f.done=true;
  const dive=m.kind==='dive';
  let x=p.x,y=p.y;
  if(dive){
   if(Math.hypot(f.x-x,f.y-y)>f.range||!sweep(p,x,y,f.x,f.y).complete)return true;
   p.x=f.x;p.y=f.y;G.World?.collide?.(p);x=p.x;y=p.y;
  }
  const victims=new Set();
  for(const e of (G.EnemyMgr?.queryCircle?.(x,y,f.r)||[]).slice(0,100)){
   if(!hostile(e)||victims.has(e)||Math.hypot(e.x-x,e.y-y)>f.r+n(e.r,0,20,0)||!ray(x,y,e.x,e.y))continue;
   const angle=Math.atan2(e.y-y,e.x-x)-f.a;
   if(!dive&&Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))>n(m.arc,.2,6.283,1.5)/2)continue;
   victims.add(e);hooks.hit?.(p,e,f.dmg,f.col,e.x-x,e.y-y,n(m.knock,0,300,0),m);
  }
  G.FX?.ring?.(x,y,4,f.r,f.col,.25,3);
  if(!dive&&victims.size>0){
   const back=sweep(p,x,y,x-Math.cos(f.a)*f.range,y-Math.sin(f.a)*f.range);
   p.x=back.x;p.y=back.y;G.World?.collide?.(p);
  }
  return true;
 }
 function draw(ctx,f,now){
  if(!isField(f))return old.draw(ctx,f,now);
  if(!ctx||f.done)return;
  ctx.save();ctx.strokeStyle=f.col;ctx.fillStyle=f.col;ctx.globalAlpha=.2;
  ctx.beginPath();ctx.ellipse(f.x,f.y,f.r,f.r*.62,0,0,Math.PI*2);ctx.fill();
  ctx.globalAlpha=.7;ctx.lineWidth=2;ctx.stroke();ctx.restore();
 }
 G.PKMSVV3DSCombatFX={...old,isPortField:f=>isField(f)||!!old.isPortField?.(f),spawn,update,draw};
 return Object.freeze({isField,isMove,canCast,plan,sweep,spawn,update,draw});
})();
