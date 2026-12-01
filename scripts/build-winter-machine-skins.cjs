'use strict';
// Five independent, authored limited-event PNG skins. Use the pinned Basic
// machine pixels as the shading/texture foundation, not a room overlay.
// No modification of catalog assets, original PNGs, wallet or sprite geometry.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),sharp=require('sharp');
const ids=['support','fossil','mega','berry','companion'];
const manifest=require('../assets/coop-lab/research-v3/manifest.json');
const source=path.resolve(__dirname,'../assets/coop-lab/research-v3/skins');
const out=path.resolve(process.argv[2]||'dist/winter-machine-skins');
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>Math.round(a+(b-a)*t);
function hsv(r,g,b){
 const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo;
 let h=d===0?0:hi===r?60*((g-b)/d%6):hi===g?60*((b-r)/d+2):60*((r-g)/d+4);
 return [(h+360)%360,hi?d/hi:0,hi/255];
}
function rgb(h,s,v){
 const c=v*s,x=c*(1-Math.abs(h/60%2-1)),m=v-c;
 const k=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];
 return k.map(n=>Math.round((n+m)*255));
}
// Preserve small metallic highlights, deep outlines, and the original
// painted texture. Enamel takes over the broad gold/violet/rose surfaces.
function paint(id,r,g,b,u,v){
 let [h,s,l]=hsv(r,g,b);
 if(s<.13||l<.13)return [r,g,b];
 let nh=h,ns=s,nv=l,t=0;
 const wine=h<19||h>325,purple=h>=244&&h<=325,gold=h>=19&&h<72,leaf=h>=72&&h<175;
 if(purple){nh=id==='companion'?156:190;ns=clamp(s*.69+.08);nv=clamp(l*1.02);t=.97;}
 else if(wine){nh=id==='companion'?352:152;ns=clamp(s*.86);nv=l*.94;t=.94;}
 else if(gold){
  // Preserve the iconic fossil in its glass chamber; other warm bodywork
  // becomes red enamel or evergreen. Frosted silver on the upper metal.
  const center=Math.abs(u-.5)<.22&&v>.32&&v<.69;
  if(id==='fossil'&&center)return [r,g,b];
  if(l>.88&&s<.43){nh=44;ns=s*.6;nv=l;t=.4;}
  else if(id==='mega'||id==='berry'){nh=v<.61?178:350;ns=clamp(s*.61+.06);nv=clamp(l*.97);t=.92;}
  else{nh=v<.24?151:355;ns=clamp(s*.76+.07);nv=l*.92;t=.93;}
 }else if(leaf){nh=146;ns=clamp(s*.82+.07);nv=l*.93;t=.76;}
 const target=rgb(nh,ns,nv);return [lerp(r,target[0],t),lerp(g,target[1],t),lerp(b,target[2],t)];
}
const snow=(x,y,w)=>'<path d="M'+x+' '+y+'h'+w+'v3h-4v3h-5v-2h-6v4h-5v-4h-7v2h-5v-2h-'+Math.max(1,w-32)+'z" fill="#e6faff" stroke="#436b77" stroke-width=".7"/>';
const star=(x,y,r=6)=>'<path d="M'+x+' '+(y-r)+'l'+r*.27+' '+r*.66+' '+r*.73+' '+r*.09+' -'+r*.55+' '+r*.47+' '+r*.19+' '+r*.76+' -'+r*.64+' -'+r*.39+' -'+r*.64+' '+r*.39+' '+r*.19+' -'+r*.76+' -'+r*.55+' -'+r*.47+' '+r*.73+' -'+r*.09+'z" fill="#ffe5a1" stroke="#653d27" stroke-width="1.1"/>';
const flake=(x,y,r=6)=>'<g transform="translate('+x+' '+y+')" stroke="#eafcff" stroke-width="1.35" stroke-linecap="square" fill="none">'+[0,60,120].map(a=>'<g transform="rotate('+a+')"><path d="M-'+r+' 0H'+r+' M-'+r+' 0l2 -2m-2 2l2 2 M'+r+' 0l-2 -2m2 2l-2 2"/></g>').join('')+'</g>';
const candy=(x,y,w,h)=>'<g><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="1.8" fill="#f7e7cd" stroke="#522d39" stroke-width="1.1"/>'+Array.from({length:Math.floor(h/6)},(_,i)=>'<path d="M'+x+' '+(y+2+i*6)+'l'+w+' -2v3l-'+w+' 2z" fill="#b52843"/>').join('')+'</g>';
const wreath=(x,y,r)=>'<g transform="translate('+x+' '+y+')"><circle r="'+r+'" fill="none" stroke="#113e37" stroke-width="5"/><circle r="'+r+'" fill="none" stroke="#398457" stroke-width="3" stroke-dasharray="3 1"/><path d="M0 '+r+'l-5 -2v5l5 -1 5 1v-5z" fill="#d7404d" stroke="#622d32" stroke-width=".8"/><circle cx="-4" cy="-4" r="1.4" fill="#ffce76"/><circle cx="4" cy="-4" r="1.4" fill="#ffce76"/></g>';
const gift=(x,y,w,h,c)=>'<g><path d="M'+x+' '+(y+3)+'l'+w/2+' -3 '+w/2+' 3v'+h+'h-'+w+'z" fill="'+c+'" stroke="#372b35" stroke-width="1"/><path d="M'+(x+w*.44)+' '+y+'h'+w*.12+'v'+(h+3)+'h-'+w*.12+'z" fill="#f3cd76"/><path d="M'+x+' '+(y+5)+'h'+w+'v2h-'+w+'z" fill="#f3cd76"/></g>';
// Per-station mechanical design elements (not free-floating decorations).
// Source viewBox is the measured sprite alpha bounds. Add no external text.
function details(id){
 const top=star(50,7,6.3);
 if(id==='support')return '<path d="M31 23l5-9 9-5h10l9 5 5 9-7 5H38z" fill="#14614a" stroke="#422a32" stroke-width="1.8"/>'+snow(34,22,32)+top+
 '<path d="M36 57q14-10 28 0v12q-14 12-28 0z" fill="#ba354a" stroke="#592c37" stroke-width="1.2" opacity=".92"/><path d="M48 54h4v23h-4z" fill="#ffdc8b"/>'+flake(50,63,5)+
 candy(13,53,5,24)+candy(82,53,5,24)+gift(22,83,12,9,'#257954')+gift(66,82,12,10,'#a92b43');
 if(id==='fossil')return '<path d="M34 21l3-9 13-9 13 9 3 9-7 4H41z" fill="#175f4b" stroke="#482d32" stroke-width="1.7"/>'+snow(33,21,34)+top+
 candy(11,33,6,30)+candy(83,33,6,30)+
 '<path d="M30 78h40l-3 8H33z" fill="#1d604e" stroke="#572c36" stroke-width="1.4"/>'+flake(50,82,4.4)+
 '<path d="M27 32h46M27 69h46" stroke="#d9faff" stroke-opacity=".7" stroke-width="1.8"/>';
 if(id==='mega')return '<path d="M28 26l4-10 18-10 18 10 4 10-8-3-14-8-14 8z" fill="#c7f3fa" stroke="#23576a" stroke-width="1.4"/>'+top+
 '<path d="M50 32l13 20-13 22-13-22z" fill="#8cdcf0" stroke="#e2fdff" stroke-width="1.5"/><path d="M50 32v42l-13-22z" fill="#408cac"/><path d="M50 32v42l13-22z" fill="#b9f2ff"/>'+flake(50,52,8)+
 candy(14,48,5,25)+candy(81,48,5,25)+snow(33,76,34)+wreath(50,88,4);
 if(id==='berry')return '<path d="M18 38q32-37 64 0l-4 4q-28-26-56 0z" fill="#deeff2" stroke="#3f7271" stroke-width="1.4"/>'+wreath(50,16,6)+
 '<path d="M24 72h52l-4 9H28z" fill="#a83243" stroke="#482f38" stroke-width="1.5"/>'+
 [30,38,46,54,62,70].map((x,i)=>'<circle cx="'+x+'" cy="'+(74+(i%2)*2)+'" r="2.4" fill="#f2cf7f" stroke="#75432f" stroke-width=".6"/>').join('')+
 gift(17,83,13,10,'#a92c43')+gift(70,83,13,10,'#257954');
 return '<path d="M30 26l5-15 12-7 17 4 9 14-14-3-8-7-9 8z" fill="#bc3446" stroke="#512d38" stroke-width="1.5"/>'+snow(33,23,34)+star(64,7,4)+
 '<rect x="31" y="39" width="38" height="24" rx="3" fill="#164b52" stroke="#c9e9dc" stroke-width="1.4"/>'+flake(50,51,8)+
 '<path d="M18 70h13v6H18zM69 70h13v6H69z" fill="#eaf7ef" stroke="#67404a" stroke-width=".9"/>'+wreath(50,82,5)+gift(14,84,12,9,'#257954')+gift(74,84,12,9,'#b62f46');
}
async function main(){
 fs.mkdirSync(out,{recursive:true});const report=[];
 for(const id of ids){
  const part=manifest.layers.find(x=>x.id===id),original=path.join(source,id+'-royal.png');
  const {data,info}=await sharp(original).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const {width:w,height:h,channels}=info;assert.deepEqual([w,h,channels],[part.w,part.h,4]);
  let x0=w,y0=h,x1=-1,y1=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>=128){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
  assert.ok(x1>x0&&y1>y0);
  const bw=x1-x0+1,bh=y1-y0+1,painted=Buffer.from(data);
  let changed=0,opaque=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=(y*w+x)*4;if(!data[i+3])continue;const c=paint(id,data[i],data[i+1],data[i+2],(x-x0)/bw,(y-y0)/bh);
   for(let j=0;j<3;j++)painted[i+j]=c[j];
   if(data[i+3]>=128){opaque++;if(c.reduce((n,v,j)=>n+Math.abs(v-data[i+j]),0)>45)changed++;}
  }
  assert.ok(changed/opaque>.20,id+' recolor too subtle');
  const svg=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><g transform="translate('+x0+' '+y0+') scale('+(bw/100)+' '+(bh/100)+')">'+details(id)+'</g></svg>');
  const file=id+'-winter-2026.png';
  // Full independent sprite, not a browser overlay; all art is bounded by
  // the manifest rectangle. Artwork may fill transparent interior space.
  await sharp(painted,{raw:{width:w,height:h,channels:4}}).composite([{input:svg}]).png().toFile(path.join(out,file));
  const meta=await sharp(path.join(out,file)).metadata();assert.equal(meta.width,w);assert.equal(meta.height,h);assert.equal(meta.hasAlpha,true);
  report.push({id,file,width:w,height:h,repainted:Math.round(changed/opaque*100),source:path.basename(original)});
 }
 fs.writeFileSync(path.join(out,'machine-skin-report.json'),JSON.stringify(report,null,2));
 console.log('WINTER_MACHINE_SKINS='+JSON.stringify(report));
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={ids,paint,details};
