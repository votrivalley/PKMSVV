'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),vm=require('node:vm'),fs=require('node:fs');
const api=require('../src/pkmsvv-giftcode.js');
const now=Date.parse('2026-12-08T01:00:00Z'),digest=crypto.createHash('sha256').update('QUADONATE').digest('hex'),id=n=>n.toString(16).padStart(32,'0');
const save=()=>({coins:100,tickets:{t1:3,t10:2},arenaGacha:{points:12,pulls:8},pkmsvvCoopLab:{coopCoins:20,machineUnlocked:false},owned:{25:true},shiny:{}});
test('QUADONATE credits all four existing wallets exactly once, no unlock',()=>{
 const s=save(),r=api.award(s,api.bundled,digest,now,id(1));assert.equal(r.ok,true);
 assert.deepEqual(r.rewards,{coins:50000,t10:10,arena:1000,coop:500});
 assert.deepEqual(s.tickets,{t1:3,t10:12});assert.equal(s.coins,50100);assert.deepEqual(s.arenaGacha,{points:1012,pulls:8});assert.deepEqual(s.pkmsvvCoopLab,{coopCoins:520,machineUnlocked:false});assert.deepEqual(s.owned,{25:true});
 const imported=JSON.parse(JSON.stringify(s));assert.equal(api.award(imported,api.bundled,digest,now,id(2)).reason,'claimed');assert.deepEqual(imported,s);
});
test('old save receives additive fields only, corrupt and overflowing wallets fail closed',()=>{
 const s={coins:0,tickets:{t1:0,t10:0}};assert.equal(api.award(s,api.bundled,digest,now,id(1)).ok,true);assert.deepEqual(s.arenaGacha,{points:1000});assert.deepEqual(s.pkmsvvCoopLab,{coopCoins:500});
 for(const bad of [{...save(),coins:Number.MAX_SAFE_INTEGER},{...save(),tickets:[]},{...save(),pkmsvvCoopLab:{coopCoins:-1}},{...save(),[api.KEY]:{'__bad':'bad'}}]){
 const before=JSON.stringify(bad);assert.equal(api.award(bad,api.bundled,digest,now,id(1)).ok,false);assert.equal(JSON.stringify(bad),before);}
});
test('expiry, group aliases, personal profile, unknown codes and malformed catalogues',()=>{
 const s=save(),other='f'.repeat(64),c=structuredClone(api.bundled);c.entries.push({...c.entries[0],digest:other});
 assert.equal(api.award(s,c,digest,now,id(1)).ok,true);
 assert.equal(api.award(s,c,other,now,id(2)).reason,'claimed');
 c.entries[1].group='personal-test';c.entries[1].profile=id(7);c.entries[1].until=now+1000;
 assert.equal(api.award(s,c,other,now,id(2)).reason,'profile');s[api.PROFILE]=id(7);
 assert.equal(api.award(s,c,other,now+1000,id(2)).reason,'expired');assert.equal(api.award(s,c,other,now,id(2)).ok,true);
 c.entries[1].rewards.coins=-1;assert.equal(api.catalog(c),null);assert.equal(api.normalize(' quadonate '),'QUADONATE');assert.equal(api.normalize('<script>'),null);
 assert.equal(api.award(save(),api.bundled,'a'.repeat(64),now,id(1)).reason,'unknown');
});
test('receipt loss or same-group different redemption is incompatible; old save migration is additive',()=>{
 const old=save(),a=save(),b=save();api.award(a,api.bundled,digest,now,id(1));api.award(b,api.bundled,digest,now,id(2));
 assert.equal(api.retains(a,old),true);assert.equal(api.retains(old,a),false);assert.equal(api.retains(b,a),false);
 const merge=require('../src/pkmsvv-progression-merge.js');assert.throws(()=>merge.apply(structuredClone(old),old,a));assert.throws(()=>merge.apply(structuredClone(b),b,a));assert.equal(merge.apply(structuredClone(a),a,old)[api.KEY][api.bundled.entries[0].group],a[api.KEY][api.bundled.entries[0].group]);
});
test('real Shop.transaction rolls back both wallets and receipt on rejected commit',()=>{
 const s=save(),G={DB:{save:s,guest:false,commit:()=>false}};vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../src/kecleon/upstream/data/shop.js'),'utf8'),{G});
 const before=JSON.stringify(s);assert.equal(G.Shop.transaction('giftcode-claim',draft=>api.award(draft,api.bundled,digest,now,id(1))),null);assert.equal(JSON.stringify(s),before);
 G.DB.commit=()=>true;assert.equal(G.Shop.transaction('giftcode-claim',draft=>api.award(draft,api.bundled,digest,now,id(1))).ok,true);
});
