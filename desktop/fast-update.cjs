'use strict';
const fs=require('node:fs'),fsp=fs.promises,path=require('node:path');
const defaults=require('../config/update-channel.json');
// Electron's fs virtualizes app.asar as a directory. Inspect actual files
// on disk for the installation identity, without changing global ASAR behavior.
const disk=process.versions.electron?require('original-fs'):fs;
const ROOT_MARKER='PKMSVV-FAST-1',APP_MARKER='PKMSVV-FAST-APP.json',EXE='PKMSVV.exe';
const folderBuild=name=>{const match=/^app-([1-9][0-9]*)(?:-[a-f0-9]{32})?$/.exec(name);return match&&Number.isSafeInteger(Number(match[1]))?Number(match[1]):0;};
function regular(file,dir=false){const st=disk.lstatSync(file);return !st.isSymbolicLink()&&(dir?st.isDirectory():st.isFile());}
function resolveFastInstallation(exe,build=defaults.build){
 try{
  if(!path.isAbsolute(exe)||path.basename(exe)!==EXE||!regular(exe))return null;
  const appDir=path.dirname(exe),root=path.dirname(appDir),name=path.basename(appDir);
  if(folderBuild(name)!==build||root===path.parse(root).root||!regular(appDir,true)||!regular(root,true))return null;
  const marker=path.join(root,'PKMSVV-FAST.txt'),pointer=path.join(root,'current.txt'),metaFile=path.join(appDir,APP_MARKER);
  if(!regular(marker)||!regular(pointer)||!regular(metaFile)||fs.readFileSync(marker,'utf8').trim()!==ROOT_MARKER||fs.readFileSync(pointer,'utf8').trim()!==name)return null;
  const meta=JSON.parse(fs.readFileSync(metaFile,'utf8'));if(meta.build!==build||meta.format!==ROOT_MARKER||!/^[a-f0-9]{40}$/.test(meta.commit)||!regular(path.join(appDir,'resources','app.asar')))return null;
  return {root,appDir,name,exe,build,commit:meta.commit};
 }catch(_){return null;}
}
// Legacy clients can install the new launcher without replacing or moving
// their current game tree. Do not overwrite any existing user file/shortcut.
function installLegacyLauncher(installation){
 const current=resolveFastInstallation(installation.exe,installation.build);
 if(!current||current.root!==installation.root||current.name!==installation.name)return false;
 const root=current.root;
 for(const name of ['START-PKMSVV.cmd','start-fast.ps1']){const f=path.join(root,name);if(!fs.existsSync(f)||!regular(f))return false;}
 const source=path.join(current.appDir,'PKMSVV-Launcher.exe'),target=path.join(root,'Pokemon Chuyen Sinh.exe');
 if(!fs.existsSync(source)||!regular(source))return false;
 try{fs.copyFileSync(source,target,fs.constants.COPYFILE_EXCL);return true;}
 catch(e){if(e.code==='EEXIST')return false;throw e;}
}
async function makeFastPlan({installation,ready,directory,launch=false,pid=process.pid}){
 const current=resolveFastInstallation(installation.exe,installation.build);
 if(!current||current.root!==installation.root||current.name!==installation.name)throw Error('Fast Start installation changed; launch from Pokemon Chuyen Sinh.exe');
 if(ready.manifest.build<=current.build||!path.isAbsolute(ready.file)||path.extname(ready.file)!=='.zip'||!/^[a-f0-9]{64}$/.test(ready.sha256)||!/^[a-f0-9]{40}$/.test(ready.manifest.commit)||!Number.isSafeInteger(ready.bytes)||ready.bytes<1||ready.bytes>defaults.maxBytes)throw Error('Invalid verified Fast Start candidate');
 await fsp.access(current.root,fs.constants.W_OK);
 const script=path.join(directory,'apply-fast-update.ps1'),config=path.join(directory,'apply-fast-update.json');
 await fsp.writeFile(script,await fsp.readFile(path.join(__dirname,'fast-update.ps1')));
 await fsp.writeFile(config,JSON.stringify({root:current.root,oldName:current.name,oldBuild:current.build,oldCommit:current.commit,candidate:ready.file,sha256:ready.sha256,bytes:ready.bytes,build:ready.manifest.build,commit:ready.manifest.commit,pid,launch}));
 return {script,config};
}
module.exports={resolveFastInstallation,makeFastPlan,folderBuild,installLegacyLauncher};
