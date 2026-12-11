'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),acorn=require('acorn'),{catalog,compare,moveRow}=require('../scripts/audit-december-skill-skin.cjs');
const known=require('../data/qa/december-skill-baseline.json').ids;
const rows=[...known,...Array.from({length:266},(_,i)=>'audit-move-'+i)].map(id=>({id,type:'normal',kind:'melee',cd:2,dmg:12}));
const parse=s=>acorn.parse(s,{ecmaVersion:'latest'});
test('unique complete 442 literal registry, exact 176 baseline, no execution',()=>{
 const ast=parse('throw Error("do not execute");const moves='+JSON.stringify(rows)+';const s="assets/pokemon/25/k-santa/Idle.png";');
 const r=catalog(ast,known);assert.equal(r.candidates.length,1);assert.equal(r.skins.length,1);
 const d=compare(r.candidates[0].rows,known);assert.equal(d.count,442);assert.equal(d.retained,176);assert.equal(d.additions.length,266);
});
test('literal JSON.parse supported, duplicate and ambiguous candidates cannot be complete',()=>{
 const r=catalog(parse('const d=JSON.parse('+JSON.stringify(JSON.stringify(rows))+');'),known);assert.equal(r.candidates.length,1);
 const dup=[...rows,rows[0]];assert.equal(catalog(parse('const d='+JSON.stringify(dup)),known).candidates.length,0);
 const different=rows.map((x,i)=>i===0?{...x,cd:3}:x);
 assert.equal(catalog(parse('const a='+JSON.stringify(rows)+';const b='+JSON.stringify(different)),known).ambiguous,true);
});
test('unresolved owner is not declared universal',()=>{
 assert.equal(moveRow({id:'sample',type:'normal',kind:'melee',cd:2,only:undefined}).ownerUnresolved,true);
 assert.equal(moveRow({id:'sample',type:'normal',kind:'melee',cd:2,only:[150]}).ownerUnresolved,false);
 assert.equal(moveRow({id:'sample',type:'bad',kind:'melee',cd:2}),null);
});
