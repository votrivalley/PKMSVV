'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const {validate,load,fetchReviewedResponse}=require('../scripts/fetch-web-gmax-pinned-qa.cjs');
test('immutable successful QA #35 numeric manifest keeps exact candidate art and no release authority',()=>{
 const {report,forms}=load();
 assert.equal(report.version.data.v,'4355c81065');
 assert.equal(report.structure.uniqueFullMapping,false);
 assert.equal(forms.length,32);
 assert.equal(forms.filter(f=>f.complete).length,2);
 assert(forms.every(f=>f.trialReady&&f.spriteId===150000+f.dex));
 assert.equal(forms.reduce((n,f)=>n+f.variants.normal.length+f.variants.shiny.length,0),208);
 assert.equal(report.assetChecks.length,448);
});
test('a changed hash, byte count, geometry or source version cannot enter the frozen import',()=>{
 const packed=fs.readFileSync(path.join(__dirname,'../data/qa/web-gmax-pinned-4355c81065.json.gz.b64'),'utf8').trim();
 const bytes=zlib.gunzipSync(Buffer.from(packed,'base64'));
 assert.equal(validate(bytes).forms.length,32);
 const bad=Buffer.from(bytes);bad[bad.length-2]^=1;
 assert.throws(()=>validate(bad),/digest mismatch/);
 assert.throws(()=>validate(bytes.subarray(0,-1)),/digest mismatch/);
});

test('503 is retried at most three times; redirects and missing assets remain fatal',async()=>{
 const url=new URL('https://pokesurvivor.com/assets/pokemon/150094/s/Walk.png');
 async function exercise(codes){
  let requests=0;const waits=[],warnings=[];
  const result=await fetchReviewedResponse(url,{
   fetchImpl:async (u,options)=>{assert.equal(u.href,url.href);assert.equal(options.redirect,'manual');return new Response(null,{status:codes[requests++]});},
   sleep:async ms=>waits.push(ms),warn:s=>warnings.push(s)
  }).then(r=>({status:r.status}),e=>({error:e.message}));
  return {result,requests,waits,warnings};
 }
 const recovered=await exercise([503,503,200]);
 assert.equal(recovered.result.status,200);assert.equal(recovered.requests,3);assert.deepEqual(recovered.waits,[1500,3000]);assert.equal(recovered.warnings.length,2);
 const unavailable=await exercise([503,503,503]);
 assert.match(unavailable.result.error,/HTTP 503/);assert.equal(unavailable.requests,3);
 for(const status of [301,404,403]){
  const rejected=await exercise([status,200]);assert.match(rejected.result.error,new RegExp('HTTP '+status));assert.equal(rejected.requests,1);assert.deepEqual(rejected.waits,[]);
 }
});
