/* Isolated V4 support. No fake attack damage, no save data, no global
 * buff mutations. Native heal()/hurt() and Stage4 rest gates are reused. */
G.PKMSVVV4Support=(()=>{
 'use strict';
 const old=G.PKMSVV3DSCombatFX,stage=G.PKMSVV3DSStage4Support,api=G.PKMSVVDecemberMovesQA;
 if(!old||!stage||!api?.v4Ids?.length)throw Error('V4 support requires Alpha and Stage4');
 const states=new WeakMap(),ids=new Set(['detect','shore-up','roost','synthesis','jungle-healing']);
 const n=(v,lo,hi,d=lo)=>Number.isFinite(Number(v))?Math.max(lo,Math.min(hi,Number(v))):d;
 const isMove=m=>ids.has(m?.id)&&m.def?.pkmsvvV4Support===true&&m.def===G.Moves.BY_ID[m.id];
 const allowed=(p,m)=>isMove(m)&&api.allowsEffect(p,m)&&!G.Judgment?.active&&Number.isFinite(p.hp)&&Number.isFinite(p.maxHp)&&p.maxHp>0;
 const now=()=>Number.isFinite(G.Game?.st?.time)?G.Game.st.time:null;
 function list(p){let a=states.get(p);if(!a){a=[];states.set(p,a);}return a;}
 function valid(p,f,t){return t!==null&&t>=f.start&&allowed(p,f.m);}
 function live(p){const t=now();return (states.get(p)||[]).filter(f=>valid(p,f,t)&&t<f.end-1e-8);}
 function resting(p){return live(p).some(f=>f.m.kind==='rest');}
 function guarding(p){return live(p).some(f=>f.m.kind==='guard');}
 function stacks(p,id){return live(p).filter(f=>f.m.id===id).length;}
 function canCast(p,m){
  if(!allowed(p,m)||now()===null||resting(p)||stage.isResting(p))return false;
  if(m.kind==='guard')return !guarding(p);
  if(m.kind==='rest')return p.hp<p.maxHp*.4;
  return p.hp<p.maxHp&&stacks(p,m.id)<Math.min(4,Math.max(1,Math.floor(n(m.stacks,1,4))));
 }
 function spawn(fields,p,m,ghost=false){
  if(!isMove(m))return old.spawn(fields,p,m,ghost);
  if(ghost||!canCast(p,m))return false;
  const t=now(),a=list(p),kind=m.kind,dur=n(m.dur,.1,12);
  // Drop invalid/expired non-healing records immediately; healing records
  // are finalized by tickPlayer before the next native player update.
  for(let i=a.length-1;i>=0;i--)if(!valid(p,a[i],t)||(a[i].m.kind!=='buff'&&t>=a[i].end))a.splice(i,1);
  if(a.length>=16)return false;
  const f={m,start:t,end:t+dur,next:t+1,amount:n(m.amount,0,20,0)};
  if(kind==='rest')p.heal?.(p.maxHp*n(m.amount,0,.5));
  a.push(f);
  G.FX?.ring?.(p.x,p.y,5,50,kind==='guard'?'#9ae6ff':'#5fe08a',.35,2);
  return true;
 }
 function tick(p){
  const a=states.get(p);if(!a)return;
  const t=now();
  for(let i=a.length-1;i>=0;i--){
   const f=a[i];
   if(!valid(p,f,t)){a.splice(i,1);continue;}
   if(f.m.kind==='buff'){
    const until=Math.min(t,f.end);let pulses=0;
    while(f.next<=until+1e-8&&pulses++<12){p.heal?.(f.amount);f.next+=1;}
   }
   if(t>=f.end-1e-8)a.splice(i,1);
  }
  if(!a.length)states.delete(p);
 }
 function incoming(p,amount,pure=false,category='physical'){
  if(!pure&&guarding(p))return {blocked:true,amount:0};
  return stage.incomingDamage(p,amount,pure,category);
 }
 G.PKMSVV3DSCombatFX={...old,spawn};
 G.PKMSVV3DSStage4Support={...stage,isResting:p=>stage.isResting(p)||resting(p),
  incomingDamage:incoming,tickPlayer:(p,dt)=>{stage.tickPlayer(p,dt);tick(p);}};
 return Object.freeze({isMove,canCast,resting,guarding,stacks,spawn,tick,incoming});
})();
