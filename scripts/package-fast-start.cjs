'use strict';
// Package the exact already-verified win-unpacked tree; never recompile gameplay.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const cfg=require('../config/update-channel.json'),version=require('../package.json').version;
const root=path.resolve('dist/fast-start-package'),name='app-'+cfg.build,app=path.join(root,name),out=path.resolve('dist/lan-windows'),source=path.join(out,'win-unpacked');
const zip=path.join(out,'PKMSVV-LAN-'+version+'-Windows-x64-Fast-Start.zip'),reportFile=path.resolve('dist/release-30-package-qa/windows.json');
const report=JSON.parse(fs.readFileSync(reportFile,'utf8')),commit=process.env.GITHUB_SHA;
assert.equal(process.platform,'win32');assert.match(commit||'',/^[a-f0-9]{40}$/);assert.equal(report.commit,commit);assert.ok(report.verifiedResourceFiles>1000);
assert.ok(!fs.existsSync(root)&&!fs.existsSync(zip),'Use a fresh isolated package directory');
function assertPlainTree(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);assert.ok(!e.isSymbolicLink()&&(e.isDirectory()||e.isFile()),'Unexpected package path '+p);if(e.isDirectory())assertPlainTree(p);}}
assertPlainTree(source);
fs.mkdirSync(root,{recursive:true});fs.cpSync(source,app,{recursive:true,errorOnExist:true,force:false});
const executables=fs.readdirSync(app).filter(x=>/^Pokemon.*\.exe$/i.test(x));assert.equal(executables.length,1,'Expected one LAN executable');
fs.renameSync(path.join(app,executables[0]),path.join(app,'PKMSVV.exe'));
fs.writeFileSync(path.join(app,'PKMSVV-FAST-APP.json'),JSON.stringify({format:'PKMSVV-FAST-1',build:cfg.build,commit})+'\n');
fs.writeFileSync(path.join(root,'PKMSVV-FAST.txt'),'PKMSVV-FAST-1\n');fs.writeFileSync(path.join(root,'current.txt'),name+'\n');
for(const f of ['START-PKMSVV.cmd','start-fast.ps1'])fs.copyFileSync(path.join('desktop',f),path.join(root,f));
fs.writeFileSync(path.join(root,'README-FAST-START.txt'),[
 'POKÉMON CHUYỂN SINH — WINDOWS FAST START',
 'Giải nén TOÀN BỘ ZIP vào một thư mục riêng có quyền ghi. Không chạy trong trình xem ZIP.',
 'Mở START-PKMSVV.cmd (có thể tạo shortcut tới file này). Không di chuyển riêng PKMSVV.exe.',
 'Game tự tải ZIP đã xác minh chữ ký; khi thoát hoặc Áp dụng, bản mới được giải nén vào thư mục phiên bản mới.',
 'Luôn dùng START-PKMSVV.cmd để mở đúng phiên bản sau mỗi lần cập nhật. Không mở EXE trong các thư mục cũ.',
 'Save vẫn ở AppData/PKMSVV-LAN-Beta; không nằm trong các thư mục app-*. Không xóa AppData.',
 'Bản trước được giữ để khôi phục. Nếu bản mới không chạy, đóng game rồi thay nội dung current.txt bằng nội dung previous.txt nếu thư mục cũ còn đủ file; mở lại START-PKMSVV.cmd.',
 'Có thể xóa thư mục phiên bản cũ sau khi xác nhận bản mới hoạt động; không xóa thư mục được ghi trong current.txt. Không xóa bản trước nếu còn cần khôi phục.',
 'Build '+cfg.build+' | Commit '+commit
].join('\r\n')+'\r\n','utf8');
execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::CreateFromDirectory($env:FAST_PACKAGE_ROOT,$env:FAST_PACKAGE_ZIP,[IO.Compression.CompressionLevel]::Optimal,$false)'],{env:{...process.env,FAST_PACKAGE_ROOT:root,FAST_PACKAGE_ZIP:zip},stdio:'inherit',timeout:360000});
const bytes=fs.statSync(zip).size;assert.ok(bytes>1000000&&bytes<=cfg.maxBytes);
const sha256=crypto.createHash('sha256').update(fs.readFileSync(zip)).digest('hex');
report.fastStart={format:'fast-start-v1',name:path.basename(zip),bytes,sha256,build:cfg.build,commit};
fs.writeFileSync(reportFile,JSON.stringify(report,null,2)+'\n');
console.log('FAST_START_PACKAGE='+JSON.stringify(report.fastStart));
