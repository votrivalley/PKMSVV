'use strict';
// One verified app tree, two ZIP layouts. Existing Fast v1 clients require
// the legacy archive root; fresh players receive a clean GUI EXE + GameData.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const cfg=require('../config/update-channel.json'),version=require('../package.json').version;
const root=path.resolve('dist/fast-start-package'),fresh=path.resolve('dist/fast-start-fresh'),name='app-'+cfg.build,app=path.join(root,name),out=path.resolve('dist/lan-windows'),source=path.join(out,'win-unpacked');
const basename='PKMSVV-LAN-'+version+'-Windows-x64-Fast-Start',zip=path.join(out,basename+'-Update.zip'),installZip=path.join(out,basename+'.zip'),reportFile=path.resolve('dist/release-30-package-qa/windows.json');
const report=JSON.parse(fs.readFileSync(reportFile,'utf8')),commit=process.env.GITHUB_SHA;
assert.equal(process.platform,'win32');assert.match(commit||'',/^[a-f0-9]{40}$/);assert.equal(report.commit,commit);assert.ok(report.verifiedResourceFiles>1000);
for(const p of [root,fresh,zip,installZip])assert.ok(!fs.existsSync(p),'Use a fresh isolated package: '+p);
function assertPlainTree(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);assert.ok(!e.isSymbolicLink()&&(e.isDirectory()||e.isFile()),'Unexpected package path '+p);if(e.isDirectory())assertPlainTree(p);}}
assertPlainTree(source);
fs.mkdirSync(root,{recursive:true});fs.cpSync(source,app,{recursive:true,errorOnExist:true,force:false});
const executables=fs.readdirSync(app).filter(x=>/^Pokemon.*\.exe$/i.test(x));assert.equal(executables.length,1,'Expected one LAN executable');
fs.renameSync(path.join(app,executables[0]),path.join(app,'PKMSVV.exe'));
const compiler=['Framework64','Framework'].map(x=>path.join(process.env.SystemRoot,'Microsoft.NET',x,'v4.0.30319','csc.exe')).find(x=>fs.existsSync(x));
assert.ok(compiler,'Windows .NET Framework C# compiler required');
const launcher=path.join(app,'PKMSVV-Launcher.exe');
execFileSync(compiler,['/nologo','/target:winexe','/optimize+','/platform:anycpu','/reference:System.Web.Extensions.dll','/reference:System.Windows.Forms.dll','/win32icon:'+path.resolve('build/icon.ico'),'/out:'+launcher,path.resolve('desktop/FastLauncher.cs')],{stdio:'inherit',windowsHide:true,timeout:60000});
const pe=fs.readFileSync(launcher),offset=pe.readUInt32LE(0x3c);
assert.equal(pe.toString('ascii',0,2),'MZ');assert.equal(pe.toString('ascii',offset,offset+4),'PE\0\0');assert.equal(pe.readUInt16LE(offset+24+68),2,'Launcher must be Windows GUI subsystem, not console');
assert.ok(pe.length<1024*1024,'Launcher must be lightweight, never a self-extractor');
fs.writeFileSync(path.join(app,'PKMSVV-FAST-APP.json'),JSON.stringify({format:'PKMSVV-FAST-1',build:cfg.build,commit})+'\n');
fs.writeFileSync(path.join(root,'PKMSVV-FAST.txt'),'PKMSVV-FAST-1\n');fs.writeFileSync(path.join(root,'current.txt'),name+'\n');
// Compatibility-only update archive, NOT the fresh player download.
// The 3000008 extractor rejects new top-level names; the new launcher lives
// INSIDE its signed app directory and is installed at root on next game boot.
for(const f of ['START-PKMSVV.cmd','start-fast.ps1'])fs.copyFileSync(path.join('desktop',f),path.join(root,f));
fs.writeFileSync(path.join(root,'README-FAST-START.txt'),'Internal signed update archive. Download the normal Fast Start ZIP for a new installation.\r\n','utf8');
const gameData=path.join(fresh,'GameData');
fs.mkdirSync(gameData,{recursive:true});
fs.cpSync(app,path.join(gameData,name),{recursive:true,errorOnExist:true,force:false});
for(const f of ['PKMSVV-FAST.txt','current.txt'])fs.copyFileSync(path.join(root,f),path.join(gameData,f));
fs.copyFileSync(launcher,path.join(fresh,'Pokemon Chuyen Sinh.exe'));
fs.writeFileSync(path.join(gameData,'README-FAST-START.txt'),[
 'POKÉMON CHUYỂN SINH — WINDOWS FAST START',
 'Giải nén toàn bộ ZIP, sau đó mở Pokemon Chuyen Sinh.exe ở thư mục ngoài. Không chạy trong trình xem ZIP.',
 'Giữ nguyên thư mục GameData bên cạnh EXE. Game mở trực tiếp, không giải nén lại.',
 'Game tự tải ZIP đã xác minh chữ ký; cập nhật khi thoát hoặc Áp dụng. EXE ngoài luôn mở phiên bản hiện tại.',
 'Save vẫn ở AppData/PKMSVV-LAN-Beta. Không xóa AppData.',
 'Khôi phục: đóng game, thay current.txt bằng nội dung previous.txt trong GameData nếu phiên bản trước còn đủ file.',
 'Chỉ xóa app-* cũ sau khi xác nhận bản mới hoạt động. Không xóa phiên bản trong current.txt.',
 'Build '+cfg.build+' | Commit '+commit
].join('\r\n')+'\r\n','utf8');
function pack(dir,dest,format){
 assertPlainTree(dir);
 execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::CreateFromDirectory($env:FAST_PACKAGE_ROOT,$env:FAST_PACKAGE_ZIP,[IO.Compression.CompressionLevel]::Optimal,$false)'],{env:{...process.env,FAST_PACKAGE_ROOT:dir,FAST_PACKAGE_ZIP:dest},stdio:'inherit',timeout:360000,windowsHide:true});
 const bytes=fs.statSync(dest).size;assert.ok(bytes>1000000&&bytes<=cfg.maxBytes);
 return {format,name:path.basename(dest),bytes,sha256:crypto.createHash('sha256').update(fs.readFileSync(dest)).digest('hex'),build:cfg.build,commit};
}
report.fastStart=pack(root,zip,'fast-start-v1');
report.fastStartFresh=pack(fresh,installZip,'fast-start-install-v1');
// Keep the EXE slot compatible with pre-4.1 Fast Start feed readers.
const setup=path.join(out,basename+'-Setup.exe'),stamp=path.resolve('dist/fast.sha');
fs.writeFileSync(stamp,report.fastStartFresh.sha256);
execFileSync(compiler,['/nologo','/target:winexe','/optimize+','/platform:x64','/reference:System.IO.Compression.dll','/reference:System.IO.Compression.FileSystem.dll','/reference:System.Windows.Forms.dll','/win32icon:'+path.resolve('build/icon.ico'),'/resource:'+installZip+',fast.zip','/resource:'+stamp+',fast.sha','/out:'+setup,path.resolve('desktop/FastSetup.cs')],{stdio:'inherit',windowsHide:true,timeout:120000});
execFileSync(setup,['--verify'],{windowsHide:true,timeout:120000});
report.exe={name:path.basename(setup),bytes:fs.statSync(setup).size,sha256:crypto.createHash('sha256').update(fs.readFileSync(setup)).digest('hex'),embeddedZip:report.fastStartFresh.sha256};
assert.ok(report.exe.bytes<=cfg.maxBytes);
report.fastLauncher={name:'Pokemon Chuyen Sinh.exe',bytes:pe.length,sha256:crypto.createHash('sha256').update(pe).digest('hex'),guiSubsystem:true,icon:'build/icon.ico',commit};
fs.writeFileSync(reportFile,JSON.stringify(report,null,2)+'\n');
console.log('FAST_START_PACKAGE='+JSON.stringify({update:report.fastStart,fresh:report.fastStartFresh,launcher:report.fastLauncher}));
