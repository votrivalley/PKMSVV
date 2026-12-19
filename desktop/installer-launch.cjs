'use strict';
// Starts the Windows update helper (PowerShell) and waits for its handshake.
//
// Root cause this module exists for (reproduced 2026-12-19 on Windows 11
// build 26300, Windows PowerShell 5.1.26100.9818): powershell.exe started with
// DETACHED_PROCESS (Node's `detached:true`) silently exits with code 0 within
// ~80 ms WITHOUT running the script. The old updater only saw "the child
// exited" and reported "Windows installer did not start". The helper is now
// started with a hidden console first (CREATE_NO_WINDOW), falls back to a
// detached cmd.exe wrapper, logs the exact result of every attempt and returns
// a stable error code that the UI/log can show.
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');

class UpdateInstallError extends Error{
 constructor(code,en,vi,detail={}){
  super(`${code}: ${en} / ${vi}`);
  this.name='UpdateInstallError';this.code=code;this.en=en;this.vi=vi;this.detail=detail;
 }
}
const CODES={
 'UPD-W01':['Windows PowerShell was not found.','Không tìm thấy Windows PowerShell.'],
 'UPD-W02':['Windows refused to start the installer (antivirus, permissions or policy).','Windows từ chối chạy trình cài (diệt virus, quyền hoặc chính sách).'],
 'UPD-W03':['The installer closed before it was ready.','Trình cài đã đóng trước khi sẵn sàng.'],
 'UPD-W04':['The installer did not answer in time.','Trình cài không phản hồi kịp.'],
 'UPD-W05':['The update plan could not be written.','Không ghi được kế hoạch cập nhật.'],
 'UPD-W06':['The installer reported a failure.','Trình cài báo lỗi.']
};
const systemRoot=()=>process.env.SystemRoot||process.env.windir||'C:\\Windows';
const powershellPath=()=>path.join(systemRoot(),'System32','WindowsPowerShell','v1.0','powershell.exe');
const cmdPath=()=>path.join(systemRoot(),'System32','cmd.exe');
const psArgs=(script,config)=>['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',script,'-Config',config];

