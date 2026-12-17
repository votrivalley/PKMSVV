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
  return {wall,radius,size,ex,ey,x:ex*32+16,y:ey*32+16};
 }
 function spawn(m,p,angle){
  const distance=Math.max(280,Math.min(G.Camera.outerRadius()+24,540));
  for(let i=0;i<24;i++){
   const a=angle+i*2.4,d=i<12?distance:distance*.75;
   const x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d;
   if(G.World.isFree(x,y,26))return [x,y];
  }
  return [16,16];
 }
 function draw(ctx,r){
  if(!r?.map)return;
  const {x,y}=r.map;
  ctx.save();ctx.translate(x,y);
  ctx.fillStyle='#1b233d';ctx.fillRect(-32,-32,64,64);
  ctx.fillStyle=r.ready?'#ffdc78':'#79829a';ctx.fillRect(-29,-29,58,58);
  ctx.fillStyle='#253450';ctx.fillRect(-26,-26,52,52);
  for(let i=0;i<5;i++){
   ctx.fillStyle=r.ready?'#ffefbc':'#98a1b6';
   ctx.fillRect(-11-3*i,-12+i*8,22+6*i,5);
  }
  if(r.ready){
   ctx.translate(0,Math.sin(r.time*4)*4-38);ctx.fillStyle='#ffdb63';
   ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(13,2);ctx.lineTo(5,2);ctx.lineTo(5,10);ctx.lineTo(-5,10);ctx.lineTo(-5,2);ctx.lineTo(-13,2);ctx.fill();
  }
  ctx.restore();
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
  ctx.fillStyle=r.ready?'#ffdb5d':'#b1bfd0';
  for(let j=0;j<3;j++)ctx.fillRect(xy(m.x)-3-j*2,xy(m.y)-6+j*5,6+j*4,3);
  ctx.beginPath();ctx.arc(xy(r.p.x),xy(r.p.y),5,0,Math.PI*2);
  ctx.fillStyle='#6affee';ctx.fill();ctx.strokeStyle='#10243a';ctx.lineWidth=2;ctx.stroke();
 }
 G.V4TowerMap={generate,spawn,draw,minimap};
})();
