'use strict';
// Bounded, static costume source audit. Never execute upstream JS or export art.
// Explicit 7 candidate directories, 7 actions, normal + shiny. A candidate PNG
// is not battle-ready until exact metadata and frame review are verified.
const fs=require('node:fs'),crypto=require('node:crypto');
const {geometry,ACTIONS,pngSize}=require('./inspect-web-gmax-ast.cjs');
const {bundleUrls}=require('./audit-pokesurvivor-web-gmax.cjs');
const manifest=require('../data/qa/winter-costumes-2026.json');
const ORIGIN='https://pokesurvivor.com';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function tasks(skins=manifest.skins){
 const seen=new Set(),out=[];
 for(const s of skins){
  if(!Number.isInteger(s.dex)||s.dex<1||s.dex>1025||!/^[-a-z0-9]{1,50}$/.test(s.id)||seen.has(s.id))throw Error('Invalid or duplicate skin identity');
  seen.add(s.id);
  const base='/assets/pokemon/'+s.dex+'/k-'+s.id+'/';
  if(new URL(s.preview).origin!==ORIGIN||new URL(s.preview).pathname!==base+'Idle.png'||s.idle.r!==8)throw Error('Idle source mismatch '+s.id);
  for(const shiny of [false,true])for(const action of ACTIONS)out.push({dex:s.dex,id:s.id,shiny,action,path:base+(shiny?'s/':'')+action+'.png',...(action==='Idle'&&!shiny?{wikiIdle:s.idle}:{})});
 }
 return out;
}
function key(n){return n?.type==='Identifier'?n.name:n?.type==='Literal'?String(n.value):null;}
function val(n,depth=0){
 if(!n||depth>12)return undefined;
 if(n.type==='Literal'&&['string','number','boolean'].includes(typeof n.value))return n.value;
 if(n.type==='UnaryExpression'&&['-','+','!'].includes(n.operator)){const v=val(n.argument,depth+1);return v===undefined?undefined:n.operator==='-'?-v:n.operator==='+'?+v:!v;}
 if(n.type==='ArrayExpression')return n.elements.map(x=>val(x,depth+1));
 if(n.type==='ObjectExpression'){const o=Object.create(null);for(const p of n.properties){const k=p.type==='Property'&&!p.method&&!p.computed?key(p.key):null;if(k!==null)o[k]=val(p.value,depth+1);}return o;}
 if(n.type==='CallExpression'&&n.callee?.type==='MemberExpression'&&key(n.callee.object)==='JSON'&&key(n.callee.property)==='parse'){const s=val(n.arguments[0],depth+1);if(typeof s==='string'&&s.length<25*1024*1024){try{return JSON.parse(s);}catch(_){}}}
 return undefined;
}
// Inspect only the seven exact skin entries. If the actual table stores an
// indirect reference, report its bounded AST shape and matching definitions.
// No evaluation, execution or arbitrary runtime lookups.
function entryShapes(ast,skins=manifest.skins){
 const entries=Object.fromEntries(skins.map(x=>[x.id,[]])),defs=new Map();
 const describe=(n,d=0)=>{
  if(!n||d>6)return null;
  if(n.type==='Literal')return typeof n.value==='string'?n.value.slice(0,120):n.value;
  if(n.type==='Identifier')return {identifier:n.name};
  if(n.type==='ObjectExpression')return Object.fromEntries(n.properties.slice(0,25).filter(p=>p.type==='Property'&&!p.computed).map(p=>[key(p.key),describe(p.value,d+1)]));
  if(n.type==='ArrayExpression')return {arrayLength:n.elements.length,first:n.elements.slice(0,5).map(v=>describe(v,d+1))};
  if(n.type==='CallExpression')return {call:describe(n.callee,d+1),args:n.arguments.slice(0,8).map(x=>describe(x,d+1))};
  if(n.type==='MemberExpression')return {member:describe(n.object,d+1),property:describe(n.property,d+1),computed:n.computed};
  if(n.type==='UnaryExpression')return {unary:n.operator,arg:describe(n.argument,d+1)};
  return {type:n.type};
 };
 const todo=[ast],found=[];
 while(todo.length){
  const n=todo.pop();if(!n?.type)continue;
  if(n.type==='VariableDeclarator'&&n.id?.type==='Identifier'&&n.init){const key=n.id.name;const rows=defs.get(key)||[];rows.push(n.init);defs.set(key,rows);}
  if(n.type==='Property')for(const skin of skins)if(key(n.key)===skin.id||key(n.key)==='k-'+skin.id)found.push({skin,node:n.value});
  for(const v of Object.values(n)){if(Array.isArray(v)){for(const x of v)if(x?.type)todo.push(x);}else if(v?.type)todo.push(v);}
 }
 for(const {skin,node} of found){
  if(entries[skin.id].length>=6)continue;
  const refs=new Set(),stack=[node];while(stack.length){const n=stack.pop();if(!n?.type)continue;if(n.type==='Identifier')refs.add(n.name);for(const v of Object.values(n)){if(Array.isArray(v)){for(const x of v)if(x?.type)stack.push(x);}else if(v?.type)stack.push(v);}}
  const definitions={};
  for(const name of [...refs].slice(0,12)){const list=defs.get(name)||[];if(list.length===1){const n=list[0];definitions[name]=describe(n.type==='ObjectExpression'&&n.properties.length>25?{type:'ObjectExpression',properties:n.properties.filter(p=>key(p.key)===skin.id||key(p.key)===String(skin.dex)).slice(0,4)}:n,0);}else if(list.length)definitions[name]={definitionCount:list.length};}
  entries[skin.id].push({value:describe(node),definitions});
 }
 return entries;
}

