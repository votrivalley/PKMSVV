'use strict';
// Exact fresh installations, real Electron and save. Not a signed-download gate.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{_electron:electron}=require('playwright');
(async()=>{
 assert.equal(process.env.CI,'true');assert.equal(process.platform,'win32');
 const report={sourceBuild:3000055,targetBuild:3000056,sourceCommit:'1c3e7cd510ba7e950891253fb2a74feac1ef0d3b',targetCommit:'8e1b15abecec1b96327f21cf2472def3c4a9cf10',actualPackagedElectron:true,autoUpdateGate:false};
 const write=()=>{fs.mkdirSync('dist/build56-install-preflight',{recursive:true});fs.writeFileSync('dist/build56-install-preflight/windows.json',JSON.stringify(report,null,2));};
 function install(root,build,commit){
  const data=path.join(root,'GameData'),pointer=fs.readFileSync(path.join(data,'current.txt'),'utf8').trim();assert.equal(pointer,'app-'+build);
  const dir=path.join(data,pointer),meta=JSON.parse(fs.readFileSync(path.join(dir,'PKMSVV-FAST-APP.json'),'utf8'));assert.equal(meta.build,build);assert.equal(meta.commit,commit);assert.ok(fs.existsSync(path.join(root,'Pokemon Chuyen Sinh.exe')));return path.join(dir,'PKMSVV.exe');
 }
 const old=install(process.env.PKMSVV_PREFLIGHT_OLD55_ROOT,report.sourceBuild,report.sourceCommit),next=install(process.env.PKMSVV_PREFLIGHT_NEXT56_ROOT,report.targetBuild,report.targetCommit);
 let app;
 const boot=async exe=>{app=await electron.launch({executablePath:exe,args:[],cwd:path.dirname(exe),timeout:60000});const p=await app.firstWindow({timeout:60000});await p.waitForFunction(()=>window.PKMSVVUpdater&&window.G?.DB?.save&&G.Flow?.goMenu,null,{timeout:60000});await p.evaluate(()=>window.PKMSVVUpdater.setAuto(false));return p;};
 const stop=async()=>{await app.close();app=null;};
 const read=async p=>p.evaluate(()=>{const s=G.DB.save;return {partner:s.partner,coins:s.coins,name:s.name,owned:s.owned,achievement:s.ach?.own1};});
 try{
  let p=await boot(old);assert.equal((await p.evaluate(()=>window.PKMSVVUpdater.status())).build,report.sourceBuild);
  const profile=await app.evaluate(({app})=>app.getPath('userData'));assert.equal(path.basename(profile),'PKMSVV-LAN-Beta');
  const name='QA56-'+require('node:crypto').randomBytes(4).toString('hex');
  await p.evaluate(name=>{window.__pkmsvvPippiGuideQABypass=true;const s=G.DB.save;Object.assign(s,{name,partner:25,starter:25,pkmsvvStorySeen:true,pkmsvvNameChosen:true});s.owned=s.owned||{};s.owned[25]=s.owned[25]||{at:1};G.Flow.goMenu();},name);
  await p.waitForFunction(()=>G.Game?.state==='ui'&&G.DB?.mode==='local'&&!G.DB.guest,null,{timeout:45000});
  assert.equal(await p.evaluate(async()=>{G.Progress.checkAch();G.DB.save.coins=123456;return await G.DB.commit(true)!==false;}),true);
  const before=await read(p);assert.equal(before.name,name);assert.equal(before.coins,123456);assert.equal(before.partner,25);assert.ok(before.achievement);
  await stop();p=await boot(old);assert.deepEqual(await read(p),before);await stop();report.oldSaveStable=true;
  p=await boot(next);const status=await p.evaluate(()=>window.PKMSVVUpdater.status());assert.equal(status.build,report.targetBuild);assert.equal(status.supported,true);
  assert.equal(await app.evaluate(({app})=>app.getPath('userData')),profile);assert.deepEqual(await read(p),before,'Exact Build55 save retained on Build56 launch');
  await stop();report.savePreserved=true;report.targetBooted=true;report.pass=true;write();console.log('BUILD56_WINDOWS_INSTALL_PREFLIGHT_PASS='+JSON.stringify(report));
 }catch(e){report.error=String(e?.message||e);write();throw e;}finally{await app?.close().catch(()=>{});}
})().catch(e=>{console.error(e);process.exitCode=1;});
