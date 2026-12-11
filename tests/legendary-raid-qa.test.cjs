'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{PILOT,ACTIONS,sheets,plan,pickEncounter,ENCOUNTER_SHINY_RATE}=require('../src/pkmsvv-legendary-raid-qa.js');
const meta={a:Object.fromEntries(ACTIONS.map(a=>[a,{}])),sh:true,sm:[]};
test('roster is restricted to the twenty-seven verified candidates; Shiny requires independent complete metadata and files',()=>{
 assert.deepEqual(PILOT,[150,384,144,145,146,249,250,382,383,483,484,487,643,644,646,716,717,718,791,792,800,888,889,890,1024,1007,1008]);assert.equal(sheets(meta),true);assert.equal(sheets(meta,true),true);
 assert.equal(sheets({...meta,sh:1},true),true,'pinned upstream encodes sh as numeric 1');
 assert.equal(sheets({...meta,sh:0},true),false);assert.equal(sheets({...meta,sh:'1'},true),false);
 assert.equal(sheets({...meta,sh:false},true),false);
 assert.equal(sheets({...meta,sm:['Faint']},true),false);
 const both={normal:true,shiny:true};
 assert.equal(plan(150,'locked-story',meta,both),null);assert.equal(plan(151,'hunt',meta,both),null);
 assert.equal(plan(150,'normal',meta,both).hunt,false);assert.equal(plan(150,'hunt',meta,both).hunt,true);
 assert.equal(plan(150,'hunt',meta,{normal:true,shiny:false}).hunt,false);
 assert.equal(plan(384,'collected',meta,both).collected,true);
 assert.equal(plan(384,'hunt',meta).normal,false);
});

test('random encounter is species-first, independent of personal hunt/ownership, with verified variant assets',()=>{
 const pool=[{dex:150,normal:true,shiny:true,hunt:false},{dex:384,normal:true,shiny:true,hunt:true}];
 const pick=(rolls,rows=pool,rate=ENCOUNTER_SHINY_RATE)=>{let i=0;const p=pickEncounter(rows,()=>rolls[i++],rate);assert.equal(i,p?2:0);return p;};
 assert.deepEqual(pick([0,0]),{dex:150,variant:'shiny'});
 assert.deepEqual(pick([.49999,.04999]),{dex:150,variant:'shiny'});
 assert.deepEqual(pick([.5,.05]),{dex:384,variant:'normal'});
 assert.deepEqual(pick([.999,.999]),{dex:384,variant:'normal'});
 assert.deepEqual(pick([.5,0],[pool[0],{...pool[1],shiny:false}]),{dex:384,variant:'normal'});
 assert.deepEqual(pick([0,0],[{...pool[0],normal:false},pool[1]]),{dex:384,variant:'shiny'});
 assert.equal(pick([],[]),null);
 assert.ok(Object.isFrozen(pick([0,0])));
 assert.throws(()=>pickEncounter([pool[0],pool[0]],()=>0),/catalog/);
 assert.throws(()=>pickEncounter([{...pool[0],dex:999}],()=>0),/catalog/);
 for(const v of [-1,1,NaN,Infinity])assert.throws(()=>pickEncounter(pool,()=>v),/roll/);
 for(const rate of [-1,1.1,NaN])assert.throws(()=>pickEncounter(pool,()=>0,rate),/configuration/);
});

test('pity is species-specific and does not force an unavailable shiny',()=>{
 const pool=[{dex:150,normal:true,shiny:true},{dex:384,normal:true,shiny:true}];
 const pick=(v,pity,rows=pool)=>{let i=0;return pickEncounter(rows,()=>v[i++],.05,pity);};
 assert.deepEqual(pick([0,.9],[150]),{dex:150,variant:'shiny'});
 assert.deepEqual(pick([.9,.9],[150]),{dex:384,variant:'normal'});
 assert.deepEqual(pick([0,.9],[150],[{...pool[0],shiny:false},pool[1]]),{dex:150,variant:'normal'});
 assert.throws(()=>pick([0,.9],[150,150]),/pity/);
});

test('all twenty-seven species are reachable with equal intervals; reward and combat rosters match',()=>{
 const R=require('../src/pkmsvv-legendary-raid-rewards-qa.js'),C=require('../src/pkmsvv-legendary-raid-combat-qa.js');
 const sorted=a=>[...a].sort((a,b)=>a-b);
 assert.deepEqual(sorted(PILOT),sorted(R.DEXES));assert.deepEqual(sorted(PILOT),sorted(Object.keys(C.BOSSES).map(Number)));
 const pool=PILOT.map(dex=>({dex,normal:true,shiny:true}));
 for(const [i,dex] of PILOT.entries()){let j=0;const rolls=[(i+.5)/PILOT.length,.95];assert.deepEqual(pickEncounter(pool,()=>rolls[j++]),{dex,variant:'normal'});}
});

test('Shared Raid sprite loader bounds concurrent decodes, coalesces in-flight paths and retries only failures',async()=>{
 const {createSpriteVerifier}=require('../src/pkmsvv-legendary-raid-qa.js');
 const calls=new Map(),failures=[];let active=0,peak=0;
 const verify=createSpriteVerifier(async(url,attempt)=>{
  active++;peak=Math.max(peak,active);calls.set(url,(calls.get(url)||0)+1);
  try{await new Promise(r=>setTimeout(r,1));if(url==='missing'||url==='retry'&&attempt<2)throw Error('Decode rejected');return url!=='empty';}
  finally{active--;}
 },(url,err)=>failures.push([url,err.message]));
 const first=verify('retry');assert.equal(verify('retry'),first,'same in-flight image request');
 const rows=await Promise.all([first,verify('missing'),verify('empty'),...Array.from({length:16},(_,i)=>verify('ok'+i))]);
 assert.equal(rows[0],true);assert.equal(rows[1],false);assert.equal(rows[2],false);assert.ok(rows.slice(3).every(Boolean));assert.equal(peak,4);
 assert.equal(calls.get('retry'),3);assert.equal(calls.get('missing'),3);assert.equal(calls.get('empty'),3);assert.equal(calls.get('ok0'),1);
 assert.deepEqual(failures.map(x=>x[0]).sort(),['empty','missing']);
});
