'use strict';
// Votri Valley: original incubators, polished to the Research Lab's warm wood,
// aged brass and smoky glass palette. Integer pixels, common 128x88 anchor.
function incubatorSprite(level){
 const cfg=[
  [1,25,78,43,33,51], [1,20,88,48,39,49],
  [2,13,102,38,38,49], [2,9,110,41,43,48], [3,3,122,35,42,48]
 ][level-1];if(!cfg)throw Error('Invalid incubator level');
 const [chambers,x,w,podW,podH,base]=cfg,W=128,H=88;
 const p=new Array(W*H).fill('');
 const colors={ink:'#352d31',deep:'#49322b',wood:'#75442e',wood2:'#995c36',wood3:'#bc8045',gold:'#cf9955',gold2:'#edbb72',shine:'#ffe3a6',steel:'#536273',steel2:'#82969b',red:'#b85050',cream:'#f4dfbe',glass:'#466573',glass2:'#637f89',glass3:'#83a2a7',glint:'#c3d5cd',darkglass:'#2b424f',lamp:'#e6ab61',green:'#80b59c',screen:'#233f43'};
 const C=colors; const dot=(xx,yy,c)=>{if(xx>=0&&xx<W&&yy>=0&&yy<H)p[yy*W+xx]=c;};
 const rect=(xx,yy,ww,hh,c)=>{for(let b=yy;b<yy+hh;b++)for(let a=xx;a<xx+ww;a++)dot(a,b,c);};
 const poly=(points,c)=>{for(let yy=0;yy<H;yy++)for(let xx=0;xx<W;xx++){
  let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){
   const [ax,ay]=points[i],[bx,by]=points[j];
   if((ay>yy+.5)!==(by>yy+.5)&&xx+.5<(bx-ax)*(yy+.5-ay)/(by-ay)+ax)inside=!inside;
  }if(inside)dot(xx,yy,c);
 }};
 const noise=(a,b,k=0)=>((a*37+b*71+k*29+a*b*3)%101+101)%101;
 // Wooden equipment bench, brass-edged bevels and sturdy metal corner caps.
 rect(x+7,base+23,w-14,8,C.ink);rect(x+9,base+25,8,8,C.deep);rect(x+w-17,base+25,8,8,C.deep);
 for(const fx of [x+9,x+w-17]){rect(fx,base+26,8,5,C.wood2);rect(fx,base+26,2,5,C.gold);rect(fx+1,base+31,7,2,C.ink);}
 poly([[x,base+8],[x+9,base],[x+w-9,base],[x+w,base+8],[x+w,base+25],[x+w-4,base+28],[x+4,base+28],[x,base+25]],C.ink);
 poly([[x+2,base+8],[x+10,base+1],[x+w-10,base+1],[x+w-2,base+8],[x+w-5,base+11],[x+5,base+11]],C.gold);
 poly([[x+6,base+8],[x+12,base+3],[x+w-12,base+3],[x+w-6,base+8]],C.wood2);
 rect(x+4,base+11,w-8,2,C.shine);rect(x+3,base+13,w-6,10,C.wood2);
 rect(x+4,base+13,w-8,1,C.wood3);rect(x+3,base+23,w-6,3,C.deep);rect(x+5,base+25,w-10,1,C.gold);
 for(let yy=base+15;yy<base+23;yy++)for(let xx=x+5;xx<x+w-5;xx++){
  const n=noise(xx,yy,level);if(n<12)dot(xx,yy,C.wood3);else if(n>94)dot(xx,yy,C.wood);
 }
 for(const sx of [x+4,x+w-10]){rect(sx,base+13,6,10,C.gold);rect(sx,base+13,2,9,C.gold2);rect(sx+4,base+14,2,8,C.wood);dot(sx+3,base+16,C.ink);dot(sx+3,base+21,C.ink);}
 // Warm antique monitor and little control lights in the face of the bench.
 const center=64;rect(center-14,base+13,28,11,C.ink);rect(center-12,base+14,24,8,C.gold);rect(center-10,base+15,20,6,C.screen);
 for(let i=0;i<level;i++){rect(center-8+i*3,base+17,2,2,i===level-1?C.lamp:C.green);dot(center-8+i*3,base+17,C.cream);}
 if(level>=3){rect(x+13,base+16,8,5,C.deep);rect(x+14,base+17,6,1,C.gold);rect(x+w-21,base+16,8,5,C.deep);rect(x+w-20,base+17,6,1,C.gold);}
 const centers=chambers===1?[64]:chambers===2?[43,85]:[26,64,102];
 const rim=base+3;
 // Each pod uses a rounded stepped bell shape, shaded glass and amber cradle.
 for(let k=0;k<centers.length;k++){
  const cx=centers[k],l=Math.floor(cx-podW/2),rt=l+podW,top=rim-podH;
  const outline=[[l,rim-3],[l,top+16],[l+2,top+10],[l+5,top+6],[l+9,top+3],[l+15,top],[rt-15,top],[rt-9,top+3],[rt-5,top+6],[rt-2,top+10],[rt,top+16],[rt,rim-3],[rt-4,rim+1],[l+4,rim+1]];
  poly(outline,C.ink);
  const bell=[[l+2,rim-4],[l+2,top+16],[l+4,top+11],[l+7,top+7],[l+11,top+4],[l+15,top+2],[rt-15,top+2],[rt-11,top+4],[rt-7,top+7],[rt-4,top+11],[rt-2,top+16],[rt-2,rim-4]];
  poly(bell,C.glass);
  // Shading is painted only within the glass mask; retain exact outer contour.
  for(let yy=top+2;yy<rim-4;yy++)for(let xx=l+2;xx<rt-2;xx++)if(p[yy*W+xx]===C.glass){
   const u=(xx-l)/podW,v=(yy-top)/podH,n=noise(xx,yy,level+k);
   let col=u>.77?C.darkglass:u<.23?C.glass2:v>.7?'#665e59':v<.25?'#70888c':C.glass;
   if(u>.28&&u<.7&&v>.28&&v<.68)col='#3d5966';
   if(v>.84)col=u>.8?'#514c49':'#8c7557';
   if(n<5&&u<.34)col=C.glass3;else if(n>95&&u>.65)col=C.darkglass;
   dot(xx,yy,col);
  }
  // Curved brass seams, reflected light in broken pixel clusters, not neon.
  rect(l+15,top+1,podW-30,2,C.gold2);rect(l+10,top+3,5,2,C.gold);rect(rt-15,top+3,5,2,C.wood3);
  rect(l+6,top+8,2,6,C.glint);rect(l+4,top+14,2,Math.max(3,podH-27),C.glint);
  rect(l+7,top+13,1,Math.max(3,podH-25),C.glass3);rect(l+9,top+6,4,2,C.glint);rect(l+13,top+5,4,1,C.cream);
  rect(rt-5,top+17,2,podH-26,C.glass2);rect(rt-7,top+12,2,5,C.glass3);dot(rt-7,top+10,C.glint);
  for(let yy=top+16;yy<rim-7;yy++){dot(l+2,yy,C.gold);dot(rt-3,yy,C.wood3);}
  rect(l+9,rim-9,podW-18,2,C.deep);rect(l+11,rim-8,podW-22,2,C.lamp);rect(cx-5,rim-9,10,1,C.gold2);
  // Stepped oval foot, amber heating ring, rivets and Poké Ball clasp.
  poly([[l-2,rim-5],[l+2,rim-8],[rt-2,rim-8],[rt+2,rim-5],[rt+2,rim+3],[rt-3,rim+6],[l+3,rim+6],[l-2,rim+3]],C.ink);
  rect(l+2,rim-7,podW-4,2,C.gold2);rect(l,rim-5,podW,3,C.wood3);rect(l+1,rim-4,podW-2,1,C.shine);
  rect(l+1,rim-1,podW-2,4,C.gold);rect(l+4,rim+3,podW-8,2,C.deep);rect(l+5,rim+3,podW-10,1,C.wood3);
  for(const rx of [l+3,rt-5]){rect(rx,rim,2,2,C.ink);dot(rx,rim,C.cream);}
  poly([[cx-4,rim-5],[cx+4,rim-5],[cx+7,rim-2],[cx+7,rim+3],[cx+4,rim+6],[cx-4,rim+6],[cx-7,rim+3],[cx-7,rim-2]],C.ink);
  rect(cx-4,rim-4,8,2,C.red);rect(cx-5,rim-2,10,2,'#d88470');rect(cx-5,rim+1,10,2,C.cream);rect(cx-3,rim+3,6,2,'#c6b79e');rect(cx-6,rim,12,1,C.ink);rect(cx-2,rim-2,4,4,C.cream);rect(cx-1,rim-1,2,2,C.steel);
  // Later tiers acquire little brass pressure gauges on the dome cap.
  if(level>=2){rect(cx-4,top-5,8,6,C.ink);rect(cx-3,top-4,6,4,C.gold);rect(cx-2,top-3,4,2,C.cream);dot(cx+1,top-3,C.red);}
 }
 // Distinct auxiliary equipment, same palette throughout all five levels.
 if(chambers===1){
  const sx=x+w-17,sy=base-18;rect(sx,sy,15,20,C.ink);rect(sx+1,sy+1,13,16,C.wood3);rect(sx+2,sy+2,11,10,C.gold2);rect(sx+3,sy+3,9,8,C.screen);
  rect(sx+4,sy+5,2,3,C.green);rect(sx+6,sy+7,2,1,C.green);rect(sx+8,sy+4,2,4,C.green);rect(sx+3,sy+13,3,2,C.red);rect(sx+8,sy+13,3,2,C.cream);
  if(level===2){const a=x+4,b=base-15;rect(a,b,8,17,C.ink);rect(a+1,b+1,6,13,C.gold);rect(a+2,b+4,4,9,C.steel);rect(a+2,b+5,1,7,C.glint);rect(a+1,b+1,6,2,C.cream);}
 }else{
  const sy=base-(level===3?17:24);for(const sx of [x+1,x+w-6]){rect(sx,sy,5,base-sy+5,C.ink);rect(sx+1,sy+2,3,base-sy,C.wood3);rect(sx+1,sy+1,3,2,C.gold2);rect(sx+2,sy+6,1,10,C.green);rect(sx+1,base+2,3,2,C.gold);}
  if(level>=4){rect(x+13,base+10,w-26,1,C.shine);rect(x+12,base+26,5,1,C.gold2);rect(x+w-17,base+26,5,1,C.gold2);}
  if(level===5){rect(57,2,14,5,C.ink);rect(59,3,10,3,C.gold2);rect(62,1,4,3,C.lamp);dot(63,1,C.shine);}
 }
 // Horizontal runs preserve the exact integer pixels and transparent canvas.
 const runs=[],active=new Map();
 for(let yy=0;yy<H;yy++){
  const next=new Map();
  for(let xx=0;xx<W;){
   const c=p[yy*W+xx];if(!c){xx++;continue;}let end=xx+1;while(end<W&&p[yy*W+end]===c)end++;
   const key=xx+':'+end+':'+c,last=active.get(key);
   const run=last||{x:xx,y:yy,w:end-xx,h:0,c};if(!last)runs.push(run);run.h++;next.set(key,run);xx=end;
  }
  active.clear();for(const [key,run] of next)active.set(key,run);
 }
 const e=runs.map(r=>`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${r.c}"/>`);
 return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="88" viewBox="0 0 128 88" shape-rendering="crispEdges" data-level="${level}" data-chambers="${chambers}" data-style="research-lab-v2"><title>Incubator level ${level}</title>${e.join('')}</svg>\n`;
}
module.exports={incubatorSprite};
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path');
 const dir=path.join(__dirname,'../src/v15/sprites');
 for(let level=1;level<=5;level++)fs.writeFileSync(path.join(dir,'incubator-level-'+level+'.svg'),incubatorSprite(level));
}
