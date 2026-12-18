(function(){
 'use strict';
 // Tile coordinates align with World. Isolated pillars have at least
 // three full tiles between them and never block the central lanes.
 function generate(n,random=Math.random){
  const radius=22+Math.floor(random()*5)+Math.floor(n/12),size=radius*2+1;
  const cells=new Uint8Array(size*size),index=(x,y)=>(y+radius)*size+x+radius;
  const edge=radius-3,offset=Math.floor(random()*(edge*2-1))-edge+1;
  const side=Math.floor(random()*4),ex=[edge,offset,-edge,offset][side],ey=[offset,edge,offset,-edge][side];
  for(let y=-radius+5;y<=radius-5;y+=7)for(let x=-radius+5;x<=radius-5;x+=7){
   const left=x+Math.floor(random()*2),top=y+Math.floor(random()*2);
   if(random()>.55+n*.006||Math.abs(left)<4||Math.abs(top)<4||
      (Math.abs(left-ex)<5&&Math.abs(top-ey)<5))continue;
   for(let j=0;j<3;j++)for(let i=0;i<3;i++)cells[index(left+i,top+j)]=1;
  }
  const wall=(x,y)=>Math.abs(x)>radius||Math.abs(y)>radius||cells[index(x,y)]===1;
  return {wall,radius,size,ex,ey,x:ex*32+16,y:ey*32+16,entrance:n>1,stairs:n<50,chest:false};
 }
 // Match the native water exemptions without treating swimmers as airborne.
 function airborne(e){
  const dex=Number(e.dex??e.mon?.dex);
  return !!(e.flying||e.abil?.levitate||e._pkmsvvMegaIgnoresWater||
   G.PKMSVVWaterHoverDex?.has(dex)||dex===643||
   (e.mon?.types||e.types||G.DEX_BY?.[dex]?.types)?.some(t=>String(t).toLowerCase()==='flying'));
 }
 function blocked(x,y,r){
  return G.V4Tower?.map?.entrance===true&&Math.abs(x-16)<38+r&&Math.abs(y-16)<36+r;
 }
 function collide(e){
  const r=e.r||0;
  if(!blocked(e.x,e.y,r)||airborne(e))return false;
  const dx=e.x-16,dy=e.y-16;
  if(38-Math.abs(dx)<36-Math.abs(dy))e.x=16+(dx<0?-1:1)*(38+r);
  else e.y=16+(dy<0?-1:1)*(36+r);
  return true;
 }
 function spawn(m,p,angle){
  const distance=Math.max(280,Math.min(G.Camera.outerRadius()+24,540));
  for(let i=0;i<24;i++){
   const a=angle+i*2.4,d=i<12?distance:distance*.75;
   const x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d;
   if(G.World.isFree(x,y,26))return [x,y];
  }
  return [16,m.entrance?144:16];
 }
 // Two different silhouettes, in 2px logical pixels. Arrival is a recessed
 // shaft, departure a raised flight. The marker remains visible while locked.
 function stair(ctx,x,cy,up,open){
  ctx.save();ctx.translate(x,cy);
  const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x*2,y*2,w*2,h*2);};
  const edge=up?(open?'#ffbd39':'#a5aaba'):'#59c6fc',light=up?(open?'#fff2a5':'#dce3ef'):'#b9f6ff';
  rect(-19,-17,38,36,'#11182b');rect(-18,-16,36,33,edge);rect(-16,-14,32,29,'#1e2946');
  if(up){
   for(let j=0;j<6;j++){
    const w=8+j,y=-16+j*5;
    rect(-w-1,y,2*w+2,6,'#332c41');
    rect(-w,y,2*w,5,open?'#966036':'#52556b');
    rect(-w,y,2*w,2,light);rect(-w,y+2,2*w,1,edge);
   }
   for(const x of [-18,14]){
    rect(x,-19,4,9,'#36354a');rect(x,-19,4,2,light);rect(x+1,-17,2,5,edge);
   }
  }else{
   rect(-14,-12,28,25,'#091125');
   for(let j=0;j<5;j++){
    const w=13-2*j;
    rect(-w,-12+j*4,w*2,3,['#8fcce3','#5b91b6','#3b5e86','#263d64','#152744'][j]);
   }
   rect(-17,13,34,2,light);
  }
  const y=up?-26:26;
  rect(-8,y-8,16,16,'#0c172b');rect(-7,y-7,14,14,edge);rect(-6,y-6,12,12,'#172542');
  const sign=up?-1:1;
  for(let i=0;i<5;i++)rect(-i,y+sign*(4-i),2*i+1,1,light);
  rect(-1,up?y:y-4,3,5,light);
  if(up&&!open){
   rect(-6,-6,12,13,'#191b2f');rect(-4,-5,8,6,'#ecf4f8');rect(-2,-3,4,4,'#191b2f');
   rect(-5,0,10,6,'#ffbf4d');rect(-1,1,2,4,'#542f28');
  }
  ctx.restore();
 }
 function draw(ctx,r){
  if(!r?.map)return;
  const {x,y,entrance,stairs,chest}=r.map;
  if(r.bell&&r.bell.hits<2){
   const {x:u,y:v}=r.bell;
   ctx.save();ctx.translate(u,v);ctx.beginPath();ctx.arc(0,0,44,0,Math.PI*2);
   ctx.fillStyle='rgba(28,230,201,.28)';ctx.fill();
   ctx.strokeStyle='#86fff2';ctx.lineWidth=4;ctx.stroke();
   ctx.translate(0,Math.sin(r.time*5)*4);ctx.fillStyle='#ffda65';
   ctx.fillRect(-4,-18,8,6);ctx.fillRect(-11,-12,22,21);ctx.fillRect(-16,6,32,6);ctx.fillRect(-4,14,8,4);
   ctx.fillStyle='#fff9cd';ctx.fillRect(-7,-9,4,11);ctx.restore();
  }
  if(entrance)stair(ctx,16,16,false,true);
  if(chest){
   ctx.save();ctx.translate(x,y);
   ctx.fillStyle='#381933';ctx.fillRect(-29,-20,58,44);
   ctx.fillStyle='#f4b646';ctx.fillRect(-26,-17,52,38);
   ctx.fillStyle='#a6363e';ctx.fillRect(-22,-13,44,30);
   ctx.fillStyle='#ffdf77';ctx.fillRect(-26,-4,52,6);
   for(const i of [-19,14])ctx.fillRect(i,-17,5,38);
   ctx.fillStyle='#4d2132';ctx.fillRect(-7,-6,14,14);ctx.fillStyle='#7cefff';ctx.fillRect(-4,-3,8,8);
   for(let j=0;j<6;j++){
    const t=r.time*3+j*2,u=Math.cos(j*1.047)*34,v=Math.sin(j*1.047)*29-7,k=4+3*Math.sin(t);
    ctx.fillStyle='#fff3a7';ctx.fillRect(u-1,v-k,2,k*2);ctx.fillRect(u-k,v-1,k*2,2);
   }
   ctx.restore();return;
  }
  if(stairs)stair(ctx,x,y,true,r.ready);
 }
 function minimap(r){
  if(r.time<r.nextMap)return;r.nextMap=r.time+.12;
  const ctx=r.canvas.getContext('2d'),m=r.map;
  const k=144/m.size,xy=x=>8+(x/32+m.radius)*k;
  ctx.fillStyle='#09172c';ctx.fillRect(0,0,160,160);
  ctx.fillStyle='#486483';ctx.fillRect(8,8,144,144);
  ctx.fillStyle='#1e304d';
  for(let y=-m.radius;y<=m.radius;y++)for(let x=-m.radius;x<=m.radius;x++)
   if(m.wall(x,y))ctx.fillRect(xy(x*32),xy(y*32),k+.5,k+.5);
  for(const e of G.EnemyMgr.all())if(!e.dead){
   ctx.fillStyle=e.boss?'#ff6e80':'#ffa48d';
   const d=e.boss?7:3;ctx.fillRect(xy(e.x)-d/2,xy(e.y)-d/2,d,d);
  }
  if(r.bell&&r.bell.hits<2){
   ctx.fillStyle='#62ffec';ctx.fillRect(xy(r.bell.x)-5,xy(r.bell.y)-5,10,10);
  }
  ctx.fillStyle=r.ready?'#ffdb5d':'#b1bfd0';
  if(m.chest)ctx.fillRect(xy(m.x)-6,xy(m.y)-5,12,10);
  function arrow(x,y,dir,color){
   ctx.fillStyle='#101729';ctx.fillRect(x-7,y-7,14,14);ctx.fillStyle=color;
   ctx.fillRect(x-1.5,y-4,3,9);
   for(let i=0;i<5;i++)ctx.fillRect(x-i-1,y+dir*(5-i),2*i+2,1.5);
  }
  if(m.entrance)arrow(xy(16),xy(16),1,'#91e0ff');
  if(m.stairs)arrow(xy(m.x),xy(m.y),-1,r.ready?'#ffdb5d':'#aab4c6');
  if(r.party)for(const u of G.Coop.players())if(u!==r.p){
   ctx.fillStyle=u.dead?'#ff5489':'#a6ccff';ctx.fillRect(xy(u.x)-4,xy(u.y)-4,8,8);
  }
  ctx.beginPath();ctx.arc(xy(r.p.x),xy(r.p.y),5,0,Math.PI*2);
  ctx.fillStyle='#6affee';ctx.fill();ctx.strokeStyle='#10243a';ctx.lineWidth=2;ctx.stroke();
 }
 G.V4TowerMap={generate,spawn,draw,minimap,airborne,blocked,collide};
})();
