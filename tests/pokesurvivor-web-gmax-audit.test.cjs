'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {bundleUrls,inspect,matchesImportPin}=require('../scripts/audit-pokesurvivor-web-gmax.cjs');
test('native import requires both explicitly reviewed bundle hash and release version',()=>{
 const reviewed={bundle:{sha256:'246f59947ead645cdacfe4c1277acda13732048cb45e1b0c1dd688380bdb3bfb'},version:{data:{v:'66ec277ad8'}}};
 assert.equal(matchesImportPin(reviewed),true);
 assert.equal(matchesImportPin({...reviewed,version:{data:{v:'c85b135cc1'}}}),false);
 assert.equal(matchesImportPin({...reviewed,bundle:{sha256:'547e78fdb5db2299a4a82253351f40f5cf7cbc121f50e699ade368a845e7b384'}}),false);
 assert.equal(matchesImportPin({}),false);
});
test('only same-origin public app bundles, no guessed paths',()=>{
 assert.deepEqual(bundleUrls('<script src="js/app.min.js?v=abc"></script><script src="https://other.invalid/app.min.js"></script>'),['https://pokesurvivor.com/js/app.min.js?v=abc']);
});
test('literal inspection never exports complete executable source',()=>{
 const r=inspect('const a="assets/pokemon/gmax/Idle.png";const b="Gigantamax";');
 assert.equal(r.counts.gigantamax,1);assert.deepEqual(r.explicitLocalAssetReferences,['/assets/pokemon/gmax/Idle.png']);assert.equal(r.body,undefined);
});

const acorn=require('acorn');
const {KNOWN,ACTIONS,inspectAst,assetTasks,pngSize}=require('../scripts/inspect-web-gmax-ast.cjs');
const parse=s=>acorn.parse(s,{ecmaVersion:'latest'});
function fixture(ambiguous=false){
 const dex=[...KNOWN],g={w:24,h:32,n:2,r:8,d:[5,5],ax:12,ay:24},a=Object.fromEntries(ACTIONS.map(k=>[k,g]));
 const m=Object.fromEntries(dex.flatMap(d=>[[d+10000,{a,sh:1}],[d+20000,{a,sh:0}]]));
 const table=Object.fromEntries(dex.map(d=>[d,{sprite:d+10000,type:'fire',name:'G-Max test'}]));
 const alternate=Object.fromEntries(dex.map(d=>[d,{sprite:d+20000}]));
 const pattern='const url=\x60assets/pokemon/${id}/${shiny?"s/":""}${action}.png\x60;';
 return 'G.SPRITE_META='+JSON.stringify(m)+';G.GMAX='+JSON.stringify(table)+';'+pattern+(ambiguous?'G.GMAX_OTHER='+JSON.stringify(alternate)+';':'');
}
test('AST detects full exact named G-Max table and seven action geometries without evaluating code',()=>{
 const r=inspectAst(parse(fixture()));
 assert.equal(r.metadata.count,64);assert.equal(r.mapping.length,32);
 assert.equal(r.uniqueFullMapping,true);
 assert.equal(r.mapping.find(m=>m.dex===6).spriteId,10006);
 assert.equal(assetTasks(r).length,32*2*7);
 assert(assetTasks(r).every(t=>t.path.startsWith('/assets/pokemon/')));
});
test('conflicting complete maps fail closed; no asset requests',()=>{
 const r=inspectAst(parse(fixture(true)));
 assert.equal(r.uniqueFullMapping,false);assert.deepEqual(assetTasks(r),[]);
});
test('missing template refuses guessed sprite paths and PNG validation rejects junk',()=>{
 const r=inspectAst(parse(fixture()));r.pathPatterns=[];
 assert.deepEqual(assetTasks(r),[]);
 assert.equal(pngSize(Buffer.from('not png')),null);
 const b=Buffer.alloc(24);Buffer.from('89504e470d0a1a0a','hex').copy(b);b.write('IHDR',12);b.writeUInt32BE(48,16);b.writeUInt32BE(256,20);
 assert.deepEqual(pngSize(b),{width:48,height:256});
});

test('exact named owner table plus explicit native arithmetic and real metadata resolves obfuscated dynamic values',()=>{
 const dex=[...KNOWN],g={w:24,h:32,n:2,r:8,d:[5,5],ax:12,ay:24};
 const m=Object.fromEntries(dex.map(d=>[d+600000,{a:{Idle:g},sh:0}]));
 const table='{'+dex.map(d=>d+':decode(7)').join(',')+'}';
 const body='G.SPRITE_META='+JSON.stringify(m)+';G.GMAX='+table+';G.gmaxOf=function(d){return G.GMAX[d]?600000+d:null;};';
 const r=inspectAst(parse(body));
 assert.equal(r.mapping.length,32);assert.equal(r.mapping.find(x=>x.dex===25).spriteId,600025);
 assert(r.mappingMethod.includes('arithmetic'));
 const no=inspectAst(parse(body.replace('600000+d','d')));
 assert.equal(no.uniqueFullMapping,false);assert.equal(no.offsetCoverage[0].match,32);
 assert.deepEqual(assetTasks(no),[]);
});
test('public Pokédex image examples can establish path convention, never off origin',()=>{
 const {publicPaths}=require('../scripts/inspect-web-gmax-ast.cjs');
 const p=publicPaths('<img src="/assets/pokemon/1/Idle.png"><img src="/assets/pokemon/2/Idle.png"><img src="/assets/pokemon/3/Idle.png"><img src="https://other.invalid/assets/pokemon/4/Idle.png">');
 assert.equal(p.normalExamples.length,3);
 const r=inspectAst(parse(fixture()));r.pathPatterns=[];r.publicPathEvidence=p;
 assert.equal(assetTasks(r).length,448);
});

test('unique complete offset permits bounded public candidate PNG checks without claiming verified resolver',()=>{
 const dex=[...KNOWN],g={w:24,h:32,n:2,r:8,d:[5,5],ax:12,ay:24};
 const m=Object.fromEntries(dex.map(d=>[d+150000,{a:{Idle:g},sh:0}]));
 const table='{'+dex.map(d=>d+':decode(7)').join(',')+'}';
 const body='G.SPRITE_META='+JSON.stringify(m)+';G.GMAX='+table+';';
 const r=inspectAst(parse(body));
 assert.equal(r.uniqueFullMapping,false);assert.equal(r.candidateMapping.length,32);
 r.publicPathEvidence={normalExamples:['/assets/pokemon/1/Idle.png','/assets/pokemon/2/Idle.png','/assets/pokemon/3/Idle.png']};
 assert.deepEqual(assetTasks(r),[]);
 assert.equal(assetTasks(r,{allowCandidate:true}).length,32);
 assert.equal(assetTasks(r,{allowCandidate:true}).find(x=>x.dex===6).path,'/assets/pokemon/150006/Idle.png');
});
test('scope-local resolver wins over identically named function in unrelated closure',()=>{
 const dex=[...KNOWN],g={w:24,h:32,n:2,r:8,d:[5,5],ax:12,ay:24};
 const m=Object.fromEntries(dex.map(d=>[d+150000,{a:{Idle:g},sh:0}]));
 const table='{'+dex.map(d=>d+':decode(7)').join(',')+'}';
 const body='G.SPRITE_META='+JSON.stringify(m)+';G.GMAX='+table+';(function(){function x(d){return 150000+d} G.gmaxOf=x})();(function(){function x(d){return 100+d} G.other=x})();';
 const r=inspectAst(parse(body));assert.equal(r.uniqueFullMapping,true);assert.equal(r.mapping.find(x=>x.dex===25).spriteId,150025);
});
