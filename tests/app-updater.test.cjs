'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {createManager,verifyEnvelope,safeFetch}=require('../desktop/update-core.cjs');
const keys=crypto.generateKeyPairSync('ec',{namedCurve:'prime256v1'}),data=Buffer.from('verified update fixture'),sha=crypto.createHash('sha256').update(data).digest('hex');
const config={...require('../config/update-channel.json'),build:1,publicKeySpki:keys.publicKey.export({type:'spki',format:'der'}).toString('base64')};
function payload(build=2){const url='https://github.com/votrivalley/PKMSVV/releases/download/pkmsvv-beta-'+build+'-123456789abc/';return{schema:1,product:config.product,channel:config.channel,build,commit:'a'.repeat(40),version:'3.0.0',platforms:{windows:{url:url+'game.exe',bytes:data.length,sha256:sha},android:{url:url+'game.apk',bytes:data.length,sha256:sha,versionCode:build,applicationId:config.androidApplicationId,certificateSha256:config.androidCertificateSha256}}};}
function sign(p,key=keys.privateKey){const b=Buffer.from(JSON.stringify(p));return{payload:b.toString('base64'),signature:crypto.sign('sha256',b,key).toString('base64')};}
async function fixture(t,options={}){const directory=await fs.promises.mkdtemp(path.join(os.tmpdir(),'pkmsvv-updater-'));t.after(()=>fs.promises.rm(directory,{recursive:true,force:true}));let feed=sign(payload()),bytes=data,requests=0,installed=null;const fetchImpl=async url=>{requests++;return new Response(String(url).split('?')[0]===config.feedUrl?JSON.stringify(feed):bytes,{status:200});};const manager=createManager({directory,config,fetchImpl,prepareInstall:async r=>{installed=r;},...options});return{manager,directory,setFeed:p=>feed=p,setBytes:b=>bytes=b,get requests(){return requests;},get installed(){return installed;}};}
test('ECDSA feed signature, product/channel, URLs and Android identity all fail closed',()=>{
 assert.equal(verifyEnvelope(sign(payload()),config).build,2);
 const bad=sign(payload());bad.payload=Buffer.from(JSON.stringify({...payload(),build:99})).toString('base64');assert.throws(()=>verifyEnvelope(bad,config),/signature/);
 const other=crypto.generateKeyPairSync('ec',{namedCurve:'prime256v1'});assert.throws(()=>verifyEnvelope(sign(payload(),other.privateKey),config),/signature/);
 for(const mutate of [p=>p.channel='stable',p=>p.product='other',p=>p.build=1.5,p=>p.platforms.windows.url='http://127.0.0.1/a.exe',p=>p.platforms.android.applicationId='com.other',p=>p.platforms.android.certificateSha256='0'.repeat(64),p=>p.platforms.android.versionCode=3,p=>p.platforms.windows.bytes=config.maxBytes+1]){const p=payload();mutate(p);assert.throws(()=>verifyEnvelope(sign(p),config));}
});
test('Download validates complete bytes and persists only a verified candidate; restart restores it',async t=>{
 const f=await fixture(t);assert.equal((await f.manager.check()).phase,'available');assert.equal((await f.manager.download()).phase,'ready');await f.manager.install();assert.ok(f.installed);assert.deepEqual(await fs.promises.readFile(f.installed.file),data);
 const restored=createManager({directory:f.directory,config});assert.equal((await restored.status()).ready,true);
});
test('Corrupt/truncated/oversize downloads never install, and staged tampering is rechecked',async t=>{
 const f=await fixture(t);await f.manager.check();for(const b of [Buffer.from('x'),Buffer.alloc(data.length),Buffer.alloc(data.length+1)]){f.setBytes(b);assert.equal((await f.manager.download()).phase,'error');assert.equal(fs.existsSync(path.join(f.directory,'pending.json')),false);await assert.rejects(()=>f.manager.install(),/No verified/);}
 f.setBytes(data);await f.manager.download();const candidate=fs.readdirSync(f.directory).find(x=>x.endsWith('.exe'));await fs.promises.writeFile(path.join(f.directory,candidate),'changed');await assert.rejects(()=>f.manager.install(),/changed/);
});
test('Offline check is nonfatal, opt-out persists, and no save directories are touched',async t=>{
 const f=await fixture(t,{fetchImpl:async()=>{throw Error('offline');}});assert.equal((await f.manager.check()).phase,'error');await f.manager.setAuto(false);assert.equal((await createManager({directory:f.directory,config}).status()).auto,false);assert.deepEqual(fs.readdirSync(f.directory),['preferences.json']);
});
test('Older signed feed cannot roll back highest seen build; current build is up to date',async t=>{
 const f=await fixture(t);f.setFeed(sign(payload(5)));await f.manager.check();f.setFeed(sign(payload(4)));assert.match((await f.manager.check()).error,/Stale/);
 const current=await fixture(t);current.setFeed(sign(payload(1)));assert.equal((await current.manager.check()).phase,'current');
});
test('Redirects remain HTTPS and constrained to actual GitHub delivery hosts',async()=>{
 await assert.rejects(()=>safeFetch('https://github.com/votrivalley/PKMSVV/releases/download/x/a.exe',{fetchImpl:async()=>new Response('',{status:302,headers:{location:'http://127.0.0.1/'}})}),/Untrusted/);
 await assert.rejects(()=>safeFetch('https://evil.test/anything'),/Untrusted/);
});
test('Interrupted download leaves an existing old executable unchanged',async t=>{
 const f=await fixture(t,{fetchImpl:async url=>String(url).split('?')[0]===config.feedUrl?new Response(JSON.stringify(sign(payload()))):new Response(new ReadableStream({start(c){c.enqueue(new Uint8Array([1,2]));c.error(Error('connection reset'));}}))});const original=path.join(f.directory,'old-game.exe');await fs.promises.writeFile(original,'old');await f.manager.check();assert.equal((await f.manager.download()).phase,'error');assert.equal(await fs.promises.readFile(original,'utf8'),'old');assert.equal(fs.readdirSync(f.directory).some(x=>x.endsWith('.part')),false);
});

