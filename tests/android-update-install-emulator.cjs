'use strict';
// Real disposable Android emulator: signed old client -> signed release through OS installer.
const cp=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {_android}=require('playwright'),cfg=require('../config/update-channel.json'),release=require('../config/android-release-build.json');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const devices=cp.execFileSync('adb',['devices'],{encoding:'utf8'}).split('\n').filter(x=>/^emulator-\d+\s+device/.test(x));assert.equal(devices.length,1,'Use exactly one disposable emulator');const serial=devices[0].split(/\s/)[0];const adb=(...args)=>cp.execFileSync('adb',['-s',serial,...args],{encoding:'utf8',timeout:45000,maxBuffer:32*1024*1024});
 const fixture=process.env.PKMSVV_OLD_UPDATE_APK,envelope=JSON.parse(fs.readFileSync(process.env.PKMSVV_CANDIDATE_UPDATE,'utf8'));assert.ok(fixture);const id=cfg.androidApplicationId;assert.match(id,/^[a-z0-9.]+$/);const plugin="Capacitor.Plugins.PKMSVVUpdater",sentinel='PKMSVV-UPDATE-SAVE-'+require('node:crypto').randomUUID();
 adb('root');await sleep(1200);adb('wait-for-device');adb('install','-r',fixture);/* Disposable emulator only: acknowledge the OS fullscreen tutorial before the first plugin test. */adb('shell','settings','put','secure','immersive_mode_confirmations','confirmed');adb('shell','am','start','-n',id+'/'+id+'.MainActivity');let socket;for(let n=0;n<80;n++){const lines=adb('shell','cat','/proc/net/unix');socket=lines.match(/@(webview_devtools_remote_[A-Za-z0-9_]+)/)?.[1];if(socket)break;await sleep(500);}assert.ok(socket,'Fixture WebView debugging socket');adb('forward','tcp:9227','localabstract:'+socket);
 // Android WebView does not implement desktop Browser context/download commands.
 // Use Playwright's Android transport, which connects to this package's WebView.
 let device;try{device=(await _android.devices({omitDriverInstall:true})).find(d=>d.serial()===serial);assert.ok(device,'Disposable emulator must be visible to Android transport');const view=await device.webView({pkg:id});const p=await view.page();await p.waitForURL(/https?:\/\/localhost\//,{timeout:90000});await p.waitForFunction(()=>window.G?.DB?.save&&window.Capacitor?.Plugins?.PKMSVVUpdater,null,{timeout:90000});console.log('ANDROID_UPDATE_WEBVIEW_CONNECTED');
 let phase=0;
 const evaluate=async(fn,arg)=>{
  const n=++phase;
  console.log('ANDROID_UPDATE_EVAL_START='+n);
  let timer;
  try{
   const value=await Promise.race([p.evaluate(fn,arg),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Android WebView evaluate timed out at phase '+n)),180000);})]);
   console.log('ANDROID_UPDATE_EVAL_OK='+n);return value;
  }finally{clearTimeout(timer);}
 };
 const nativeScreen=await evaluate(async()=>{const screen=Capacitor.Plugins.PKMSVVScreen;const result=await screen.toggle({enabled:false});return {enabled:result.enabled,state:(await screen.state()).enabled};});assert.deepEqual(nativeScreen,{enabled:true,state:true},'Native game must keep fullscreen mode when a legacy caller requests windowed mode');
 const before=await evaluate(async({sentinel})=>{window.__pkmsvvPippiGuideQABypass=true;const up=Capacitor.Plugins.PKMSVVUpdater;await up.setAuto({auto:false});Object.assign(G.DB.save,{partner:25,starter:25,pkmsvvStorySeen:true,pkmsvvNameChosen:true});G.DB.save.owned[25]=G.DB.save.owned[25]||{at:1};G.Flow.goMenu();G.DB.save.coins=97531;const committed=await G.DB.commit();if(committed===false)throw Error('Fixture save could not commit');localStorage.setItem('pkmsvv.update.save-proof',sentinel);return{state:await up.status(),coins:G.DB.save.coins};},{sentinel});assert.equal(before.state.build,release.previousVersionCode);assert.equal(before.coins,97531);
 for(let n=0;n<30;n++){const s=await evaluate(()=>Capacitor.Plugins.PKMSVVUpdater.status());if(s.phase!=='checking'&&s.phase!=='downloading')break;await sleep(500);}
 const forged={...envelope,payload:Buffer.from('tampered').toString('base64')};const denied=await evaluate(e=>Capacitor.Plugins.PKMSVVUpdater.check({envelope:JSON.stringify(e)}),forged);assert.equal(denied.phase,'error');assert.equal(denied.ready,false);
 const valid=await evaluate(e=>Capacitor.Plugins.PKMSVVUpdater.check({envelope:JSON.stringify(e)}),envelope);assert.equal(valid.phase,'available');assert.equal(valid.latestBuild,cfg.build);const downloaded=await evaluate(()=>Capacitor.Plugins.PKMSVVUpdater.download());assert.equal(downloaded.ready,true);
 // Corrupt staging locally; native install must hash it again before opening any installer.
 const cache='/data/user/0/'+id+'/cache/pkmsvv-updates';adb('shell','cp',cache+'/update.apk',cache+'/verified-copy.apk');adb('shell','sh','-c',"'printf X | dd of="+cache+"/update.apk bs=1 count=1 conv=notrunc 2>/dev/null'");
 const rejected=await evaluate(async()=>{try{await Capacitor.Plugins.PKMSVVUpdater.install();return false;}catch(e){return /integrity/.test(e.message);}});assert.equal(rejected,true,'Tampered staged APK must be refused');adb('shell','cp',cache+'/verified-copy.apk',cache+'/update.apk');
 adb('shell','appops','set',id,'REQUEST_INSTALL_PACKAGES','deny');const permission=await evaluate(()=>Capacitor.Plugins.PKMSVVUpdater.install());assert.equal(permission.needsPermission,true);adb('shell','input','keyevent','4');adb('shell','appops','set',id,'REQUEST_INSTALL_PACKAGES','allow');await sleep(1200);
 adb('logcat','-c');await evaluate(()=>Capacitor.Plugins.PKMSVVUpdater.install());
 let tapped=false,lastDumpError='';
 const dumpPath='/sdcard/pkmsvv-install.xml',deadline=Date.now()+180000;
 // Android's uiautomator may transiently report "could not get idle
 // state" while the real PackageInstaller is creating its confirmation.
 // Require a fresh successful XML dump; never tap stale or guessed coords.
 for(let n=0;n<40&&Date.now()<deadline;n++){
  let xml;
  try{
   adb('shell','rm','-f',dumpPath);
   const dump=adb('shell','uiautomator','dump',dumpPath);
   if(/could not get idle state|ERROR:/i.test(dump))throw Error(dump.trim());
   xml=adb('shell','cat',dumpPath);
   if(!/<hierarchy\b/.test(xml))throw Error('Installer hierarchy unavailable');
  }catch(e){
   lastDumpError=String(e.message||e).slice(0,300);
   console.log('ANDROID_INSTALL_UI_RETRY='+JSON.stringify({attempt:n+1,reason:lastDumpError}));
   await sleep(1000);continue;
  }
  if(xml.includes('There was a problem parsing the package.'))throw Error('Native installer could not parse staged content URI');
  const nodes=xml.match(/<node\b[^>]*>/g)||[];
  const tutorial=nodes.find(x=>/resource-id="android:id\/ok"/.test(x)&&/text="Got it"/.test(x)&&/package="android"/.test(x));
  const node=tutorial||nodes.find(x=>/text="(?:Update|Install)"/i.test(x)&&/package="com\.(?:google\.android\.packageinstaller|android\.packageinstaller)"/.test(x)&&/clickable="true"/.test(x)&&/enabled="true"/.test(x));
  if(node){
   const b=node.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);assert.ok(b);
   adb('shell','input','tap',String(Math.round((+b[1]+ +b[3])/2)),String(Math.round((+b[2]+ +b[4])/2)));
   if(tutorial){console.log('ANDROID_IMMERSIVE_TUTORIAL_DISMISSED');await sleep(1000);continue;}
   tapped=true;break;
  }
  await sleep(1000);
 }
 assert.equal(tapped,true,'System update confirmation must be visible; last transient UI error: '+lastDumpError);
 let installed=null;
 for(let n=0;n<180;n++){
  const info=adb('shell','dumpsys','package',id),match=info.match(/\bversionCode=(\d+)\b/);installed=match?Number(match[1]):null;
  if(n%15===0||installed===cfg.build)console.log('ANDROID_INSTALLED_VERSION='+JSON.stringify({attempt:n+1,installed,expected:cfg.build,packages:adb('shell','pm','list','packages','--show-versioncode',id).trim()}));
  if(installed===cfg.build)break;await sleep(1000);
 }
 assert.equal(installed,cfg.build,'Signed APK must install over the old client');
 const directory='/data/user/0/'+id+'/app_webview/Default/Local Storage/leveldb';const files=adb('shell','ls','-1',"'"+directory+"'").trim().split(/\r?\n/).filter(x=>/^[A-Za-z0-9_.-]+\.(?:log|ldb|sst)$/.test(x));assert.ok(files.length);const data=Buffer.concat(files.map(name=>cp.execFileSync('adb',['-s',serial,'exec-out','sh','-c',"cat '"+directory+'/'+name+"'"],{maxBuffer:32*1024*1024})));assert.ok(data.includes(Buffer.from(sentinel))||data.includes(Buffer.from(sentinel,'utf16le')),'Same-origin local save sentinel must survive native installation');
 fs.mkdirSync('dist/app-updater-qa',{recursive:true});const report={oldBuild:before.state.build,newBuild:cfg.build,forgedFeedRejected:true,tamperedApkRejected:true,permissionRequest:true,actualSystemInstall:true,sameOriginSaveRetained:true,nativeFullscreenPolicy:true,physicalDevice:false};fs.writeFileSync('dist/app-updater-qa/android-install.json',JSON.stringify(report,null,2));console.log('ANDROID_NATIVE_UPDATE_INSTALL_PASS='+JSON.stringify(report));
 }catch(e){fs.mkdirSync('dist/app-updater-qa',{recursive:true});try{adb('shell','uiautomator','dump','/sdcard/pkmsvv-failure.xml');const xml=adb('shell','cat','/sdcard/pkmsvv-failure.xml');fs.writeFileSync('dist/app-updater-qa/failure.xml',xml);console.error('ANDROID_INSTALL_FAILURE_UI='+xml);const log=adb('logcat','-d','-b','all');fs.writeFileSync('dist/app-updater-qa/logcat.txt',log);console.error('ANDROID_INSTALL_LOGCAT='+log.split('\n').filter(x=>/pkmsvv|packageinstaller|FileProvider|Permission Denial|parsing|parse.*package|PackageInstaller|InstallStaging|FATAL EXCEPTION|avc: denied/i.test(x)).slice(-150).join('\n'));console.error(adb('shell','ls','-laZ','/data/user/0/'+id+'/cache/pkmsvv-updates')); console.error(adb('shell','dumpsys','activity','activities').split('\n').filter(x=>/Resumed|topResumed|mFocused/.test(x)).join('\n'));fs.writeFileSync('dist/app-updater-qa/failure.png',cp.execFileSync('adb',['-s',serial,'exec-out','screencap','-p'],{timeout:15000}));}catch(d){console.error('Diagnostic capture: '+d.message);}throw e;}finally{await device?.close().catch(()=>{});}
})().catch(e=>{console.error(e);process.exitCode=1;});
