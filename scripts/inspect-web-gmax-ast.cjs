'use strict';
// Static, read-only parser for the publicly served, minified Web client.
// Never evaluates bundle code, probes arbitrary numeric asset paths or
// writes executable source / artwork to disk. Ambiguous tables stay locked.
const KNOWN=new Set([3,6,9,12,25,52,68,94,99,131,133,143,569,809,812,815,818,823,826,834,839,841,842,844,849,851,858,861,869,879,884,892]);
const ACTIONS=['Idle','Walk','Attack','Hurt','Shoot','Charge','Faint'];
const isGmax=s=>/gigantamax|gigamax|g[-_ ]?max/i.test(String(s||''));
const name=n=>n?.type==='Identifier'?n.name:n?.type==='Literal'?String(n.value):n?.type==='MemberExpression'?name(n.property):null;
const integer=v=>Number.isSafeInteger(v)&&v>=0;
const numeric=v=>typeof v==='number'&&Number.isFinite(v);
function value(n,depth=0){
 if(!n||depth>10)return undefined;
 if(n.type==='Literal'&&(['string','number','boolean'].includes(typeof n.value)||n.value===null))return n.value;
 if(n.type==='UnaryExpression'&&['+','-','!'].includes(n.operator)){
  const v=value(n.argument,depth+1);
  return v===undefined?undefined:n.operator==='-'?-v:n.operator==='+'?+v:!v;
 }
 if(n.type==='BinaryExpression'&&['+','-','*'].includes(n.operator)){
  const a=value(n.left,depth+1),b=value(n.right,depth+1);
  if(!numeric(a)||!numeric(b))return undefined;
  return n.operator==='+'?a+b:n.operator==='-'?a-b:a*b;
 }
 if(n.type==='ArrayExpression')return n.elements.map(v=>value(v,depth+1));
 if(n.type==='ObjectExpression'){
  const o=Object.create(null);
  for(const p of n.properties){
   if(p.type!=='Property'||p.kind!=='init'||p.method)continue;
   const k=p.computed?value(p.key,depth+1):name(p.key);
   if(typeof k==='string'||typeof k==='number')o[k]=value(p.value,depth+1);
  }
  return o;
 }
 if(n.type==='CallExpression'&&n.callee?.type==='MemberExpression'&&name(n.callee.object)==='JSON'&&name(n.callee.property)==='parse'){
  const v=value(n.arguments[0],depth+1);
  if(typeof v==='string'&&v.length<=20*1024*1024){try{return JSON.parse(v);}catch(_){}}
 }
 return undefined;
}
function walk(root,fn){
 const todo=[[root,null]];
 while(todo.length){
  const [n,p]=todo.pop();if(!n||typeof n.type!=='string')continue;
  fn(n,p);
  for(const v of Object.values(n)){
   if(Array.isArray(v)){for(let i=v.length-1;i>=0;i--)if(v[i]?.type)todo.push([v[i],n]);}
   else if(v&&typeof v==='object'&&v.type)todo.push([v,n]);
  }
 }
}
function owner(n,p){
 if(p?.type==='AssignmentExpression'&&p.right===n)return name(p.left);
 if(p?.type==='VariableDeclarator'&&p.init===n)return name(p.id);
 if(p?.type==='Property'&&p.value===n)return name(p.key);
 return null;
}
function geometry(m){
 if(!m||!['w','h','n','r'].every(k=>integer(m[k])&&m[k]>0)||
    m.w>4096||m.h>4096||m.n>256||m.r>8||
    !Array.isArray(m.d)||m.d.length!==m.n||!m.d.every(x=>numeric(x)&&x>0)||
    !numeric(m.ax)||!numeric(m.ay))return null;
 return {w:m.w,h:m.h,n:m.n,r:m.r,d:m.d,ax:m.ax,ay:m.ay};
}
function spriteMeta(m){
 if(!m||!geometry(m.a?.Idle))return null;
 const a={},sa={};
 for(const k of ACTIONS){const g=geometry(m.a[k]),s=geometry(m.sa?.[k]);if(g)a[k]=g;if(s)sa[k]=s;}
 return {a,sh:m.sh===true||m.sh===1,sm:Array.isArray(m.sm)?m.sm.filter(x=>ACTIONS.includes(x)):[],sa,s:numeric(m.s)?m.s:1,hv:m.hv===true||m.hv===1};
}
function inspectAst(ast){
 let meta=new Map(),metaTable=null;
 const tables=[],named=[],pathPatterns=new Set(),gmaxNames=new Set(),functions=new Map(),hooks=[],parents=new WeakMap();
 function shape(n){
  if(!n)return null;
  const nums=new Set(),fields=new Set(),calls=new Set(),types=new Set(),strings=new Set();
  walk(n,(x,p)=>{
   types.add(x.type);
   if(x.type==='Literal'&&numeric(x.value))nums.add(x.value);
   if(x.type==='BinaryExpression'){const v=value(x);if(numeric(v))nums.add(v);}
   if(x.type==='Property')fields.add(x.computed?'[computed]':name(x.key));
   if(x.type==='CallExpression')calls.add(name(x.callee));
   if(x.type==='MemberExpression'&&!x.computed)fields.add(name(x.property));
   if(x.type==='Literal'&&typeof x.value==='string'&&x.value.length<=60)strings.add(x.value);
  });
  return {type:n.type,types:[...types].slice(0,24),nums:[...nums].filter(n=>Math.abs(n)<=10000000).slice(0,50),fields:[...fields].filter(Boolean).slice(0,30),calls:[...calls].filter(Boolean).slice(0,20),strings:[...strings].slice(0,20)};
 }
 function rememberFunction(key,n){
  if(!key)return;const list=functions.get(key)||[];list.push(n);functions.set(key,list);
 }
 function functionLike(n){return ['FunctionExpression','ArrowFunctionExpression','FunctionDeclaration'].includes(n?.type);}

 walk(ast,(n,p)=>{
  if(p)parents.set(n,p);
  const label=owner(n,p);
  if(functionLike(n))rememberFunction(label||name(n.id),n);
  if((n.type==='AssignmentExpression'&&isGmax(name(n.left)))||
     (n.type==='Property'&&isGmax(name(n.key)))){
   const key=n.type==='Property'?name(n.key):name(n.left),target=n.type==='Property'?n.value:n.right;
   if(key!=='GMAX'&&hooks.length<40)hooks.push({key,target,node:n});
  }
  if(n.type==='Literal'&&typeof n.value==='string'){
   if(n.value.length<100&&isGmax(n.value))gmaxNames.add(n.value);
   if(n.value.includes('assets/pokemon/')&&n.value.length<160)pathPatterns.add(n.value);
  }
  if(n.type==='TemplateLiteral'){
   const q=n.quasis.map(x=>x.value.cooked||'').join('$');
   if(q.includes('assets/pokemon/')&&q.length<200)pathPatterns.add(q);
  }
  if(n.type==='MemberExpression'&&isGmax(name(n.property)))named.push(name(n.property));
  const explicitMeta=label==='SPRITE_META';
  if(n.type!=='ObjectExpression'&&!(explicitMeta&&n.type==='CallExpression'))return;
  if(n.type==='ObjectExpression'&&!explicitMeta&&n.properties.length<6)return;
  // Identify the actual SpriteMeta dictionary by structure, even if variable
  // names were minified. Only evaluate literal numeric-key tables.
  const props=n.type==='ObjectExpression'?n.properties.filter(x=>x.type==='Property'):null;
  const keys=props?props.map(x=>Number(x.computed?value(x.key):name(x.key))).filter(integer):[];
  if(explicitMeta||(props&&keys.length>=1000&&keys.length>=props.length*.8)){
   const v=value(n),candidate=new Map();
   for(const [k,m] of Object.entries(v||{})){const g=spriteMeta(m);if(integer(Number(k))&&g)candidate.set(Number(k),g);}
   if(candidate.size>meta.size){meta=candidate;metaTable={label,count:candidate.size};}
  }
  if(!props)return;
  const overlap=keys.filter(k=>KNOWN.has(k)).length;
  if(overlap<6||overlap<keys.length*.75||keys.length>70)return;
  const rows=[];
  for(const x of props){
   const dex=Number(x.computed?value(x.key):name(x.key));if(!KNOWN.has(dex))continue;
   const v=value(x.value);rows.push({dex,v,node:x.value});
  }
  tables.push({label,overlap,rows});
 });
 const candidates=[];
 function refs(v,found=new Set(),depth=0){
  if(depth>8||v===undefined||v===null)return found;
  if(typeof v==='number'&&v>1025&&meta.has(v))found.add(v);
  else if(typeof v==='object')for(const x of Object.values(v))refs(x,found,depth+1);
  return found;
 }
 function describe(v){
  if(v===undefined)return {kind:'dynamic'};
  if(v===null||typeof v==='boolean'||typeof v==='number')return {kind:typeof v};
  if(typeof v==='string')return {kind:'string',label:v.length<=100?v:undefined};
  if(Array.isArray(v))return {kind:'array',length:v.length,labels:v.filter(x=>typeof x==='string'&&x.length<=80).slice(0,5)};
  const obj={kind:'object',fields:Object.keys(v).slice(0,24),labels:{}};
  for(const [k,x] of Object.entries(v))if(/^(name|move|type|effect|kind|label|id|fx|deco)$/i.test(k)&&typeof x==='string'&&x.length<=100)obj.labels[k]=x;
  return obj;
 }
 for(const t of tables){
  const rows=t.rows.map(r=>{
   const ids=refs(r.v),raw=isGmax(t.label)?shape(r.node):null;
   // An explicit named table can use computed property keys obscured by
   // the bundler. Inspect numeric constants in its value as well.
   if(raw)for(const n of raw.nums)if(n>1025&&meta.has(n))ids.add(n);
   return {dex:r.dex,spriteIds:[...ids],...describe(r.v),...(raw?{raw}:{} )};
  });
  const linked=rows.filter(r=>r.spriteIds.length===1).length;
  const distinct=new Set(rows.flatMap(r=>r.spriteIds));
  if(linked>=4||isGmax(t.label)||t.overlap>=28){
   candidates.push({label:t.label,overlap:t.overlap,linked,distinctIds:distinct.size,rows});
  }
 }
 candidates.sort((a,b)=>b.linked-a.linked||b.overlap-a.overlap||Number(isGmax(b.label))-Number(isGmax(a.label)));
 // A single unique table with exact G-Max owner coverage and one-to-one
 // sprite metadata is a strong candidate, never a release authorization.
 // For minified names accept exact 32 keys only when no competing mapping.
 const full=candidates.filter(c=>c.overlap===KNOWN.size&&c.linked===KNOWN.size&&c.distinctIds===KNOWN.size);
 const explicit=full.filter(c=>isGmax(c.label));
 const pool=explicit.length?explicit:full;
 const maps=new Map(pool.map(c=>[JSON.stringify(c.rows.map(r=>[r.dex,r.spriteIds[0]]).sort((a,b)=>a[0]-b[0])),c]));
 const selected=maps.size===1?[...maps.values()][0]:null;
 let mapping=selected?selected.rows.map(r=>({dex:r.dex,spriteId:r.spriteIds[0],metadata:meta.get(r.spriteIds[0]),description:{kind:r.kind,labels:r.labels,fields:r.fields}})):[];
 // Distinct real G-Max sprite IDs may be expressed as dex + a constant
 // in gmaxOf/gmaxFor instead of repeated in the 32-owner data table.
 const offsetCoverage=[];
 for(const id of meta.keys()){
  const offset=id-Math.min(...KNOWN);if(offset<=1025)continue;
  const match=[...KNOWN].filter(d=>meta.has(d+offset)).length;
  if(match>=24)offsetCoverage.push({offset,match});
 }
 offsetCoverage.sort((a,b)=>b.match-a.match||a.offset-b.offset);
 function closestDefinition(h){
  if(functionLike(h.target))return {f:h.target,count:1};
  if(h.target?.type!=='Identifier')return {f:h.target,count:0};
  const defs=functions.get(h.target.name)||[],ancestors=new Map();
  let depth=0;
  for(let n=h.node;n;n=parents.get(n))ancestors.set(n,depth++);
  const scope=f=>{
   for(let n=parents.get(f);n;n=parents.get(n))
    if(functionLike(n)||n.type==='Program'||n.type==='BlockStatement')return n;
   return null;
  };
  const accessible=defs.map(f=>({f,scope:scope(f)})).filter(x=>ancestors.has(x.scope))
   .sort((a,b)=>ancestors.get(a.scope)-ancestors.get(b.scope));
  if(accessible.length&&(!accessible[1]||accessible[0].scope!==accessible[1].scope))
   return {f:accessible[0].f,count:defs.length};
  return {f:defs.length===1?defs[0]:h.target,count:defs.length};
 }
 const definitions=hooks.map(h=>{
  const {f,count}=closestDefinition(h),offsets=new Set();
  const params=new Set((f?.params||[]).map(name).filter(Boolean));
  if(functionLike(f)&&/^gmax(?:of|for)$/i.test(h.key))walk(f.body,x=>{
   if(x.type!=='BinaryExpression'||x.operator!=='+')return;
   const l=value(x.left),r=value(x.right);
   if(integer(l)&&l>1025&&params.has(name(x.right)))offsets.add(l);
   if(integer(r)&&r>1025&&params.has(name(x.left)))offsets.add(r);
  });
  return {key:h.key,targetIdentifier:h.target?.type==='Identifier'?h.target.name:undefined,definitionCandidates:count,target:shape(h.target),definition:shape(f),verifiedOffsets:[...offsets]};
 });
 const exactOwnerTable=candidates.find(c=>c.label==='GMAX'&&c.overlap===KNOWN.size&&c.rows.length===KNOWN.size);
 const correlated=offsetCoverage.filter(x=>x.match===KNOWN.size&&definitions.some(h=>h.verifiedOffsets.includes(x.offset)));
 let mappingMethod=selected?'literal exact owner table':null;
 if(!mapping.length&&exactOwnerTable&&correlated.length===1){
  const offset=correlated[0].offset;
  mapping=exactOwnerTable.rows.map(r=>({dex:r.dex,spriteId:r.dex+offset,metadata:meta.get(r.dex+offset),description:{kind:r.kind,labels:r.labels,fields:r.fields}}));
  mappingMethod='exact owner table + explicit gmaxOf/For arithmetic + real metadata';
 }
 // The exact named 32-owner table and a UNIQUE complete offset in real
 // metadata are strong enough for a bounded public PNG candidate check,
 // not enough for sourceReady, runtime identity or shipping.
 const fullOffsets=offsetCoverage.filter(x=>x.match===KNOWN.size);
 const candidateMapping=!mapping.length&&exactOwnerTable&&fullOffsets.length===1?
  exactOwnerTable.rows.map(r=>({dex:r.dex,spriteId:r.dex+fullOffsets[0].offset,metadata:meta.get(r.dex+fullOffsets[0].offset),description:{kind:r.kind,labels:r.labels,fields:r.fields}})):[];
 return {metadata:metaTable,gmaxMemberNames:[...new Set(named)].slice(0,80),gmaxLabels:[...gmaxNames].slice(0,80),pathPatterns:[...pathPatterns].slice(0,20),
  candidateTables:candidates.slice(0,12),offsetCoverage:offsetCoverage.slice(0,30),definitions,mappingMethod,mapping,candidateMapping,uniqueFullMapping:mapping.length===KNOWN.size,
  note:'Static exact-owner candidate only; geometry, visual identity, attribution and separate permission must be checked.'};
}
function pngSize(b){
 if(b.length<24||b.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||b.toString('ascii',12,16)!=='IHDR')return null;
 return {width:b.readUInt32BE(16),height:b.readUInt32BE(20)};
}
function assetTasks(report,{allowCandidate=false}={}){
 // Require observed assets/pokemon/<id>/<optional s/>...png template,
 // not guessed sprite IDs or unrelated directory scans.
 const supported=report.pathPatterns.some(x=>/assets\/pokemon\/\$.*\.png/.test(x))||
  report.pathPatterns.some(x=>x==='assets/pokemon/')&&report.pathPatterns.some(x=>x.endsWith('.png'))||
  report.publicPathEvidence?.normalExamples?.length>=3;
 if(!supported)return [];
 const mapping=report.uniqueFullMapping?report.mapping:allowCandidate?report.candidateMapping||[]:[];
 if(mapping.length!==KNOWN.size)return [];
 const tasks=[];
 for(const m of mapping)for(const shiny of [false,true]){
  if(shiny&&!m.metadata.sh)continue;
  for(const action of ACTIONS){
   if(shiny&&m.metadata.sm.includes(action))continue;
   const g=shiny?m.metadata.sa[action]||m.metadata.a[action]:m.metadata.a[action];
   if(!g)continue;
   tasks.push({dex:m.dex,spriteId:m.spriteId,shiny,action,geometry:g,path:'/assets/pokemon/'+m.spriteId+'/'+(shiny?'s/':'')+action+'.png'});
  }
 }
 return tasks;
}
function publicPaths(html){
 const normal=new Set(),shiny=new Set();
 for(const m of html.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi)){
  try{
   const u=new URL(m[1],'https://pokesurvivor.com/en/pokedex/');
   if(u.origin!=='https://pokesurvivor.com')continue;
   if(/^\/assets\/pokemon\/\d+\/s\/[A-Za-z]+\.png$/.test(u.pathname))shiny.add(u.pathname);
   else if(/^\/assets\/pokemon\/\d+\/[A-Za-z]+\.png$/.test(u.pathname))normal.add(u.pathname);
  }catch(_){}
 }
 return {normalExamples:[...normal].slice(0,8),shinyExamples:[...shiny].slice(0,8)};
}
module.exports={KNOWN,ACTIONS,inspectAst,geometry,pngSize,assetTasks,publicPaths};
