'use strict';
// Read-only exact archive recovery. Never publish a release or update feed.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),cp=require('node:child_process');
const source='b78c9dd0f0bec769e4682ff446d4ff852338e222',baseline='1c3e7cd510ba7e950891253fb2a74feac1ef0d3b',run=49213989029,oldRun=49138374414;
const root=path.join(process.env.RUNNER_TEMP,'build56-preflight');
const base='repos/votrivalley/PKMSVV/';
function api(route){return JSON.parse(cp.execFileSync('gh',['api',base+route],{encoding:'utf8',maxBuffer:8*1024*1024}));}
const hash=async f=>{const h=crypto.createHash('sha256');for await(const c of fs.createReadStream(f))h.update(c);return h.digest('hex');};
const files=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(dir,e.name)):[path.join(dir,e.name)]);
function only(dir,p){const found=files(dir).filter(p);assert.equal(found.length,1,'Expected one matching artifact file: '+found);return found[0];}
function unpack(zip,dir){
 fs.mkdirSync(dir,{recursive:true});
 if(process.platform==='win32')cp.execFileSync(path.join(process.env.SystemRoot,'System32','tar.exe'),['-xf',zip,'-C',dir],{stdio:'inherit'});
 else{cp.execFileSync('unzip',['-tq',zip],{stdio:'inherit'});cp.execFileSync('unzip',['-q',zip,'-d',dir],{stdio:'inherit'});}
}
function env(k,v){assert.ok(!/[\r\n]/.test(v));fs.appendFileSync(process.env.GITHUB_ENV,k+'='+v+'\n');}
async function artifact(run,sha,id,name,digest,target){
 const a=api('actions/runs/'+run+'/artifacts?per_page=100').artifacts.find(a=>a.id===id);
 assert.ok(a&&!a.expired&&a.name===name&&a.digest==='sha256:'+digest&&a.workflow_run.head_sha===sha&&a.workflow_run.id===run,'Immutable artifact metadata mismatch: '+id);
 const zip=path.join(root,id+'.zip'),fd=fs.openSync(zip,'wx');
 try{cp.execFileSync('gh',['api',base+'actions/artifacts/'+id+'/zip'],{stdio:['ignore',fd,'inherit'],timeout:600000});}finally{fs.closeSync(fd);}
 assert.equal(await hash(zip),digest);const dir=path.join(root,target);unpack(zip,dir);fs.unlinkSync(zip);return dir;
}
(async()=>{
 assert.equal(process.env.CI,'true');assert.ok(process.env.GH_TOKEN);assert.equal(process.env.GITHUB_REPOSITORY,'votrivalley/PKMSVV');
 assert.equal(cp.execFileSync('git',['rev-parse','HEAD^'],{encoding:'utf8'}).trim(),source);
 const allowed=['docs/RELEASE_BUILD56_INTEGRATION_20261214.md','tests/build56-fetch-preflight.cjs','tests/build56-android-install-preflight.cjs','tests/build56-windows-install-preflight.cjs'].sort();
 assert.deepEqual(cp.execFileSync('git',['diff','--name-only',source,'HEAD'],{encoding:'utf8'}).trim().split(/\r?\n/).sort(),allowed);
 const r=api('actions/runs/'+run);assert.equal(r.head_sha,source);assert.equal(r.conclusion,'success');
 const jobs=api('actions/runs/'+run+'/jobs?per_page=100').jobs;
 for(const name of ['native','packages (ubuntu-latest)','packages (windows-latest)'])assert.equal(jobs.find(j=>j.name===name)?.conclusion,'success');
 fs.mkdirSync(root,{recursive:true});
 const feedDir=await artifact(oldRun,baseline,16687693088,'PKMSVV-SIGNED-UPDATE-CANDIDATE','98de2f088445578a79c759ebb56eaf49d53032b0f9ccbe5e37ae7eabdaf26196','baseline-envelope');
 const cfg=require('../config/update-channel.json'),feed=require('../desktop/update-core.cjs').verifyEnvelope(JSON.parse(fs.readFileSync(only(feedDir,f=>path.basename(f)==='update.json'),'utf8')),cfg);
 assert.equal(feed.build,3000055);assert.equal(feed.commit,baseline);assert.equal(cfg.build,3000056);
 if(process.argv[2]==='android'){
  const fixture=only(await artifact(oldRun,baseline,16687249083,'PKMSVV-UPDATE-QA-OLD-CLIENT-NOT-FOR-PLAYERS','4e5338f5a4ab5ec6519977358eeec715b718f2fcd3d6ba4ef4a4fbbc0d31789d','fixture54'),f=>f.endsWith('OLD-CLIENT-QA-ONLY.apk'));
  const old=only(await artifact(oldRun,baseline,16687403126,'PKMSVV-Android-FULL-LAN-SIGNED-UPDATE','6ab4c708b55581fd74685d444293cd88700fc99b4d5e5c09e44bf92b8cf2b4e3','old55'),f=>f.endsWith('.apk'));
  const target=await artifact(run,source,16718603897,'PKMSVV-Android-FULL-LAN-SIGNED-UPDATE','7efb9c4bceac45b40e6f6c48037f1c9781160f8285eacadbba2d35032e1e7d4d','next56');
  const next=only(target,f=>f.endsWith('.apk'));assert.equal(await hash(old),feed.platforms.android.sha256);
  assert.equal(await hash(next),fs.readFileSync(only(target,f=>path.basename(f)==='SHA256SUMS.txt'),'utf8').trim().split(/\s+/)[0]);
  env('PKMSVV_PREFLIGHT_FIXTURE54',fixture);env('PKMSVV_PREFLIGHT_OLD55',old);env('PKMSVV_PREFLIGHT_NEXT56',next);
 }else if(process.argv[2]==='windows'){
  const target=await artifact(run,source,16719940244,'PKMSVV-PC-CONTROLLER-VERIFIED','a01b3e175df369e5750d02dd34e3a7200c3a4cfe38584298fef2267b170aa460','next56');
  const next=only(target,f=>f.endsWith('-Fast-Start.zip')),report=JSON.parse(fs.readFileSync(only(target,f=>path.basename(f)==='windows.json'),'utf8'));
  assert.equal(report.commit,source);assert.equal(report.fastStartFresh.commit,source);assert.equal(report.fastStartFresh.build,3000056);assert.equal(report.fastStartFresh.sha256,await hash(next));assert.equal(report.fastLauncherQA.sameAppBytes,true);
  const old=path.join(root,'old55.zip');
  cp.execFileSync('curl.exe',['-fsSL','--retry','2','--max-time','600',feed.platforms.windowsFastInstall.url,'-o',old],{stdio:'inherit',timeout:650000});
  assert.equal(await hash(old),feed.platforms.windowsFastInstall.sha256);
  const oldRoot=path.join(root,'old55-root'),nextRoot=path.join(root,'next56-root');unpack(old,oldRoot);unpack(next,nextRoot);
  env('PKMSVV_PREFLIGHT_OLD55_ROOT',oldRoot);env('PKMSVV_PREFLIGHT_NEXT56_ROOT',nextRoot);
 }else throw Error('Unknown preflight platform');
 console.log('BUILD56_IMMUTABLE_ARTIFACTS_VERIFIED='+process.argv[2]);
})().catch(e=>{console.error(e);process.exitCode=1;});