function extractMetadata(ast,skins=manifest.skins){
 const candidates=Object.fromEntries(skins.map(s=>[s.id,new Map()]));
 const match=(k,s)=>typeof k==='string'&&(k===s.id||k==='k-'+s.id||[s.dex+':'+s.id,s.dex+'/k-'+s.id,s.dex+':k-'+s.id,s.dex+'-'+s.id,s.dex+'_'+s.id].includes(k));
 function add(s,obj){
  if(!obj||typeof obj!=='object'||Array.isArray(obj))return;
  const candidatesMeta=[obj,obj.meta,obj.metadata,obj.sprite,obj.sprites,obj.spriteMeta,obj.animations];
  for(const v of candidatesMeta){
   if(!v||typeof v!=='object')continue;
   const a={},sa={};
   for(const name of ACTIONS){const n=geometry(v.a?.[name]||v[name]),sh=geometry(v.sa?.[name]);if(n)a[name]=n;if(sh)sa[name]=sh;}
   if(!a.Idle||a.Idle.r!==8||!['w','h','n','r'].every(k=>a.Idle[k]===s.idle[k]))continue;
   const m={a,sa,sh:v.sh===true||v.sh===1,sm:Array.isArray(v.sm)?v.sm.filter(k=>ACTIONS.includes(k)):[],s:Number.isFinite(v.s)?v.s:1,hv:v.hv===true||v.hv===1};
   candidates[s.id].set(JSON.stringify(m),m);
  }
 }
 function inspectObject(o,depth=0){
  if(!o||typeof o!=='object'||depth>18)return;
  for(const s of skins){if(['id','key','skin','skinId','costume','slug'].some(k=>match(o[k],s)))add(s,o);}
  for(const [k,v] of Object.entries(o)){for(const s of skins)if(match(k,s))add(s,v);if(v&&typeof v==='object')inspectObject(v,depth+1);}
 }
 const stack=[ast];
 while(stack.length){
  const n=stack.pop();if(!n||typeof n.type!=='string')continue;
  if(n.type==='Property')for(const s of skins)if(match(key(n.key),s))add(s,val(n.value));
  if(n.type==='ObjectExpression'&&n.properties.some(p=>p.type==='Property'&&skins.some(s=>match(key(p.value),s))))inspectObject(val(n));
  if(n.type==='CallExpression'&&n.callee?.type==='MemberExpression'&&key(n.callee.object)==='JSON'&&key(n.callee.property)==='parse'){const raw=val(n.arguments[0]);if(typeof raw==='string'&&skins.some(s=>raw.includes(s.id)))inspectObject(val(n));}
  for(const v of Object.values(n)){if(Array.isArray(v)){for(const x of v)if(x?.type)stack.push(x);}else if(v?.type)stack.push(v);}
 }
 return Object.fromEntries(skins.map(s=>{const values=[...candidates[s.id].values()];return [s.id,{matches:values.length,metadata:values.length===1?values[0]:null}];}));
}

