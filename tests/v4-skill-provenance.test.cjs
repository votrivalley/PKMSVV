'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const records=require('../data/v4/skill-provenance.json');
const {verify,review}=require('../scripts/v4-skill-provenance.cjs');
const profiles=[1,2,3,4].flatMap(i=>require('../data/qa/december-moves-wave'+i+'.json').profiles);
test('105 pinned skill profiles, including 11 from a second version',()=>{
 verify(records);
 for(const change of [{stats:{cd:9}},{kind:'ice'},{only:[25]},{type:'water'}]){
  const altered=profiles.map(p=>p.id==='bitter-blade'?{...p,...change}:p);
  assert.throws(()=>verify(records,altered));
 }
 const copy=structuredClone(records);delete copy[1].rows['dual-chop'];
 assert.throws(()=>verify(copy));
});
test('a public mismatch cannot be concealed by archived matches',()=>{
 const wave1=profiles.map(p=>({...p,listed:true,categoryMatches:true,kind:p.kind==='meteor'?'Meteors':p.kind}));
 assert.deepEqual(review({wave1}).pageConflicts,[]);
 const row=wave1.find(r=>r.id==='assurance');row.sourceRow=true;row.profileMatches=false;
 assert.deepEqual(review({wave1}).pageConflicts,['assurance']);
 assert.equal(review({wave1}).publishAllowed,false);
});

test('V4 Wildbolt Storm follows bfbcb2e302 without changing the prior release',()=>{
 const installer=require('../scripts/install-december-moves-qa.cjs');
 const old=profiles.find(x=>x.id==='wildbolt-storm');
 const current=installer.v4BaseProfiles().find(x=>x.id===old.id);
 assert.deepEqual(current.stats,{cd:1.5,dmg:30,count:5,radius:46});
 assert.match(current.vi,/năm tia/);assert.match(current.en,/five lightning/);
 assert.ok(installer.render(true).includes(JSON.stringify(current)));
 assert.equal(old.stats.count,6);assert.ok(installer.render(false).includes(JSON.stringify(old)));
});
