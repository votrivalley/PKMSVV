'use strict';
// The original atlas is immutable. Repair only enclosed transparent regions at build time.
function repairRGBA(input,width=240,height=48,tile=48){
 if(width!==tile*5||height!==tile||input.length!==width*height*4)throw Error('Unexpected Pippi atlas dimensions');
 const data=new Uint8Array(input),report=[];
 const lum=(r,g,b)=>.2126*r+.7152*g+.0722*b;
 for(let cell=0;cell<5;cell++){
  const n=tile*tile,mask=new Uint8Array(n),queue=[],holes=[];
  const offset=i=>(Math.floor(i/tile)*width+cell*tile+i%tile)*4;
  const neighbors=i=>{const x=i%tile,y=Math.floor(i/tile),ns=[];if(x)ns.push(i-1);if(x<tile-1)ns.push(i+1);if(y)ns.push(i-tile);if(y<tile-1)ns.push(i+tile);return ns;};
  const clear=i=>input[offset(i)+3]===0;
  const enqueue=i=>{if(!mask[i]&&clear(i)){mask[i]=1;queue.push(i);}};
  for(let k=0;k<tile;k++){enqueue(k);enqueue((tile-1)*tile+k);enqueue(k*tile);enqueue(k*tile+tile-1);}
  for(let q=0;q<queue.length;q++)for(const j of neighbors(queue[q]))enqueue(j);
  const exterior=queue.length;let restored=0,components=0;
  for(let i=0;i<n;i++){
   if(mask[i]||!clear(i))continue;
   const component=[i];mask[i]=2;
   for(let q=0;q<component.length;q++)for(const j of neighbors(component[q]))if(!mask[j]&&clear(j)){mask[j]=2;component.push(j);}
   components++;restored+=component.length;
   const edges=[...new Set(component.flatMap(neighbors).filter(j=>!clear(j)))];
   if(!edges.length)throw Error('Enclosed alpha region lacks boundary');
   const colors=edges.map(j=>{const p=offset(j);return [input[p],input[p+1],input[p+2]];});
   // Small enclosed holes are usually erased dark outlines, eyes and mouth
   // pixels. Use the darkest neighboring ink; for broad holes propagate
   // the nearest original boundary color to avoid adding a new palette.
   const ink=colors.slice().sort((a,b)=>lum(...a)-lum(...b))[0];
   for(const j of component){
    const p=offset(j),x=j%tile,y=Math.floor(j/tile);
    let color;
    if(component.length<=4){
     color=lum(...ink)<=100?ink:ink.map(v=>Math.round(v*.5));
    }else{
     let best=Infinity,nearest=0;
     for(let k=0;k<edges.length;k++){
      const e=edges[k],d=(x-e%tile)**2+(y-Math.floor(e/tile))**2;
      if(d<best){best=d;nearest=k;}
     }
     color=colors[nearest];
    }
    // RGB may still be intact beneath zero alpha. Reuse it only if it
    // matches a real neighboring palette color and is not empty black.
    const stored=[input[p],input[p+1],input[p+2]];
    if(stored.some(Boolean)&&colors.some(c=>c.every((v,k)=>v===stored[k])))color=stored;
    data[p]=color[0];data[p+1]=color[1];data[p+2]=color[2];data[p+3]=255;
   }
  }
  report.push({cell,restored,components,exterior});
 }
 return {data,report};
}
async function build(input,output){
 const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
 const raw=await sharp(input).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const {width,height,channels}=raw.info;if(channels!==4)throw Error('Expected RGBA skill atlas');
 const repaired=repairRGBA(raw.data,width,height);
 fs.mkdirSync(path.dirname(output),{recursive:true});
 await sharp(Buffer.from(repaired.data),{raw:{width,height,channels:4}}).png().toFile(output);
 console.log('PIPPI_ICON_REPAIR='+JSON.stringify(repaired.report));
 return repaired.report;
}
module.exports={repairRGBA,build};
if(require.main===module){const [, ,input,output]=process.argv;if(!input||!output)throw Error('Usage: repair-pippi-skill-icons.cjs input.png output.png');build(input,output).catch(e=>{console.error(e);process.exitCode=1;});}
