'use strict';
// Generate separate alpha-preserving prototype PNGs from pinned V3.1 station art.
// No catalog changes or payment. Copper is a test palette, not final approved art.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const sharp=require('sharp');
const {verify}=require('./import-research-v3.cjs');
const {validate}=require('./validate-research-station-skins.cjs');
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const ramp=(v,a,b)=>clamp((v-a)/(b-a),0,1);
async function main(){
 const source=path.resolve(__dirname,'../assets/coop-lab/research-v3');
 const target=path.resolve(process.argv[2]||'dist/research-v3-skins');
 const files=await verify(source),m=JSON.parse(files['manifest.json']);
 fs.mkdirSync(target,{recursive:true});
 const catalog=require('../data/pkmsvv-coop-lab-catalog.json').stationSkins;
 const report=[];
 for(const item of catalog.defaults){
  const name=path.basename(item.spritePath);
  // Prior authored artwork is now the free Basic tier. Source filename is
  // historical; the game package uses the new Basic filename.
  fs.copyFileSync(path.join(source,'skins',item.station+'-royal.png'),path.join(target,name));
  report.push({id:item.id,file:name,tier:'basic'});
 }
 for(const item of catalog.variants){
  assert.equal(item.variant,'advanced');
  const l=m.layers.find(x=>x.id===item.station);
  assert.ok(l&&files[l.file],'Missing pinned specialized art');
  const name=path.basename(item.spritePath);
  fs.writeFileSync(path.join(target,name),files[l.file]);
  report.push({id:item.id,file:name,tier:'advanced'});
 }
 // The old decorative chest is baked into the pinned backdrop outside
 // the companion sprite. Create a local, reversible underlay for Basic
 // both tiers. Exact crop from the existing teal floor, feathered 8 px.
 const patch={x:925,y:670,w:146,h:102,sourceX:181,sourceY:666,file:'companion-basic-floor.png'};
 const {data:floor,info:floorInfo}=await sharp(files['backdrop.png']).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 assert.equal(floorInfo.width,1500);assert.equal(floorInfo.height,1049);assert.equal(floorInfo.channels,4);
 const pixels=Buffer.alloc(patch.w*patch.h*4);
 for(let y=0;y<patch.h;y++)for(let x=0;x<patch.w;x++){
  const dest=(y*patch.w+x)*4,source=((patch.sourceY+y)*1500+patch.sourceX+x)*4;
  const edge=Math.min(x,patch.w-1-x,y,patch.h-1-y),alpha=Math.round(255*Math.min(1,edge/8));
  floor.copy(pixels,dest,source,source+3);pixels[dest+3]=alpha;
 }
 await sharp(pixels,{raw:{width:patch.w,height:patch.h,channels:4}}).png().toFile(path.join(target,patch.file));
 const decodedPatch=await sharp(path.join(target,patch.file)).ensureAlpha().raw().toBuffer();
 assert.deepEqual(decodedPatch,pixels,'Unexpected underlay encoding change');
 assert.equal(decodedPatch[3],0);assert.equal(decodedPatch[(51*patch.w+73)*4+3],255);
 // Remove the remaining shelf-foot highlights above the floor trim only
 // when the Basic support station is shown. Keep the original wall intact.
 const supportPatch={x:64,y:350,w:465,h:12,sourceX:64,sourceY:337,file:'support-basic-wall.png'};
 const supportPixels=Buffer.alloc(supportPatch.w*supportPatch.h*4);
 for(let y=0;y<supportPatch.h;y++)for(let x=0;x<supportPatch.w;x++){
  const dest=(y*supportPatch.w+x)*4,source=((supportPatch.sourceY+y)*1500+supportPatch.sourceX+x)*4;
  floor.copy(supportPixels,dest,source,source+3);
  supportPixels[dest+3]=Math.round(255*Math.max(0,Math.min(1,x/3,(464-x)/3,y/3,11-y)));
 }
 await sharp(supportPixels,{raw:{width:465,height:12,channels:4}}).png().toFile(path.join(target,supportPatch.file));
 assert.deepEqual(await sharp(path.join(target,supportPatch.file)).ensureAlpha().raw().toBuffer(),supportPixels);
 // The approved advanced companion crop ends through the curved stone
 // pedestal. Continue only its missing bottom rim, with the pinned last-row
 // stone colors and a tapered outline/shadow. Keep all original PNG bytes.
 const rim={x:1081,y:914,w:232,h:24,file:'companion-advanced-rim.png'};
 const part=m.layers.find(x=>x.id==='companion');
 assert.deepEqual([part.x,part.y,part.w,part.h],[1011,609,452,305]);
 const {data:pedestal,info:pedestalInfo}=await sharp(files[part.file]).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 assert.deepEqual([pedestalInfo.width,pedestalInfo.height,pedestalInfo.channels],[452,305,4]);
 const edge=Buffer.alloc(rim.w*rim.h*4);
 let opaque=0;
 for(let x=0;x<rim.w;x++){
  const sx=x+70,u=(sx-185)/109;
  if(Math.abs(u)>=1)continue;
  const height=Math.max(0,Math.round(15*Math.pow(1-u*u,.72)));
  for(let y=0;y<Math.min(rim.h,height+4);y++){
   const d=(y*rim.w+x)*4;
   if(y<height){
    const src=(304*452+sx)*4;
    assert.equal(pedestal[src+3],255);
    let shade=1-.28*y/Math.max(1,height-1);
    if(y>=height-2)shade*=y===height-1?.55:.72;
    for(let c=0;c<3;c++)edge[d+c]=Math.round(pedestal[src+c]*shade);
    edge[d+3]=255;opaque++;
   }else{
    edge[d]=4;edge[d+1]=19;edge[d+2]=27;
    edge[d+3]=Math.round(70*(1-(y-height)/4)*Math.max(0,1-u*u));
   }
  }
 }
 assert.ok(opaque>1500&&opaque<3500);
 assert.equal(edge[3],0);assert.equal(edge[(115)*4+3],255);
 assert.equal(rim.y,part.y+part.h);
 assert.ok(rim.y+rim.h<=m.labels.find(x=>x.id==='companion').y+m.labels.find(x=>x.id==='companion').h);
 await sharp(edge,{raw:{width:rim.w,height:rim.h,channels:4}}).png().toFile(path.join(target,rim.file));
 assert.deepEqual(await sharp(path.join(target,rim.file)).ensureAlpha().raw().toBuffer(),edge);
 const validation=await validate(target);
 fs.writeFileSync(path.join(target,'preview-report.json'),JSON.stringify({status:'PASS',purchaseEnabled:validation.purchaseEnabled,variants:report,validation,companionUnderlay:patch,basicCompanionUnderlay:patch,basicSupportUnderlay:supportPatch,advancedCompanionRim:rim},null,2));
 console.log('V3 Basic and Specialized independent station PNGs PASS');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
