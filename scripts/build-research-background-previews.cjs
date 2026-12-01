'use strict';
// Actual background-only preview sprites, rendered from the same pinned room
// source and repair patches used by the live room. No machine or label pixels.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const sharp=require('sharp');
const {verify}=require('./import-research-v3.cjs');
const {parts,backdrop,themes}=require('../src/pkmsvv-winter-lab.js');
const W=1500,H=1049,previewW=600,previewH=420;
const ambientIds=['wall-lights','wall-left-wreath','wall-right-wreath','floor-tree','floor-gifts'];
const repairs=[
 {file:'companion-basic-floor.png',left:925,top:670,width:146,height:102},
 {file:'support-basic-wall.png',left:64,top:350,width:465,height:12}
];
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
async function main(){
 const lab=path.resolve(process.argv[2]||'dist/lan/game/images/coop-lab');
 const v3=path.join(lab,'research-v3'),skins=path.join(v3,'skins'),out=path.join(lab,'winter-2026');
 const files=await verify(v3),m=JSON.parse(files['manifest.json']);
 const common=[];
 for(const p of repairs){
  const input=fs.readFileSync(path.join(skins,p.file)),meta=await sharp(input).metadata();
  assert.deepEqual([meta.width,meta.height,meta.hasAlpha],[p.width,p.height,true]);
  common.push({input,left:p.left,top:p.top});
 }
 // Reuse the real live-room chest removal, rather than painting a cover
 // on top of a thumbnail. The old pinned art remains byte-for-byte intact.
 const clean=await sharp(files['backdrop.png']).ensureAlpha().composite(common).png().toBuffer();
 const area={left:941,top:686,width:114,height:70};
 const before=await sharp(files['backdrop.png']).ensureAlpha().extract(area).raw().toBuffer();
 const after=await sharp(clean).ensureAlpha().extract(area).raw().toBuffer();
 const donor=await sharp(files['backdrop.png']).ensureAlpha().extract({left:197,top:682,width:114,height:70}).raw().toBuffer();
 assert.notDeepEqual(before,after,'The old red shelf/chest must not remain in the preview');
 assert.deepEqual(after,donor,'The full opaque center of the repaired floor must match real clean floor tiles');
 const crest=m.layers.find(p=>p.id==='crest');
 assert.ok(crest);
 const furnitureFree=[{input:files[crest.file],left:crest.x,top:crest.y}];
 const ambient=ambientIds.map(id=>{const p=parts.find(p=>p.id===id);assert.ok(p,id);return p;});
 const report=[];
 for(const id of themes){
  const layers=[];
  const plate=id==='winter'?backdrop.asset+'.svg':id==='full'?'full-room-plate.svg':null;
  if(plate)layers.push({input:fs.readFileSync(path.join(out,plate)),left:0,top:0});
  layers.push(...furnitureFree);
  if(id==='winter'){
   // Same positions and actual SVGs as the room; not a fabricated seasonal
   // illustration. Machine ribbons/holly are deliberately omitted from a
   // background-only preview so no ornaments float above missing machines.
   for(const p of ambient){
    const input=await sharp(path.join(out,p.asset+'.svg')).resize(p.w,p.h,{fit:'fill'}).png().toBuffer();
    layers.push({input,left:p.x,top:p.y});
   }
  }
  const frame=await sharp(clean).composite(layers).png().toBuffer();
  const png=await sharp(frame).resize(previewW,previewH,{fit:'fill'}).png().toBuffer();
  const file='background-'+id+'-preview.png';
  fs.writeFileSync(path.join(out,file),png);
  const meta=await sharp(png).metadata();assert.deepEqual([meta.width,meta.height],[previewW,previewH]);
  report.push({id,file,width:previewW,height:previewH,sha256:hash(png),ambient:id==='winter'?ambientIds:[],repairs:repairs.map(p=>p.file),plate,includesMachines:false});
 }
 assert.equal(new Set(report.map(p=>p.sha256)).size,3);
 fs.writeFileSync(path.join(out,'background-preview-report.json'),JSON.stringify({source:hash(files['backdrop.png']),chestRepairVerified:true,previews:report},null,2));
 console.log('RESEARCH_BACKGROUND_PREVIEWS='+JSON.stringify(report));
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={ambientIds,repairs};
