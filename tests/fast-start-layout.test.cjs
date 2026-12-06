'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {resolveFastInstallation,folderBuild,makeFastPlan}=require('../desktop/fast-update.cjs');
test('Only the current, marked Fast Start directory can prepare a signed ZIP installation',async t=>{
 const root=await fs.promises.mkdtemp(path.join(os.tmpdir(),'pkmsvv-fast-'));t.after(()=>fs.promises.rm(root,{recursive:true,force:true}));
 const name='app-10',dir=path.join(root,name),exe=path.join(dir,'PKMSVV.exe'),commit='a'.repeat(40);
 fs.mkdirSync(path.join(dir,'resources'),{recursive:true});fs.writeFileSync(exe,'exe');fs.writeFileSync(path.join(dir,'resources','app.asar'),'asar');
 fs.writeFileSync(path.join(root,'PKMSVV-FAST.txt'),'PKMSVV-FAST-1\n');fs.writeFileSync(path.join(root,'current.txt'),name+'\n');
 fs.writeFileSync(path.join(dir,'PKMSVV-FAST-APP.json'),JSON.stringify({format:'PKMSVV-FAST-1',build:10,commit}));
 const installation=resolveFastInstallation(exe,10);assert.equal(installation.root,root);assert.equal(folderBuild('app-11-'+'b'.repeat(32)),11);
 for(const n of ['../app-10','app-0','app-10/evil','app-10-xyz','app-999999999999999999999'])assert.equal(folderBuild(n),0);
 assert.equal(resolveFastInstallation(exe,11),null);
 const ready={file:path.join(root,'new.zip'),manifest:{build:11,commit:'b'.repeat(40)},sha256:'c'.repeat(64),bytes:42};
 const plan=await makeFastPlan({installation,ready,directory:root,pid:123,launch:true});
 const config=JSON.parse(fs.readFileSync(plan.config,'utf8'));assert.equal(config.oldName,name);assert.equal(config.build,11);assert.equal(config.launch,true);
 await assert.rejects(()=>makeFastPlan({installation,ready:{...ready,file:path.join(root,'new.exe')},directory:root}),/Invalid/);
 fs.writeFileSync(path.join(root,'current.txt'),'app-11\n');assert.equal(resolveFastInstallation(exe,10),null);
 await assert.rejects(()=>makeFastPlan({installation,ready,directory:root}),/changed/);
});
