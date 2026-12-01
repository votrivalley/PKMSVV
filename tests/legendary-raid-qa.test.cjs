'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{PILOT,ACTIONS,sheets,plan}=require('../src/pkmsvv-legendary-raid-qa.js');
const meta={a:Object.fromEntries(ACTIONS.map(a=>[a,{}])),sh:true,sm:[]};
test('pilot is restricted to actual two candidates; Shiny requires independent complete metadata and files',()=>{
 assert.deepEqual(PILOT,[150,384]);assert.equal(sheets(meta),true);assert.equal(sheets(meta,true),true);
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
