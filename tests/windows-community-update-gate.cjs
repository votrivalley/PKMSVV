'use strict';
// Windows disposable CI runner only. Exact old public archive verified by CI.
// Original embedded updater and signed candidate; no fake build marker,
// no replacement trust key, no synthetic ZIP, no --smoke-test.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {_electron:electron}=require('playwright');
const asar=require('@electron/asar'),{execFileSync}=require('node:child_process'),{pipeline}=require('node:stream/promises'),{Readable}=require('node:stream');
const {safeFetch,shaFile}=require('../desktop/update-core.cjs');
const baseline=require('../config/windows-community-update-baseline.json'),cfg=require('../config/update-channel.json');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 assert.equal(process.platform,'win32');
 assert.equal(baseline.build,3000017);assert.equal(baseline.commit,'c46d53f21566e23c1d24f5c37170d7daa0b0c023');
 const root=process.env.PKMSVV_COMMUNITY_ROOT;assert.ok(root&&path.isAbsolute(root));
 const data=path.join(root,'GameData'),pointer=path.join(data,'current.txt'),readPointer=()=>fs.readFileSync(pointer,'utf8').trim(),old=readPointer();
 assert.equal(old,'app-'+baseline.build);
 const oldDir=path.join(data,old),oldExe=path.join(oldDir,'PKMSVV.exe'),meta=JSON.parse(fs.readFileSync(path.join(oldDir,'PKMSVV-FAST-APP.json'),'utf8'));
 assert.equal(meta.build,baseline.build);assert.equal(meta.commit,baseline.commit);
 const unpacked=path.join(process.env.RUNNER_TEMP,'pkmsvv-community-old-asar');
 assert.ok(!fs.existsSync(unpacked));asar.extractAll(path.join(oldDir,'resources','app.asar'),unpacked);
 const oldConfig=require(path.join(unpacked,'config','update-channel.json'));
 assert.equal(oldConfig.build,baseline.build);
 for(const k of ['publicKeySpki','feedUrl','product','channel','androidApplicationId','androidCertificateSha256'])assert.equal(oldConfig[k],cfg[k],'Permanent update identity changed: '+k);
 const oldCore=require(path.join(unpacked,'desktop','update-core.cjs'));
 const envelope=JSON.parse(fs.readFileSync('dist/update-publish-candidate/update.json','utf8'));
 const manifest=oldCore.verifyEnvelope(envelope,oldConfig);
 assert.equal(manifest.build,cfg.build);assert.equal(manifest.commit,process.env.GITHUB_SHA);assert.ok(manifest.platforms.windowsFast);
 const report={sourceBuild:baseline.build,sourceCommit:baseline.commit,sourceZipSha256:baseline.sha256,targetBuild:manifest.build,targetCommit:manifest.commit,targetZipSha256:manifest.platforms.windowsFast.sha256,actualOldAsar:true};
 const out='dist/windows-community-update-qa.json';
 function record(){fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2));}
 let app;
 const boot=async exe=>{
  app=await electron.launch({executablePath:exe,args:[],cwd:path.dirname(exe),timeout:60000});
  const p=await app.firstWindow({timeout:60000});
  await p.waitForFunction(()=>!!window.PKMSVVUpdater&&!!window.G?.DB?.save&&!!G.Flow?.goMenu,null,{timeout:60000});
  return p;
 };
 const stop=async()=>{await app.close();app=null;};
 const status=p=>p.evaluate(()=>window.PKMSVVUpdater.status());
 try{
  let p=await boot(oldExe);
  assert.equal((await status(p)).build,baseline.build);
  // Record the real shipped defect before testing the safe one-time bridge.
  const detected=await app.evaluate(({app})=>{const req=process.mainModule.require.bind(process.mainModule),fs=req('node:fs'),disk=req('original-fs'),path=req('node:path'),archive=path.join(path.dirname(process.execPath),'resources','app.asar');return {physicalFile:disk.lstatSync(archive).isFile(),virtualDirectory:fs.lstatSync(archive).isDirectory(),detected:!!req(path.join(app.getAppPath(),'desktop','fast-update.cjs')).resolveFastInstallation(process.execPath,3000017)};});
  assert.equal(detected.physicalFile,true);assert.equal(detected.virtualDirectory,true);assert.equal(detected.detected,false);
  report.legacyAsarDetectionDefect=detected;record();
  await assert.rejects(()=>p.evaluate(()=>window.PKMSVVUpdater.check()),/Launch from the supported Fast Start ZIP or Portable EXE/);
  // Prevent the old live feed from racing the pre-publication fixture.
  await p.evaluate(()=>window.PKMSVVUpdater.setAuto(false));
  const profile=await app.evaluate(({app})=>app.getPath('userData'));
  assert.equal(path.basename(profile),'PKMSVV-LAN-Beta');
  assert.equal(await p.evaluate(async()=>{
   window.__pkmsvvPippiGuideQABypass=true;
   const s=G.DB.save;Object.assign(s,{name:'Community update QA',partner:25,starter:25,pkmsvvStorySeen:true,pkmsvvNameChosen:true});
   s.owned=s.owned||{};s.owned[25]=s.owned[25]||{at:1};
   G.Flow.goMenu();
   // Settle real achievements on the shipped old client, before seeding
   // the exact test wallet. own1 pays 100 coins; a later menu render must
   // not create a false save-preservation failure.
   G.Progress.checkAch();
   if(!s.ach?.own1)throw Error('First companion achievement was not settled');
   s.coins=123456;return await G.DB.commit(true)!==false;
  }),true);
  const proof=await p.evaluate(()=>{
   const s=G.DB.save,k=JSON.parse(localStorage.getItem('ps.session'));
   const persisted=JSON.parse(localStorage.getItem('ps.save.'+k));
   return {partner:s.partner,coins:s.coins,name:s.name,owned:s.owned,achievement:s.ach?.own1,
    persistedCoins:persisted.coins,persistedAchievement:persisted.ach?.own1};
  });
  assert.equal(proof.coins,123456);assert.equal(proof.persistedCoins,123456);assert.ok(proof.achievement);
  assert.equal(proof.persistedAchievement,proof.achievement);
  await stop();assert.equal(readPointer(),old);
  // Reopen the unmodified shipped executable first. This verifies that
  // the old profile itself is stable before the signed recovery test.
  p=await boot(oldExe);
  const baselineSave=await p.evaluate(()=>{G.Progress.checkAch();const s=G.DB.save;return {partner:s.partner,coins:s.coins,name:s.name,owned:s.owned,achievement:s.ach?.own1};});
  assert.deepEqual(baselineSave,{partner:proof.partner,coins:proof.coins,name:proof.name,owned:proof.owned,achievement:proof.achievement});
  await stop();assert.equal(readPointer(),old);
  report.oldExecutableBooted=true;report.seededRealSave=true;report.oldRebootSaveStable=true;report.oldSaveProof={coins:proof.coins,achievementSettled:true};record();
  // The ONLY substitution is where the old manager obtains the not-yet-live
  // signed feed bytes. Signature, URL, SHA256 and actual asset download remain
  // the historical updater's production implementation and permanent key.
  const directory=path.join(profile,'updates-fast');
  const manager=oldCore.createManager({directory,config:oldConfig,platform:'windowsFast',fetchImpl:async(u,o)=>{
   if(String(u).split('?')[0]===oldConfig.feedUrl)return new Response(JSON.stringify(envelope));
   return fetch(u,o);
  }});
  const checked=await manager.check();assert.equal(checked.phase,'available',JSON.stringify(checked));
  assert.equal(checked.latestBuild,manifest.build);
  const ready=await manager.download();assert.equal(ready.ready,true,JSON.stringify(ready));
  assert.equal(ready.latestBuild,manifest.build);assert.equal(ready.downloaded,manifest.platforms.windowsFast.bytes);
  assert.equal((await manager.setAuto(true)).auto,true);
  report.oldSignatureAndDownloadPassed=true;record();
  // A published client with the ASAR detection bug cannot invoke its own
  // installer, even with a valid candidate. Verify the exact manual bootstrap
  // that is actually available to players: fresh signed ZIP, separate folder,
  // same AppData, no deletion of the original install or save.
  const fresh=manifest.platforms.windowsFastInstall;
  assert.ok(fresh&&fresh.format==='fast-start-install-v1');
  const freshZip=path.join(process.env.RUNNER_TEMP,'community-repair-'+manifest.build+'.zip');
  const response=await safeFetch(fresh.url,{signal:AbortSignal.timeout(600000)});
  await pipeline(Readable.fromWeb(response.body),fs.createWriteStream(freshZip,{flags:'wx'}));
  assert.equal(fs.statSync(freshZip).size,fresh.bytes);assert.equal(await shaFile(freshZip),fresh.sha256);
  const freshRoot=path.join(process.env.RUNNER_TEMP,'PKMSVV community repaired '+manifest.build);
  execFileSync('pwsh.exe',['-NoProfile','-NonInteractive','-Command',"$ErrorActionPreference='Stop'; Expand-Archive -LiteralPath $env:COMMUNITY_ZIP -DestinationPath $env:COMMUNITY_DEST"],{env:{...process.env,COMMUNITY_ZIP:freshZip,COMMUNITY_DEST:freshRoot},stdio:'inherit',timeout:300000});
  assert.ok(fs.existsSync(path.join(freshRoot,'Pokemon Chuyen Sinh.exe')));
  const nextData=path.join(freshRoot,'GameData'),current=fs.readFileSync(path.join(nextData,'current.txt'),'utf8').trim(),newDir=path.join(nextData,current);
  const nextMeta=JSON.parse(fs.readFileSync(path.join(newDir,'PKMSVV-FAST-APP.json'),'utf8'));
  assert.equal(nextMeta.build,manifest.build);assert.equal(nextMeta.commit,manifest.commit);
  assert.equal(readPointer(),old);assert.ok(fs.existsSync(oldExe));
  report.manualBootstrapRequired=true;report.originalInstallRetained=true;report.freshZipVerified=true;record();
  const nextAsar=path.join(newDir,'resources','app.asar');
  assert.ok(asar.listPackage(nextAsar).some(f=>f.replace(/\\/g,'/').endsWith('/desktop/update-auto.cjs')),'Scheduler missing in real candidate ASAR');
  assert.ok(asar.listPackage(nextAsar).some(f=>f.replace(/\\/g,'/').endsWith('/desktop/installer-launch.cjs')),'Installer launcher missing in real candidate ASAR');
  p=await boot(path.join(newDir,'PKMSVV.exe'));
  const next=await status(p);assert.equal(next.build,manifest.build);assert.equal(next.autoManaged,true);assert.equal(next.supported,true);
  const saved=await p.evaluate(()=>{G.Progress.checkAch();const s=G.DB.save;return {partner:s.partner,coins:s.coins,name:s.name,owned:s.owned,achievement:s.ach?.own1};});
  assert.deepEqual(saved,baselineSave,'Repaired native client must retain the old stable save and first-companion receipt');
  const detectedNew=await app.evaluate(({app})=>{const req=process.mainModule.require.bind(process.mainModule),path=req('node:path');return !!req(path.join(app.getAppPath(),'desktop','fast-update.cjs')).resolveFastInstallation(process.execPath);});
  assert.equal(detectedNew,true,'Actual packaged Electron must recognize the real Fast Start install');
  report.newExecutableBooted=true;report.newSchedulerPackaged=true;report.newNativeDetectionPassed=true;report.savePreserved=true;record();
  await p.evaluate(()=>window.PKMSVVUpdater.setAuto(false));await stop();
  console.log('COMMUNITY_BUILD17_WINDOWS_BOOTSTRAP_AND_NATIVE_UPDATER_PASS='+JSON.stringify(report));
 }catch(e){report.error=String(e?.message||e);record();throw e;}
 finally{await app?.close().catch(()=>{});}
})().catch(e=>{console.error(e);process.exitCode=1;});
