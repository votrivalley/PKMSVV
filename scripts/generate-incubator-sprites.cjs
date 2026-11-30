'use strict';
// Original Votri Valley incubator pixel art. Transparent 128x88 grid; same anchor at every level.
function incubatorSprite(level){
 const tiers=[
  {slots:1,x:26,w:76,shadow:'#29212d',dark:'#61403b',mid:'#a66b3b',hi:'#edbc71',light:'#ffe5a4',glass:'#479f9f',deep:'#285b70',glint:'#c3e6e0',accent:'#e89175'},
  {slots:1,x:20,w:88,shadow:'#222a35',dark:'#395d68',mid:'#729495',hi:'#d2d9c0',light:'#f9f2d5',glass:'#4fc4b8',deep:'#286779',glint:'#d0fff0',accent:'#e4bb5d'},
  {slots:2,x:14,w:100,shadow:'#27222c',dark:'#754f43',mid:'#bb824b',hi:'#e9c67b',light:'#fff0b9',glass:'#54acb9',deep:'#305e79',glint:'#d0fcff',accent:'#77dbc5'},
  {slots:2,x:10,w:108,shadow:'#242333',dark:'#55446e',mid:'#8272a5',hi:'#cab3dd',light:'#f6e7ff',glass:'#7f9dcc',deep:'#46577f',glint:'#e2eaff',accent:'#86e8e1'},
  {slots:3,x:4,w:120,shadow:'#292332',dark:'#8e532f',mid:'#c69245',hi:'#ffe394',light:'#fff7cc',glass:'#61c9b7',deep:'#315d78',glint:'#d2fff5',accent:'#f18da9'}
 ];
 const t=tiers[level-1];if(!t)throw Error('invalid incubator level');
 const {x,w,slots,shadow,dark,mid,hi,light,glass,deep,glint,accent}=t;
 const e=[],r=(a,b,c,d,f)=>{if(c>0&&d>0)e.push(`<rect x="${a}" y="${b}" width="${c}" height="${d}" fill="${f}"/>`);},
 poly=(points,f)=>e.push(`<polygon points="${points.map(p=>p.join(',')).join(' ')}" fill="${f}"/>`);
 const outline='#252c39',metal='#344855',screen='#183c46',hot='#f48b69',red='#c74b55',white='#ffefd1';
 const top=level===1?51:49;
 // Rear rack and glass chamber controls are modular pieces of the sprite.
 const rackY=level===1?40:35;
 r(x+8,rackY,w-16,top-rackY+7,outline);r(x+10,rackY+2,w-20,top-rackY+3,dark);
 r(x+12,rackY+3,w-24,3,hi);r(x+13,rackY+8,w-26,3,mid);
 // Wide stepped base with a beveled top, body, floor shadow and squared feet.
 poly([[x,top+8],[x+8,top],[x+w-8,top],[x+w,top+8],[x+w,top+23],[x+w-4,top+27],[x+4,top+27],[x,top+23]],outline);
 poly([[x+2,top+8],[x+9,top+1],[x+w-9,top+1],[x+w-2,top+8],[x+w-5,top+11],[x+5,top+11]],hi);
 poly([[x+7,top+8],[x+12,top+3],[x+w-12,top+3],[x+w-7,top+8],[x+w-10,top+9],[x+10,top+9]],mid);
 r(x+3,top+12,w-6,11,mid);r(x+3,top+12,w-6,2,light);
 r(x+3,top+20,w-6,3,dark);r(x+6,top+24,w-12,1,hi);
 for(const fx of [x+8,x+w-16]){
  r(fx,top+26,9,7,outline);r(fx+2,top+26,5,5,dark);r(fx+2,top+26,5,2,hi);
 }
 // Vent grilles, screws and center control display. More tiers add instruments.
 for(let a=x+8;a<x+w-8;a+=8){r(a,top+15,5,2,dark);r(a,top+15,1,1,hi);}
 r(x+w/2-12,top+13,24,8,outline);r(x+w/2-10,top+15,20,4,screen);
 for(let i=0;i<level;i++)r(x+w/2-8+i*3,top+16,2,2,i===level-1?accent:glint);
 r(x+5,top+18,2,2,light);r(x+w-7,top+18,2,2,light);
 const centers=slots===1?[64]:slots===2?[43,85]:[27,64,101];
 const chamberW=slots===3?33:slots===2?37:level===1?42:48;
 const h=level===1?32:level===2?38:level===3?37:level===4?43:41;
 const podBase=top+3;
 for(let k=0;k<centers.length;k++){
  const c=centers[k],l=Math.floor(c-chamberW/2),q=chamberW,rt=l+q,yy=podBase-h;
  // Rear pipes, compact top lamp and segmented glass walls.
  if(level>=2){r(c-3,yy-6,6,7,outline);r(c-2,yy-5,4,5,hi);r(c-1,yy-6,2,2,accent);}
  const dome=[[l,podBase-4],[l,yy+13],[l+3,yy+7],[l+8,yy+3],[l+13,yy],[rt-13,yy],[rt-8,yy+3],[rt-3,yy+7],[rt,yy+13],[rt,podBase-4],[rt-4,podBase],[l+4,podBase]];
  poly(dome,outline);
  const inside=[[l+2,podBase-5],[l+2,yy+14],[l+5,yy+8],[l+10,yy+4],[l+14,yy+2],[rt-14,yy+2],[rt-10,yy+4],[rt-5,yy+8],[rt-2,yy+14],[rt-2,podBase-5],[rt-5,podBase-2],[l+5,podBase-2]];
  poly(inside,deep);
  // Interior lighting has a stepped shape, with a clear empty receiving tray.
  poly([[l+5,podBase-8],[l+5,yy+14],[l+9,yy+8],[l+15,yy+5],[rt-15,yy+5],[rt-9,yy+8],[rt-5,yy+14],[rt-5,podBase-8]],glass);
  poly([[l+8,podBase-12],[l+8,yy+16],[l+12,yy+11],[rt-12,yy+11],[rt-8,yy+16],[rt-8,podBase-12]],deep);
  r(l+8,podBase-12,q-16,2,glass);
  r(l+5,yy+15,2,h-24,glint);r(l+7,yy+10,2,7,glint);
  r(rt-8,yy+14,2,h-26,glass);r(rt-6,yy+19,1,7,glint);
  r(l+12,yy+6,5,2,glint);r(rt-15,yy+6,3,1,light);
  // The empty pod's lower heating cradle: no phantom eggs when the save is empty.
  r(l+9,podBase-9,q-18,2,outline);r(l+12,podBase-7,q-24,2,hi);
  r(c-5,podBase-9,10,1,accent);
  poly([[l-2,podBase-5],[l+1,podBase-9],[rt-1,podBase-9],[rt+2,podBase-5],[rt+2,podBase+2],[rt-2,podBase+5],[l+2,podBase+5],[l-2,podBase+2]],outline);
  r(l,podBase-5,q,5,mid);r(l+2,podBase-6,q-4,2,light);
  r(l+3,podBase+1,q-6,2,hi);r(l+4,podBase+3,q-8,1,dark);
  r(l+2,podBase-2,3,2,accent);r(rt-5,podBase-2,3,2,accent);
  // Mini ball-shaped mechanical latch; outline + two-tone cap.
  poly([[c-5,podBase-4],[c+5,podBase-4],[c+7,podBase-2],[c+7,podBase+3],[c+4,podBase+6],[c-4,podBase+6],[c-7,podBase+3],[c-7,podBase-2]],outline);
  r(c-4,podBase-3,8,3,red);r(c-5,podBase,10,3,white);
  r(c-6,podBase-1,12,2,outline);r(c-2,podBase-2,4,4,white);r(c-1,podBase-1,2,2,metal);
 }
 // More advanced tiers have external conduits, auxiliary displays, top rail,
 // and distinct trim, rather than simply recoloring the same outline.
 if(level===1||level===2){
  const sx=x+w-17,sy=top-17;
  r(sx,sy,14,18,outline);r(sx+1,sy+1,12,14,dark);r(sx+2,sy+2,10,8,screen);
  r(sx+3,sy+3,8,1,glass);r(sx+3,sy+6,3,2,glint);r(sx+8,sy+5,2,3,accent);r(sx+2,sy+12,3,2,hot);r(sx+7,sy+12,3,2,hi);
  if(level===2){r(x+3,top-14,7,15,outline);r(x+4,top-13,5,12,mid);r(x+5,top-11,3,8,glass);r(x+5,top-10,1,4,glint);}
 }else{
  const sy=level===3?top-18:top-26;
  for(const sx of [x+1,x+w-7]){
   r(sx,sy,6,top-sy+2,outline);r(sx+1,sy+2,4,top-sy-2,dark);r(sx+2,sy+5,2,8,accent);
   r(sx+1,sy+1,4,2,hi);
  }
  if(level>=4){r(17,top+10,w-14,1,light);r(x+8,top+23,5,2,accent);r(x+w-13,top+23,5,2,accent);}
  if(level===5){r(56,4,16,3,outline);r(58,3,12,3,hi);r(62,2,4,3,accent);r(63,1,2,2,light);}
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="88" viewBox="0 0 128 88" shape-rendering="crispEdges" data-level="${level}" data-chambers="${slots}"><title>Incubator level ${level}</title>${e.join('')}</svg>\n`;
}
module.exports={incubatorSprite};
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path');
 const dir=path.join(__dirname,'../src/v15/sprites');
 for(let level=1;level<=5;level++)fs.writeFileSync(path.join(dir,'incubator-level-'+level+'.svg'),incubatorSprite(level));
}
