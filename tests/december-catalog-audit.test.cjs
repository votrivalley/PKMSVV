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

const {diagnose,pageEvidence}=require('../scripts/audit-december-skill-skin.cjs');
test('structure diagnostics report split literal rows, conflicts, and unsupported row shape without importing',()=>{
 const altered=rows.map(r=>({...r,cd:undefined,seconds:2}));
 const d=diagnose(parse('const a='+JSON.stringify(rows.slice(0,100))+';const b='+JSON.stringify(rows.slice(100))+';const bad='+JSON.stringify(altered)+';const clash='+JSON.stringify([{...rows[0],dmg:13}])+';'),known);
 assert.equal(d.knownLiteralCount,176);assert.equal(d.split.count,441);
 assert.equal(d.split.retained,175);assert.deepEqual(d.split.conflictIds,[rows[0].id]);assert.ok(d.shapes.some(x=>x.fields.some(([k])=>k==='seconds')));
});
test('public page evidence only accepts explicit same-origin nonquery links and costume paths',()=>{
 const p=pageEvidence('<title>Catalogue</title><a href="/en/moves/">Moves</a><a href="https://elsewhere.invalid/moves/">External</a><a href="/en/moves/?token=hidden">Hidden</a><img src="/assets/pokemon/25/k-santa/Idle.png"><img src="/assets/pokemon/25/k-santa/s/Walk.png">','https://pokesurvivor.com/');
 assert.deepEqual(p.links,[{url:'https://pokesurvivor.com/en/moves/',label:'Moves'}]);
 assert.deepEqual(p.skinReferences,[{dex:25,id:'santa',normal:['Idle'],shiny:['Walk']}]);
});

test('public HTML catalog extracts verified explicit IDs and numeric evidence without scripts',()=>{
 const {movePageFacts}=require('../scripts/audit-december-skill-skin.cjs');
 const html='<title>Moves</title><script>throw Error("not executed")</script>'+rows.map(r=>'<article data-move-id="'+r.id+'" data-type="'+r.type+'" data-dmg="'+r.dmg+'"><h3>'+r.id+'</h3><p>Cooldown: 2s</p></article>').join('');
 const out=movePageFacts(html,known);assert.equal(out.ambiguous,false);assert.equal(out.rows.length,442);assert.equal(out.rows.filter(r=>r.explicitId).length,442);assert.equal(out.rows[0].attributes['data-dmg'],'12');
 assert.equal(moveRow({id:'example',kind:'beam',type:'fire',cd:2,dmg:15,radius:80}).numericStats.radius,80);
});

test('missing-profile trace detects literal IDs in object, keyed and factory shapes without execution',()=>{
 const {traceMissing,sameNumericStats}=require('../scripts/audit-december-skill-skin.cjs');
 const ast=parse('const a=[{id:"acid",type:"poison",cd:dynamic()},{id:"tri-attack",kind:family},factory("acid",7),["tri-attack",3],{acid:{cd:2}}];throw Error("never run");');
 const t=traceMissing(ast,['acid','tri-attack','absent']);
 assert.ok(t.profiles[0].nodes.some(n=>n.kind==='object-id'&&n.fields.some(p=>p.key==='cd'&&p.value.node==='CallExpression')));
 assert.ok(t.profiles[0].nodes.some(n=>n.kind==='direct-call-argument'));
 assert.ok(t.profiles[0].nodes.some(n=>n.kind==='keyed-value'));
 assert.ok(t.profiles[1].nodes.some(n=>n.kind==='tuple-member'));
 assert.deepEqual(t.profiles[2].nodes,[]);
 assert.equal(sameNumericStats({cd:2,dmg:9},{dmg:9,cd:2}),true);
 assert.equal(sameNumericStats({cd:2,dmg:9},{dmg:9,cd:3}),false);
 assert.equal(sameNumericStats({cd:2},{cd:2,dmg:9}),false);
});

test('secondary corroboration requires unique literal ID, exact numbers/owners and independently mapped public type/kind',()=>{
 const {corroboratePartial}=require('../scripts/audit-december-skill-skin.cjs');
 const p={id:'new-move',type:'fire',kind:'cone',cat:'special',only:[25],stats:{cd:2,dmg:7}};
 const literal=[{id:'known',type:'fire',kind:'cone'}];
 const page=[{id:'known',cells:['Known','Fire','Spray','special']},{id:p.id,cells:['New','Fire','Spray','special']}];
 const code='const x={id:"new-move",type:opaque(1),kind:opaque(2),cd:2,dmg:7,only:[25],desc:opaque(4)};';
 const result=code=>corroboratePartial(parse(code),[p],literal,page)[0];
 assert.equal(result(code).crossSourceMatch,true);
 assert.equal(result(code.replace('only:[25]','only:opaque(3)')).crossSourceMatch,false);
 assert.equal(result(code.replace('dmg:7','dmg:8')).crossSourceMatch,false);
 assert.equal(result(code.replace('cd:2','cd:2,...other')).crossSourceMatch,false);
 assert.equal(result(code+'const y='+code.slice('const x='.length)).crossSourceMatch,false);
 assert.equal(corroboratePartial(parse(code),[p],[],page)[0].crossSourceMatch,false);
});

test('costume registry uses known literal owner pairs and keeps opaque ids unresolved',()=>{
 const {costumeRegistry}=require('../scripts/audit-december-skill-skin.cjs');
 const ref=Array.from({length:5},(_,i)=>({id:'skin-'+i,dex:i+1}));
 const entries=Array.from({length:20},(_,i)=>JSON.stringify('skin-'+i)+':{dex:'+(i+1)+',name:"sample",sh:1}');
 const src='const a={'+entries.join(',')+',[opaque(1)]:{dex:25,name:opaque(2)}};';
 const found=costumeRegistry(parse(src),ref);assert.equal(found.unique,true);assert.equal(found.rows.length,20);assert.equal(found.unresolved.length,1);assert.equal(found.rows[0].shinyFlag,true);assert.equal(found.publishAllowed,false);
 assert.equal(costumeRegistry(parse(src.replace('dex:1,name','dex:999,name')),ref).unique,false);
 assert.equal(costumeRegistry(parse(src+'const b={'+entries.join(',')+',"another":{dex:29,name:"another"}};'),ref).unique,false);
});
