'use strict';
// Verify one exact frozen QA reconstruction. No publishing, signing, version
// mutation, asset archive or player data. Only structured numerical evidence.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const lock=require('../config/release-30-frozen.json'),{verify,inspect}=require('./verify-release-30-frozen.cjs');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function inventory(root){
 const rows=[];
 function walk(dir){
  for(const e of fs.readdirSync(dir,{withFileTypes:true})){
   const p=path.join(dir,e.name),rel=path.relative(root,p).split(path.sep).join('/');
   if(e.isDirectory())walk(p);
   else if(e.isFile()){const b=fs.readFileSync(p);rows.push({path:rel,bytes:b.length,sha256:sha(b)});}
   else throw Error('Non-regular file: '+rel);
  }
 }
 if(!fs.lstatSync(root).isDirectory()||fs.lstatSync(root).isSymbolicLink())throw Error('Real site directory required');
 walk(root);
 rows.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
 return {files:rows.length,bytes:rows.reduce((n,x)=>n+x.bytes,0),treeSha256:sha(JSON.stringify(rows))};
}
function report(site,sourceCommit,selected=lock){
 if(sourceCommit!==selected.sourceCommit||selected.qaOnly!==true||selected.approvedForDistribution!==false)throw Error('Only exact frozen QA source allowed');
 const actual=inspect(site,selected);verify(selected,actual);
 const full=inventory(site);
 if(full.files!==actual.files||full.bytes!==actual.bytes)throw Error('Site inventory changed during verification');
 return {schema:1,qaOnly:true,publicDeploy:false,sourceCommit,originalRun:selected.qaRun,run:Number(process.env.GITHUB_RUN_ID)||null,flags:selected.flags,checks:{pinnedFileHashes:Object.keys(selected.site.hashes).length,artworkGroups:selected.artwork.length,files:full.files,bytes:full.bytes,treeSha256:full.treeSha256},releaseVersionProposed:selected.proposedVersion,qaVersion:selected.qaVersion,distributionApproved:false};
}
if(require.main===module){
 try{
  if(process.argv.length!==4)throw Error('Usage: node scripts/release-30-reproduction-report.cjs <frozen-site> <exact-source-checkout>');
  const site=path.resolve(process.argv[2]),root=path.resolve(process.argv[3]);
  if(site!==path.join(root,'dist/lan'))throw Error('Expected the exact checkout dist/lan');
  const commit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  if(require(path.join(root,'package.json')).version!==lock.qaVersion)throw Error('QA source version already changed');
  if(!lock.flags.every(f=>process.env[f]==='1'))throw Error('Incomplete frozen build flags');
  const result=report(site,commit);
  const out=path.resolve(__dirname,'../dist/release-30-reproduction');fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(result,null,2)+'\n');
  console.log('FROZEN_NOEL_REPRODUCTION_PASS='+JSON.stringify(result));
 }catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={inventory,report};
