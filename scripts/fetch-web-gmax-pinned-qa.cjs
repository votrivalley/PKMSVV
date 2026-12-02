'use strict';
// Immutable numeric evidence of successful original Web G-Max QA #35.
// Never fetch/execute the live app bundle here or approve changed art.
// A separate read-only audit may review upstream changes at any time.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const {plan}=require('./import-web-gmax-qa.cjs');
const ROOT=path.resolve(__dirname,'..'),ORIGIN='https://pokesurvivor.com';
const MANIFEST=path.join(ROOT,'data/qa/web-gmax-pinned-4355c81065.json.gz.b64');
const HASH='ee9cd9f0f0dcce8a96b4e670d05a48a04f41fe2d400701001d76a32da68f84fa';
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const ok=(v,m)=>{if(!v)throw Error('Frozen G-Max QA: '+m);};
function validate(bytes){
 ok(bytes.length===116082&&digest(bytes)===HASH,'numeric report digest mismatch');
 const report=JSON.parse(bytes),forms=plan(report);
 ok(forms.length===32&&forms.every(f=>f.trialReady)&&report.assetChecks.length===448&&
   forms.reduce((n,f)=>n+f.variants.normal.length+f.variants.shiny.length,0)===208&&
   forms.filter(f=>f.complete).length===2,'reviewed source inventory changed');
 return {report,forms};
}
function freeze(raw){
 const r=JSON.parse(raw),out={origin:r.origin,version:r.version,bundle:{sha256:r.bundle.sha256,url:r.bundle.url,bytes:r.bundle.bytes},
  structure:{uniqueFullMapping:r.structure.uniqueFullMapping,candidateMapping:r.structure.candidateMapping,publicPathEvidence:r.structure.publicPathEvidence},
  assetChecks:r.assetChecks};
 const bytes=Buffer.from(JSON.stringify(out)+'\n');validate(bytes);
 const packed=zlib.gzipSync(bytes).toString('base64');
 fs.mkdirSync(path.dirname(MANIFEST),{recursive:true});fs.writeFileSync(MANIFEST,packed+'\n',{flag:'wx'});
 // One-time bootstrap, numeric report only; no artwork in logs.
 for(let i=0;i<packed.length;i+=2000)console.log('FROZEN_GMAX_REPORT_CHUNK='+String(i/2000).padStart(3,'0')+':'+packed.slice(i,i+2000));
 console.log('FROZEN_GMAX_REPORT_LENGTH='+packed.length+' SHA256='+HASH);
}
function load(){
 const packed=fs.readFileSync(MANIFEST,'utf8').trim();
 ok(packed.length<200000&&/^[A-Za-z0-9+/=]+$/.test(packed),'invalid manifest encoding');
 return validate(zlib.gunzipSync(Buffer.from(packed,'base64'),{maxOutputLength:116082}));
}
async function main(){
 ok(process.env.PKMSVV_WEB_GMAX_QA==='1'&&process.env.PKMSVV_BIG_UPDATE_QA==='1'&&process.env.PKMSVV_BETA_176_SKILLS_QA==='1','explicit isolated QA required');
 if(process.argv[2]==='--freeze'){ok(process.argv.length===4,'expected source report path');freeze(fs.readFileSync(process.argv[3]));return;}
 const {report,forms}=load(),cache=path.join(ROOT,'vendor/gmax-web-qa-cache');
 ok(!fs.existsSync(cache),'use clean ephemeral cache');
 fs.mkdirSync(cache,{recursive:true});
 try{
  const tasks=forms.flatMap(f=>[...f.variants.normal,...f.variants.shiny].map(r=>({id:f.spriteId,...r})));
  async function fetchOne(t){
   const url=new URL('/assets/pokemon/'+t.id+'/'+t.rel,ORIGIN);
   ok(url.origin===ORIGIN,'off-origin URL');
   const res=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000)});
   ok(res.ok,'asset unavailable '+url.pathname+' HTTP '+res.status);
   const chunks=[];let n=0;
   for await(const c of res.body){n+=c.length;ok(n<=t.bytes,'asset bytes changed '+url.pathname);chunks.push(Buffer.from(c));}
   const b=Buffer.concat(chunks);
   ok(b.length===t.bytes&&digest(b)===t.sha256,'asset digest changed '+url.pathname);
   const dest=path.join(cache,String(t.id),t.rel);fs.mkdirSync(path.dirname(dest),{recursive:true});
   fs.writeFileSync(dest,b,{flag:'wx'});
  }
  for(let i=0;i<tasks.length;i+=4){
   const batch=await Promise.allSettled(tasks.slice(i,i+4).map(fetchOne));
   const fail=batch.find(x=>x.status==='rejected');if(fail)throw fail.reason;
  }
  const out=path.join(ROOT,'dist/pokesurvivor-web-gmax-audit');fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
  console.log('FROZEN_GMAX_ASSETS_PASS='+JSON.stringify({version:report.version.data.v,sha256:report.bundle.sha256,files:tasks.length,reportSHA256:HASH,qaOnly:true}));
 }catch(e){fs.rmSync(cache,{recursive:true,force:true});throw e;}
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={validate,load};
