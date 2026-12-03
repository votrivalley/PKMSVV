'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {inventory,report}=require('../scripts/release-30-reproduction-report.cjs');
function withSite(fn){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pkmsvv-release-rehearsal-'));
 try{fs.mkdirSync(path.join(dir,'art'));fs.writeFileSync(path.join(dir,'art/z.png'),'abc');fs.writeFileSync(path.join(dir,'index.html'),'test');
  const lock={qaOnly:true,approvedForDistribution:false,schema:1,sourceCommit:'a'.repeat(40),qaRun:1,flags:['TEST'],qaVersion:'1.5.93',proposedVersion:'3.0.0',site:{files:2,bytes:7,hashes:{'art/z.png':crypto.createHash('sha256').update('abc').digest('hex')}},artwork:[{scope:'art',after:1}]};fn(dir,lock);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
test('exact source and actual filesystem pass, no distribution or version mutation',()=>withSite((dir,lock)=>{
 const before=inventory(dir);const p=report(dir,lock.sourceCommit,lock);
 assert.equal(p.checks.treeSha256,before.treeSha256);assert.equal(p.checks.files,2);assert.equal(p.checks.bytes,7);assert.equal(p.distributionApproved,false);assert.equal(p.publicDeploy,false);assert.equal(p.qaVersion,'1.5.93');
 assert.deepEqual(inventory(dir),before);assert.throws(()=>report(dir,'b'.repeat(40),lock));
 assert.throws(()=>report(dir,lock.sourceCommit,{...lock,approvedForDistribution:true}));
}));
test('whole tree digest detects even equal-sized changes outside pinned paths',()=>withSite((dir,lock)=>{
 const first=report(dir,lock.sourceCommit,lock);
 fs.writeFileSync(path.join(dir,'index.html'),'next');
 const second=report(dir,lock.sourceCommit,lock);
 assert.notEqual(first.checks.treeSha256,second.checks.treeSha256);
 fs.writeFileSync(path.join(dir,'art/z.png'),'xyz');assert.throws(()=>report(dir,lock.sourceCommit,lock));
}));