function diagnostics(ast){
 const result=Object.fromEntries(manifest.skins.map(s=>[s.id,[]]));
 function shape(o,d=0){
  if(!o||typeof o!=='object'||d>2)return typeof o;
  if(Array.isArray(o))return {length:o.length,first:o.length?shape(o[0],d+1):null};
  return Object.fromEntries(Object.entries(o).slice(0,18).map(([k,v])=>[k.slice(0,90),shape(v,d+1)]));
 }
 function add(s,o){const rows=result[s.id];if(rows.length<12&&!rows.some(x=>JSON.stringify(x)===JSON.stringify(o)))rows.push(o);}
 function scan(o,p=[],d=0){
  if(!o||typeof o!=='object'||d>22)return;
  for(const [k,v] of Object.entries(o)){
   const route=[...p,k.slice(0,120)];
   for(const s of manifest.skins)if(k.includes(s.id)||typeof v==='string'&&v.length<200&&v.includes(s.id))add(s,{path:route.slice(-5),kind:'json',shape:shape(typeof v==='object'?v:o)});
   if(v&&typeof v==='object')scan(v,route,d+1);
  }
 }
 const todo=[[ast,[]]];
 while(todo.length){
  const [n,parents]=todo.pop();if(!n||!n.type)continue;
  if(n.type==='Literal'&&typeof n.value==='string'&&manifest.skins.some(s=>n.value.includes(s.id))){
   if(n.value.length>240){try{scan(JSON.parse(n.value));}catch(_){}}
   else for(const s of manifest.skins)if(n.value.includes(s.id))add(s,{kind:'literal',ref:n.value.slice(0,180),around:parents.slice(-4).reverse().map(p=>({type:p.type,key:p.type==='Property'?key(p.key):p.type==='VariableDeclarator'?key(p.id):null,shape:p.type==='ObjectExpression'&&p.properties.length<50?shape(val(p)):null}))});
  }
  for(const v of Object.values(n)){if(Array.isArray(v)){for(const x of v)if(x?.type)todo.push([x,[...parents,n].slice(-4)]);}else if(v?.type)todo.push([v,[...parents,n].slice(-4)]);}
 }
 return result;
}


