'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm');
const {installVerifiedPack}=require('../scripts/build-eternamax-qa.cjs');
const WANT=['Idle','Walk','Attack','Charge','Shoot'];
function fixture(t){
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'pkmsvv-eternamax-install-'));t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
 const meta=path.join(temp,'sprites-meta.js'),folder=path.join(temp,'assets','pokemon','90890'),original='G.SPRITE_META={890:{a:{}}};\n';
 fs.writeFileSync(meta,original);
 // Synthetic bytes exercise installation only, not source/geometry QA.
 const assets=Object.fromEntries(WANT.map(name=>[name,Buffer.from('fixture '+name)]));
 const a=Object.fromEntries(WANT.map(name=>[name,{w:16,h:16,n:1,r:8,d:[4],ax:8,ay:8}]));
 const args={meta,folder,a,assets,credits:'fixture credits CC_BY-NC_4'};
 return {args,meta,folder,original};
}
test('verified Eternamax install is stable across restore and repeated builds',t=>{
 const {args,meta,folder,original}=fixture(t);
 let result=installVerifiedPack(args);assert.equal(result.reusedAssets,false);assert.equal(result.reusedMetadata,false);
 const first=fs.readFileSync(meta,'utf8'),files=fs.readdirSync(folder).sort();
 const context={G:{}};vm.runInNewContext(first,context);
 assert.equal(context.G.PKMSVV_ETERNAMAX_ASSET.id,90890);
 assert.equal(context.G.SPRITE_META[90890].a.Idle.r,8);
 assert.equal(files.length,6);
 fs.writeFileSync(meta,original);
 const reordered={...args,a:Object.fromEntries(Object.entries(args.a).reverse()),assets:Object.fromEntries(Object.entries(args.assets).reverse())};
 result=installVerifiedPack(reordered);assert.equal(result.reusedAssets,true);assert.equal(result.reusedMetadata,false);assert.equal(fs.readFileSync(meta,'utf8'),first);
 result=installVerifiedPack(reordered);assert.equal(result.reusedMetadata,true);assert.equal(fs.readFileSync(meta,'utf8'),first);
 assert.deepEqual(fs.readdirSync(folder).sort(),files);
});
test('different sprite bytes are never overwritten',t=>{
 const {args,meta,folder,original}=fixture(t);installVerifiedPack(args);fs.writeFileSync(meta,original);
 const bad=path.join(folder,'Idle.png');fs.writeFileSync(bad,'different visual');
 assert.throws(()=>installVerifiedPack(args),/visual ID collision/);
 assert.equal(fs.readFileSync(bad,'utf8'),'different visual');assert.equal(fs.readFileSync(meta,'utf8'),original);
});
test('incomplete or foreign visual directory is never repaired by overwriting',t=>{
 const {args,meta,folder,original}=fixture(t);fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,'foreign.png'),'foreign');
 assert.throws(()=>installVerifiedPack(args),/unexpected or incomplete pack/);
 assert.deepEqual(fs.readdirSync(folder),['foreign.png']);assert.equal(fs.readFileSync(meta,'utf8'),original);
});
test('native metadata collision fails before creating assets',t=>{
 const {args,meta,folder}=fixture(t);const collision='G.SPRITE_META={"90890":{s:1}};';fs.writeFileSync(meta,collision);
 assert.throws(()=>installVerifiedPack(args),/visual metadata collision/);assert.equal(fs.existsSync(folder),false);assert.equal(fs.readFileSync(meta,'utf8'),collision);
});
test('duplicate appended metadata fails closed',t=>{
 const {args,meta,original}=fixture(t);installVerifiedPack(args);const snippet=fs.readFileSync(meta,'utf8').slice(original.length);fs.appendFileSync(meta,snippet);
 assert.throws(()=>installVerifiedPack(args),/duplicate generated metadata/);
});
