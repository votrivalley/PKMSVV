'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const lock=require('../config/release-30-frozen.json');
const {verify,inspect}=require('../scripts/verify-release-30-frozen.cjs');
const fixture=()=>({files:lock.site.files,bytes:lock.site.bytes,hashes:{...lock.site.hashes},artwork:lock.artwork.map(g=>({scope:g.scope,files:g.after}))});
test('accept the frozen QA inventory, not distribution authority',()=>{assert.equal(verify(lock,fixture()),true);assert.throws(()=>verify({...lock,approvedForDistribution:true},fixture()));});
test('reject missing files and differing byte totals',()=>{const a=fixture();a.files--;assert.throws(()=>verify(lock,a));const b=fixture();b.bytes++;assert.throws(()=>verify(lock,b));});
test('reject changed engine or other pinned file',()=>{for(const rel of Object.keys(lock.site.hashes)){const a=fixture();a.hashes[rel]='0'.repeat(64);assert.throws(()=>verify(lock,a));}});
test('reject missing or reduced artwork inventories',()=>{const a=fixture();a.artwork.pop();assert.throws(()=>verify(lock,a));const b=fixture();b.artwork[0].files--;assert.throws(()=>verify(lock,b));});

test('current Noel freeze retains #14 as explicit fallback and pins all 69 usable original sheets',()=>{
 const old=require('../config/release-30-fallback-no-costumes.json'),source=require('../data/qa/winter-costumes-pinned-685936d8b4.json');
 assert.equal(old.qaRun,47034946927);assert.equal(lock.qaRun,47051805429);
 assert.equal(lock.fallback.sourceCommit,old.sourceCommit);assert.ok(lock.flags.includes('PKMSVV_WINTER_COSTUME_QA'));
 assert.equal(Object.keys(lock.site.hashes).length,78);
 for(const f of source.forms)for(const row of f.assets){
  const rel='game/assets/pokemon/'+f.spriteId+'/'+(row.shiny?'s/':'')+row.action+'.png';
  if(!row.shiny&&f.normalFallback.includes(row.action))assert.equal(lock.site.hashes[rel],undefined);
  else assert.equal(lock.site.hashes[rel],row.sha256);
 }
 assert.equal(verify(old,{files:old.site.files,bytes:old.site.bytes,hashes:{...old.site.hashes},artwork:old.artwork.map(g=>({scope:g.scope,files:g.after}))}),true);
 assert.throws(()=>verify(old,fixture()));
});
test('real filesystem inspection detects modified bytes, extra files and symlinks',()=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pkmsvv-frozen-'));
 try{
  fs.mkdirSync(path.join(dir,'assets'));fs.writeFileSync(path.join(dir,'assets/a.png'),'abc');
  const f={schema:1,qaOnly:true,approvedForDistribution:false,site:{files:1,bytes:3,hashes:{'assets/a.png':crypto.createHash('sha256').update('abc').digest('hex')}},artwork:[{scope:'assets',after:1}]};
  assert.equal(verify(f,inspect(dir,f)),true);
  fs.writeFileSync(path.join(dir,'assets/a.png'),'xyz');assert.throws(()=>verify(f,inspect(dir,f)));
  fs.writeFileSync(path.join(dir,'assets/a.png'),'abc');fs.writeFileSync(path.join(dir,'extra'),'x');assert.throws(()=>verify(f,inspect(dir,f)));
  fs.rmSync(path.join(dir,'extra'));if(process.platform!=='win32'){fs.symlinkSync(path.join(dir,'assets/a.png'),path.join(dir,'link'));assert.throws(()=>inspect(dir,f));}
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
