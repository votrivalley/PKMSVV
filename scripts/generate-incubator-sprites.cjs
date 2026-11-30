'use strict';
// Votri Valley: original incubators, polished to the Research Lab's warm wood,
// aged brass and smoky glass palette. Integer pixels, common 128x88 anchor.
function cabinetSprite(){
 const W=128,H=88,p=new Array(W*H).fill('');
 const C={ink:'#352d31',deep:'#49322b',wood:'#75442e',wood2:'#995c36',wood3:'#bc8045',brass:'#cf9955',gold:'#edbb72',shine:'#ffe3a6',glass:'#466573',blue:'#637f89',glint:'#c3d5cd',steel:'#536273',steel2:'#82969b',screen:'#233f43',teal:'#3f6867',dark:'#2b424f',green:'#80b59c',cream:'#f4dfbe',red:'#b85050',warm:'#e6ab61'};
 const dot=(x,y,c)=>{if(x>=0&&x<W&&y>=0&&y<H)p[y*W+x]=c;};
 const rect=(x,y,w,h,c)=>{for(let b=y;b<y+h;b++)for(let a=x;a<x+w;a++)dot(a,b,c);};
 const poly=(pts,c)=>{for(let y=0;y<H;y++)for(let x=0;x<W;x++){let hit=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const [ax,ay]=pts[i],[bx,by]=pts[j];if((ay>y+.5)!==(by>y+.5)&&x+.5<(bx-ax)*(y+.5-ay)/(by-ay)+ax)hit=!hit;}if(hit)dot(x,y,c);}};
 // Overhead copper pipes and separate pressure reservoir, a distinctly
 // integrated laboratory cabinet rather than two open bench-top domes.
 for(const x of [21,99]){
  rect(x,7,7,16,C.ink);rect(x+1,8,5,14,C.brass);rect(x+1,8,2,12,C.gold);
  rect(x-3,4,13,6,C.ink);rect(x-2,5,11,4,C.wood3);rect(x-1,5,8,1,C.shine);
 }
 rect(29,5,70,7,C.ink);rect(30,6,68,5,C.brass);rect(30,6,68,1,C.gold);
 for(const x of [34,90]){rect(x,3,5,11,C.ink);rect(x+1,4,3,9,C.gold);}
 // Roof: stepped brass cornice with an inset instrument block.
 poly([[8,25],[8,19],[14,12],[47,12],[50,7],[78,7],[81,12],[114,12],[120,19],[120,25]],C.ink);
 poly([[11,24],[11,19],[16,14],[49,14],[52,9],[76,9],[79,14],[112,14],[117,19],[117,24]],C.brass);
 rect(17,14,31,2,C.shine);rect(80,14,30,2,C.gold);rect(13,21,102,3,C.wood);
 rect(51,12,26,10,C.ink);rect(53,13,22,8,C.steel);rect(54,14,20,6,C.screen);
 for(let i=0;i<4;i++){rect(56+i*4,16,2,2,i===3?C.warm:C.green);dot(56+i*4,16,C.cream);}
 // Broad solid cabinet body with two framed hatching windows and central
 // control tower. Keep common wood/brass/glass palette and base anchor.
 rect(10,24,108,45,C.ink);rect(12,24,104,43,C.wood2);
 rect(14,26,100,40,C.deep);rect(15,27,98,37,C.teal);
 for(const x of [12,109]){rect(x,24,7,42,C.brass);rect(x,24,2,40,C.gold);rect(x+5,25,2,40,C.wood);for(const y of [30,48,61]){dot(x+3,y,C.ink);dot(x+3,y-1,C.cream);}}
 for(const x of [20,77]){
  // Squared-off glass chamber with a soft arch in the top corners.
  poly([[x,61],[x,32],[x+3,28],[x+8,26],[x+23,26],[x+28,28],[x+31,32],[x+31,61]],C.ink);
  poly([[x+2,60],[x+2,33],[x+5,29],[x+9,28],[x+22,28],[x+26,30],[x+29,33],[x+29,60]],C.glass);
  rect(x+5,35,21,20,C.dark);rect(x+4,34,3,22,C.blue);rect(x+25,35,2,21,C.steel);rect(x+6,31,5,2,C.glint);
  rect(x+4,34,2,13,C.glint);rect(x+7,33,1,8,C.blue);rect(x+24,32,2,3,C.glint);
  for(let y=37;y<53;y++)if(y%5===0)dot(x+8,y,C.blue);
  // Empty amber-lit cradle. Eggs remain actual UI state, not painted props.
  rect(x+4,54,23,5,C.deep);rect(x+6,55,19,2,C.warm);rect(x+9,55,13,1,C.gold);rect(x+11,57,9,1,C.brass);
  rect(x+1,60,29,4,C.brass);rect(x+3,60,25,1,C.shine);rect(x+3,63,25,2,C.wood);
  // brass side hinges and small Poké Ball latches
  for(const y of [37,49]){rect(x, y,4,5,C.brass);rect(x,y,2,4,C.gold);dot(x+2,y+2,C.ink);}
  const cx=x+15;poly([[cx-3,57],[cx+3,57],[cx+5,59],[cx+5,63],[cx+3,65],[cx-3,65],[cx-5,63],[cx-5,59]],C.ink);
  rect(cx-3,58,6,3,C.red);rect(cx-3,62,6,2,C.cream);rect(cx-4,61,8,1,C.ink);rect(cx-1,60,2,3,C.cream);
 }
 // Central control tower with a pressure dial, large analogue readout,
 // two status lamps and a control lever. Strong silhouette at small scales.
 rect(53,25,22,41,C.ink);rect(55,26,18,39,C.brass);rect(56,27,16,37,C.wood2);rect(57,28,14,2,C.gold);
 poly([[60,30],[68,30],[71,33],[71,39],[68,42],[60,42],[57,39],[57,33]],C.ink);
 poly([[61,31],[67,31],[69,34],[69,38],[67,40],[61,40],[59,38],[59,34]],C.cream);
 rect(63,33,2,5,C.steel);dot(65,33,C.red);dot(66,32,C.red);dot(63,38,C.ink);
 rect(57,44,14,10,C.ink);rect(58,45,12,8,C.screen);rect(59,50,2,2,C.green);rect(61,48,2,4,C.green);rect(63,49,2,3,C.green);rect(65,46,2,6,C.green);
 rect(58,56,5,5,C.ink);rect(59,57,3,3,C.green);rect(65,56,5,5,C.ink);rect(66,57,3,3,C.warm);
 rect(62,62,4,3,C.gold);dot(63,62,C.shine);
 // Warm furniture plinth and deep teal recessed service drawer.
 poly([[7,66],[121,66],[121,76],[117,80],[11,80],[7,76]],C.ink);
 rect(9,67,110,3,C.gold);rect(10,67,108,1,C.shine);rect(10,70,108,6,C.wood2);rect(13,76,102,2,C.deep);
 for(let x=12;x<116;x++)if(x%7===2)dot(x,73,C.wood3);
 for(const x of [15,95]){rect(x,70,18,5,C.ink);rect(x+1,71,16,3,C.wood);rect(x+5,71,8,1,C.gold);}
 rect(43,70,42,6,C.ink);rect(45,71,38,4,C.teal);rect(57,72,14,1,C.gold);
 for(const x of [13,105]){rect(x,80,10,3,C.ink);rect(x+1,80,8,2,C.wood3);rect(x+2,80,6,1,C.gold);}
 const runs=[],active=new Map();
 for(let y=0;y<H;y++){const next=new Map();for(let x=0;x<W;){const c=p[y*W+x];if(!c){x++;continue;}let end=x+1;while(end<W&&p[y*W+end]===c)end++;const key=x+':'+end+':'+c,last=active.get(key),run=last||{x,y,w:end-x,h:0,c};if(!last)runs.push(run);run.h++;next.set(key,run);x=end;}active.clear();for(const [key,r] of next)active.set(key,r);}
 return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="88" viewBox="0 0 128 88" shape-rendering="crispEdges" data-level="4" data-chambers="2" data-style="research-lab-v2" data-variant="dual-cabinet"><title>Incubator level 4</title>${runs.map(r=>`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${r.c}"/>`).join('')}</svg>\n`;
}
function incubatorSprite(level){
 if(level===4)return cabinetSprite();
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
