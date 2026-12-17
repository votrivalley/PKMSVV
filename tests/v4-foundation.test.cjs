'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const p=require('../src/v4/prestige-core.cjs');
const cat=require('../scripts/v4-catalog-delta.cjs');
const profile={chapter10Done:true,rank:5};
const e=(task,mode,amount,id,targetLevel=1,instanceId='b1-25-n')=>({task,mode,amount,id,targetLevel,instanceId});
test('all 100 levels have three distinct tasks and capped 0.2% progression',()=>{
 for(let i=0;i<100;i++){const tasks=p.tasks(i);a.equal(tasks.length,3);a.equal(new Set(tasks.map(t=>t.id)).size,3);a.ok(tasks.every(t=>Number.isSafeInteger(t.goal)&&t.goal>0));}
 a.equal(p.bonusBasisPoints(100),2000);a.equal(p.multiplier(100,'tower-solo'),1.2);
 a.equal(p.multiplier(100,'pvp'),1);a.throws(()=>p.bonusBasisPoints(101));
});
test('progress is immutable and wrong individual, mode, stale level and duplicate receipts are rejected',()=>{
 const r=p.create('b1-25-n'),initial=JSON.stringify(r);
 a.equal(p.record(r,e('defeats','pvp',500,'bad')),null);
 a.equal(p.record(r,e('defeats','explore',500,'bad2',2)),null);
 a.equal(p.record(r,e('defeats','explore',500,'bad3',1,'b1-25-s')),null);
 a.equal(p.record(r,e('defeats','explore',-1,'bad4')),null);
 const next=p.record(r,e('defeats','explore',500,'run-a'));
 a.equal(JSON.stringify(r),initial);a.equal(next.progress[0],500);
 a.equal(p.record(next,e('defeats','explore',500,'run-a')),null);
});
test('claim needs all tasks plus chapter 10 and rank 5, preserves external profile',()=>{
 let r=p.create('b1-25-n');
 r=p.record(r,e('defeats','explore',500,'run-a'));
 r=p.record(r,e('arena-win','arena-ai',1,'run-b'));
 a.equal(p.advance(r,profile),null);
 r=p.record(r,e('explore-clear','explore',1,'run-c'));
 a.equal(p.advance(r,{...profile,rank:4}),null);a.equal(p.advance(r,{...profile,chapter10Done:false}),null);
 const old=JSON.stringify(r),next=p.advance(r,profile);
 a.equal(JSON.stringify(r),old);a.equal(next.level,1);a.deepEqual(next.progress,[0,0,0]);a.deepEqual(next.receipts,[]);
 a.equal(p.record(next,e('defeats','explore',500,'run-a')),null);
});
test('tower progress uses highest floor not summed floors',()=>{
 const r={...p.create('b1-25-n'),level:3};
 const t=p.record(r,e('tower-floor','tower-solo',5,'tower1',4));
 const u=p.record(t,e('tower-floor','tower-solo',7,'tower2',4));
 a.equal(u.progress[2],7);a.equal(p.record(u,e('tower-floor','tower-solo',6,'tower3',4)),null);
});
test('maximum level and malformed saves cannot grant new levels',()=>{
 const cap={...p.create('b1-25-n'),level:100};a.equal(p.valid(cap),true);a.equal(p.advance(cap,profile),null);
 a.equal(p.valid({...cap,level:101}),false);a.equal(p.valid({...cap,receipts:['dup','dup']}),false);
 a.equal(p.valid({...p.create('b1-25-n'),progress:[501,0,0]}),false);
});
test('Build58 uses exact 176+105 unique IDs, not arithmetic guesses',()=>{
 const ids=cat.currentIds();a.equal(ids.length,281);a.equal(new Set(ids).size,281);
 a.ok(ids.includes('tackle'));a.ok(ids.includes('aqua-jet'));
});
test('442 page delta is review-only; missing local aliases and TM IDs stay explicit',()=>{
 const ids=cat.currentIds();
 const rows=[...ids.slice(1),...Array.from({length:162},(_,i)=>'qa-only-'+i)].map(id=>({id,explicitId:true}));
 const report={stableVersion:true,publicPages:[{moveFacts:{ambiguous:false,rows}}]};
 const r=cat.compare(ids,report,['tackle','qa-only-0']);
 a.equal(r.exactIdMatches,280);a.equal(r.candidates.length,162);a.deepEqual(r.localOnly,[ids[0]]);
 a.equal(r.publishAllowed,false);a.deepEqual(r.tm.unknownMoveIds,['qa-only-0']);
 a.throws(()=>cat.compare(ids,{...report,stableVersion:false}));
 a.throws(()=>cat.compare(ids,{...report,publicPages:[]}));
});

test('Tower has 50 progressively harder floors and five bosses',()=>{
 const t=require('../src/v4/tower-core.cjs');
 const floors=Array.from({length:50},(_,i)=>t.floor(i+1));
 a.deepEqual(floors.filter(f=>f.kind==='boss').map(f=>f.number),[10,20,30,40,50]);
 a.deepEqual(floors.filter(f=>f.checkpoint).map(f=>f.number),[10,20,30,40]);
 a.ok(floors.every((f,i)=>f.goal>0&&(!i||f.enemyBasisPoints>floors[i-1].enemyBasisPoints)));
 a.equal(t.floor(51),null);a.equal(t.floor(0),null);
});
test('Tower rejects skipped floors and duplicate rewards, preserves original state',()=>{
 const t=require('../src/v4/tower-core.cjs');let s=t.create();
 a.equal(t.complete(s,2),null);a.equal(t.claim(s,10),null);
 for(let i=1;i<=50;i++){
  const old=JSON.stringify(s),next=t.complete(s,i);
  a.equal(JSON.stringify(s),old);s=next;
  if(i%10===0){s=t.claim(s,i);a.equal(t.claim(s,i),null);}
 }
 a.equal(t.checkpoint(s),40);a.equal(t.complete(s,1).highest,50);
 a.deepEqual(s.claimed,[10,20,30,40,50]);a.equal(t.complete(s,51),null);
 a.equal(t.valid({...s,claimed:[10,10]}),false);
});
