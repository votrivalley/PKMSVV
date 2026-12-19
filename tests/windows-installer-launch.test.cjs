'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{EventEmitter}=require('node:events');
const {launchInstaller,strategies,UpdateInstallError}=require('../desktop/installer-launch.cjs');
const tmp=async t=>{const dir=await fs.promises.mkdtemp(path.join(os.tmpdir(),'pkmsvv-launch-đường dẫn '));t.after(()=>fs.promises.rm(dir,{recursive:true,force:true}));return dir;};
// Fake child processes: behaviour is decided per strategy id.
function fake(dir,config,handshake,behaviour){
 const calls=[];
 const spawnImpl=(file,args,opts)=>{
  const child=new EventEmitter();child.exitCode=null;child.unref=()=>{};child.kill=()=>{child.killed=true;};
  const id=/cmd\.exe$/i.test(file)?'cmd-detached':args.includes('-EncodedCommand')?'wmi':'detached';
  calls.push({id,file,args,opts});
  setImmediate(()=>{
   const b=behaviour[id]||{};
   if(b.spawnError){child.emit('error',Object.assign(new Error('x'),{code:b.spawnError}));return;}
   child.emit('spawn');
   if(b.exit!==undefined)setTimeout(()=>{child.exitCode=b.exit;child.emit('exit',b.exit,null);if(b.result)fs.writeFileSync(config+'.result',JSON.stringify(b.result));},20);
   if(b.ready)setTimeout(()=>fs.writeFileSync(config+'.ready',handshake),20);
  });
  return child;
 };
 return {spawnImpl,calls};
}
const setup=async t=>{const dir=await tmp(t),config=path.join(dir,'plan.json'),script=path.join(dir,'apply.ps1');fs.writeFileSync(config,'{}');fs.writeFileSync(script,'');return {dir,config,script};};
test('the first strategy that answers the handshake wins and is acknowledged',async t=>{
 const {dir,config,script}=await setup(t),handshake='h1';
 const f=fake(dir,config,handshake,{detached:{ready:true}});
 const r=await launchInstaller({script,config,handshake,dir,spawnImpl:f.spawnImpl,pollMs:5});
 assert.equal(r.strategy,'detached');assert.equal(fs.readFileSync(config+'.ack','utf8'),handshake);assert.equal(f.calls.length,1);
 for(const c of f.calls)assert.equal(c.opts.windowsHide,true);
 assert.equal(f.calls[0].opts.detached,true,'helper must outlive the game (non-detached children are killed with their parent)');
});
test('PowerShell that exits 0 without running (Windows DETACHED_PROCESS regression) falls back to cmd.exe',async t=>{
 const {dir,config,script}=await setup(t),handshake='h2';
 const f=fake(dir,config,handshake,{detached:{exit:0},'cmd-detached':{ready:true}});
 const r=await launchInstaller({script,config,handshake,dir,spawnImpl:f.spawnImpl,pollMs:5,exists:()=>true});
 assert.equal(r.strategy,'cmd-detached');assert.deepEqual(r.attempts.map(a=>a.strategy),['detached','cmd-detached']);assert.equal(r.attempts[0].exit,0);
 assert.match(f.calls[1].args[3],/^""[^"]*powershell\.exe" .* -File ".*apply\.ps1" -Config ".*plan\.json""$/,'cmd line keeps Unicode/space paths quoted');
});
test('wmi launcher may exit 0 while the helper keeps running',async t=>{
 const {dir,config,script}=await setup(t),handshake='h3';
 const f=fake(dir,config,handshake,{detached:{exit:0},'cmd-detached':{exit:1},wmi:{exit:0,ready:true}});
 const r=await launchInstaller({script,config,handshake,dir,spawnImpl:f.spawnImpl,pollMs:5,exists:()=>true});
 assert.equal(r.strategy,'wmi');
});
test('a failure reported by the helper itself stops the fallbacks and keeps its message',async t=>{
 const {dir,config,script}=await setup(t),handshake='h4';
 const f=fake(dir,config,handshake,{detached:{exit:1,result:{ok:false,code:'UPD-F02',error:'Invalid managed path'}}});
 await assert.rejects(launchInstaller({script,config,handshake,dir,spawnImpl:f.spawnImpl,pollMs:5,exists:()=>true}),e=>e instanceof UpdateInstallError&&e.code==='UPD-W06'&&/Invalid managed path/.test(e.message)&&/Trình cài/.test(e.message));
 assert.equal(f.calls.length,1);
});
test('every strategy exiting silently yields UPD-W03 with the attempts for the log',async t=>{
 const {dir,config,script}=await setup(t),handshake='h5';
 const f=fake(dir,config,handshake,{detached:{exit:0},'cmd-detached':{exit:0},wmi:{exit:3}});
 await assert.rejects(launchInstaller({script,config,handshake,dir,spawnImpl:f.spawnImpl,pollMs:5,exists:()=>true}),e=>e.code==='UPD-W03'&&e.detail.attempts.length===3&&/tried detached\+cmd-detached\+wmi/.test(e.message));
});
test('refusal to start (antivirus/policy) gives UPD-W02, a silent helper gives UPD-W04 and is killed',async t=>{
 let {dir,config,script}=await setup(t);
 let f=fake(dir,config,'h6',{detached:{spawnError:'EPERM'},'cmd-detached':{spawnError:'EACCES'},wmi:{spawnError:'EPERM'}});
 await assert.rejects(launchInstaller({script,config,handshake:'h6',dir,spawnImpl:f.spawnImpl,pollMs:5,exists:()=>true}),e=>e.code==='UPD-W02');
 f=fake(dir,config,'h7',{detached:{}});let child;
 const spy=(...a)=>{child=f.spawnImpl(...a);return child;};
 await assert.rejects(launchInstaller({script,config,handshake:'h7',dir,spawnImpl:spy,pollMs:5,timeoutMs:60,list:strategies({script,config,exists:()=>false}).slice(0,1)}),e=>e.code==='UPD-W04');
 assert.equal(child.killed,true);
});
test('cmd.exe strategy is skipped for paths cmd would expand and handshake text is compared exactly',async t=>{
 const list=strategies({script:'C:\\a%PATH%\\x.ps1',config:'C:\\a%PATH%\\x.json',exists:()=>true});
 assert.deepEqual(list.map(s=>s.id),['detached','wmi']);
 const {dir,config,script}=await setup(t);
 const f=fake(dir,config,'right',{detached:{ready:true}});
 await assert.rejects(launchInstaller({script,config,handshake:'different',dir,spawnImpl:f.spawnImpl,pollMs:5,timeoutMs:80,list:strategies({script,config,exists:()=>false}).slice(0,1)}),e=>e.code==='UPD-W04');
});
test('PowerShell helpers write coded UTF-8 results, never touch the old install on failure',async t=>{
 if(process.platform!=='win32')return t.skip('Windows only');
 const {execFileSync,spawnSync}=require('node:child_process');
 const dir=await tmp(t),target=path.join(dir,'game.exe'),candidate=path.join(dir,'new.exe'),config=path.join(dir,'p.json');
 fs.writeFileSync(target,'old');fs.writeFileSync(candidate,'new');
 fs.writeFileSync(config,JSON.stringify({target,candidate,sha256:'0'.repeat(64),oldSha256:'1'.repeat(64),pid:2147483000,build:2,launch:false}));
 const r=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.resolve(__dirname,'..','desktop','portable-update.ps1'),'-Config',config],{windowsHide:true,encoding:'utf8'});
 assert.equal(r.status,1);
 const result=JSON.parse(fs.readFileSync(config+'.result','utf8'));
 assert.equal(result.ok,false);assert.equal(result.code,'UPD-P03');assert.match(result.error,/Candidate changed/);
 assert.equal(fs.readFileSync(target,'utf8'),'old');
 assert.equal(fs.existsSync(target+'.pkmsvv-new'),false);
 fs.writeFileSync(config,'{not json');
 const bad=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.resolve(__dirname,'..','desktop','fast-update.ps1'),'-Config',config],{windowsHide:true,encoding:'utf8'});
 assert.equal(bad.status,1);assert.equal(JSON.parse(fs.readFileSync(config+'.result','utf8')).code,'UPD-F01');
});
test('rescue folder ships the exact current fast-update.ps1',()=>{
 const norm=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');
 assert.equal(norm(path.join(__dirname,'..','tools','windows-rescue-4.1','fast-update.ps1')),norm(path.join(__dirname,'..','desktop','fast-update.ps1')));
});
test('Portable EXE no longer self-updates: only Fast Start is a supported Windows updater mode',()=>{
 const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'../desktop/native-updater.cjs'),'utf8');
 require('node:assert/strict').match(src,/const supported=!!fast;/);
 require('node:assert/strict').doesNotMatch(src,/const supported=!!fast\|\|/);
});
