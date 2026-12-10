'use strict';
// Disposable GitHub Windows runner only. No updater overrides, no test feed,
// no synthetic old executable, no --smoke-test (it disables native updater).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const { _electron:electron }=require('playwright');
const {verifyEnvelope}=require('../desktop/update-core.cjs');
const cfg=require('../config/update-channel.json');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 assert.equal(process.platform,'win32');
 const root=process.env.PKMSVV_HISTORICAL_ROOT;
 assert.ok(root&&path.isAbsolute(root));
 const data=path.join(root,'GameData'),pointer=path.join(data,'current.txt'),readPointer=()=>fs.readFileSync(pointer,'utf8').trim();
 const old=readPointer(),exe=path.join(data,old,'PKMSVV.exe');
 assert.equal(old,'app-3000017');assert.ok(fs.existsSync(exe));assert.equal(JSON.parse(fs.readFileSync(path.join(data,old,'PKMSVV-FAST-APP.json'),'utf8')).commit,'c46d53f21566e23c1d24f5c37170d7daa0b0c023');
 const response=await fetch(cfg.feedUrl+'?diagnostic='+Date.now(),{signal:AbortSignal.timeout(30000)});
 assert.ok(response.ok);const manifest=verifyEnvelope(await response.json(),cfg);
 assert.ok(manifest.build>=3000034);
 const result={historicalBuild:3000017,initialLiveBuild:manifest.build,actualHistoricalExecutable:true,autoObservations:[]};
 const out='dist/windows-live-update-diagnostic.json';
 const saveReport=()=>{fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(result,null,2));};
 let app;
 try{
  app=await electron.launch({executablePath:exe,args:[],cwd:path.dirname(exe),timeout:60000});
  const page=await app.firstWindow({timeout:60000});
  await page.waitForFunction(()=>!!window.PKMSVVUpdater&&!!window.G?.DB?.save&&!!G.Flow?.goMenu,null,{timeout:60000});
  await page.evaluate(async()=>{
   window.__pkmsvvPippiGuideQABypass=true;
   const s=G.DB.save;Object.assign(s,{partner:25,starter:25,pkmsvvStorySeen:true,pkmsvvNameChosen:true});
   s.owned=s.owned||{};s.owned[25]=s.owned[25]||{at:1};G.Flow.goMenu();await G.DB.commit(true);
  });
  const get=()=>page.evaluate(()=>window.PKMSVVUpdater.status());
  const diagnosis=await app.evaluate(({app})=>{
   const req=process.mainModule.require.bind(process.mainModule),fs=req('node:fs'),physical=req('original-fs'),path=req('node:path');
   const exe=process.execPath,dir=path.dirname(exe),root=path.dirname(dir),archive=path.join(dir,'resources','app.asar');
   const stat=(impl,file)=>{try{const s=impl.lstatSync(file);return {file:s.isFile(),directory:s.isDirectory(),link:s.isSymbolicLink()};}catch(e){return {error:String(e.message)};}};
   const read=file=>{try{return physical.readFileSync(file,'utf8').trim();}catch(e){return {error:String(e.message)};}};
   const fast=req(path.join(app.getAppPath(),'desktop','fast-update.cjs'));
   return {isPackaged:app.isPackaged,exe,basename:path.basename(exe),portable:!!process.env.PORTABLE_EXECUTABLE_FILE,appDir:path.basename(dir),rootMarker:read(path.join(root,'PKMSVV-FAST.txt')),pointer:read(path.join(root,'current.txt')),meta:read(path.join(dir,'PKMSVV-FAST-APP.json')),asarVirtual:stat(fs,archive),asarPhysical:stat(physical,archive),exePhysical:stat(physical,exe),detected:!!fast.resolveFastInstallation(exe,3000017)};
  });
  result.diagnosis=diagnosis;saveReport();console.log('ACTUAL_FAST_START_DETECTION='+JSON.stringify(diagnosis));
  let state=await get();assert.equal(state.build,3000017);assert.equal(state.auto,true);
  const start=Date.now();let prev='';
  while(Date.now()-start<240000){
   state=await get();if(state.phase!==prev){result.autoObservations.push({phase:state.phase,error:state.error||'',latestBuild:state.latestBuild||null});prev=state.phase;saveReport();}
   if(state.ready||state.phase==='error')break;
   if(state.phase==='idle'&&Date.now()-start>45000)break;
   await wait(1000);
  }
  result.automaticReady=state.ready===true;
  // Record automatic failure, then exercise manual recovery separately.
  if(!state.ready){
   result.automaticFinal={phase:state.phase,error:state.error||''};saveReport();
   state=await page.evaluate(()=>window.PKMSVVUpdater.check());
   if(state.phase==='available')state=await page.evaluate(()=>window.PKMSVVUpdater.download());
   result.manualRecovery={phase:state.phase,error:state.error||''};saveReport();
  }
  assert.equal(state.ready,true,'Actual old client failed to stage signed live PC update: '+JSON.stringify(state));
  const target=state.latestBuild;assert.ok(target>=manifest.build);
  result.stagedBuild=target;saveReport();
  await app.close();app=null;
  for(let n=0;n<150&&readPointer()===old;n++)await wait(1000);
  const current=readPointer(),meta=JSON.parse(fs.readFileSync(path.join(data,current,'PKMSVV-FAST-APP.json'),'utf8'));
  assert.notEqual(current,old,'Actual normal quit did not switch version pointer');
  assert.equal(meta.build,target);assert.ok(fs.existsSync(path.join(data,old,'PKMSVV.exe')));
  result.installedBuild=meta.build;result.previousRetained=true;saveReport();
  // Boot the newly installed real binary; inspect bridge-reported build.
  app=await electron.launch({executablePath:path.join(data,current,'PKMSVV.exe'),args:[],cwd:path.join(data,current),timeout:60000});
  const updated=await app.firstWindow({timeout:60000});
  await updated.waitForFunction(()=>!!window.PKMSVVUpdater&&!!window.G?.DB?.save,null,{timeout:60000});
  const after=await updated.evaluate(async()=>({build:(await window.PKMSVVUpdater.status()).build,partner:G.DB.save.partner}));
  assert.equal(after.build,target);assert.equal(after.partner,25);
  result.bootedBuild=after.build;result.savePreserved=true;saveReport();
  console.log('WINDOWS_REAL_HISTORICAL_UPDATE='+JSON.stringify(result));
  assert.equal(result.automaticReady,true,'Old automatic path failed; manual recovery succeeded (see report)');
 }catch(e){result.error=String(e?.message||e);saveReport();throw e;}
 finally{await app?.close().catch(()=>{});}
})().catch(e=>{console.error(e);process.exitCode=1;});
