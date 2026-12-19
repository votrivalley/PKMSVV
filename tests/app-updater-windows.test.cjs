'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const data=Buffer.from('verified update fixture'),sha=crypto.createHash('sha256').update(data).digest('hex');
test('Windows replacement uses literal paths, preserves the old EXE and rejects tampered staging',async t=>{
 assert.equal(process.platform,'win32','Run this native check in the Windows job');
 const dir=await fs.promises.mkdtemp(path.join(os.tmpdir(),'pkmsvv-update-đường dẫn-'));t.after(()=>fs.promises.rm(dir,{recursive:true,force:true}));const target=path.join(dir,'game.exe'),candidate=path.join(dir,'new.exe'),file=path.join(dir,'apply.json');await fs.promises.writeFile(target,'old');await fs.promises.writeFile(candidate,data);
 await fs.promises.writeFile(file,JSON.stringify({target,candidate,sha256:sha,oldSha256:crypto.createHash('sha256').update('old').digest('hex'),pid:2147483000,build:2,launch:false}));require('node:child_process').execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.resolve('desktop/portable-update.ps1'),'-Config',file],{windowsHide:true,stdio:'pipe',encoding:'utf8'});assert.deepEqual(await fs.promises.readFile(target),data);assert.equal(await fs.promises.readFile(target+'.pkmsvv-backup','utf8'),'old');
 await fs.promises.writeFile(candidate,'tampered');assert.throws(()=>require('node:child_process').execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.resolve('desktop/portable-update.ps1'),'-Config',file],{windowsHide:true,stdio:'pipe',encoding:'utf8'}));assert.deepEqual(await fs.promises.readFile(target),data);
});


test('Portable helper waits for the exact acknowledgement before swapping files',async t=>{
 const dir=await fs.promises.mkdtemp(path.join(os.tmpdir(),'pkmsvv-handoff-'));
 t.after(()=>fs.promises.rm(dir,{recursive:true,force:true}));
 const target=path.join(dir,'old.exe'),candidate=path.join(dir,'new.exe'),file=path.join(dir,'install.json');
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 for(const ack of [null,'wrong','expected']){
  fs.writeFileSync(target,'old');fs.writeFileSync(candidate,data);
  for(const ext of ['.ready','.ack'])fs.rmSync(file+ext,{force:true});
  fs.writeFileSync(file,JSON.stringify({target,candidate,sha256:sha,oldSha256:crypto.createHash('sha256').update('old').digest('hex'),pid:2147483000,build:2,launch:false,handshake:'expected'}));
  const child=require('node:child_process').spawn('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.resolve('desktop/portable-update.ps1'),'-Config',file],{windowsHide:true,stdio:'ignore'});
  const ended=require('node:events').once(child,'exit');
  for(let i=0;i<120&&!fs.existsSync(file+'.ready');i++)await wait(100);
  assert.equal(fs.readFileSync(file+'.ready','utf8'),'expected');
  assert.equal(fs.readFileSync(target,'utf8'),'old');
  if(ack)fs.writeFileSync(file+'.ack',ack);
  const [code]=await ended;
  assert.equal(code===0,ack==='expected');
  assert.equal(fs.readFileSync(target,'utf8'),ack==='expected'?data.toString():'old');
 }
});
