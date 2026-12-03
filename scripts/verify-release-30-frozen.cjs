'use strict';
// Read-only exact QA checkpoint guard. Not authorization to sign or deploy.
// Checks pinned gameplay and costume hashes, full site size/count and five art group
// counts. Re-run byte-level Beta art comparison and device tests separately.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const lock=require('../config/release-30-frozen.json');
function verify(lock,actual){
 const fail=(message)=>{throw Error(message);};
 if(lock.schema!==1||lock.qaOnly!==true||lock.approvedForDistribution!==false)fail('Unexpected frozen QA lock');
 if(actual.files!==lock.site.files||actual.bytes!==lock.site.bytes)fail('Frozen site inventory differs');
 if(!actual.hashes||Object.keys(actual.hashes).length!==Object.keys(lock.site.hashes).length)fail('Frozen hash inventory differs');
 for(const [rel,hash] of Object.entries(lock.site.hashes)){
  if(!/^[a-f0-9]{64}$/.test(hash)||actual.hashes[rel]!==hash)fail('Frozen file differs: '+rel);
 }
 if(!Array.isArray(actual.artwork)||actual.artwork.length!==lock.artwork.length)fail('Frozen artwork inventory differs');
 for(const group of lock.artwork){
  const rows=actual.artwork.filter(x=>x.scope===group.scope);
  if(rows.length!==1||rows[0].files!==group.after)fail('Frozen artwork count differs: '+group.scope);
 }
 return true;
}
function inspect(site,selected=lock){
 const root=path.resolve(site);
 if(!fs.lstatSync(root).isDirectory()||fs.lstatSync(root).isSymbolicLink())throw Error('Expected real site directory');
 function walk(dir){
  let files=0,bytes=0;
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
   const p=path.join(dir,entry.name);
   if(entry.isDirectory()){const sub=walk(p);files+=sub.files;bytes+=sub.bytes;}
   else if(entry.isFile()){files++;bytes+=fs.statSync(p).size;}
   else throw Error('Unexpected non-file: '+p);
  }
  return {files,bytes};
 }
 const actual=walk(root);
 actual.hashes=Object.fromEntries(Object.keys(selected.site.hashes).map(rel=>[rel,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,rel))).digest('hex')]));
 actual.artwork=selected.artwork.map(g=>({scope:g.scope,files:walk(path.join(root,g.scope)).files}));
 return actual;
}
if(require.main===module){
 try{
  const args=process.argv.slice(2);
  const mode=args[0]==='--rc1'?'rc1':args[0]==='--fallback'?'fallback':'prestamp';
  const selected=mode==='rc1'?require('../config/release-30-rc1.json'):mode==='fallback'?require('../config/release-30-fallback-no-costumes.json'):lock;
  if(args.length!==(mode==='prestamp'?1:2))throw Error('Usage: node scripts/verify-release-30-frozen.cjs [--rc1|--fallback] <unmodified QA site directory>');
  if(mode==='prestamp')console.log('Historical pre-stamp Noel checkpoint; use --rc1 for the 3.0.0 candidate.');
  verify(selected,inspect(args.at(-1),selected));
  console.log('Frozen QA run '+selected.qaRun+' site identity checks PASS; this is not permission to distribute.');
 }catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={verify,inspect};