test('Concurrent preference/check writes retain opt-out and the highest signed build',async t=>{
 const f=await fixture(t);await f.manager.status();await Promise.all([f.manager.check(),f.manager.setAuto(false)]);const p=JSON.parse(await fs.promises.readFile(path.join(f.directory,'preferences.json'),'utf8'));assert.equal(p.auto,false);assert.equal(p.highest,2);
});
test('Desktop IPC rejects remote/subframe senders and invalid auto-update arguments',async t=>{
 const dir=await fs.promises.mkdtemp(path.join(os.tmpdir(),'pkmsvv-update-ipc-'));t.after(()=>fs.promises.rm(dir,{recursive:true,force:true}));const handlers=new Map(),frame={url:'http://127.0.0.1:37816/game/'},contents={mainFrame:frame},win={isDestroyed:()=>false,webContents:contents},app={getPath:()=>dir,isPackaged:false,on(){}};
 require('../desktop/native-updater.cjs').installDesktopUpdater({app,ipcMain:{handle:(name,fn)=>handlers.set(name,fn)},win,ownOrigin:'http://127.0.0.1:37816',disabled:true});
 const call=handlers.get('pkmsvv:update:status');await assert.rejects(()=>call({sender:{},senderFrame:frame}),/rejected/);await assert.rejects(()=>call({sender:contents,senderFrame:{url:frame.url}}),/rejected/);frame.url='http://192.168.1.20:37816/game/';await assert.rejects(()=>call({sender:contents,senderFrame:frame}),/rejected/);frame.url='http://127.0.0.1:37816/game/';assert.equal((await call({sender:contents,senderFrame:frame})).build,require('../config/update-channel.json').build);await assert.rejects(()=>handlers.get('pkmsvv:update:setAuto')({sender:contents,senderFrame:frame},'yes'),/Invalid/);
});

test('Signed optional Fast Start archive is selected only by Fast Start clients; old EXE path stays compatible',async t=>{
 const p=payload();p.platforms.windowsFast={...p.platforms.windows,url:p.platforms.windows.url.replace(/\.exe$/,'.zip'),format:'fast-start-v1'};
 assert.equal(verifyEnvelope(sign(p),config).platforms.windowsFast.format,'fast-start-v1');
 const fast=await fixture(t,{platform:'windowsFast'});fast.setFeed(sign(p));assert.equal((await fast.manager.check()).phase,'available');assert.equal((await fast.manager.download()).phase,'ready');await fast.manager.install();assert.match(fast.installed.file,/\.zip$/);
 const old=await fixture(t);old.setFeed(sign(p));await old.manager.check();await old.manager.download();await old.manager.install();assert.match(old.installed.file,/\.exe$/);
 const missing=await fixture(t,{platform:'windowsFast'});assert.equal((await missing.manager.check()).phase,'error');assert.match((await missing.manager.status()).error,/No signed Fast Start/);
 for(const mutate of [p=>p.platforms.windowsFast.format='other',p=>p.platforms.windowsFast.url=p.platforms.windows.url,p=>p.platforms.windowsFast.bytes=config.maxBytes+1]){const x=structuredClone(p);mutate(x);assert.throws(()=>verifyEnvelope(sign(x),config));}
});

test('Fresh GUI ZIP metadata is signed but never selected instead of the legacy-compatible update archive',async t=>{
 const p=payload(),base=p.platforms.windows.url.replace(/game\.exe$/,'');
 p.platforms.windowsFast={...p.platforms.windows,format:'fast-start-v1',url:base+'Game-Fast-Start-Update.zip'};
 p.platforms.windowsFastInstall={...p.platforms.windows,format:'fast-start-install-v1',url:base+'Game-Fast-Start.zip'};
 assert.equal(verifyEnvelope(sign(p),config).platforms.windowsFastInstall.format,'fast-start-install-v1');
 const f=await fixture(t,{platform:'windowsFast'});f.setFeed(sign(p));await f.manager.check();await f.manager.download();await f.manager.install();
 assert.equal(f.installed.manifest.platforms.windowsFast.url,p.platforms.windowsFast.url);
 for(const mutate of [x=>x.platforms.windowsFastInstall.url=x.platforms.windowsFast.url,x=>x.platforms.windowsFastInstall.sha256='bad',x=>delete x.platforms.windowsFast]){
  const x=structuredClone(p);mutate(x);assert.throws(()=>verifyEnvelope(sign(x),config));
 }
});

