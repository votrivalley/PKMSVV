'use strict';
// Public-source, static metadata audit. No upstream code execution, no
// credentials, no protected endpoints, no sprite downloads, no game edits.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const baseline=require('../data/qa/december-skill-baseline.json');
const ORIGIN='https://pokesurvivor.com',MAX=25*1024*1024;
const TYPES=new Set('normal fire water grass electric ice fighting poison ground flying psychic bug rock ghost dragon dark steel fairy'.split(' '));
const slug=/^[a-z][a-z0-9-]{0,95}$/;
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const idOf=n=>n?.type==='Identifier'?n.name:n?.type==='Literal'?String(n.value):null;
function walk(ast,visit){
 const stack=[ast];let count=0;
 while(stack.length){
  const n=stack.pop();if(!n||typeof n.type!=='string')continue;
  if(++count>3500000)throw Error('AST budget exceeded');
  visit(n);
  for(const v of Object.values(n)){if(Array.isArray(v)){for(let i=v.length-1;i>=0;i--)if(v[i]?.type)stack.push(v[i]);}else if(v?.type)stack.push(v);}
 }
}
function literal(n,depth=0){
 if(!n||depth>14)return undefined;
 if(n.type==='Literal'&&(['number','string','boolean'].includes(typeof n.value)||n.value===null))return n.value;
 if(n.type==='UnaryExpression'&&['-','+'].includes(n.operator)&&n.argument?.type==='Literal'&&typeof n.argument.value==='number')return n.operator==='-'?-n.argument.value:n.argument.value;
 if(n.type==='ArrayExpression'&&n.elements.length<=20000)return n.elements.map(x=>literal(x,depth+1));
 if(n.type==='ObjectExpression'&&n.properties.length<=20000){
  const o=Object.create(null);
  for(const p of n.properties){if(p.type!=='Property'||p.kind!=='init'||p.method||p.computed)continue;const k=idOf(p.key);if(k!==null)o[k]=literal(p.value,depth+1);}
  return o;
 }
 if(n.type==='CallExpression'&&n.callee?.type==='MemberExpression'&&!n.callee.computed&&idOf(n.callee.object)==='JSON'&&idOf(n.callee.property)==='parse'){
  const v=n.arguments[0];if(n.arguments.length===1&&v?.type==='Literal'&&typeof v.value==='string'&&v.value.length<=MAX){try{return JSON.parse(v.value);}catch(_){}}
 }
 return undefined;
}
function moveRow(o,idHint){
 if(!o||typeof o!=='object'||Array.isArray(o))return null;
 const id=o.id??idHint;
 if(typeof id!=='string'||!slug.test(id)||!TYPES.has(o.type)||typeof o.kind!=='string'||!slug.test(o.kind)||!Number.isFinite(o.cd)||o.cd<=0||o.cd>3600)return null;
 // Do not infer a universal move from an unknown/nonliteral owner expression.
 const owns=Object.hasOwn(o,'only'),ownerIds=owns&&Array.isArray(o.only)&&o.only.every(x=>Number.isSafeInteger(x)&&x>0&&x<10000000)?o.only:null;
 const unknownFields=Object.entries(o).filter(([,v])=>v===undefined).map(([k])=>k).sort();
 return {id,type:o.type,kind:o.kind,category:typeof o.cat==='string'?o.cat:null,cd:o.cd,damage:Number.isFinite(o.dmg)?o.dmg:null,ownerField:owns,ownerIds,ownerUnresolved:owns&&!ownerIds,name:typeof o.name==='string'&&o.name.length<=100?o.name:null,fieldKeys:Object.keys(o).sort(),unresolvedFields:unknownFields};
}
function catalog(ast,known){
 const candidates=new Map(),skinRefs=new Map();
 const knownSet=new Set(known);
 function consider(v){
  if(!v||typeof v!=='object')return;
  const entries=Array.isArray(v)?v.map(o=>[null,o]):Object.entries(v);
  if(entries.length<150||entries.length>5000)return;
  const rows=entries.map(([key,o])=>moveRow(o,key)).filter(Boolean);
  if(rows.length<150||rows.length<entries.length*.85)return;
  if(new Set(rows.map(r=>r.id)).size!==rows.length)return;
  const overlap=rows.filter(r=>knownSet.has(r.id)).length;
  if(overlap<Math.min(140,known.length))return;
  rows.sort((a,b)=>a.id.localeCompare(b.id));
  const key=hash(JSON.stringify(rows));
  candidates.set(key,{count:rows.length,overlap,rows});
 }
 function assetLiteral(s){
  if(typeof s!=='string'||s.length>25000000)return;
  // Only explicit public costume paths, never guess paths or fetch images.
  for(const m of s.matchAll(/(?:^|[/"' ])(?:assets\/pokemon\/)([1-9]\d{0,3})\/k-([a-z0-9][a-z0-9-]{0,80})\/(?:(s)\/)?(Idle|Walk|Attack|Charge|Shoot|Hurt|Faint)\.png/gi)){
   const dex=Number(m[1]);if(dex>1025)continue;
   const id=m[2].toLowerCase(),k=dex+'/'+id;
   const r=skinRefs.get(k)||{dex,id,normal:[],shiny:[]};const a=m[3]?r.shiny:r.normal;if(!a.includes(m[4]))a.push(m[4]);skinRefs.set(k,r);
  }
 }
 function jsonContainers(o,depth=0){
  if(!o||typeof o!=='object'||depth>12)return;
  consider(o);
  for(const v of Object.values(o))if(v&&typeof v==='object')jsonContainers(v,depth+1);
 }
 walk(ast,n=>{
  if(n.type==='ArrayExpression'&&n.elements.length>=150&&n.elements.length<=5000)consider(literal(n));
  else if(n.type==='ObjectExpression'&&n.properties.length>=150&&n.properties.length<=5000)consider(literal(n));
  else if(n.type==='CallExpression'&&n.callee?.type==='MemberExpression'&&idOf(n.callee.object)==='JSON'&&idOf(n.callee.property)==='parse')jsonContainers(literal(n));
  if(n.type==='Literal'&&typeof n.value==='string'&&n.value.includes('assets/pokemon/'))assetLiteral(n.value);
 });
 const rows=[...candidates.values()].sort((a,b)=>b.overlap-a.overlap||b.count-a.count);
 return {candidates:rows,skins:[...skinRefs.values()].sort((a,b)=>a.dex-b.dex||a.id.localeCompare(b.id)),ambiguous:rows.length>1};
}
function compare(rows,known){
 const ids=new Set(rows.map(r=>r.id)),old=new Set(known);
 const additions=rows.filter(r=>!old.has(r.id));
 const missingBaseline=known.filter(id=>!ids.has(id));
 const knownKinds=new Set(rows.filter(r=>old.has(r.id)).map(r=>r.kind));
 return {count:rows.length,retained:known.length-missingBaseline.length,missingBaseline,additions,byKind:Object.fromEntries([...new Set(additions.map(r=>r.kind))].sort().map(k=>[k,additions.filter(r=>r.kind===k).length])),unseenUpstreamKinds:[...new Set(additions.map(r=>r.kind).filter(k=>!knownKinds.has(k)))].sort()};
}
async function read(url,max=MAX){
 const u=new URL(url);assert.equal(u.origin,ORIGIN);assert.equal(u.protocol,'https:');
 let last;
 for(let i=0;i<3;i++)try{
  const res=await fetch(u,{redirect:'manual',signal:AbortSignal.timeout(35000),headers:{'User-Agent':'PKMSVV-public-catalog-audit','Cache-Control':'no-cache'}});
  if(!res.ok){await res.body?.cancel();throw Error(u.pathname+' HTTP '+res.status);}
  if(Number(res.headers.get('content-length')||0)>max)throw Error('Response exceeds budget');
  let size=0;const chunks=[];for await(const b of res.body){size+=b.length;if(size>max)throw Error('Response exceeds budget');chunks.push(Buffer.from(b));}
  const bytes=Buffer.concat(chunks);return {bytes,sha256:hash(bytes),url:u.href};
 }catch(e){last=e;}
 throw last;
}
async function main(){
 const dir='dist/december-catalog-audit';fs.mkdirSync(dir,{recursive:true});
 const report={schema:1,source:ORIGIN,baselineCount:baseline.count,expectedAnnouncement:442,expectedSkinsAnnouncement:68,gameplayChanged:false,publishAllowed:false};
 try{
  assert.equal(new Set(baseline.ids).size,176);
  const v=await read(ORIGIN+'/version.json',1024*1024),page=await read(ORIGIN+'/',4*1024*1024);
  report.version=JSON.parse(v.bytes.toString('utf8'));report.versionSha256=v.sha256;
  const urls=require('./audit-pokesurvivor-web-gmax.cjs').bundleUrls(page.bytes.toString('utf8'));assert.equal(urls.length,1,'No unique public app bundle');
  const app=await read(urls[0]);report.bundle={url:app.url,sha256:app.sha256,bytes:app.bytes.length};
  const ast=require('acorn').parse(app.bytes.toString('utf8'),{ecmaVersion:'latest',sourceType:'script',allowHashBang:true});
  const found=catalog(ast,baseline.ids);report.candidates=found.candidates.map(r=>({count:r.count,overlap:r.overlap}));
  report.skinReferences=found.skins;report.skinReferenceCount=found.skins.length;
  if(found.candidates.length===1){report.comparison=compare(found.candidates[0].rows,baseline.ids);report.catalogComplete=report.comparison.count===442&&report.comparison.retained===176;report.ownerUnresolved=report.comparison.additions.filter(r=>r.ownerUnresolved||r.unresolvedFields.length>0).map(r=>r.id);}
  else report.blocker=found.candidates.length?'Multiple possible catalogs; manual review required':'No sufficiently complete literal catalog; source format needs review';
  const end=await read(ORIGIN+'/version.json',1024*1024);assert.equal(end.sha256,v.sha256,'Upstream version changed during capture');
  report.stableVersion=true;
 }catch(e){report.error=String(e.message||e).slice(0,500);report.stableVersion=false;process.exitCode=1;}
 fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
 console.log('DECEMBER_CATALOG_AUDIT='+JSON.stringify({version:report.version,bundle:report.bundle,candidates:report.candidates,complete:report.catalogComplete===true,counts:report.comparison&&{moves:report.comparison.count,retained:report.comparison.retained,new:report.comparison.additions.length,byKind:report.comparison.byKind},skins:report.skinReferenceCount,blocker:report.blocker,error:report.error,stableVersion:report.stableVersion,publishAllowed:false}));
}
module.exports={catalog,compare,moveRow,literal};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
