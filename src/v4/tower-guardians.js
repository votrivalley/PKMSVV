(function(){
 'use strict';
 // Base combat IDs never change. The optional owner-side sheets are visual only.
 const minis=[399,937,6,526,623,212,24,693,169,149,330,646,213,721];
 const finals=[[150,10901,2,'Mewtwo Y'],[248,12014,3,'Tyranitar'],[384,12012,4,'Rayquaza']];
 function pick(n,count,mode){
  if(n===50)return finals[G.PKMSVVTowerRules.modes.indexOf(mode)];
  // Count earlier elite waves and decade guardians in spawn order.
  let index=count;
  for(let j=3;j<n;j++){
   const f=G.PKMSVVTowerRules.floor(j);
   if(f.kind==='boss'||f.kind==='elite')index+=f.goal;
  }
  return [minis[index%minis.length],0,index%5];
 }
 const roster=[
  ['Xung tâm','Pulse','chase'],
  ['Địa chấn','Quake','charger'],
  ['Thập tự tâm linh','Mind Cross','ranged'],
  ['Bẫy đá','Stone Trap','chase'],
  ['Thiên long giáng','Skyfall','charger']
 ];
 const local=new Map();
 async function loadPrivate(id){
  if(local.has(id)||typeof location==='undefined'||location.hostname!=='127.0.0.1'||location.port!=='45408')return;
  local.set(id,null);
  try{
   const base='images/private-shadow/'+id+'/',res=await fetch(base+'frames.json');
   if(!res.ok)return;
   const frames=await res.json();
   await Promise.all(Object.entries(frames).map(async ([key,m])=>{
    const img=new Image();img.src=base+key+'.png';await img.decode();
    if(img.naturalWidth!==m.width*m.frames||img.naturalHeight!==m.height*m.rows)throw Error('Invalid sheet');
    m.img=img;
   }));
   local.set(id,frames);
  }catch(_){/* The bundled sprite remains available. */}
 }
 function spawn(a,p){
  const [dex,id,i]=pick(a.f.number,a.count,a.mode),[vi,en,behavior]=roster[i];
  const pool=G.Enemies.BOSSES;
  // Spell index is cosmetic/dodge geometry, never a native boss tier.
  // At four players the summit needs roughly 1,300 sustained team DPS.
  const n=a.f.number,tier=Math.min(4,Math.floor((n-1)/10));
  const hp=[1350,2050,2850,3700,4550][tier];
  const def={...(pool[tier]||pool.at(-1)),dex,behavior,
   hp:n===50?5600:hp,dmg:30+tier*5+(n===50?5:0),shotDmg:15+tier*3,spd:57+tier*6,
   name:'Shadow '+(id?'Mega ':'')+(G.DEX_BY?.[dex]?.name||dex)};
  G.Sprites.preload([dex]);
  const e=G.Spawner.towerBoss(p,a.f.number*8,def);
  if(!e)return null;
  const label=G.I18n?.lang==='vi'?vi:en;
  decorate(a,e,a.count);
  a.spell={e,i,label,cool:2.4,cast:0,zones:[],flash:0};
  return e;
 }
 function decorate(a,e,count){
  if(e.towerShadow)return;
  const [dex,id,,name]=pick(a.f.number,count,a.mode);
  e.towerShadow=true;
  e.name=id?'Shadow Mega '+name:'Shadow '+(G.DEX_BY?.[dex]?.name||dex);
  if(id)loadPrivate(id);
  if(e.anim){
   const native=e.anim.draw;
   e.anim.draw=function(ctx,x,y,opts){
    const sheets=id&&local.get(id);
    if(sheets&&this.cur!=='Faint'){
     const m=sheets[this.cur]||sheets.Idle;
     const src=G.Sprites.animMeta(dex,this.cur,this.shiny);
     const frame=Math.min(m.frames-1,Math.floor(this.frame*m.frames/(src?.n||1)));
     const k=e.bodyH/Math.max(1,sheets.Idle.bounds[3]-sheets.Idle.bounds[1]);
     ctx.save();ctx.globalAlpha*=opts?.alpha??1;
     if(opts?.flash)ctx.filter='brightness(2)';
     ctx.drawImage(m.img,frame*m.width,Math.min(this.dir,m.rows-1)*m.height,m.width,m.height,Math.round(x-m.anchorX*k),Math.round(y-m.anchorY*k),Math.round(m.width*k),Math.round(m.height*k));
     ctx.restore();return;
    }
    ctx.save();
    if(!opts?.flash)ctx.filter='brightness(.68) saturate(1.6) hue-rotate(265deg)';
    native.call(this,ctx,x,y,opts);ctx.restore();
   };
  }
  return e;
 }
 function zones(i,e,p,cast){
  const disk=(x,y,r,inner=0)=>({x,y,r,inner});
  const line=(angle,width)=>({x:p.x,y:p.y,angle,width});
  const angle=Math.atan2(p.y-e.y,p.x-e.x);
  if(i===0)return [disk(p.x,p.y,60)];
  if(i===1)return [disk(e.x,e.y,185,90)];
  if(i===2)return [line(angle,30),line(angle+Math.PI/2,30)];
  if(i===3)return [disk(p.x,p.y,52),...Array.from({length:5},(_,j)=>{
   const t=cast+j*Math.PI*.4;return disk(p.x+115*Math.cos(t),p.y+115*Math.sin(t),43);
  })];
  return cast%2?[line(angle,38),line(angle+1.05,32),line(angle-1.05,32)]:[disk(p.x,p.y,56),disk(p.x,p.y,220,133)];
 }
 function inside(z,p){
  const x=p.x-z.x,y=p.y-z.y;
  if(z.r){const d=Math.hypot(x,y);return d<=z.r&&d>=z.inner;}
  return Math.abs(y*Math.cos(z.angle)-x*Math.sin(z.angle))<=z.width;
 }
 function tick(a,dt,p){
  const c=a.curse;
  if(c){
   c.flash-=dt;
   if(c.wind>0){
    c.wind-=dt;
    if(c.wind<=0){
     c.flash=.2;c.cool=7;
     if(!p.dead&&c.zones.some(z=>inside(z,p)))p.hurt(p.maxHp*.12,null,false,'special');
     if(!a.party&&(p.dead||p.hp<=0))return;
    }
   }else if((c.cool-=dt)<=0){
    c.zones=(a.party?G.Coop.players().filter(u=>!u.dead):[p]).map(u=>({x:u.x,y:u.y,r:64,inner:0}));c.wind=1.6;
   }
  }
  const s=a.spell;if(!s||s.e.dead||s.e.hp<=0){a.spell=null;return;}
  s.flash-=dt;
  if(s.wind>0){
   s.wind-=dt;
   if(s.wind<=0){
    s.flash=.22;
    if(!p.dead&&s.zones.some(z=>inside(z,p)))p.hurt(Math.min(p.maxHp*.3,s.e.dmg*.75),null,false,'special');
    s.cool=s.e.hp<s.e.maxHp*.5?2.8:4;
   }
  }else if((s.cool-=dt)<=0){
   const team=a.party?G.Coop.players().filter(u=>!u.dead):[p];
   s.zones=zones(s.i,s.e,team[s.cast%team.length]||p,++s.cast);s.wind=s.i===4?1.65:1.35;
  }
 }
 function draw(ctx,a){
  if(a?.curse)drawZones(ctx,a.curse,true);
  if(a?.spell&&!a.spell.e.dead)drawZones(ctx,a.spell,false);
 }
 function drawZones(ctx,s,curse){
  if(!(s.wind>0||s.flash>0))return;
  ctx.save();ctx.fillStyle=s.flash>0?'#fff3bb99':'#fe3c773d';ctx.strokeStyle=s.flash>0?'#fff':'#ff93ae';ctx.lineWidth=3;
  if(curse&&s.wind>0){ctx.fillStyle='#8d39e988';ctx.strokeStyle='#efbaff';}
  for(const z of s.zones){
   ctx.save();ctx.translate(z.x,z.y);ctx.beginPath();
   if(z.r){
    ctx.arc(0,0,z.r,0,2*Math.PI);
    if(z.inner){ctx.moveTo(z.inner,0);ctx.arc(0,0,z.inner,0,2*Math.PI,true);}
   }else{ctx.rotate(z.angle);ctx.rect(-3200,-z.width,6400,z.width*2);}
   ctx.fill('evenodd');ctx.stroke();ctx.restore();
  }
  ctx.restore();
 }
 G.V4Guardians={spawn,tick,draw,zones,inside,pick,decorate};
})();
