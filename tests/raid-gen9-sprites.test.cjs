'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),sharp=require('sharp');
const M=require('../data/qa/raid-gen9-sprite-manifest.json'),S=require('../scripts/install-raid-gen9-sprites.cjs');
test('Gen9 art uses independently pinned normal and shiny source files and seven exact Koraidon originals',()=>{
 assert.equal(M.pin,'aea4a61e9e0ab43127f6fe158c55b04903efc2ec');
 assert.equal(M.normal.path,'sprite/1008/0001');assert.equal(M.shiny.path,'sprite/1008/0001/0001');
 for(const a of S.ACTIONS){
  assert.match(M.koraidon.blobs[a],/^[0-9a-f]{40}$/);
  for(const p of [M.normal,M.shiny])for(const k of [a+'-Anim.png',a+'-Shadow.png']){
   assert.match(p.files[k].sha,/^[0-9a-f]{40}$/);assert.ok(p.files[k].size>0);
  }
  assert.notEqual(M.normal.files[a+'-Anim.png'].sha,M.shiny.files[a+'-Anim.png'].sha);
 }
 assert.equal(Object.keys(M.koraidon.palette).length,7);
});
test('recolor changes only explicit palette RGBs, with eight directions and identical alpha',async()=>{
 const g={w:2,h:1,n:1,r:8},raw=Buffer.alloc(2*8*4);
 for(let i=0;i<8;i++){raw.set([247,75,53,255,255,255,255,0],i*8);}
 const png=await sharp(raw,{raw:{width:2,height:8,channels:4}}).png().toBuffer();
 const r=await S.recolor(png,g,M.koraidon.palette,'synthetic');assert.equal(r.changed,8);
 const v=await S.decode(r.png,g,'synthetic');
 for(let i=0;i<8;i++){assert.deepEqual([...v.data.subarray(i*8,i*8+4)],[101,104,116,255]);assert.equal(v.data[i*8+7],0);}
 await assert.rejects(S.decode(png,{...g,r:7},'invalid'),/geometry/);
});
