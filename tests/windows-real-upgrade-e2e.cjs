'use strict';
// MANUAL / WINDOWS-ONLY real upgrade test: build 4000000 -> 4001000.
//
// Uses the genuinely published 4.0.0 / 4.1.0 artifacts (downloaded and checked
// against the signed feed digests beforehand) and drives the REAL updater code
// (desktop/native-updater.cjs + PowerShell helpers) from inside the real
// Electron binary of the installed 4.0.0 game (ELECTRON_RUN_AS_NODE).
// Network is replaced by a local server for the signed feed and the artifacts;
// the signature, SHA-256 and size checks run for real.
//
//   node tests/windows-real-upgrade-e2e.cjs fast     --artifacts C:\w41\artifacts --feed feed41.json [--tree <old source tree>] [--base <dir>]
//   node tests/windows-real-upgrade-e2e.cjs portable --artifacts C:\w41\artifacts --feed feed41.json
//
// artifacts: fast40.zip (Fast-Start install of 4.0.0), fastupd41.zip (Fast-Start-Update of 4.1.0),
//            port40.exe, port41.exe. feed: the signed envelope file `beta.json` of the `updates` branch.
// --tree lets you run the same scenario against an older source tree (for example the
// 4000000 code, `git archive 42f47273 desktop config`) to reproduce the original failure.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const [mode,...rest]=process.argv.slice(2);
const opt=n=>{const i=rest.indexOf('--'+n);return i<0?null:rest[i+1];};
if(process.platform!=='win32'||!['fast','portable'].includes(mode)){console.error('usage: windows-real-upgrade-e2e.cjs fast|portable --artifacts DIR --feed FILE [--tree DIR] [--base DIR]');process.exit(2);}
const artifacts=path.resolve(opt('artifacts')||'artifacts'),feed=path.resolve(opt('feed')||'feed41.json');
const tree=path.resolve(opt('tree')||path.join(__dirname,'..'));
const base=path.resolve(opt('base')||path.join(os.tmpdir(),'pkmsvv-e2e'));
// bsdtar cannot chdir into non-ANSI folders: unpack in an ASCII folder, then rename (same volume).
function extract(zip,dest){const tmp=path.join(base,'x'+Date.now()+Math.floor(Math.random()*1e6));fs.mkdirSync(tmp,{recursive:true});cp.execFileSync(path.join(process.env.SystemRoot,'System32','tar.exe'),['-xf',zip,'-C',tmp]);fs.renameSync(tmp,dest);}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const sha=file=>require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex');
(async()=>{
 // Unicode + spaces on purpose (owner's real install lives in "E:\Pokemon CS\GameData").
 const work=path.join(base,'Pokémon Chuyển Sinh '+mode+' '+Date.now());fs.mkdirSync(work,{recursive:true});
 const userData=path.join(work,'userData'),stage=path.join(work,'stage');fs.mkdirSync(userData,{recursive:true});
 for(const d of ['desktop','config'])fs.cpSync(path.join(tree,d),path.join(stage,d),{recursive:true});
 const cfgFile=path.join(stage,'config','update-channel.json'),cfg=JSON.parse(fs.readFileSync(cfgFile,'utf8'));cfg.build=4000000;fs.writeFileSync(cfgFile,JSON.stringify(cfg));
 let runtime,env={...process.env,ELECTRON_RUN_AS_NODE:'1',PKMSVV_E2E_STAGE:stage,PKMSVV_E2E_USERDATA:userData,PKMSVV_E2E_MODE:mode,PKMSVV_E2E_ARTIFACTS:artifacts,PKMSVV_E2E_FEED:feed};
 let expectSha,oldExe;
 if(mode==='fast'){
  const install=path.join(work,'Pokemon CS');
  extract(path.join(artifacts,'fast40.zip'),install);
  const root=path.join(install,'GameData');runtime=path.join(root,'app-4000000','PKMSVV.exe');oldExe=runtime;
  env.PKMSVV_E2E_ROOT=root;
 }else{
  runtime=path.join(work,'Pokemon Chuyen Sinh Portable.exe');fs.copyFileSync(path.join(artifacts,'port40.exe'),runtime);oldExe=runtime;expectSha=sha(path.join(artifacts,'port41.exe'));
  env.PORTABLE_EXECUTABLE_FILE=runtime;
  // The portable wrapper unpacks the Electron runtime elsewhere; borrow the Fast Start 4.0.0 runtime of the same build.
  const rt=path.join(work,'runtime');fs.mkdirSync(rt);fs.rmdirSync(rt);extract(path.join(artifacts,'fast40.zip'),rt);
  runtime=path.join(rt,'GameData','app-4000000','PKMSVV.exe');
 }
 console.log('work dir:',work);
 const child=cp.spawnSync(runtime,[path.join(__dirname,'windows-real-upgrade-e2e-child.cjs')],{env,encoding:'utf8',windowsHide:true,timeout:240000});
 console.log('--- updater process (exit '+child.status+') ---');console.log((child.stdout||'')+(child.stderr||''));
 const log=path.join(userData,mode==='fast'?'updates-fast':'updates','updater.log');
 console.log('--- updater.log ---');console.log(fs.existsSync(log)?fs.readFileSync(log,'utf8'):'(none)');
 // Wait for the detached helper to finish and report.
 const resultFile=path.join(userData,mode==='fast'?'updates-fast':'updates',mode==='fast'?'apply-fast-update.json.result':'apply-update.json.result');
 let result=null;for(let i=0;i<240&&!result;i++){try{result=JSON.parse(fs.readFileSync(resultFile,'utf8').replace(/^\uFEFF/,''));}catch(_){await sleep(500);}}
 console.log('--- helper result ---',JSON.stringify(result));
 let pass=false,detail='';
 if(result&&result.ok){
  if(mode==='fast'){
   const root=env.PKMSVV_E2E_ROOT,pointer=fs.readFileSync(path.join(root,'current.txt'),'utf8').trim();
   const meta=JSON.parse(fs.readFileSync(path.join(root,pointer,'PKMSVV-FAST-APP.json'),'utf8'));
   pass=/^app-4001000-[a-f0-9]{32}$/.test(pointer)&&meta.build===4001000&&fs.existsSync(path.join(root,'app-4000000','PKMSVV.exe'))&&fs.existsSync(path.join(root,pointer,'PKMSVV.exe'));
   detail='pointer='+pointer+' build='+meta.build+' oldFolderKept='+fs.existsSync(path.join(root,'app-4000000','PKMSVV.exe'));
  }else{
   pass=sha(oldExe)===expectSha;detail='installed EXE sha256 '+(pass?'equals':'DIFFERS from')+' signed 4.1.0 digest; backup kept='+fs.existsSync(oldExe+'.pkmsvv-backup');
  }
 }
 // The helper restarts the game (launch:true). Give it time, then report and stop ONLY that new process.
 await sleep(8000);
 const exeName=mode==='fast'?'PKMSVV.exe':path.basename(oldExe);
 const list=cp.spawnSync('powershell.exe',['-NoProfile','-Command',`Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like '${work.replace(/'/g,"''")}*' } | ForEach-Object { "$($_.ProcessId)|$($_.ExecutablePath)" }`],{encoding:'utf8'}).stdout.trim().split(/\r?\n/).filter(Boolean);
 console.log('--- game processes started from the test folder ---');console.log(list.join('\n')||'(none)');
 const launched=list.length>0;
 for(const line of list){const pid=Number(line.split('|')[0]);if(pid)try{process.kill(pid);}catch(_){}}
 console.log(`RESULT mode=${mode} tree=${path.basename(tree)} helperOk=${!!(result&&result.ok)} installed=${pass} relaunched=${launched} ${detail}`);
 console.log(pass&&launched?'E2E_UPGRADE_PASS':'E2E_UPGRADE_FAIL');
 process.exit(pass&&launched?0:1);
})().catch(e=>{console.error(e);process.exit(1);});
