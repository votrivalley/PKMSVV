'use strict';
const test=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const core=require('../src/v4/prestige-core.cjs'),src=fs.readFileSync(path.join(__dirname,'../src/v4/box-preview.js'),'utf8');
function fixture(){
 const items=[{id:'b1-25-n',dex:25,shiny:false},{id:'b1-25-s',dex:25,shiny:true}];
 const s={pkmsvvBox:items,pkmsvvChapter10Done:true};
 const G={PKMSVVPrestigeV4:core,PKMSVVBoxHub:{valid:x=>x===s,item:(x,id)=>x.pkmsvvBox.find(y=>y.id===id)}};
 vm.runInNewContext(src,{G});return {s,items,api:G.PKMSVVV4BoxPreview};
}
test('Preview binds individual identity and real Rank, without creating or mutating data',()=>{
 const {s,items,api}=fixture(),before=JSON.stringify(s);
 a.equal(api.status(s,items[0],4).eligible,false);a.equal(api.status(s,items[0],5).eligible,true);
 a.equal(api.status(s,items[1],5).instanceId,'b1-25-s');a.equal(api.status(s,items[0],5).level,0);
 a.equal(JSON.stringify(s),before);
 s.pkmsvvV4Prestige={'b1-25-n':{...core.create('b1-25-n'),level:7}};
 const saved=JSON.stringify(s);
 a.equal(api.status(s,items[0],5).bonusBP,140);a.equal(api.status(s,items[1],5).bonusBP,0);
 a.equal(JSON.stringify(s),saved);
});
test('Malformed or mismatched records and unmigrated profiles fail closed',()=>{
 const {s,items,api}=fixture();
 s.pkmsvvV4Prestige={'b1-25-n':core.create('b1-25-s')};
 a.equal(api.status(s,items[0],5),null);
 a.equal(api.status({},items[0],5),null);
 s.pkmsvvV4Prestige=[];a.equal(api.status(s,items[0],5),null);
});
test('V4 installer is opt-in only and rejects public or unrelated CI',()=>{
 const {install}=require('../scripts/v4-install-preview.cjs');
 a.equal(install('/missing',{}),false);
 for(const env of [{PKMSVV_V4_PREVIEW:'1'},{PKMSVV_V4_PREVIEW:'1',PKMSVV_LAN_BUILD:'1',GITHUB_REF:'refs/heads/main'},{PKMSVV_V4_PREVIEW:'1',PKMSVV_LAN_BUILD:'1',PKMSVV_PUBLIC_WEB_APPROVED:'1'}])a.throws(()=>install('/missing',env),/isolated/);
});
test('Captured review inventory distinguishes IDs from proven implementations',()=>{
 const r=require('../data/v4/skill-review-20261215.json');
 a.equal(r.installedCount,281);a.equal(r.referenceCount,442);a.equal(r.exactMatches,278);a.equal(r.candidates.length,164);
 a.deepEqual(r.localOnly,['ember','giga-drain','leaf-storm']);a.equal(r.importAllowed,false);
 a.equal(r.strictProfileAudit.verified,76);a.equal(r.strictProfileAudit.reviewRequired.length,29);
 a.equal(new Set(r.candidates.map(x=>x.id)).size,164);a.ok(r.candidates.every(x=>x.status==='review-required'));
});