// Ordered launch strategies. The helper MUST outlive the game: Node on Windows
// kills non-detached children when the parent exits (libuv job object), so a
// plain hidden child is not an option.
//  1. detached        - the historical path (works on most Windows builds)
//  2. cmd-detached    - detached cmd.exe starts PowerShell; avoids the DETACHED_PROCESS
//                       PowerShell regression above. Skipped if a path contains % or ".
//  3. wmi             - a short-lived hidden PowerShell asks WMI (Win32_Process.Create)
//                       to start the helper outside of the game's job object.
function strategies({script,config,exists=fs.existsSync}={}){
 const ps=exists(powershellPath())?powershellPath():'powershell.exe';
 const args=psArgs(script,config);
 const list=[{id:'detached',file:ps,args,detached:true,verbatim:false}];
 const plainPaths=!/[%\r\n"]/.test(script+config+ps);
 if(plainPaths&&exists(cmdPath())){
  const line='""'+ps+'" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "'+script+'" -Config "'+config+'""';
  list.push({id:'cmd-detached',file:cmdPath(),args:['/d','/s','/c',line],detached:true,verbatim:true});
 }
 const q=value=>"'"+String(value).replace(/'/g,"''")+"'";
 const program='$cl='+q('"'+ps+'" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "'+script+'" -Config "'+config+'"')+';'
  +'$wd='+q(path.dirname(script))+';'
  +'$si=New-CimInstance -ClassName Win32_ProcessStartup -ClientOnly -Property @{ShowWindow=[uint16]0};'
  +'$r=Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{CommandLine=$cl;CurrentDirectory=$wd;ProcessStartupInformation=$si};'
  +'if($r.ReturnValue -ne 0){exit 3}';
 list.push({id:'wmi',file:ps,args:['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-EncodedCommand',Buffer.from(program,'utf16le').toString('base64')],detached:false,verbatim:false,launcher:true});
 return list;
}
// The restarted game must not inherit a debugging switch that would turn it into a plain Node process.
const cleanEnv=()=>{const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;return env;};
const tail=file=>{try{return fs.readFileSync(file,'utf8').replace(/\u0000/g,'').slice(-500);}catch(_){return '';}};
function readResult(config){
 try{return JSON.parse(fs.readFileSync(config+'.result','utf8').replace(/^\uFEFF/,''));}catch(_){return null;}
}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function launchInstaller({script,config,handshake,dir,log=()=>{},timeoutMs=45000,pollMs=100,spawnImpl=spawn,exists=fs.existsSync,list}={}){
 const attempts=[],plan=list||strategies({script,config,exists});
 const stdoutLog=path.join(dir,'installer-launch.log');
 for(const strategy of plan){
  const record={strategy:strategy.id};attempts.push(record);
  let fd=null,child;
  try{
   fd=fs.openSync(stdoutLog,'a');
   child=spawnImpl(strategy.file,strategy.args,{cwd:dir,detached:strategy.detached,windowsHide:true,windowsVerbatimArguments:!!strategy.verbatim,stdio:['ignore',fd,fd],env:cleanEnv()});
  }catch(error){
   record.spawnError=error.code||error.message;log({event:'spawn-throw',...record});
   if(fd!==null)try{fs.closeSync(fd);}catch(_){}
   continue;
  }
  try{
   await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject);});
  }catch(error){
   record.spawnError=error.code||error.message;log({event:'spawn-error',...record});
   try{fs.closeSync(fd);}catch(_){}
   continue;
  }
  try{fs.closeSync(fd);}catch(_){}
  let exited=null;child.once('exit',(code,signal)=>{exited={code,signal};});
  const started=Date.now();let ready=false;
  while(true){
   try{if(fs.readFileSync(config+'.ready','utf8')===handshake){ready=true;break;}}catch(e){if(e.code!=='ENOENT')throw e;}
   if((exited||child.exitCode!==null)&&!(strategy.launcher&&(exited?exited.code:child.exitCode)===0))break;
   if(Date.now()-started>timeoutMs)break;
   await sleep(pollMs);
  }
  if(ready){
   fs.writeFileSync(config+'.ack.tmp',handshake);fs.renameSync(config+'.ack.tmp',config+'.ack');
   child.unref();record.ok=true;record.ms=Date.now()-started;log({event:'ready',...record});
   return {strategy:strategy.id,attempts};
  }
  // The helper may have explained itself in its own result file.
  const result=readResult(config);
  record.exit=exited?exited.code:child.exitCode;record.ms=Date.now()-started;record.output=tail(stdoutLog);
  if(!exited&&child.exitCode===null||strategy.launcher&&(exited?exited.code:child.exitCode)===0){
   try{child.kill();}catch(_){}
   record.timeout=true;log({event:'timeout',...record});
   throw new UpdateInstallError('UPD-W04',...CODES['UPD-W04'],{attempts});
  }
  if(result&&result.ok===false){
   record.helper=String(result.error||'').slice(0,300);log({event:'helper-failed',...record});
   throw new UpdateInstallError('UPD-W06',`${CODES['UPD-W06'][0]} (${record.helper})`,CODES['UPD-W06'][1],{attempts});
  }
  log({event:'exited-early',...record});
 }
 const last=attempts[attempts.length-1]||{};
 if(attempts.every(a=>a.spawnError)){
  throw new UpdateInstallError(attempts.some(a=>a.spawnError==='ENOENT')&&!exists(powershellPath())?'UPD-W01':'UPD-W02',...CODES[attempts.some(a=>a.spawnError==='ENOENT')&&!exists(powershellPath())?'UPD-W01':'UPD-W02'],{attempts});
 }
 throw new UpdateInstallError('UPD-W03',`${CODES['UPD-W03'][0]} (exit ${last.exit}, tried ${attempts.map(a=>a.strategy).join('+')})`,CODES['UPD-W03'][1],{attempts});
}
module.exports={launchInstaller,strategies,UpdateInstallError,CODES,powershellPath};