// Search all static action tables for exact known Idle geometry, then require
// ALL seven downloaded action PNG dimensions before treating a table as a
// candidate. A dimensions-only match is not proof of owner/renderer identity.
function geometryCandidates(ast,skins=manifest.skins){
 const results=Object.fromEntries(skins.map(s=>[s.id,[]]));
 const seen=Object.fromEntries(skins.map(s=>[s.id,new Set()]));
 const label=n=>n?.type==='Property'?key(n.key):n?.type==='VariableDeclarator'?key(n.id):n?.type==='AssignmentExpression'?key(n.left?.property)||key(n.left):null;
 function accept(raw,route){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return;
  const a={},sa={},v=raw.a||raw;
  if(!v.Idle)return;
  for(const k of ACTIONS){const m=geometry(v[k]),sh=geometry(raw.sa?.[k]);if(m)a[k]=m;if(sh)sa[k]=sh;}
  if(!a.Idle||Object.keys(a).length!==7)return;
  const metadata={a,sa,sh:raw.sh===true||raw.sh===1,sm:Array.isArray(raw.sm)?raw.sm.filter(k=>ACTIONS.includes(k)):[],s:Number.isFinite(raw.s)?raw.s:1,hv:raw.hv===true||raw.hv===1};
  for(const skin of skins){
   if(!['w','h','n','r'].every(k=>a.Idle[k]===skin.idle[k]))continue;
   const sig=JSON.stringify({route,metadata});
   if(seen[skin.id].has(sig))continue;seen[skin.id].add(sig);
   if(results[skin.id].length<80)results[skin.id].push({route,metadata});
  }
 }
 function scan(o,route=[],d=0){
  if(!o||typeof o!=='object'||d>25)return;
  if(o.Idle||o.a?.Idle)accept(o,route);
  for(const [k,v] of Object.entries(o))if(v&&typeof v==='object')scan(v,[...route,String(k).slice(0,100)].slice(-6),d+1);
 }
 const todo=[[ast,[]]];
 while(todo.length){
  const [n,parents]=todo.pop();if(!n?.type)continue;
  if(n.type==='ObjectExpression'){
   const keys=n.properties.filter(p=>p.type==='Property').map(p=>key(p.key));
   if(keys.includes('Idle')||keys.includes('a')&&keys.some(k=>['sh','sa','sm','s','hv'].includes(k))){
    const raw=val(n),route=parents.map(label).filter(Boolean).slice(-6);
    accept(raw,route);
   }
  }
  if(n.type==='Literal'&&typeof n.value==='string'&&n.value.length>500&&n.value.includes('"Idle"')&&n.value.includes('"ax"')){
   try{scan(JSON.parse(n.value),parents.map(label).filter(Boolean).slice(-4));}catch(_){}
  }
  for(const v of Object.values(n)){if(Array.isArray(v)){for(const x of v)if(x?.type)todo.push([x,[...parents,n].slice(-8)]);}else if(v?.type)todo.push([v,[...parents,n].slice(-8)]);}
 }
 return results;
}
function correlateCandidates(candidates,assets){
 const out={};
 for(const s of manifest.skins){
  const images=assets.filter(x=>x.id===s.id&&x.ok&&!x.shiny),rows=candidates[s.id]||[];
  const matches=rows.filter(c=>images.length===7&&images.every(x=>{const m=c.metadata.a[x.action];return m?.r===8&&m.w*m.n===x.width&&m.h*m.r===x.height;}));
  // Different table paths may describe exactly the same metadata, but
  // report all owner paths: do not infer source identity from dimensions.
  const unique=new Set(matches.map(c=>JSON.stringify(c.metadata)));
  out[s.id]={idleCandidates:rows.length,fullGeometryMatches:matches.length,uniqueMetadata:unique.size,matches:matches.slice(0,12)};
 }
 return out;
}
// Inventory exact cosmetic asset-path construction and any external metadata
// filename; use structure and literal strings only, not live code execution.
function assetPathEvidence(ast){
 const rows=[],seen=new Set(),todo=[[ast,[]]];
 while(todo.length){
  const [n,parents]=todo.pop();if(!n?.type)continue;
  let v=n.type==='Literal'&&typeof n.value==='string'?n.value:n.type==='TemplateLiteral'?n.quasis.map(q=>q.value.cooked||'').join('
 const u=new URL(url);if(u.origin!==ORIGIN)throw Error('Off-origin URL');
 for(let attempt=1;attempt<=3;attempt++){
  const res=await fetch(u,{redirect:'manual',signal:AbortSignal.timeout(25000)});
  if(!res.ok){await res.body?.cancel();if(attempt<3&&[429,502,503,504].includes(res.status)){await new Promise(r=>setTimeout(r,attempt*1200));continue;}return {status:res.status};}
  let n=0;const chunks=[];for await(const b of res.body){n+=b.length;if(n>max)throw Error('Response too large '+u.pathname);chunks.push(Buffer.from(b));}
  return {status:res.status,bytes:Buffer.concat(chunks)};
 }
}
function pixels(png,g){
 if(!g||g.r!==8||png.width!==g.w*g.n||png.height!==g.h*g.r)return null;
 const rows=[],hashes=[];
 for(let r=0;r<8;r++){
  let opaque=0,edge=0;const digest=crypto.createHash('sha256');
  for(let y=r*g.h;y<(r+1)*g.h;y++){
   const start=y*png.width*4;digest.update(png.data.subarray(start,start+png.width*4));
   for(let x=0;x<png.width;x++){const a=png.data[start+x*4+3];if(a){opaque++;if(y===r*g.h||y===(r+1)*g.h-1||x%g.w===0||x%g.w===g.w-1)edge++;}}
  }
  rows.push({opaque,edge});hashes.push(digest.digest('hex'));
 }
 return {nonemptyRows:rows.filter(r=>r.opaque>0).length,distinctRows:new Set(hashes).size,edgePixels:rows.reduce((n,r)=>n+r.edge,0)};
}
async function main(){
 const out='dist/winter-costumes-source-audit';fs.mkdirSync(out,{recursive:true});
 const report={qaOnly:true,gameplayEnabled:false,source:ORIGIN,wikiVersion:manifest.wikiVersion,assets:[],metadata:{},ownerAuthorizedQA:true};
 try{
  const idx=await read(ORIGIN+'/'),version=await read(ORIGIN+'/version.json');
  if(idx.status!==200||version.status!==200)throw Error('Public index/version unavailable');
  report.version=JSON.parse(version.bytes.toString('utf8'));
  const urls=bundleUrls(idx.bytes.toString('utf8'));if(urls.length!==1)throw Error('Expected one app bundle');
  const app=await read(urls[0]);if(app.status!==200)throw Error('Public app unavailable');
  report.bundle={url:urls[0],bytes:app.bytes.length,sha256:sha(app.bytes)};
  const ast=require('acorn').parse(app.bytes.toString('utf8'),{ecmaVersion:'latest',sourceType:'script',allowHashBang:true});
  report.metadata=extractMetadata(ast);
  report.diagnostics=diagnostics(ast);
  report.entryShapes=entryShapes(ast);
  const candidates=geometryCandidates(ast);
  report.assetPathEvidence=assetPathEvidence(ast);
  console.log('WINTER_COSTUME_ASSET_PATHS='+JSON.stringify(report.assetPathEvidence));
  console.log('WINTER_COSTUME_ENTRY_SHAPES='+JSON.stringify(report.entryShapes));
  console.log('WINTER_COSTUME_METADATA_DIAGNOSTICS='+JSON.stringify(Object.fromEntries(Object.entries(report.diagnostics).map(([k,v])=>[k,v.slice(0,4)]))));
  const {PNG}=require('pngjs'),all=tasks();
  async function inspect(t){
   try{
    const r=await read(ORIGIN+t.path,8*1024*1024);if(r.status!==200)return {...t,http:r.status,ok:false};
    const size=pngSize(r.bytes);if(!size||size.width*size.height>20*1024*1024||size.width>8192||size.height>8192)return {...t,http:200,ok:false,error:'Invalid or oversized PNG'};
    const png=PNG.sync.read(r.bytes),meta=report.metadata[t.id]?.metadata,g=t.shiny?(meta?.sa?.[t.action]||(!meta?.sm?.includes(t.action)?meta?.a?.[t.action]:null)):meta?.a?.[t.action],shape=g||t.wikiIdle;
    const stats=pixels(png,shape);
    return {...t,http:200,...size,sha256:sha(r.bytes),bytes:r.bytes.length,geometry:g||null,geometryVerified:!!g&&!!stats,previewGeometryOnly:!g&&!!stats,pixelStats:stats,ok:true};
   }catch(e){return {...t,ok:false,error:String(e).slice(0,300)};}
  }
  for(let i=0;i<all.length;i+=4)report.assets.push(...await Promise.all(all.slice(i,i+4).map(inspect)));
  report.correlations=correlateCandidates(candidates,report.assets);
  console.log('WINTER_COSTUME_GEOMETRY_CORRELATION='+JSON.stringify(report.correlations));
  report.coverage=manifest.skins.map(s=>{const rows=report.assets.filter(a=>a.id===s.id),normal=rows.filter(a=>a.ok&&!a.shiny),shiny=rows.filter(a=>a.ok&&a.shiny);return {dex:s.dex,id:s.id,name:s.name,normal:normal.length,shiny:shiny.length,exactMetadata:report.metadata[s.id]?.matches===1,normalExact:normal.filter(x=>x.geometryVerified&&x.pixelStats?.nonemptyRows===8).length,shinyExact:shiny.filter(x=>x.geometryVerified&&x.pixelStats?.nonemptyRows===8).length,identicalPaletteActions:shiny.filter(x=>normal.some(n=>n.action===x.action&&n.sha256===x.sha256)).map(x=>x.action),runtimeReady:false};});
  // Verify version remained stable during the audit; changed upstream cannot
  // be pinned from a mixed capture.
  const end=await read(ORIGIN+'/version.json');if(end.status!==200||sha(end.bytes)!==sha(version.bytes))throw Error('Upstream version changed during audit');
 }catch(e){report.error=String(e);process.exitCode=1;}
 fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2)+'\n');
 console.log('WINTER_COSTUME_SOURCE_AUDIT='+JSON.stringify({version:report.version,bundle:report.bundle,checks:report.assets.length,coverage:report.coverage,metadataMatches:Object.fromEntries(Object.entries(report.metadata).map(([k,v])=>[k,v.matches])),error:report.error,gameplayEnabled:false}));
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={tasks,extractMetadata,entryShapes,geometryCandidates,correlateCandidates,assetPathEvidence,pixels};
):null;
  if(typeof v==='string'&&v.length<=160&&(/assets\/pokemon|(?:skin|costume|sprite|cosmetic).{0,45}\.json|^k-$|^SKIN_META$/i.test(v))){
   const route=parents.slice(-6).map(p=>({type:p.type,key:p.type==='Property'?key(p.key):p.type==='VariableDeclarator'?key(p.id):p.type==='AssignmentExpression'?key(p.left?.property):null}));
   const row={literal:v,route},sig=JSON.stringify(row);if(!seen.has(sig)&&rows.length<50){seen.add(sig);rows.push(row);}
  }
  for(const x of Object.values(n)){if(Array.isArray(x)){for(const y of x)if(y?.type)todo.push([y,[...parents,n].slice(-6)]);}else if(x?.type)todo.push([x,[...parents,n].slice(-6)]);}
 }
 return rows;
}

