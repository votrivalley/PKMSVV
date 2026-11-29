'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const manifest=require('../data/qa/regional-forms-3ds-manifest.json'),{resolve}=require('../src/pkmsvv-regional-actors-qa.js');
const {FIELD,MAX,read,owned,grant,merge,forGame}=require('../src/pkmsvv-regional-ownership-qa.js');
const catalog={previewOnly:true,forms:manifest.packs.map(f=>({...f,shiny:!!f.sprite.sh}))},check=i=>resolve(catalog,i);
const find=slug=>catalog.forms.find(f=>f.slug===slug),event=(f,n,shiny=false,run='qa-run')=>({receipt:'regional:'+run+':'+n,baseDex:f.baseDex,formId:f.id,shiny});
const rattata=find('rattata-alola'),galar=find('meowth-galar'),alola=find('meowth-alola');
test('legacy read creates no fields and all 57/55 variants unlock independently',()=>{
 assert.deepEqual(owned(check,undefined),[]);assert.equal(merge(check,undefined,undefined),undefined);
 let ledger,n=0;for(const f of catalog.forms)for(const shiny of f.shiny?[false,true]:[false])ledger=grant(check,ledger,event(f,++n,shiny)).ledger;
 const records=owned(check,ledger);assert.equal(n,112);assert.equal(records.length,57);
 assert.equal(records.filter(x=>x.normal).length,57);assert.equal(records.filter(x=>x.shiny).length,55);
 assert.equal(records.filter(x=>x.baseDex===52).length,2);assert.equal(records.filter(x=>x.baseDex===128).length,3);
});
test('normal and Shiny are one form slot, no rank-copy creation on repeat',()=>{
 const a=grant(check,undefined,event(rattata,1,true));
 assert.deepEqual(owned(check,a.ledger),[{baseDex:19,formId:rattata.id,normal:false,shiny:true}]);
 const replay=grant(check,a.ledger,event(rattata,1,true));assert.equal(replay.changed,false);assert.equal(replay.ledger,a.ledger);
 const repeat=grant(check,a.ledger,event(rattata,2,true));assert.equal(repeat.changed,true);assert.equal(repeat.unlocked,false);
 const normal=grant(check,repeat.ledger,event(rattata,3));assert.equal(normal.unlocked,true);assert.equal(owned(check,normal.ledger).length,1);
 assert.throws(()=>grant(check,a.ledger,event(rattata,1)),/receipt identity conflict/);
 assert.throws(()=>grant(check,a.ledger,event(galar,2,true)),/Unavailable/);
});
test('strict identities, invalid schema, malformed and duplicated receipts fail closed',()=>{
 for(const x of [{...event(alola,1),baseDex:19},{...event(alola,1),shiny:0},{...event(alola,1),receipt:'__proto__'},{...event(alola,1),extra:1}])assert.throws(()=>grant(check,undefined,x));
 assert.throws(()=>read(check,{schema:2,entries:[]}),/unknown/);
 const e=event(alola,1);assert.throws(()=>read(check,{schema:1,entries:[e,e]}),/duplicate receipt/);
 const full={schema:1,entries:Array.from({length:MAX},(_,i)=>event(alola,i+1))};
 assert.throws(()=>grant(check,full,event(alola,MAX+1)),/receipt limit/);
 assert.throws(()=>merge(check,full,{schema:1,entries:[event(alola,MAX+1)]}),/merged receipt limit/);
});
test('merge is commutative/idempotent and rejects cross-device receipt conflict',()=>{
 const a=grant(check,undefined,event(alola,1)).ledger,b=grant(check,undefined,event(galar,2)).ledger;
 assert.deepEqual(merge(check,a,b),merge(check,b,a));assert.deepEqual(merge(check,a,a),a);
 assert.equal(owned(check,merge(check,a,b)).length,2);
 assert.deepEqual(merge(check,a,undefined),a);
 assert.throws(()=>merge(check,a,grant(check,undefined,event(galar,1)).ledger),/conflicting capture receipt/);
});
test('fixture commit rollback, replay is no write, protected national data and cloud block',()=>{
 const s={owned:{19:{at:1}},shiny:{},partner:19,pkmsvvMastery:{19:2},pkmsvvBox:[{id:'b1-19-n',dex:19,rank:2}]};
 const before=JSON.stringify(s);let calls=0,success=false;
 const G={PKMSVVRegionalActorsQA:{resolve:check},PKMSVV_REGIONAL_FORMS_QA:catalog,DB:{save:s,mode:'local',guest:false,commit:()=>{calls++;return success}}},api=forGame(G);
 assert.throws(()=>api.persistFixture(event(rattata,1)),/local write failed/);assert.equal(JSON.stringify(s),before);
 success=true;assert.equal(api.persistFixture(event(rattata,1)).unlocked,true);assert.equal(calls,2);
 assert.equal(api.persistFixture(event(rattata,1)).replay,true);assert.equal(calls,2);
 const { [FIELD]:ledger,...legacy}=s;assert.equal(JSON.stringify(legacy),before);
 success=false;assert.throws(()=>api.persistFixture(event(rattata,2,true)),/local write failed/);assert.equal(s[FIELD],ledger);
 G.DB.mode='cloud';assert.throws(()=>api.persistFixture(event(rattata,3,true)),/local profile required/);
});
