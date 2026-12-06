'use strict';
// Native Windows QA: real signed ZIP selection, extraction, atomic pointer,
// launcher restart, malicious ZIP rejection and boot/Host/Join of the real package.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),{Readable}=require('node:stream'),{execFileSync}=require('node:child_process');
const {createManager,shaFile}=require('../desktop/update-core.cjs'),{resolveFastInstallation,makeFastPlan,installLegacyLauncher}=require('../desktop/fast-update.cjs');
const cfg=require('../config/update-channel.json'),android=require('../config/android-release-build.json');
const ps=(args,env={})=>execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass',...args],{env:{...process.env,...env},windowsHide:true,stdio:'pipe',timeout:360000});
const makeArchive=(root,zip)=>ps(['-Command','Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::CreateFromDirectory($env:FAST_ROOT,$env:FAST_ZIP,[IO.Compression.CompressionLevel]::Optimal,$false)'],{FAST_ROOT:root,FAST_ZIP:zip});
const parse=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const marker=(dir,build,commit)=>fs.writeFileSync(path.join(dir,'PKMSVV-FAST-APP.json'),JSON.stringify({format:'PKMSVV-FAST-1',build,commit}));
const pointer=(root,name)=>fs.writeFileSync(path.join(root,'current.txt'),name+'\n');
function createTinyApp(dir,build,commit,realExe=false){
 fs.mkdirSync(path.join(dir,'resources','lan-site','game','js'),{recursive:true});
 if(realExe)fs.copyFileSync(path.join(process.env.SystemRoot,'System32','whoami.exe'),path.join(dir,'PKMSVV.exe'));else fs.writeFileSync(path.join(dir,'PKMSVV.exe'),'old exe');
 fs.writeFileSync(path.join(dir,'resources','app.asar'),'test asar');
 fs.writeFileSync(path.join(dir,'resources','lan-site','game','index.html'),'test page');
 fs.writeFileSync(path.join(dir,'resources','lan-site','game','js','app.min.js'),'test game');
 marker(dir,build,commit);
}
function makeRoot(root,build,commit){fs.mkdirSync(root,{recursive:true});fs.writeFileSync(path.join(root,'PKMSVV-FAST.txt'),'PKMSVV-FAST-1\n');pointer(root,'app-'+build);createTinyApp(path.join(root,'app-'+build),build,commit);}
async function plan(root,dir,zip,build,commit,launch=false,shaOverride){
 const oldName=fs.readFileSync(path.join(root,'current.txt'),'utf8').trim(),oldBuild=Number(oldName.split('-')[1]);
 const installation=resolveFastInstallation(path.join(root,oldName,'PKMSVV.exe'),oldBuild);assert.ok(installation);
 return makeFastPlan({installation,directory:dir,ready:{file:zip,manifest:{build,commit},sha256:shaOverride||await shaFile(zip),bytes:fs.statSync(zip).size},launch,pid:2147483000});
}
const apply=p=>ps(['-File',p.script,'-Config',p.config]);
const launchName='Pokemon Chuyen Sinh.exe';
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const inventory=(d,base=d)=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?inventory(path.join(d,e.name),base):[path.relative(base,path.join(d,e.name))]).sort();
test('Fast Start rejects tampering, traversal and keeps current version; explicit restart selects the new folder',async t=>{
 assert.equal(process.platform,'win32');
 const dir=await fs.promises.mkdtemp(path.join(os.tmpdir(),'pkm-fast-'));
 // The asynchronous launcher has just started the disposable whoami EXE.
 // Windows may briefly retain an executable or its working directory. Keep
 // cleanup mandatory, with bounded retries on EBUSY/EPERM rather than hiding failures.
 t.after(()=>fs.promises.rm(dir,{recursive:true,force:true,maxRetries:12,retryDelay:200}));
 const root=path.join(dir,'game folder'),stage=path.join(dir,'archive'),old='a'.repeat(40),next='b'.repeat(40);
 makeRoot(root,1,old);createTinyApp(path.join(stage,'app-2'),2,next,true);
 const valid=path.join(dir,'good.zip');makeArchive(stage,valid);
 const original=fs.readFileSync(path.join(root,'current.txt'),'utf8');const bad=await plan(root,dir,valid,2,next,false,'0'.repeat(64));
 assert.throws(()=>apply(bad));assert.equal(fs.readFileSync(path.join(root,'current.txt'),'utf8'),original);
 const malicious=path.join(dir,'malicious.zip');
 ps(['-Command','Add-Type -AssemblyName System.IO.Compression; Add-Type -AssemblyName System.IO.Compression.FileSystem; $f=[IO.File]::Open($env:FAST_ZIP,[IO.FileMode]::CreateNew); try {$z=[IO.Compression.ZipArchive]::new($f,[IO.Compression.ZipArchiveMode]::Create,$true); try {$e=$z.CreateEntry("app-2/../../outside.txt");$w=[IO.StreamWriter]::new($e.Open());try{$w.Write("escape")}finally{$w.Dispose()}}finally{$z.Dispose()}}finally{$f.Dispose()}'],{FAST_ZIP:malicious});
 const traversal=await plan(root,dir,malicious,2,next);assert.throws(()=>apply(traversal));assert.equal(fs.readFileSync(path.join(root,'current.txt'),'utf8'),original);assert.equal(fs.existsSync(path.join(dir,'outside.txt')),false);
 const linkZip=path.join(dir,'link.zip');
 ps(['-Command','Add-Type -AssemblyName System.IO.Compression; Add-Type -AssemblyName System.IO.Compression.FileSystem; $f=[IO.File]::Open($env:FAST_ZIP,[IO.FileMode]::CreateNew); try {$z=[IO.Compression.ZipArchive]::new($f,[IO.Compression.ZipArchiveMode]::Create,$true); try {$e=$z.CreateEntry("app-2/link");$e.ExternalAttributes=-1610612736}finally{$z.Dispose()}}finally{$f.Dispose()}'],{FAST_ZIP:linkZip});
 const linkPlan=await plan(root,dir,linkZip,2,next);assert.throws(()=>apply(linkPlan));assert.equal(fs.readFileSync(path.join(root,'current.txt'),'utf8'),original);
 const good=await plan(root,dir,valid,2,next,true);apply(good);const result=parse(good.config+'.result');
 assert.equal(result.ok,true);assert.equal(result.launched,true);assert.ok(result.pid>0);
 assert.equal(fs.readFileSync(path.join(root,'current.txt'),'utf8').trim(),result.folder);
 assert.equal(fs.readFileSync(path.join(root,'app-1','PKMSVV.exe'),'utf8'),'old exe');
 assert.equal(fs.existsSync(path.join(root,result.folder,'PKMSVV.exe')),true);
 assert.equal(fs.readFileSync(path.join(root,'previous.txt'),'utf8').trim(),'app-1');
 fs.copyFileSync('desktop/start-fast.ps1',path.join(root,'start-fast.ps1'));ps(['-File',path.join(root,'start-fast.ps1')]);
});

