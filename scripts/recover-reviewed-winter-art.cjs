'use strict';
// Reuse only previously authorized, exact pinned winter PNGs. The workflow
// verifies the complete immutable Beta archive digest and native success.
// Never execute or copy code from a prior artifact.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {plan,verifyBytes}=require('./import-winter-costumes-qa.cjs');
const ROOT=path.resolve(__dirname,'..'),cache=path.join(ROOT,'vendor/winter-reviewed-cache');
// On Windows Git Bash's unzip command need not be available to native Node.
// Use the runner's Python standard library there. Read exact members into
// bounded buffers; never extract arbitrary archive paths.
function archiveNames(zip){
 if(process.platform!=='win32')return execFileSync('unzip',['-Z1',zip],{encoding:'utf8',maxBuffer:16*1024*1024}).split(/\r?\n/);
 const code='import sys,zipfile,json; z=zipfile.ZipFile(sys.argv[1]); print(json.dumps(z.namelist()))';
 return JSON.parse(execFileSync('python',['-I','-c',code,zip],{encoding:'utf8',maxBuffer:16*1024*1024}));
}
function archiveBytes(zip,entry){
 if(process.platform!=='win32')return execFileSync('unzip',['-p',zip,entry],{maxBuffer:8*1024*1024});
 const code='import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); i=z.getinfo(sys.argv[2]); assert i.file_size<=8*1024*1024; sys.stdout.buffer.write(z.read(i))';
 return execFileSync('python',['-I','-c',code,zip,entry],{maxBuffer:8*1024*1024});
}
function recover(zip){
 if(fs.existsSync(cache))throw Error('Winter recovery requires clean cache');
 const forms=plan(),tasks=forms.flatMap(f=>f.records.map(row=>({row,entry:'lan/game/assets/pokemon/'+f.spriteId+'/'+row.rel})));
 const names=archiveNames(zip);
 if(tasks.length!==69||new Set(tasks.map(x=>x.entry)).size!==69)throw Error('Unexpected winter pin inventory');
 const checked=[];
 try{
  for(const {row,entry} of tasks){
   if(names.filter(n=>n===entry).length!==1)throw Error('Missing or ambiguous reviewed entry '+entry);
   const b=archiveBytes(zip,entry);
   verifyBytes(row,b);
   const dest=path.join(cache,row.path.replace(/^\/assets\/pokemon\//,''));
   fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,b,{flag:'wx'});
   checked.push(row.path);
  }
  console.log('WINTER_REVIEWED_CACHE_PASS='+JSON.stringify({files:checked.length,source:'Build 47 exact verified Beta',originalPinnedHashes:true}));
 }catch(e){fs.rmSync(cache,{recursive:true,force:true});throw e;}
}
if(require.main===module){if(process.argv.length!==3)throw Error('Usage: recover-reviewed-winter-art.cjs verified.zip');recover(path.resolve(process.argv[2]));}
module.exports={recover};