async function read(url,max=25*1024*1024){
 const u=new URL(url);if(u.origin!==ORIGIN)throw Error('Off-origin URL');
 for(let attempt=1;attempt<=3;attempt++){
  const res=await fetch(u,{redirect:'manual',signal:AbortSignal.timeout(25000)});
  if(!res.ok){await res.body?.cancel();if(attempt<3&&[429,502,503,504].includes(res.status)){await new Promise(r=>setTimeout(r,attempt*1200));continue;}return {status:res.status};}
  let n=0;const chunks=[];for await(const b of res.body){n+=b.length;if(n>max)throw Error('Response too large '+u.pathname);chunks.push(Buffer.from(b));}
  return {status:res.status,bytes:Buffer.concat(chunks)};
 }
}
function pixels(png,g){
 if(!g||g.r!==8||png.width!==g.w*g.n||png.height!==g.h*g.r)return null;
 const rows=[],hashes=[];
 for(let r=0;r<8;r++){
  let opaque=0,edge=0;const digest=crypto.createHash('sha256');
  for(let y=r*g.h;y<(r+1)*g.h;y++){
   const start=y*png.width*4;digest.update(png.data.subarray(start,start+png.width*4));
   for(let x=0;x<png.width;x++){const a=png.data[start+x*4+3];if(a){opaque++;if(y===r*g.h||y===(r+1)*g.h-1||x%g.w===0||x%g.w===g.w-1)edge++;}}
  }
  rows.push({opaque,edge});hashes.push(digest.digest('hex'));
 }
 return {nonemptyRows:rows.filter(r=>r.opaque>0).length,distinctRows:new Set(hashes).size,edgePixels:rows.reduce((n,r)=>n+r.edge,0)};
}
async function main(){
 const out='dist/winter-costumes-source-audit';fs.mkdirSync(out,{recursive:true});
 const report={qaOnly:true,gameplayEnabled:false,source:ORIGIN,wikiVersion:manifest.wikiVersion,assets:[],metadata:{},ownerAuthorizedQA:true};
 try{
  const idx=await read(ORIGIN+'/'),version=await read(ORIGIN+'/version.json');
  if(idx.status!==200||version.status!==200)throw Error('Public index/version unavailable');
  report.version=JSON.parse(version.bytes.toString('utf8'));
  const urls=bundleUrls(idx.bytes.toString('utf8'));if(urls.length!==1)throw Error('Expected one app bundle');
  const app=await read(urls[0]);if(app.status!==200)throw Error('Public app unavailable');
  report.bundle={url:urls[0],bytes:app.bytes.length,sha256:sha(app.bytes)};
  const ast=require('acorn').parse(app.bytes.toString('utf8'),{ecmaVersion:'latest',sourceType:'script',allowHashBang:true});
  report.metadata=extractMetadata(ast);
  report.diagnostics=diagnostics(ast);
  report.entryShapes=entryShapes(ast);
  console.log('WINTER_COSTUME_ENTRY_SHAPES='+JSON.stringify(report.entryShapes));
  console.log('WINTER_COSTUME_METADATA_DIAGNOSTICS='+JSON.stringify(Object.fromEntries(Object.entries(report.diagnostics).map(([k,v])=>[k,v.slice(0,4)]))));
  const {PNG}=require('pngjs'),all=tasks();
  async function inspect(t){
   try{
    const r=await read(ORIGIN+t.path,8*1024*1024);if(r.status!==200)return {...t,http:r.status,ok:false};
    const size=pngSize(r.bytes);if(!size||size.width*size.height>20*1024*1024||size.width>8192||size.height>8192)return {...t,http:200,ok:false,error:'Invalid or oversized PNG'};
    const png=PNG.sync.read(r.bytes),meta=report.metadata[t.id]?.metadata,g=t.shiny?(meta?.sa?.[t.action]||(!meta?.sm?.includes(t.action)?meta?.a?.[t.action]:null)):meta?.a?.[t.action],shape=g||t.wikiIdle;
    const stats=pixels(png,shape);
    return {...t,http:200,...size,sha256:sha(r.bytes),bytes:r.bytes.length,geometry:g||null,geometryVerified:!!g&&!!stats,previewGeometryOnly:!g&&!!stats,pixelStats:stats,ok:true};
   }catch(e){return {...t,ok:false,error:String(e).slice(0,300)};}
  }
  for(let i=0;i<all.length;i+=4)report.assets.push(...await Promise.all(all.slice(i,i+4).map(inspect)));
  report.coverage=manifest.skins.map(s=>{const rows=report.assets.filter(a=>a.id===s.id),normal=rows.filter(a=>a.ok&&!a.shiny),shiny=rows.filter(a=>a.ok&&a.shiny);return {dex:s.dex,id:s.id,name:s.name,normal:normal.length,shiny:shiny.length,exactMetadata:report.metadata[s.id]?.matches===1,normalExact:normal.filter(x=>x.geometryVerified&&x.pixelStats?.nonemptyRows===8).length,shinyExact:shiny.filter(x=>x.geometryVerified&&x.pixelStats?.nonemptyRows===8).length,identicalPaletteActions:shiny.filter(x=>normal.some(n=>n.action===x.action&&n.sha256===x.sha256)).map(x=>x.action),runtimeReady:false};});
  // Verify version remained stable during the audit; changed upstream cannot
  // be pinned from a mixed capture.
  const end=await read(ORIGIN+'/version.json');if(end.status!==200||sha(end.bytes)!==sha(version.bytes))throw Error('Upstream version changed during audit');
 }catch(e){report.error=String(e);process.exitCode=1;}
 fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2)+'\n');
 console.log('WINTER_COSTUME_SOURCE_AUDIT='+JSON.stringify({version:report.version,bundle:report.bundle,checks:report.assets.length,coverage:report.coverage,metadataMatches:Object.fromEntries(Object.entries(report.metadata).map(([k,v])=>[k,v.matches])),error:report.error,gameplayEnabled:false}));
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={tasks,extractMetadata,entryShapes,pixels};
