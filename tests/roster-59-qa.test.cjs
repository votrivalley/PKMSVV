'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {checkManifest,blobHash,validateSheet}=require('../scripts/import-roster-59-qa.cjs');
const manifest=require('../data/qa/roster-59-3ds-manifest.json');
test('exact 59 missing nationals, immutable source hashes, 590 real source sheet references and 57 distinct regional mappings',()=>{
 const ids=checkManifest();
 assert.equal(ids.size,59);assert.equal(manifest.packs.reduce((n,p)=>n+Object.keys(p.assets).length,0),590);
 assert.equal(manifest.packs.filter(p=>p.sprite.sa).length,17);
 assert.equal(manifest.regionalMapping.length,57);
 assert.equal(manifest.packs.find(p=>p.mon.dex===1025).mon.name,'Pecharunt');
 assert.equal(manifest.packs.find(p=>p.mon.dex===1008).mon.name,'Miraidon');
 for(const p of manifest.packs){
  assert.deepEqual(Object.keys(p.sprite.a).sort(),['Attack','Faint','Hurt','Idle','Walk']);
  assert.equal(p.sprite.a.Idle.r,8);assert.equal(p.sprite.sh,1);
  for(const [k,v] of Object.entries(p.sprite.sa||{}))assert.ok(p.sprite.a[k]&&v.r===8);
 }
});
test('reject duplicate ID, wrong direction or missing mandatory shiny sheet',()=>{
 for(const mutate of [m=>{m.packs[1].mon.dex=m.packs[0].mon.dex;},m=>{m.packs[0].sprite.a.Idle.r=1;},m=>{delete m.packs[0].assets['s/Idle.png'];}]){
  const m=structuredClone(manifest);mutate(m);assert.throws(()=>checkManifest(m),/Roster 59/);
 }
});
test('git blob hash uses exact bytes',()=>{
 assert.equal(blobHash(Buffer.from('hello\n')),'ce013625030ba8dba906f756967f9e9ca394464a');
 assert.notEqual(blobHash(Buffer.from('hello')),blobHash(Buffer.from('hello\n')));
});
test('validate real PNG geometry and populated rows, reject corrupt geometry or empty directions',async()=>{
 const sharp=require('sharp'),g={w:2,h:2,n:2,r:8,d:[3,3],ax:1,ay:1};
 const data=Buffer.alloc(4*16*4,255);
 const png=await sharp(data,{raw:{width:4,height:16,channels:4}}).png().toBuffer();
 assert.deepEqual(await validateSheet(png,g,'fixture'),{width:4,height:16,directions:8});
 await assert.rejects(validateSheet(png,{...g,w:3},'fixture'),/frame grid/);
 for(let i=0;i<4*2*4;i++)data[i]=0;
 const empty=await sharp(data,{raw:{width:4,height:16,channels:4}}).png().toBuffer();
 await assert.rejects(validateSheet(empty,g,'fixture'),/empty direction/);
});
