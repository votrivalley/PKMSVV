/* Big Update QA: bounded tracking for the four Nov 19 Psychic moves.
 * PKMSVV pilot constants, not claimed original Web numeric values.
 * Preserve shot count, damage, status, life, hit resolution and manual aim.
 * All other projectiles (including network/ghost/enemy) use native steering.
 */
G.PKMSVVHomingQA=(()=>{
 'use strict';
 const RAD=Math.PI/180,RANGE=300,SCAN=.10,ACQUIRE=95*RAD,LAUNCH_LIMIT=100*RAD,STRENGTH=.8;
 const RATES=Object.freeze({confusion:150,psychic:105,'mist-ball':165,psystrike:105});
 const states=new WeakMap();
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const finite=Number.isFinite;
 const known=id=>Object.prototype.hasOwnProperty.call(RATES,id);
 function eligible(p,player){
  if(!p||!known(p.src?.id)||p.friendly!==true||p.ghost||p.orb||p.boom||!(p.homing>0)||!player||
     player!==G.Game?.player||p.owner!==player||player.remote||player.lanBot||player.dead||
     G.Coop?.active||G.Royale?.active||G.EggRush?.active||G.Arena?.active||
     G.PKMSVVArenaPvp?.active||G.PKMSVVBerryRescue?.active||G.PKMSVVFossilExpedition?.session||G.Judgment?.active)return false;
  if(G.PKMSVVArenaSolo?.active)return G.PKMSVVArenaSolo.stage==='fight';
  if(G.PKMSVVChampionArena?.active)return G.PKMSVVChampionArena.stage==='fight';
  return G.PKMSVVQuickRegion?.active===true;
 }
 function candidate(p,e,fx,fy,lx,ly){
  if(!e||e.dead||e.remote||e.friendly||e.pkmsvvFriendly||e.isSupport||e.arceus||p.hits?.has?.(e.id))return null;
  const dx=e.x-p.x,dy=(typeof e.cy==='function'?e.cy():e.y)-p.y,d2=dx*dx+dy*dy;
  if(!finite(d2)||d2<1e-8||d2>RANGE*RANGE)return null;
  const d=Math.sqrt(d2);
  if(dx*fx+dy*fy<d*Math.cos(ACQUIRE)||dx*lx+dy*ly<d*Math.cos(LAUNCH_LIMIT))return null;
  return {e,dx,dy,d2};
 }
 // Return true when this pilot handled the decision (even if there is no
 // legal target). False means run the untouched original tracking branch.
 function steer(p,dt,enemies,player){
  if(!eligible(p,player))return false;
  const step=clamp(finite(dt)?dt:0,0,.25),speed=Math.hypot(p.vx,p.vy);
  if(!step||!finite(speed)||speed<1e-6)return true;
  const angle=Math.atan2(p.vy,p.vx),fx=p.vx/speed,fy=p.vy/speed;
  let s=states.get(p);
  if(!s){s={launch:angle,lx:fx,ly:fy,target:null,scan:0,scans:0};states.set(p,s);}
  s.scan=Math.max(0,s.scan-step);
  let aim=candidate(p,s.target,fx,fy,s.lx,s.ly);
  if(!aim){
   s.target=null;
   if(s.scan>0)return true;
   s.scan=SCAN;s.scans++;
   for(const e of enemies||[]){
    const c=candidate(p,e,fx,fy,s.lx,s.ly);
    if(c&&(!aim||c.d2<aim.d2))aim=c;
   }
   if(!aim)return true;
   s.target=aim.e;
  }
  // Hold a legal target to avoid nearest-enemy oscillation. The existing
  // damping response is reduced 20% and the turn is bounded by both
  // radians/second and the direction of this individual shot at launch.
  // Do not change speed outside the original vector-damping magnitude.
  const wanted=Math.atan2(aim.dy,aim.dx),response=1-Math.exp(-p.homing*STRENGTH*step);
  const delta=wrap(wanted-angle),turn=clamp(delta*response,-RATES[p.src.id]*RAD*step,RATES[p.src.id]*RAD*step);
  const next=s.launch+clamp(wrap(angle+turn-s.launch),-LAUNCH_LIMIT,LAUNCH_LIMIT);
  const vx=fx*(1-response)+Math.cos(wanted)*response,vy=fy*(1-response)+Math.sin(wanted)*response;
  const dampedSpeed=speed*Math.min(1,Math.hypot(vx,vy));
  p.vx=Math.cos(next)*dampedSpeed;p.vy=Math.sin(next)*dampedSpeed;
  return true;
 }
 const info=p=>{const s=states.get(p);return s?{launch:s.launch,targetId:s.target?.id??null,scans:s.scans}:null;};
 return Object.freeze({RANGE,SCAN,ACQUIRE,LAUNCH_LIMIT,STRENGTH,RATES,eligible,steer,info});
})();
