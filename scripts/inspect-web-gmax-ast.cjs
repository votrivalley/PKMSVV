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
 return {a,sh:m.sh===true||m.sh===1,sm:Array.isArray(m.sm)?m.sm.filter(x=>ACTIONS.includes(x)):[],sa};
}
function inspectAst(ast){
 let meta=new Map(),metaTable=null;
 const tables=[],named=[],pathPatterns=new Set(),gmaxNames=new Set();
 walk(ast,(n,p)=>{
  const label=owner(n,p);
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
   const v=value(x.value);rows.push({dex,v});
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
  for(const [k,x] of Object.entries(v))if(/^(name|move|type|effect|kind|label|id)$/i.test(k)&&typeof x==='string'&&x.length<=100)obj.labels[k]=x;
  return obj;
 }
 for(const t of tables){
  const rows=t.rows.map(r=>({dex:r.dex,spriteIds:[...refs(r.v)],...describe(r.v)}));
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
 const mapping=selected?selected.rows.map(r=>({dex:r.dex,spriteId:r.spriteIds[0],metadata:meta.get(r.spriteIds[0]),description:{kind:r.kind,labels:r.labels,fields:r.fields}})):[];
 return {metadata:metaTable,gmaxMemberNames:[...new Set(named)].slice(0,80),gmaxLabels:[...gmaxNames].slice(0,80),pathPatterns:[...pathPatterns].slice(0,20),
  candidateTables:candidates.slice(0,12),mapping,uniqueFullMapping:!!selected,
  note:'Static exact-owner candidate only; geometry, visual identity, attribution and separate permission must be checked.'};
}
function pngSize(b){
 if(b.length<24||b.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||b.toString('ascii',12,16)!=='IHDR')return null;
 return {width:b.readUInt32BE(16),height:b.readUInt32BE(20)};
}
function assetTasks(report){
 // Require observed assets/pokemon/<id>/<optional s/>...png template,
 // not guessed sprite IDs or unrelated directory scans.
 const supported=report.pathPatterns.some(x=>/assets\/pokemon\/\$.*\.png/.test(x))||
  report.pathPatterns.some(x=>x==='assets/pokemon/')&&report.pathPatterns.some(x=>x.endsWith('.png'));
 if(!report.uniqueFullMapping||!supported)return [];
 const tasks=[];
 for(const m of report.mapping)for(const shiny of [false,true]){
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
module.exports={KNOWN,ACTIONS,inspectAst,geometry,pngSize,assetTasks};
