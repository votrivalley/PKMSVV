'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),acorn=require('acorn');
const {tasks,extractMetadata,entryShapes,geometryCandidates,correlateCandidates,pixels}=require('../scripts/audit-winter-costumes.cjs');
const {skins}=require('../data/qa/winter-costumes-2026.json');
test('exact seven owner paths and 98 bounded candidates',()=>{const rows=tasks();assert.equal(rows.length,98);assert.equal(new Set(rows.map(x=>x.path)).size,98);assert.equal(rows.filter(x=>x.shiny).length,49);assert.throws(()=>tasks([{...skins[0],id:'../bad'}]));});
test('static matching accepts exact unique metadata, rejects competing records',()=>{const s=skins[1],m={...s.idle,d:Array(s.idle.n).fill(4),ax:4,ay:8};const node=v=>acorn.parse('const a='+JSON.stringify(v),{ecmaVersion:'latest'});assert.equal(extractMetadata(node({[s.id]:{a:{Idle:m}}}),[s])[s.id].matches,1);assert.equal(extractMetadata(node({[s.id]:{a:{Idle:{...m,r:4}}}}),[s])[s.id].matches,0);const ast=acorn.parse('const a='+JSON.stringify({[s.id]:{a:{Idle:m}}})+';const b='+JSON.stringify({[s.id]:{a:{Idle:{...m,ax:5}}}}),{ecmaVersion:'latest'});assert.equal(extractMetadata(ast,[s])[s.id].metadata,null);});
test('pixel check detects empty and duplicate direction rows, mismatched geometry',()=>{const g={w:2,h:2,n:1,r:8};const data=Buffer.alloc(2*16*4);data[3]=255;data[2*2*4+3]=255;const x=pixels({width:2,height:16,data},g);assert.equal(x.nonemptyRows,2);assert.equal(x.distinctRows,2);assert.equal(pixels({width:2,height:15,data},g),null);});

test('exact skin entries reveal bounded static object and indirect references',()=>{const s=skins[1];const ast=acorn.parse('const x={a:1};const q={'+JSON.stringify(s.id)+':{dex:'+s.dex+',meta:x}}',{ecmaVersion:'latest'});const v=entryShapes(ast,[s])[s.id];assert.equal(v.length,1);assert.equal(v[0].value.dex,s.dex);assert.equal(v[0].value.meta.identifier,'x');assert.equal(v[0].definitions.x.a,1);});

test('full geometry correlation is bounded to exact Idle and all seven real image dimensions, not owner claims',()=>{const s=skins[1],idle={...s.idle,d:Array(s.idle.n).fill(4),ax:4,ay:8};const actions=['Idle','Walk','Attack','Hurt','Shoot','Charge','Faint'];const a=Object.fromEntries(actions.map(k=>[k,idle]));const ast=acorn.parse('const meta={98765:'+JSON.stringify({a,sh:true})+'}',{ecmaVersion:'latest'});const found=geometryCandidates(ast,[s]);assert.ok(found[s.id].length>=1);const imgs=actions.map(action=>({id:s.id,ok:true,shiny:false,action,width:idle.w*idle.n,height:idle.h*idle.r}));assert.ok(correlateCandidates(found,imgs)[s.id].fullGeometryMatches>=1);imgs[0].width++;assert.equal(correlateCandidates(found,imgs)[s.id].fullGeometryMatches,0);});

test('padded skin geometry preserves exact frame counts, durations and anchors',()=>{
 const {derive}=require('../scripts/inspect-winter-padded-meta.cjs');
 const skin={idle:{w:40,h:56,n:6,r:8}},base={a:{Idle:{w:32,h:40,n:6,r:8,d:[4,5,6,7,8,9],ax:16,ay:35}},sa:{},sm:[],sh:true,s:1,hv:false};
 const v=derive(skin,base);
 assert.deepEqual(v.padding,{x:4,y:16});assert.deepEqual(v.metadata.a.Idle,{w:40,h:56,n:6,r:8,d:[4,5,6,7,8,9],ax:20,ay:51});
 assert.equal(v.completeNormal,false);assert.equal(derive({...skin,idle:{...skin.idle,n:5}},base),null);
});
test('owner metadata table must be unique and use exact numeric owner keys',()=>{
 const {baseTable}=require('../scripts/inspect-winter-padded-meta.cjs');
 const skin=skins[1],m={a:{Idle:{w:32,h:40,n:6,r:8,d:Array(6).fill(5),ax:16,ay:35}}};
 const rows=Object.fromEntries(Array.from({length:1000},(_,i)=>[i,{a:{}}]));rows[skin.dex]=m;
 const ast=acorn.parse('const data='+JSON.stringify(rows),{ecmaVersion:'latest'});
 assert.equal(baseTable(ast,[skin]).unique,1);assert.deepEqual(baseTable(ast,[skin]).base[skin.dex].a.Idle,m.a.Idle);
});
