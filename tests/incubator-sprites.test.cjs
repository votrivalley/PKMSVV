'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),sharp=require('sharp'),crypto=require('node:crypto');
const {incubatorSprite}=require('../scripts/generate-incubator-sprites.cjs');
test('five editable original machine sprites share an anchor, have distinct art and match real chamber counts',async()=>{
 const hashes=new Set();
 for(const [level,chambers] of [[1,1],[2,1],[3,2],[4,2],[5,3]]){
  const bytes=fs.readFileSync(path.join(__dirname,'../src/v15/sprites/incubator-level-'+level+'.svg'));
  assert.equal(bytes.toString(),incubatorSprite(level),'committed art matches deterministic source');
  assert.match(bytes.toString(),new RegExp('data-chambers="'+chambers+'"'));
  assert.match(bytes.toString(),/data-style="research-lab-v2"/);
  assert.match(bytes.toString(),/#995c36/);assert.match(bytes.toString(),/#cf9955/);assert.match(bytes.toString(),/#466573/);
  if(level===4)assert.match(bytes.toString(),/data-variant="dual-cabinet"/);
  if(level===5)assert.match(bytes.toString(),/data-variant="triple-cabinet"/);
  hashes.add(crypto.createHash('sha256').update(bytes).digest('hex'));
  const {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  assert.deepEqual([info.width,info.height,info.channels],[128,88,4]);
  assert.equal(data[3],0);assert.equal(data[(128*88-1)*4+3],0);
  let ink=0,clear=0;for(let j=3;j<data.length;j+=4){if(data[j]===255)ink++;else if(data[j]===0)clear++;}
  assert.ok(ink>1200&&clear>1200,'both solid artwork and transparent outer pixels');
 }
 assert.equal(hashes.size,5);
});
test('build packages all machine art and the UI maps visuals to the validated save level',()=>{
 const prep=fs.readFileSync(path.join(__dirname,'../scripts/patch-v15-eggs.cjs'),'utf8');
 const src=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-big-update-qa.js'),'utf8');
 assert.match(prep,/incubator-level-/);assert.match(src,/hero\.append\(incubatorArt\(level\),copy\)/);
 assert.match(src,/art\.append\(arrow,incubatorArt\(next\.level,true\)\)/);
 assert.match(src,/n<slots\(i\)/);assert.match(src,/level=levelOf\(i\)/);
 assert.match(src,/storage\.dataset\.incubatorStorage=/);assert.match(src,/bar\.dataset\.recruitEggProgress=id/);
});

test('level four is a visibly distinct integrated cabinet, not a larger level three',async()=>{
 const a=await sharp(Buffer.from(incubatorSprite(3))).ensureAlpha().raw().toBuffer();
 const b=await sharp(Buffer.from(incubatorSprite(4))).ensureAlpha().raw().toBuffer();
 let silhouette=0,union=0,changed=0;
 for(let i=0;i<a.length;i+=4){if(a[i+3]||b[i+3]){union++;if((a[i+3]===0)!==(b[i+3]===0))silhouette++;if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])changed++;}}
 assert.ok(silhouette/union>.16,'cabinet must differ in silhouette');assert.ok(changed/union>.5,'more than half of painted area must differ');
});

test('level five evolves the integrated cabinet into three actual distinct glass bays',async()=>{
 const a=await sharp(Buffer.from(incubatorSprite(4))).ensureAlpha().raw().toBuffer();
 const b=await sharp(Buffer.from(incubatorSprite(5))).ensureAlpha().raw().toBuffer();
 const pixel=(data,x,y)=>[...data.subarray((y*128+x)*4,(y*128+x)*4+4)];
 for(const x of [26,64,102])assert.deepEqual(pixel(b,x,45),[43,66,79,255],'each bay has a glass interior');
 for(const x of [44,82])assert.notDeepEqual(pixel(b,x,45),[43,66,79,255],'distinct brass divider');
 let ink=0,changed=0,union=0;
 for(let i=0;i<a.length;i+=4){if(b[i+3])ink++;if(a[i+3]||b[i+3]){union++;if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])changed++;}}
 assert.ok(changed/union>.4,'third bay and upper control equipment are visually distinct');
 assert.ok(ink>6500&&ink<128*88-1200,'substantial cabinet with transparent surround');
});