test('Fresh ZIP has only GUI launcher and GameData; legacy and fresh launchers follow the current version',async t=>{
 const reportFile=path.resolve('dist/release-30-package-qa/windows.json'),report=parse(reportFile);
 const root=path.resolve('dist/fast-start-package'),name='app-'+cfg.build;
 const temp=await fs.promises.mkdtemp(path.join(os.tmpdir(),'pkm-launcher-'));
 t.after(()=>fs.promises.rm(temp,{recursive:true,force:true,maxRetries:12,retryDelay:200}));
 const unpack=path.join(temp,'fresh game');
 const zip=path.resolve('dist/lan-windows',report.fastStartFresh.name);
 assert.equal(await shaFile(zip),report.fastStartFresh.sha256);
 ps(['-Command','Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::ExtractToDirectory($env:FAST_ZIP,$env:FAST_ROOT)'],{FAST_ZIP:zip,FAST_ROOT:unpack});
 assert.deepEqual(fs.readdirSync(unpack).sort(),['GameData',launchName].sort(),'Fresh ZIP must NOT expose CMD, BAT, PowerShell or loose version files');
 const launcher=path.join(unpack,launchName),app=path.join(unpack,'GameData',name),internal=path.join(root,name);
 assert.equal(hash(launcher),report.fastLauncher.sha256);
 assert.equal(hash(path.join(app,'PKMSVV-Launcher.exe')),hash(launcher));
 const pe=fs.readFileSync(launcher);assert.equal(pe.readUInt16LE(pe.readUInt32LE(0x3c)+24+68),2);
 assert.ok(pe.length<1024*1024);
 ps(['-Command','Add-Type -AssemblyName System.Drawing; $icon=[Drawing.Icon]::ExtractAssociatedIcon($env:FAST_LAUNCHER); if(!$icon){throw "No launcher icon"}; $icon.Dispose()'],{FAST_LAUNCHER:launcher});
 const freshFiles=inventory(app);assert.deepEqual(freshFiles,inventory(internal));
 for(const f of freshFiles)assert.equal(hash(path.join(app,f)),hash(path.join(internal,f)),'Fresh and update app differ: '+f);
 assert.ok(resolveFastInstallation(path.join(app,'PKMSVV.exe'),cfg.build));
 // Real compiled GUI probe, no Electron changes or stub launcher.
 const compiler=['Framework64','Framework'].map(x=>path.join(process.env.SystemRoot,'Microsoft.NET',x,'v4.0.30319','csc.exe')).find(x=>fs.existsSync(x));assert.ok(compiler);
 const probeSource=path.join(temp,'Probe.cs'),probe=path.join(temp,'Probe.exe');
 fs.writeFileSync(probeSource,'using System.IO; class Probe { static void Main(){File.WriteAllText("probe.txt",Directory.GetCurrentDirectory());} }');
 execFileSync(compiler,['/nologo','/target:winexe','/out:'+probe,probeSource],{stdio:'pipe',windowsHide:true});
 const wait=async file=>{for(let i=0;i<60;i++){if(fs.existsSync(file))return fs.readFileSync(file,'utf8');await new Promise(r=>setTimeout(r,100));}throw Error('Launcher did not start expected version: '+file);};
 for(const legacy of [false,true]){
  const home=path.join(temp,legacy?'Legacy install':'Fresh install'),data=legacy?home:path.join(home,'GameData');
  makeRoot(data,1,'a'.repeat(40));createTinyApp(path.join(data,'app-2'),2,'b'.repeat(40));
  for(const ver of [1,2])fs.copyFileSync(probe,path.join(data,'app-'+ver,'PKMSVV.exe'));
  if(legacy){
   for(const f of ['START-PKMSVV.cmd','start-fast.ps1'])fs.copyFileSync(path.join('desktop',f),path.join(home,f));
   fs.copyFileSync(launcher,path.join(data,'app-1','PKMSVV-Launcher.exe'));
   const i=resolveFastInstallation(path.join(data,'app-1','PKMSVV.exe'),1);
   assert.equal(installLegacyLauncher(i),true);assert.equal(installLegacyLauncher(i),false);
  }else fs.copyFileSync(launcher,path.join(home,launchName));
  const exe=path.join(home,launchName);
  execFileSync(exe,[],{windowsHide:true,timeout:10000,stdio:'pipe'});
  assert.equal(path.resolve(await wait(path.join(data,'app-1','probe.txt'))),path.join(data,'app-1'));
  pointer(data,'app-2');
  execFileSync(exe,[],{windowsHide:true,timeout:10000,stdio:'pipe'});
  assert.equal(path.resolve(await wait(path.join(data,'app-2','probe.txt'))),path.join(data,'app-2'));
 }
 report.fastLauncherQA={freshArchive:true,legacyMigration:true,currentPointerLaunch:true,sameAppBytes:true,realGuiProbe:true};
 fs.writeFileSync(reportFile,JSON.stringify(report,null,2)+'\n');
 console.log('FAST_GUI_LAUNCHER_QA='+JSON.stringify(report.fastLauncherQA));
});

