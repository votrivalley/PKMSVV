'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const api=require('../scripts/online-beta-legacy-migration.cjs');
function cases(api,assert){
 const legacy='pkmsvv-b84d2',beta='pkmsvv-online-beta-test';
 const clone=x=>JSON.parse(JSON.stringify(x));
 const fixture=()=>({v:7,updatedAt:{seconds:123,nanoseconds:0},ban:true,save:{
  name:'Synthetic QA',starter:722,partner:722,partnerShiny:true,created:1000,updated:2000,
  owned:{722:{at:1000,from:'starter'},150:{at:1234}},shiny:{722:{at:1235}},
  coins:13579,tickets:{t1:17,t10:2},bag:{blankTm:3},pupg:{722:{atk:4}},ptm:{722:['surf']},
  pstart:{722:'surf'},stats:{runs:39,totalKills:20981},ach:{own1:100},
  pkmsvvChapter1Seen:true,pkmsvvChapterPurpleRewards:{0:true,1:true},
  pkmsvvIncubator:{serial:1,active:'egg-1',eggs:{'egg-1':{dex:175,kills:80}},hatched:{}},
  pkmsvvRegionalOwnershipQA:{schema:1,entries:[]},unknownOldExtension:{nested:[1,'keep',null]},
  _webSession:'a'.repeat(48)
 }});
 function mock(){
  const sourceMap=new Map([['saves/legacy-uid',fixture()]]),targetMap=new Map();
  let legacyWrites=0, targetWrites=0,tail=Promise.resolve(),readSource=0,failWrite=false;
  const snap=(store,key)=>({exists:store.has(key),data:()=>clone(store.get(key))});
  const db=(store,isSource)=>({
   collection:c=>({doc:id=>({key:c+'/'+id,get:async()=>{if(isSource)readSource++;return snap(store,c+'/'+id);}})}),
   runTransaction:fn=>{
    if(isSource){legacyWrites++;throw Error('legacy transaction not allowed');}
    const task=tail.then(async()=>{
     const pending=new Map();
     const result=await fn({get:async r=>snap(store,r.key),create:(r,v)=>{if(store.has(r.key)||pending.has(r.key))throw Error('exists');pending.set(r.key,clone(v));}});
     if(failWrite)throw Error('synthetic atomic transaction failure');
     for(const [k,v] of pending){store.set(k,v);targetWrites++;}
     return result;
    });
    tail=task.catch(()=>{});return task;
   }
  });
  function app(project,store,isSource,uid,googleId,provider='google.com',disabled=false){
   return {options:{projectId:project},firestore:()=>db(store,isSource),auth:()=>({
    verifyIdToken:async(token,checkRevoked)=>{assert.equal(checkRevoked,true);if(token!=='valid')throw Error('invalid or revoked token');return {uid,aud:project,firebase:{sign_in_provider:provider,identities:{'google.com':[googleId]}}};},
    getUser:async id=>({uid:id,disabled,providerData:[{providerId:'google.com',uid:googleId}]})
   })};
  }
  const sourceApp=app(legacy,sourceMap,true,'legacy-uid','google-123'),targetApp=app(beta,targetMap,false,'beta-uid','google-123');
  const args={sourceApp,targetApp,expectedTargetProject:beta,sourceIdToken:'valid',targetIdToken:'valid',consent:true,writeEnabled:true,serverTimestamp:()=>({seconds:456,nanoseconds:0})};
  return {sourceMap,targetMap,args,app,setFail:()=>{failWrite=true;},counts:()=>({legacyWrites,targetWrites,readSource})};
 }
 return [
  ['keeps every legacy game field and original version, removes only obsolete session token',()=>{
   const source=fixture(),before=clone(source),out=api.planLegacySave(source),expected=clone(before.save);delete expected._webSession;
   assert.deepEqual(out.save,expected);assert.equal(out.v,7);assert.equal(out.ban,true);assert.deepEqual(source,before);
  }],
  ['no free Pikachu, ticket, item, replayed achievement or rerolled egg during transfer',()=>{
   const out=api.planLegacySave(fixture()).save;
   assert.equal(out.owned[25],undefined);assert.equal(out.starter,722);assert.equal(out.partnerShiny,true);assert.equal(out.tickets.t10,2);assert.equal(out.pkmsvvIncubator.eggs['egg-1'].kills,80);assert.equal(out.pkmsvvChapterPurpleRewards[1],true);
  }],
  ['blocks unsafe fields, unsupported data and negative money without editing source',()=>{
   for(const patch of [{coins:-1},{tickets:{t10:-1}},{owned:[]},{bag:JSON.parse('{"__proto__":{"x":1}}')},{coins:NaN},{coins:1.5}]){
    const f=fixture();Object.assign(f.save,patch);assert.throws(()=>api.planLegacySave(f),/MIGRATION_/);
   }
   const f=fixture();f.unknown=true;assert.throws(()=>api.planLegacySave(f),/MIGRATION_UNKNOWN_DOCUMENT_SCHEMA/);
  }],
  ['blocks oversize and excessive nesting',()=>{
   const f=fixture();f.save.large='x'.repeat(850001);assert.throws(()=>api.planLegacySave(f),/MIGRATION_SAVE_TOO_LARGE/);
   delete f.save.large;let v={};for(let i=0;i<22;i++)v={x:v};f.save.deep=v;assert.throws(()=>api.planLegacySave(f),/MIGRATION_SAVE_DEPTH/);
  }],
  ['rejects legacy as destination and unconfigured/other projects',()=>{
   for(const [a,b,c] of [[legacy,legacy,legacy],['other',beta,beta],[legacy,beta,'other'],[legacy,'pkmsvv-offline-test','pkmsvv-offline-test']])assert.throws(()=>api.validateProject(a,b,c),/MIGRATION_PROJECT_BOUNDARY/);
  }],
  ['dry-run has zero writes even when consent or deployment gate is missing',async()=>{
   const m=mock();for(const patch of [{consent:false},{writeEnabled:false}]){
    assert.equal((await api.migrateLegacyOnline({...m.args,...patch})).status,'dry-run');
   }
   assert.equal(m.counts().targetWrites,0);assert.equal(m.counts().legacyWrites,0);assert.equal(m.targetMap.size,0);
  }],
  ['same Google identity can transfer across different Firebase UIDs; original and full backup identical',async()=>{
   const m=mock(),original=clone(m.sourceMap.get('saves/legacy-uid'));assert.equal((await api.migrateLegacyOnline(m.args)).status,'migrated');
   assert.deepEqual(m.sourceMap.get('saves/legacy-uid'),original);assert.deepEqual(m.targetMap.get('onlineBetaLegacyBackups/beta-uid'),original);
   const out=m.targetMap.get('saves/beta-uid');assert.equal(out.save._webSession,undefined);assert.equal(out.save.coins,13579);assert.equal(out.ban,true);assert.equal(m.counts().legacyWrites,0);assert.equal(m.counts().targetWrites,4);
  }],
  ['repeat import never overwrites new progress even if old source advances',async()=>{
   const m=mock();await api.migrateLegacyOnline(m.args);m.targetMap.get('saves/beta-uid').save.coins=7;m.sourceMap.get('saves/legacy-uid').save.coins=999999;
   assert.equal((await api.migrateLegacyOnline(m.args)).status,'already-migrated');assert.equal(m.targetMap.get('saves/beta-uid').save.coins,7);assert.equal(m.counts().targetWrites,4);
  }],
  ['two simultaneous imports produce exactly one migration',async()=>{
   const m=mock();const r=await Promise.all([api.migrateLegacyOnline(m.args),api.migrateLegacyOnline(m.args)]);
   assert.deepEqual(r.map(x=>x.status).sort(),['already-migrated','migrated']);assert.equal(m.counts().targetWrites,4);
  }],
  ['existing destination profile is never replaced',async()=>{
   const m=mock();m.targetMap.set('saves/beta-uid',{save:{coins:99}});await assert.rejects(()=>api.migrateLegacyOnline(m.args),/MIGRATION_DESTINATION_NOT_EMPTY/);assert.equal(m.targetMap.get('saves/beta-uid').save.coins,99);assert.equal(m.counts().targetWrites,0);
  }],
  ['deleted destination with receipt cannot reimport and replay old rewards',async()=>{
   const m=mock();await api.migrateLegacyOnline(m.args);m.targetMap.delete('saves/beta-uid');await assert.rejects(()=>api.migrateLegacyOnline(m.args),/MIGRATION_RECEIPT_CONFLICT/);assert.equal(m.counts().targetWrites,4);
  }],
  ['different target uid cannot replay an already claimed legacy save',async()=>{
   const m=mock();await api.migrateLegacyOnline(m.args);const alt=m.app(beta,m.targetMap,false,'other-beta-uid','google-123');
   await assert.rejects(()=>api.migrateLegacyOnline({...m.args,targetApp:alt}),/MIGRATION_RECEIPT_CONFLICT/);assert.equal(m.counts().targetWrites,4);
  }],
  ['rejects mismatched Google identities, non-Google login and invalid tokens before source reads',async()=>{
   const m=mock();for(const alt of [m.app(beta,m.targetMap,false,'beta-uid','different'),m.app(beta,m.targetMap,false,'beta-uid','google-123','password'),m.app(beta,m.targetMap,false,'beta-uid','google-123','google.com',true)]){
    await assert.rejects(()=>api.migrateLegacyOnline({...m.args,targetApp:alt}),/MIGRATION_GOOGLE_/);
   }
   await assert.rejects(()=>api.migrateLegacyOnline({...m.args,sourceIdToken:'revoked'}),/invalid or revoked/);assert.equal(m.counts().readSource,0);assert.equal(m.counts().targetWrites,0);
  }],
  ['missing legacy save is not replaced with a new empty save',async()=>{
   const m=mock();m.sourceMap.clear();await assert.rejects(()=>api.migrateLegacyOnline(m.args),/MIGRATION_LEGACY_SAVE_NOT_FOUND/);assert.equal(m.targetMap.size,0);
  }],
  ['transaction failure leaves destination and source untouched',async()=>{
   const m=mock(),original=clone(m.sourceMap.get('saves/legacy-uid'));m.setFail();await assert.rejects(()=>api.migrateLegacyOnline(m.args),/synthetic atomic transaction failure/);assert.equal(m.targetMap.size,0);assert.equal(m.counts().targetWrites,0);assert.deepEqual(m.sourceMap.get('saves/legacy-uid'),original);
  }]
 ];
}
for(const [name,run] of cases(api,assert))test(name,run);
