'use strict';
// Disposable emulator only, exact signed artifacts. Direct package install
// preflight is not the real signed updater download/permission/UI gate.
const assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process');
const {_android}=require('playwright'),cfg=require('../config/update-channel.json');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 assert.equal(process.env.CI,'true');assert.equal(cfg.build,3000056);
 const devices=cp.execFileSync('adb',['devices'],{encoding:'utf8'}).split('\n').filter(x=>/^emulator-\d+\s+device/.test(x));assert.equal(devices.length,1);
 const serial=devices[0].split(/\s/)[0],id=cfg.androidApplicationId;
 const adb=(...args)=>cp.execFileSync('adb',['-s',serial,...args],{encoding:'utf8',timeout:180000,maxBuffer:32*1024*1024});
 const fixture=process.env.PKMSVV_PREFLIGHT_FIXTURE54,old=process.env.PKMSVV_PREFLIGHT_OLD55,next=process.env.PKMSVV_PREFLIGHT_NEXT56;
 for(const f of [fixture,old,next])assert.ok(fs.statSync(f).isFile());
 const version=()=>Number(adb('shell','dumpsys','package',id).match(/\bversionCode=(\d+)\b/)?.[1]);
 const name='QA56-'+require('node:crypto').randomBytes(4).toString('hex'),sentinel='PKMSVV-UPDATE-SAVE-'+require('node:crypto').randomUUID();
 const report={fixtureBuild:3000054,baselineBuild:3000055,targetBuild:3000056,sourceCommit:'8e1b15abecec1b96327f21cf2472def3c4a9cf10',physicalDevice:false,autoUpdateGate:false,stages:[]};
 const write=()=>{fs.mkdirSync('dist/build56-install-preflight',{recursive:true});fs.writeFileSync('dist/build56-install-preflight/android.json',JSON.stringify(report,null,2));};
 const contains=(data,s)=>data.includes(Buffer.from(s))||data.includes(Buffer.from(s,'utf16le'));
 const storage=()=>{
  const dir='/data/user/0/'+id+'/app_webview/Default/Local Storage/leveldb';
  const files=adb('shell','ls','-1',"'"+dir+"'").trim().split(/\r?\n/).filter(x=>/^[A-Za-z0-9_.-]+\.(?:log|ldb|sst)$/.test(x));assert.ok(files.length);
  return Buffer.concat(files.map(n=>cp.execFileSync('adb',['-s',serial,'exec-out','sh','-c',"cat '"+dir+'/'+n+"'"],{maxBuffer:32*1024*1024,timeout:30000})));
 };
 const proveStorage=()=>{const data=storage();assert.ok(contains(data,name)&&contains(data,sentinel),'Persisted save identity and same-origin sentinel must be retained');};
 let device;
 try{
  adb('root');await sleep(1200);adb('wait-for-device');assert.match(adb('install','-r',fixture),/Success/);assert.equal(version(),3000054);
  adb('shell','settings','put','secure','immersive_mode_confirmations','confirmed');adb('shell','am','start','-n',id+'/'+id+'.MainActivity');
  for(let n=0;n<80;n++){if(adb('shell','cat','/proc/net/unix').includes('webview_devtools_remote_'))break;await sleep(500);}
  device=(await _android.devices({omitDriverInstall:true})).find(d=>d.serial()===serial);assert.ok(device);
  const view=await device.webView({pkg:id}),p=await view.page();
  await p.waitForFunction(()=>window.G?.DB?.save&&window.Capacitor?.Plugins?.PKMSVVUpdater,null,{timeout:90000});
  const prepare=async()=>{
   await p.evaluate(async()=>{window.__pkmsvvPippiGuideQABypass=true;await Capacitor.Plugins.PKMSVVUpdater.setAuto({auto:false});Object.assign(G.DB.save,{partner:25,starter:25,pkmsvvStorySeen:true,pkmsvvNameChosen:true});G.DB.save.owned[25]=G.DB.save.owned[25]||{at:1};G.Flow.goMenu();});
   await p.waitForFunction(()=>G.Game?.state==='ui'&&G.DB?.mode==='local'&&!G.DB.guest&&G.DB.save?.pkmsvvPippi?.refundReviveV1===true,null,{timeout:45000});
   return p.evaluate(async({name,sentinel})=>{G.Progress?.checkAch?.();G.DB.save.name=name;G.DB.save.coins=97531;if(await G.DB.commit(true)!==true)return null;const k=JSON.parse(localStorage.getItem('ps.session')),saved=JSON.parse(localStorage.getItem('ps.save.'+k));localStorage.setItem('pkmsvv.update.save-proof',sentinel);return {name:saved?.name,coins:saved?.coins,partner:saved?.partner};},{name,sentinel});
  };
  let seeded=await prepare();if(!seeded){await p.reload({waitUntil:'domcontentloaded',timeout:90000});await p.waitForFunction(()=>G.DB?.save&&window.Capacitor?.Plugins?.PKMSVVUpdater,null,{timeout:90000});seeded=await prepare();}
  assert.deepEqual(seeded,{name,coins:97531,partner:25});report.seededRealSave=true;
  await device.close();device=null;await sleep(1000);adb('shell','am','force-stop',id);proveStorage();
  for(const [expected,apk] of [[3000055,old],[3000056,next]]){
   assert.match(adb('install','-r',apk),/Success/);assert.equal(version(),expected);proveStorage();
   assert.match(adb('shell','am','start','-W','-n',id+'/'+id+'.MainActivity'),/Status: ok/);await sleep(8000);
   assert.ok(adb('shell','pidof',id).trim(),'App process must survive launch');
   adb('shell','am','force-stop',id);proveStorage();
   report.stages.push({version:expected,actualInstall:true,saveIdentityBytesRetained:true,sameOriginSentinelRetained:true,processSurvivedLaunch:true});write();
  }
  report.pass=true;write();console.log('BUILD56_ANDROID_INSTALL_PREFLIGHT_PASS='+JSON.stringify(report));
 }catch(e){report.error=String(e?.message||e);write();try{fs.writeFileSync('dist/build56-install-preflight/logcat.txt',adb('logcat','-d','-b','all'));}catch(_){}throw e;}finally{await device?.close().catch(()=>{});}
})().catch(e=>{console.error(e);process.exitCode=1;});