test('Install actual release ZIP through signed manager from disposable lower-marker fixture; boot updated real Electron and join LAN',async t=>{
 assert.equal(process.platform,'win32');
 const root=path.resolve('dist/fast-start-package'),reportFile=path.resolve('dist/release-30-package-qa/windows.json'),report=parse(reportFile);
 const build=cfg.build,prev=android.previousVersionCode,commit=report.commit,oldCommit='a'.repeat(40);
 assert.equal(report.fastStart.build,build);assert.equal(report.fastStart.commit,commit);
 const zip=path.resolve('dist/lan-windows',report.fastStart.name);
 assert.equal(await shaFile(zip),report.fastStart.sha256);
 // This fixture reuses the candidate's unpacked files with a lower marker.
 // It is NOT a historical player binary. The updater module uses the lower build.
 const oldName='app-'+prev,oldDir=path.join(root,oldName),currentDir=path.join(root,'app-'+build);
 fs.renameSync(currentDir,oldDir);marker(oldDir,prev,oldCommit);pointer(root,oldName);
 const oldExe=path.join(oldDir,'PKMSVV.exe'),installation=resolveFastInstallation(oldExe,prev);assert.ok(installation);
 const dir=await fs.promises.mkdtemp(path.join(os.tmpdir(),'pkm-fast-native-'));t.after(()=>fs.promises.rm(dir,{recursive:true,force:true}));
 const save=path.join(dir,'save-sentinel.json');fs.writeFileSync(save,'{"partner":25,"tickets":9}');const before=fs.readFileSync(save,'utf8');
 const keys=crypto.generateKeyPairSync('ec',{namedCurve:'prime256v1'}),config={...cfg,build:prev,publicKeySpki:keys.publicKey.export({type:'spki',format:'der'}).toString('base64')};
 const url='https://github.com/votrivalley/PKMSVV/releases/download/pkmsvv-beta-'+build+'-'+commit.slice(0,12)+'/';
 const dummy={bytes:1,sha256:'0'.repeat(64)};
 const payload={schema:1,product:config.product,channel:config.channel,build,commit,version:require('../package.json').version,platforms:{windows:{...dummy,url:url+'old.exe'},android:{...dummy,url:url+'game.apk',applicationId:config.androidApplicationId,certificateSha256:config.androidCertificateSha256,versionCode:build},windowsFast:{format:'fast-start-v1',bytes:report.fastStart.bytes,sha256:report.fastStart.sha256,url:url+report.fastStart.name}}};
 const b=Buffer.from(JSON.stringify(payload)),envelope={payload:b.toString('base64'),signature:crypto.sign('sha256',b,keys.privateKey).toString('base64')};
 let result=null;
 const manager=createManager({directory:dir,config,platform:'windowsFast',fetchImpl:async u=>{
  if(String(u).split('?')[0]===config.feedUrl)return new Response(JSON.stringify(envelope));
  assert.equal(String(u),payload.platforms.windowsFast.url);return new Response(Readable.toWeb(fs.createReadStream(zip)));
 },prepareInstall:async ready=>{
  const p=await makeFastPlan({installation,ready,directory:dir,pid:2147483000,launch:false});apply(p);result=parse(p.config+'.result');
 }});
 assert.equal((await manager.check()).phase,'available');assert.equal((await manager.download()).phase,'ready');await manager.install();
 assert.equal(result.ok,true);assert.equal(result.launched,false);assert.equal(result.build,build);assert.equal(result.commit,commit);assert.ok(result.files>1000);
 const newName=fs.readFileSync(path.join(root,'current.txt'),'utf8').trim();assert.equal(newName,result.folder);
 const newDir=path.join(root,newName),newExe=path.join(newDir,'PKMSVV.exe');
 const installed=resolveFastInstallation(newExe,build);assert.ok(installed);assert.equal(resolveFastInstallation(oldExe,prev),null);
 assert.equal(installLegacyLauncher(installed),true,'Signed updated app creates legacy installation root EXE');
 assert.equal(hash(path.join(root,launchName)),report.fastLauncher.sha256);
 const inventory=(d,base=d)=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?inventory(path.join(d,e.name),base):[path.relative(base,path.join(d,e.name))]).sort();
 const oldFiles=inventory(oldDir),newFiles=inventory(newDir);assert.deepEqual(newFiles,oldFiles);assert.equal(newFiles.length,result.files);
 const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
 for(const rel of newFiles)if(rel!=='PKMSVV-FAST-APP.json')assert.equal(hash(path.join(newDir,rel)),hash(path.join(oldDir,rel)),'Installed bytes differ: '+rel);
 assert.equal(fs.readFileSync(save,'utf8'),before);
 execFileSync(process.execPath,['tests/lan-electron-smoke.cjs'],{env:{...process.env,PKMSVV_PC_EXE:newExe,PKMSVV_TEST_RAID_AUTO:'1'},stdio:'inherit',timeout:180000});
 report.fastStartInstall={build,commit,sha256:report.fastStart.sha256,files:result.files,signedFixture:true,normalQuitNoRestart:true,explicitRestartFixture:true,installedElectronSmoke:true,previousVersionRetained:true,fixture:'lower marker and updater config; candidate bytes, not historical binary'};
 fs.writeFileSync(reportFile,JSON.stringify(report,null,2)+'\n');
 console.log('FAST_START_NATIVE_QA='+JSON.stringify(report.fastStartInstall));
});
