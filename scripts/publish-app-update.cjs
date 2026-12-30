'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const cfg=require('../config/update-channel.json'),{verifyEnvelope}=require('../desktop/update-core.cjs');
// Owner policy: a failed Web deployment must not block a native release.
function assertNativeReleaseJobs(jobs,mode){
 for(const name of ['native','packages (windows-latest)','packages (ubuntu-latest)'])assert.equal(jobs.find(j=>j.name===name)?.conclusion,'success','Release gate must pass: '+name);
 if(mode==='activate'){
  assert.equal(jobs.find(j=>j.name==='android_update_install_qa')?.conclusion,'success','Actual Android install-over QA must pass before updating the feed');
  assert.equal(jobs.find(j=>j.name==='windows_community_update_qa')?.conclusion,'success','Actual community Build 17 Windows install-over QA must pass before updating the feed');
 }
}
async function publish({directory=process.env.PKMSVV_UPDATE_ARTIFACTS||'dist/app-update',token=process.env.GH_TOKEN,key=process.env.PKMSVV_UPDATE_SIGNING_KEY,commit=process.env.GITHUB_SHA,runId=process.env.GITHUB_RUN_ID,mode=process.argv[2]||'stage'}={}){
 if(!['stage','activate'].includes(mode))throw Error('Use stage or activate');
 if(!token||!key)throw Error('Update publication requires protected GitHub credentials and the pinned update signer');
 const base='https://api.github.com/repos/votrivalley/PKMSVV';const headers={Authorization:'Bearer '+token,Accept:'application/vnd.github+json','User-Agent':'PKMSVV-Update-Publisher','X-GitHub-Api-Version':'2022-11-28'};
 async function api(endpoint,method='GET',body){const r=await fetch(base+endpoint,{method,headers:{...headers,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});if(!r.ok)throw Error('GitHub update publication HTTP '+r.status+' at '+endpoint);return r.status===204?null:r.json();}
 const run=await api('/actions/runs/'+runId);assert.equal(run.head_sha,commit);
 const branch=run.head_branch;
 if(branch==='develop/post-4.2-20261221'){
  assert.equal(cfg.build,4003000);
  assert.equal(run.event,'push');
  assert.equal(run.path,'.github/workflows/raid-regional-fix-qa.yml');
  assert.equal(run.head_commit.id,commit);
  for(const flag of ['[release-4003000]','[deploy-beta-en]','[publish-production-web]','[app-update]','[release-v40]','[package-controller]','[build54-verified-scope]'])
   assert.ok(run.head_commit.message.includes(flag),'Missing native release flag '+flag);
  const diff=await api('/compare/df9369a47ecb409a5386ed3d9a9501f08f6d371d...'+commit);
  assert.equal(diff.status,'ahead');
  // Exact list of files changed since the published 4.2.3 commit: nothing else may travel with this release.
  const allowed=require('../config/release-4003000-files.json');
  assert.deepEqual(Object.fromEntries(diff.files.map(f=>[f.filename,f.status]).sort(([x],[y])=>x<y?-1:1)),allowed);
 }else assert.equal(branch,'fix/raid-ai-lobby-20261204');
 const jobs=await api('/actions/runs/'+runId+'/jobs?per_page=100');assertNativeReleaseJobs(jobs.jobs,mode);
 const head=await api('/git/ref/heads/'+branch);assert.equal(head.object.sha,commit,'Superseded release candidate; do not publish');
 const privateKey=crypto.createPrivateKey(key);assert.equal(crypto.createPublicKey(privateKey).export({type:'spki',format:'der'}).toString('base64'),cfg.publicKeySpki,'Permanent updater public key mismatch');
 const scan=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?scan(path.join(dir,e.name)):[path.join(dir,e.name)]);const all=scan(directory),exe=all.find(f=>f.endsWith('-Fast-Start-Setup.exe')),apk=all.find(f=>f.endsWith('.apk')),zip=all.find(f=>f.endsWith('-Fast-Start-Update.zip')),fresh=all.find(f=>f.endsWith('-Fast-Start.zip')),reportFile=all.find(f=>f.endsWith('windows.json'));assert.ok(exe&&apk&&zip&&fresh&&reportFile,'Fast Start installer, update and fresh ZIP, and signed APK required');
 const info=f=>({bytes:fs.statSync(f).size,sha256:crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')});const w=info(exe),a=info(apk),f=info(zip),install=info(fresh),report=JSON.parse(fs.readFileSync(reportFile,'utf8'));assert.equal(report.commit,commit);assert.equal(report.exe.sha256,w.sha256);assert.equal(report.exe.embeddedZip,install.sha256);assert.equal(report.fastStart.commit,commit);assert.equal(report.fastStart.build,cfg.build);assert.equal(report.fastStart.name,path.basename(zip));assert.equal(report.fastStart.sha256,f.sha256);assert.equal(report.fastStart.bytes,f.bytes);assert.deepEqual(report.fastStartFresh,{format:'fast-start-install-v1',name:path.basename(fresh),...install,build:cfg.build,commit});assert.equal(report.fastLauncher.guiSubsystem,true);assert.equal(report.fastLauncher.commit,commit);assert.equal(report.fastLauncherQA.freshArchive, true);assert.equal(report.fastLauncherQA.legacyMigration,true);assert.equal(report.fastLauncherQA.currentPointerLaunch,true);assert.equal(report.fastLauncherQA.sameAppBytes,true);assert.equal(report.fastStartInstall.commit,commit);assert.equal(report.fastStartInstall.build,cfg.build);assert.equal(report.fastStartInstall.sha256,f.sha256);assert.equal(report.fastStartInstall.installedElectronSmoke,true);assert.equal(report.fastStartInstall.signedFixture,true);assert.equal(report.fastStartInstall.normalQuitNoRestart,true);assert.equal(report.fastStartInstall.explicitRestartFixture,true);assert.equal(report.fastStartInstall.previousVersionRetained,true);assert.equal(require('../scripts/verify-android-signing.cjs').releaseCode(require('../package.json').version),cfg.build,'Android and update build IDs must match');
 const androidSha=all.find(f=>path.basename(f)==='SHA256SUMS.txt');assert.ok(androidSha,'Verified APK SHA file required');assert.equal(fs.readFileSync(androidSha,'utf8').trim().split(/\s+/)[0],a.sha256);
 const tag='pkmsvv-beta-'+cfg.build+'-'+commit.slice(0,12),download='https://github.com/votrivalley/PKMSVV/releases/download/'+tag+'/';
 const payload={schema:1,product:cfg.product,channel:cfg.channel,build:cfg.build,version:require('../package.json').version,commit,platforms:{windows:{...w,url:download+path.basename(exe)},windowsFast:{...f,format:'fast-start-v1',url:download+path.basename(zip)},windowsFastInstall:{...install,format:'fast-start-install-v1',url:download+path.basename(fresh)},android:{...a,url:download+path.basename(apk),applicationId:cfg.androidApplicationId,certificateSha256:cfg.androidCertificateSha256,versionCode:cfg.build}}};
 const bytes=Buffer.from(JSON.stringify(payload)),envelope={payload:bytes.toString('base64'),signature:crypto.sign('sha256',bytes,privateKey).toString('base64')};verifyEnvelope(envelope,cfg);
 // Highest sequence is checked BEFORE publishing anything; never overwrite an old release.
 let old=null,branchExists=false;try{await api('/git/ref/heads/updates');branchExists=true;const file=await api('/contents/beta.json?ref=updates');old={file,payload:verifyEnvelope(JSON.parse(Buffer.from(file.content.replace(/\s/g,''),'base64').toString('utf8')),cfg)};}catch(e){if(!/HTTP 404/.test(e.message))throw e;}
 async function verifyLiveFeed(){
  let last='not yet visible';
  for(let n=0;n<36;n++){
   try{
    const r=await fetch(cfg.feedUrl+'?verify='+commit+'-'+Date.now()+'-'+n,{headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(15000)});
    if(r.ok){const actual=verifyEnvelope(await r.json(),cfg);last='build '+actual.build;
     assert.ok(actual.build<=payload.build,'Newer feed already published');
     if(actual.build===payload.build){assert.equal(actual.commit,commit);assert.deepEqual(actual.platforms,payload.platforms);console.log('APP_UPDATE_LIVE_VERIFIED='+actual.build);return;}
    }else last='HTTP '+r.status;
   }catch(e){if(e.code==='ERR_ASSERTION')throw e;last=e.message;}
   if(n===0||n%6===5)console.log('APP_UPDATE_LIVE_PENDING='+last);
   await new Promise(resolve=>setTimeout(resolve,5000));
  }
  throw Error('Public signed update feed must match this release: '+last);
 }
 if(old){assert.ok(payload.build>=old.payload.build,'Update sequence cannot decrease');if(payload.build===old.payload.build){assert.equal(payload.commit,old.payload.commit,'Reuse of published build ID');assert.deepEqual(payload.platforms,old.payload.platforms,'Published artifacts are immutable');await verifyLiveFeed();console.log('APP_UPDATE_ALREADY_PUBLISHED='+payload.build);return;}}
 let release;try{release=await api('/releases/tags/'+tag);}catch(e){if(!/HTTP 404/.test(e.message))throw e;release=await api('/releases','POST',{tag_name:tag,target_commitish:commit,name:'Pokémon Chuyển Sinh 4.3',body:'### Mega\n- 88 dạng Mega dùng được trong trận, gồm cả huyền thoại.\n\n### Độ khó Khám phá\n- Các vùng đầu dễ hơn: quái và boss yếu đi, nhiều nhất ở Kanto (còn khoảng 70% so với bản trước).\n- Độ khó tăng dần theo từng vùng, Thiên Không giữ nguyên. Web, Windows, Android và 3DS giống nhau ở mọi vùng.\n\n### Sự kiện cuối năm\n- Sự kiện cuối năm đã kết thúc. Trang phục và quà đã nhận vẫn được giữ.\n\n### Sửa chiêu\n- Chỉnh sửa một số skill.\n\n### Bổ sung bộ cài 3DS\n- Bổ sung bộ cài cho Nintendo 3DS, mang các tính năng của bản Web, Windows và Android.\n- 3DS chỉ hỗ trợ Co-op giữa các máy 3DS với nhau.\n- Chỉ chuyển save một chiều từ Web, Android, PC sang 3DS, không chuyển ngược lại.\n\nWindows: download the normal -Fast-Start.zip (recommended). Extract once and double-click Pokemon Chuyen Sinh.exe with the game icon, next to GameData. The -Fast-Start-Update.zip is ONLY for automatic updates of existing clients; do not download it for a fresh install. Fast Start Setup installs once for older Windows clients. Android: signed FULL LAN APK. Same code commit: '+commit+'\nQA: https://github.com/votrivalley/PKMSVV/actions/runs/'+runId+'\nGame saves and permanent Android signing identity are preserved.',draft:true,prerelease:true,make_latest:'false'});}
 assert.equal(release.target_commitish,commit);let assets=await api('/releases/'+release.id+'/assets?per_page=100');
 for(const file of [fresh,zip,exe,apk]){const fileInfo=info(file),name=path.basename(file),existing=assets.find(x=>x.name===name);if(existing){assert.equal(existing.digest,'sha256:'+fileInfo.sha256,'Immutable release asset hash');continue;}const response=await fetch('https://uploads.github.com/repos/votrivalley/PKMSVV/releases/'+release.id+'/assets?name='+encodeURIComponent(name),{method:'POST',headers:{...headers,'Content-Type':'application/octet-stream'},body:fs.readFileSync(file)});if(!response.ok)throw Error('Release asset upload HTTP '+response.status);const uploaded=await response.json();assert.equal(uploaded.size,fileInfo.bytes);assert.equal(uploaded.digest,'sha256:'+fileInfo.sha256);}
 await api('/releases/'+release.id,'PATCH',{draft:false,prerelease:true,make_latest:'false'});
 if(mode==='stage'){fs.mkdirSync('dist/update-publish-candidate',{recursive:true});fs.writeFileSync('dist/update-publish-candidate/update.json',JSON.stringify(envelope)+'\n');console.log('APP_UPDATE_CANDIDATE_STAGED='+JSON.stringify({build:payload.build,commit,release:release.html_url}));return;}
 // Publish the signed pointer last. Interrupted uploads leave the old feed intact.
 assert.equal((await api('/git/ref/heads/'+branch)).object.sha,commit,'Superseded candidate; leave live feed intact');
 if(!branchExists)await api('/git/refs','POST',{ref:'refs/heads/updates',sha:commit});
 await api('/contents/beta.json','PUT',{message:'publish verified beta update '+cfg.build+' [skip ci]',branch:'updates',content:Buffer.from(JSON.stringify(envelope)+'\n').toString('base64'),...(old?{sha:old.file.sha}:{})});
 await verifyLiveFeed();
 console.log('APP_UPDATE_PUBLISHED='+JSON.stringify({build:payload.build,commit,feed:cfg.feedUrl,release:release.html_url,platforms:payload.platforms}));
}
if(require.main===module)publish().catch(e=>{console.error(e.message);process.exitCode=1;});module.exports={publish,assertNativeReleaseJobs};
