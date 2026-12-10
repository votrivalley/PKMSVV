'use strict';
// Windows disposable CI runner only. Exact old public archive verified by CI.
// Original embedded updater and signed candidate; no fake build marker,
// no replacement trust key, no synthetic ZIP, no --smoke-test.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {_electron:electron}=require('playwright');
const asar=require('@electron/asar');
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
  // Prevent the OLD live feed from racing this pre-publication fixture.
  // Switch back to auto=true before testing normal-quit installation.
  await p.evaluate(()=>window.PKMSVVUpdater.setAuto(false));
  const profile=await app.evaluate(({app})=>app.getPath('userData'));
  assert.equal(path.basename(profile),'PKMSVV-LAN-Beta');
  assert.equal(await p.evaluate(async()=>{
   window.__pkmsvvPippiGuideQABypass=true;
   const s=G.DB.save;Object.assign(s,{name:'Community update QA',partner:25,starter:25,pkmsvvStorySeen:true,pkmsvvNameChosen:true,coins:123456});
   s.owned=s.owned||{};s.owned[25]=s.owned[25]||{at:1};
   G.Flow.goMenu();return await G.DB.commit(true)!==false;
  }),true);
  await stop();assert.equal(readPointer(),old);
  report.oldExecutableBooted=true;report.seededRealSave=true;record();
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
  // Boot the unmodified old app. It restores pending.json through its own
  // manager; its real normal-quit IPC installs via its bundled PowerShell.
  p=await boot(oldExe);
  const staged=await status(p);assert.equal(staged.build,baseline.build);assert.equal(staged.ready,true,JSON.stringify(staged));assert.equal(staged.latestBuild,manifest.build);assert.equal(staged.auto,true);
  assert.equal(await p.evaluate(()=>G.DB.save.coins),123456);
  await stop();
  for(let i=0;i<180&&readPointer()===old;i++)await wait(1000);
  const current=readPointer();assert.notEqual(current,old,'Actual old client did not apply candidate on normal quit');
  const newDir=path.join(data,current),nextMeta=JSON.parse(fs.readFileSync(path.join(newDir,'PKMSVV-FAST-APP.json'),'utf8'));
  assert.equal(nextMeta.build,manifest.build);assert.equal(nextMeta.commit,manifest.commit);
  assert.ok(fs.existsSync(oldExe));report.actualOldNormalQuitInstalled=true;report.previousRetained=true;record();
  const resultFile=path.join(directory,'apply-fast-update.json.result');
  for(let i=0;i<40&&!fs.existsSync(resultFile);i++)await wait(250);
  const applied=JSON.parse(fs.readFileSync(resultFile,'utf8').replace(/^\uFEFF/,''));
  assert.equal(applied.ok,true);assert.equal(applied.build,manifest.build);assert.equal(applied.launched,false);
  const nextAsar=path.join(newDir,'resources','app.asar');
  assert.ok(asar.listPackage(nextAsar).some(f=>f.replace(/\\/g,'/').endsWith('/desktop/update-auto.cjs')),'Scheduler missing in real candidate ASAR');
  p=await boot(path.join(newDir,'PKMSVV.exe'));
  const next=await status(p);assert.equal(next.build,manifest.build);assert.equal(next.autoManaged,true);assert.equal(next.supported,true);
  const saved=await p.evaluate(()=>({partner:G.DB.save.partner,coins:G.DB.save.coins,name:G.DB.save.name}));
  assert.equal(saved.partner,25);assert.equal(saved.coins,123456);assert.equal(saved.name,'Community update QA');
  report.newExecutableBooted=true;report.newSchedulerPackaged=true;report.savePreserved=true;record();
  await p.evaluate(()=>window.PKMSVVUpdater.setAuto(false));await stop();
  console.log('COMMUNITY_BUILD17_WINDOWS_INSTALL_OVER_PASS='+JSON.stringify(report));
 }catch(e){report.error=String(e?.message||e);record();throw e;}
 finally{await app?.close().catch(()=>{});}
})().catch(e=>{console.error(e);process.exitCode=1;});