test('native release gates remain strict even when Web deploy fails or is running',()=>{
 const {assertNativeReleaseJobs}=require('../scripts/publish-app-update.cjs');
 const nativeNames=['native','packages (windows-latest)','packages (ubuntu-latest)'];
 const jobs=nativeNames.map(name=>({name,conclusion:'success'}));
 for(const conclusion of ['failure','cancelled','skipped',null,'success']){
  const current=[...jobs,{name:'publish_web_test',conclusion}];
  assert.doesNotThrow(()=>assertNativeReleaseJobs(current,'stage'));
  assert.throws(()=>assertNativeReleaseJobs(current,'activate'),/Android install-over QA/);
  const android={name:'android_update_install_qa',conclusion:'success'},windows={name:'windows_community_update_qa',conclusion:'success'};
  assert.throws(()=>assertNativeReleaseJobs([...current,android],'activate'),/community Build 17 Windows install-over QA/);
  assert.doesNotThrow(()=>assertNativeReleaseJobs([...current,android,windows],'activate'));
  for(const bad of ['failure','cancelled','skipped',null])assert.throws(()=>assertNativeReleaseJobs([...current,android,{...windows,conclusion:bad}],'activate'),/community Build 17 Windows install-over QA/);
  for(const gate of nativeNames){
   const broken=current.map(j=>j.name===gate?{...j,conclusion:'failure'}:j);
   assert.throws(()=>assertNativeReleaseJobs(broken,'stage'),/Release gate must pass/);
   assert.throws(()=>assertNativeReleaseJobs([...broken,{name:'android_update_install_qa',conclusion:'success'}],'activate'),/Release gate must pass/);
  }
 }
 const workflow=fs.readFileSync(path.resolve(__dirname,'../.github/workflows/raid-regional-fix-qa.yml'),'utf8');
 assert.match(workflow,/stage_app_update:\s*\n\s*needs: \[native, packages\]/);
 assert.match(workflow,/activate_app_update:\s*\n\s*needs: \[stage_app_update, android_update_install_qa, windows_community_update_qa\]/);
 assert.ok(require('../lan-win.json').files.includes('desktop/update-auto.cjs'),'Automatic scheduler must actually be packaged in Windows ASAR');
 assert.ok(require('../lan-win.json').files.includes('desktop/installer-launch.cjs'),'Installer launcher must actually be packaged in Windows ASAR');
 assert.match(workflow,/publish_public_web:\s*\n\s*needs: \[native, packages, publish_web_test, activate_app_update\]/);
});

test('Desktop automatic scheduler checks again after an offline launch and respects opt-out',async t=>{
 const {runAutoCycle,startDesktopAutoUpdate}=require('../desktop/update-auto.cjs');
 let offline=true,requests=0;
 const f=await fixture(t,{fetchImpl:async u=>{requests++;if(offline)throw Error('offline launch');return new Response(String(u).split('?')[0]===config.feedUrl?JSON.stringify(sign(payload())):data);}});
 assert.equal((await runAutoCycle(f.manager)).phase,'error');
 offline=false;
 assert.equal((await runAutoCycle(f.manager)).phase,'ready');
 assert.equal((await f.manager.status()).latestBuild,2);
 await f.manager.setAuto(false);const before=requests;await runAutoCycle(f.manager);assert.equal(requests,before);
 let scheduled=null,delay=0,checks=0,errors=[];
 const fake={status:async()=>({auto:true,phase:'idle'}),check:async()=>({auto:true,phase:++checks===1?'error':'current',error:checks===1?'offline':''})};
 const a=startDesktopAutoUpdate(fake,{initialMs:3,retryMs:60,intervalMs:600,onError:e=>errors.push(e),setTimer:(fn,ms)=>{scheduled=fn;delay=ms;return 1;},clearTimer:()=>{scheduled=null;}});
 const flush=()=>new Promise(r=>setImmediate(r));
 assert.equal(delay,3);scheduled();await flush();assert.equal(delay,60);assert.deepEqual(errors,['offline']);
 scheduled();await flush();assert.equal(delay,600);assert.equal(checks,2);a.stop();assert.equal(scheduled,null);
});
test('Desktop status and download share one initialization and verified restored candidate',async t=>{
 const f=await fixture(t);const initial=await Promise.all(Array.from({length:12},()=>f.manager.status()));assert.ok(initial.every(x=>x.build===1));
 await f.manager.check();await f.manager.download();
 const restored=createManager({directory:f.directory,config});
 const states=await Promise.all(Array.from({length:12},()=>restored.status()));
 assert.ok(states.every(s=>s.ready&&s.latestBuild===2));assert.equal((await restored.status()).phase,'ready');
});
