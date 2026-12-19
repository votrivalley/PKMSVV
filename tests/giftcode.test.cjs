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
 const alias=c.entries.at(-1);alias.group='personal-test';alias.profile=id(7);alias.until=now+1000;
 assert.equal(api.award(s,c,other,now,id(2)).reason,'profile');s[api.PROFILE]=id(7);
 assert.equal(api.award(s,c,other,now+1000,id(2)).reason,'expired');assert.equal(api.award(s,c,other,now,id(2)).ok,true);
 alias.rewards.coins=-1;assert.equal(api.catalog(c),null);assert.equal(api.normalize(' quadonate '),'QUADONATE');assert.equal(api.normalize('<script>'),null);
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

test('browser redemption uses the actual Shop transaction, storage freshness and no duplicate credit',async()=>{
 const path=require('node:path'),s=save(),key='ps.save.pkmsvv_offline',data=new Map([[key,JSON.stringify(s)],['ps.session',JSON.stringify('pkmsvv_offline')]]);
 let writes=0,allow=true;
 const localStorage={getItem:k=>data.get(k)??null,setItem(k,v){data.set(k,String(v));}};
 class FakeDate extends Date {static now(){return now;}}
 const G={DB:{save:s,mode:'local',guest:false,commit(){if(!allow)return false;writes++;localStorage.setItem(key,JSON.stringify(s));return true;}},Game:{state:'ui'},UI:{isOpen:id=>id==='scr-menu'}};
 const ctx=vm.createContext({G,localStorage,crypto:crypto.webcrypto,navigator:{onLine:false,locks:{request:async(_key,fn)=>fn()}},Date:FakeDate,TextEncoder,Uint8Array,atob,console,window:{}});
 for(const file of ['../src/kecleon/upstream/data/shop.js','../src/pkmsvv-giftcode.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),ctx);
 const before=JSON.stringify(s);allow=false;
 assert.equal((await G.PKMSVVGiftcode.redeem('QUADONATE')).reason,'save');assert.equal(JSON.stringify(s),before);assert.equal(writes,0);
 allow=true;assert.equal((await G.PKMSVVGiftcode.redeem(' quadonate071226 ')).ok,true);assert.equal(writes,1);assert.equal(s.coins,50100);
 assert.equal((await G.PKMSVVGiftcode.redeem('QUADONATE')).reason,'claimed');assert.equal(writes,1);
 const restored=JSON.parse(before);G.DB.save=restored;
 assert.equal((await G.PKMSVVGiftcode.redeem('QUADONATE')).reason,'save');assert.equal(restored.coins,100);assert.equal(writes,1);
 G.DB.save=s;const p=await G.PKMSVVGiftcode.profile();assert.match(p,/^[a-f0-9]{32}$/);assert.equal(await G.PKMSVVGiftcode.profile(),p);assert.equal(writes,2);
});

test('4.0 community gift survives export and cannot be claimed twice',()=>{
 const s=save(),key='c9dcfad606b6ba7c8b2a4a7109048ae70a850a53451f4ef3268fc8dd956ba555';
 assert.deepEqual(api.award(s,api.bundled,key,now,id(1)).rewards,{coins:40000,t10:4,arena:400,coop:400});
 const restored=JSON.parse(JSON.stringify(s));
 assert.equal(api.award(restored,api.bundled,key,now,id(2)).reason,'claimed');
 assert.deepEqual(restored,s);
});
test('eleven distinct bundled free gift groups, exact cumulative wallet totals, all claim once',()=>{
 const s={coins:0,tickets:{t10:0,t1:0},arenaGacha:{points:0},pkmsvvCoopLab:{coopCoins:0},owned:{25:true}};
 assert.equal(api.bundled.entries.length,12);assert.equal(new Set(api.bundled.entries.map(e=>e.group)).size,11);const seen=new Set();for(const [i,e] of api.bundled.entries.entries()){const result=api.award(s,api.bundled,e.digest,now,id(i+1));if(seen.has(e.group))assert.equal(result.reason,'claimed');else{assert.ok(result.ok);seen.add(e.group);}assert.equal(api.award(s,api.bundled,e.digest,now,id(100+i)).reason,'claimed');}
 assert.deepEqual([s.coins,s.tickets.t10,s.arenaGacha.points,s.pkmsvvCoopLab.coopCoins],[175000,28,2950,2820]);assert.deepEqual(s.owned,{25:true});assert.equal(s.pkmsvvCoopLab.machineUnlocked,undefined);
});

test('numbered thank-you code and legacy alias share a single reward in either order',()=>{
 const numbered=crypto.createHash('sha256').update('QUADONATE071226').digest('hex');
 for(const [first,second] of [[numbered,digest],[digest,numbered]]){const s=save();assert.equal(api.award(s,api.bundled,first,now,id(1)).ok,true);assert.equal(api.award(s,api.bundled,second,now,id(2)).reason,'claimed');assert.equal(s.coins,50100);assert.equal(s.pkmsvvCoopLab.coopCoins,520);}
});

test('public update announcement code matches exactly its original reward group',()=>{const h=crypto.createHash('sha256').update('CHUYENSINH716250').digest('hex'),s=save();const r=api.award(s,api.bundled,h,now,id(1));assert.equal(r.ok,true);assert.deepEqual(r.rewards,{coins:15000,t10:3,arena:300,coop:300});assert.ok(s[api.KEY]['community-2026-08']);assert.equal(api.award(s,api.bundled,h,now,id(2)).reason,'claimed');});

test('explicit legacy restore retains real destination ID without mutating wallets or original export',()=>{
 const prior={created:123,coins:100,pkmsvvGiftProfileV1:'a'.repeat(32)};
 const legacy={created:456,coins:263923,tickets:{t1:7,t10:3},owned:{25:{at:1}}};
 assert.equal(api.retains(legacy,prior),false,'old guard rejected this legitimate legacy import');
 const recovered=api.prepareRestore(legacy,prior);
 assert.deepEqual(recovered,{...legacy,pkmsvvGiftProfileV1:prior.pkmsvvGiftProfileV1});
 assert.equal(legacy.pkmsvvGiftProfileV1,undefined);
 assert.equal(api.retains(recovered,prior),true);
 const invalid={...legacy,pkmsvvGiftProfileV1:'invalid'};
 assert.equal(api.prepareRestore(invalid,prior),null);
 assert.equal(api.prepareRestore({...legacy,pkmsvvGiftProfileV1:'b'.repeat(32)},prior),null);
});
test('same-lineage explicit restore preserves non-repeatable gift receipts without re-award, never mixes conflicting profiles',()=>{
 const claim='1'.repeat(64)+':'+ '2'.repeat(32);
 const old={created:123,coins:50000,pkmsvvGiftProfileV1:'a'.repeat(32),pkmsvvGiftClaimsV1:{'community-test':claim}};
 const legacy={created:123,coins:300,tickets:{t10:1},arenaGacha:{points:4}};
 const repaired=api.prepareRestore(legacy,old);
 assert.equal(repaired.coins,300);assert.deepEqual(repaired.tickets,legacy.tickets);assert.deepEqual(repaired.arenaGacha,legacy.arenaGacha);
 assert.deepEqual(repaired.pkmsvvGiftClaimsV1,old.pkmsvvGiftClaimsV1);
 assert.equal(api.retains(repaired,old),true);
 assert.equal(api.prepareRestore({...legacy,created:124},old),null);
 assert.equal(api.prepareRestore({...legacy,pkmsvvGiftClaimsV1:{'community-test':'3'.repeat(64)+':'+ '4'.repeat(32)}},old),null);
 assert.equal(api.prepareRestore({...legacy,pkmsvvGiftClaimsV1:{'another-test':claim}},old),null);
});
