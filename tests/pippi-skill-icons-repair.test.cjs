'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {repairRGBA}=require('../scripts/repair-pippi-skill-icons.cjs');
test('only enclosed pixel holes are repaired; open background, visible outlines and neighboring cells stay intact',()=>{
 const w=240,h=48,raw=new Uint8Array(w*h*4);
 const p=(x,y)=>(y*w+x)*4;
 for(let cell=0;cell<5;cell++)for(let y=10;y<=20;y++)for(let x=10;x<=20;x++){
  if(x>10&&x<20&&y>10&&y<20)continue;
  raw.set([180,74,117,255],p(x+cell*48,y));
 }
 // A deliberate gap makes the second ring open to the exterior.
 raw[p(48+15,10)+3]=0;
 const repaired=repairRGBA(raw);
 assert.equal(repaired.report[0].restored,81);assert.equal(repaired.report[1].restored,0);
 assert.equal(repaired.data[p(15,15)+3],255);assert.equal(repaired.data[p(48+15,15)+3],0);
 assert.equal(repaired.data[p(0,0)+3],0);
 for(let i=0;i<raw.length;i+=4)if(raw[i+3])assert.deepEqual([...repaired.data.slice(i,i+4)],[...raw.slice(i,i+4)]);
 assert.ok(repairRGBA(repaired.data).report.every(r=>r.restored===0),'repair is idempotent');
});
test('actual original Pippi atlas keeps every painted pixel and repairs enclosed alpha without changing its cell size',async()=>{
 const sharp=require('sharp');
 const {data,info}=await sharp(path.join(__dirname,'../assets/pippi-skill-icons.png')).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 assert.deepEqual([info.width,info.height,info.channels],[240,48,4]);
 const repaired=repairRGBA(data);
 let changed=0;
 for(let i=0;i<data.length;i+=4){
  if(data[i+3])assert.deepEqual([...repaired.data.slice(i,i+4)],[...data.slice(i,i+4)]);
  else if(repaired.data[i+3])changed++;
 }
 assert.equal(changed,repaired.report.reduce((n,r)=>n+r.restored,0));
 assert.ok(changed>0,'original atlas must contain actual recoverable enclosed holes');
 assert.ok(repairRGBA(repaired.data).report.every(r=>r.restored===0));
 for(const row of repaired.report)assert.ok(row.exterior>0,'each icon retains its transparent exterior');
 console.log('PIPPI_ORIGINAL_ALPHA_QA='+JSON.stringify(repaired.report));
});
