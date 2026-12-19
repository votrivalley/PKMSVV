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
 // Preserve numeric facts for review, not executable expressions or descriptions.
 const numericStats=Object.fromEntries(Object.entries(o).filter(([k,v])=>/^[a-z][a-zA-Z0-9]{0,40}$/.test(k)&&typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=10000000));
 return {id,type:o.type,kind:o.kind,category:typeof o.cat==='string'?o.cat:null,cd:o.cd,damage:Number.isFinite(o.dmg)?o.dmg:null,ownerField:owns,ownerIds,ownerUnresolved:owns&&!ownerIds,name:typeof o.name==='string'&&o.name.length<=100?o.name:null,fieldKeys:Object.keys(o).sort(),unresolvedFields:unknownFields,numericStats};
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
// Public literal costume dictionary may use constructed image paths. Match
// its shape and exact known owner/slug pairs instead of guessing URLs or
// invoking opaque computed keys. Read-only inventory, not art QA.
function costumeRegistry(ast,reference){
 const known=new Map(reference.map(r=>[r.id,r.dex])),tables=new Map();
 walk(ast,n=>{
  if(n.type!=='ObjectExpression'||n.properties.length<20||n.properties.length>300)return;
  const rows=[],unresolved=[],seen=new Set();let duplicates=false,knownMatches=0,ownerConflicts=0,shaped=0;
  for(const p of n.properties){
   if(p.type!=='Property'||p.kind!=='init'||p.method||p.value?.type!=='ObjectExpression'){unresolved.push({keyNode:p.key?.type||p.type,reason:'row-shape'});continue;}
   const props=p.value.properties,keys=props.filter(q=>q.type==='Property'&&!q.computed&&q.kind==='init'&&!q.method).map(q=>idOf(q.key));
   if(keys.includes('dex')&&keys.includes('name'))shaped++;
   if(!keys.includes('dex')||!keys.includes('name')||keys.length!==props.length||new Set(keys).size!==keys.length){unresolved.push({keyNode:p.key?.type,reason:'owner-shape'});continue;}
   const o=literal(p.value),id=p.computed?null:idOf(p.key);
   if(!slug.test(id||'')||!Number.isSafeInteger(o.dex)||o.dex<1||o.dex>1025){unresolved.push({keyNode:p.key?.type,reason:'opaque-id-or-owner'});continue;}
   if(seen.has(id))duplicates=true;seen.add(id);
   if(known.has(id)){if(known.get(id)===o.dex)knownMatches++;else ownerConflicts++;}
   rows.push({id,dex:o.dex,name:typeof o.name==='string'&&o.name.length<=100?o.name:null,shinyFlag:o.sh===1||o.sh===true?true:o.sh===0||o.sh===false?false:null,rarity:Number.isInteger(o.r)?o.r:null,knownReference:known.get(id)===o.dex,unresolvedFields:keys.filter(k=>o[k]===undefined),fields:keys.sort()});
  }
  if(shaped<n.properties.length*.65||knownMatches<Math.min(5,known.size)||duplicates||ownerConflicts)return;
  rows.sort((a,b)=>a.id.localeCompare(b.id));
  const q={entries:n.properties.length,shaped,knownMatches,unresolvedCount:unresolved.length,rows,unresolved};
  tables.set(hash(JSON.stringify(q)),q);
 });
 const candidates=[...tables.values()].sort((a,b)=>b.knownMatches-a.knownMatches||b.entries-a.entries);
 return {candidates:candidates.map(({rows,unresolved,...q})=>q),unique:candidates.length===1,rows:candidates.length===1?candidates[0].rows:[],unresolved:candidates.length===1?candidates[0].unresolved:[],publishAllowed:false};
}

function compare(rows,known){
 const ids=new Set(rows.map(r=>r.id)),old=new Set(known);
 const additions=rows.filter(r=>!old.has(r.id));
 const missingBaseline=known.filter(id=>!ids.has(id));
 const knownKinds=new Set(rows.filter(r=>old.has(r.id)).map(r=>r.kind));
 return {count:rows.length,retained:known.length-missingBaseline.length,missingBaseline,additions,byKind:Object.fromEntries([...new Set(additions.map(r=>r.kind))].sort().map(k=>[k,additions.filter(r=>r.kind===k).length])),unseenUpstreamKinds:[...new Set(additions.map(r=>r.kind).filter(k=>!knownKinds.has(k)))].sort()};
}
// Diagnostic evidence, never a replacement for the strict import catalog.
// Inspect explicit public literals and structure only; no decoding or
// execution of scripts, generated functions, or arbitrary expressions.
function diagnose(ast,known){
 const wanted=new Set(known),seen=new Set(),shapes=[],split=new Map(),conflicts=new Set(),grouped=new Map(),declared442=[];
 const shape=(node,rows)=>{
  if(rows.length<20)return;
  const ids=rows.map(r=>r.id).filter(x=>typeof x==='string'&&slug.test(x));
  const overlap=[...new Set(ids.filter(x=>wanted.has(x)))].length;
  if(overlap<Math.min(12,wanted.size))return;
  const fields={};for(const r of rows)for(const k of r.keys||[])fields[k]=(fields[k]||0)+1;
  const record={node:node.type,entries:rows.length,ids:ids.length,overlap,fields:Object.entries(fields).sort((a,b)=>b[1]-a[1]).slice(0,24),sampleIds:ids.slice(0,8)};
  shapes.push(record);shapes.sort((a,b)=>b.overlap-a.overlap||b.entries-a.entries);if(shapes.length>12)shapes.pop();
  if(rows.length===442&&overlap>=150&&declared442.length<4)declared442.push({node:node.type,count:rows.length,knownOverlap:overlap,ids:[...new Set(ids)].sort(),unresolved:rows.length-ids.length});
 };
 function summary(n,hint=null){
  if(n?.type==='Literal'&&typeof n.value==='string')return {id:n.value,keys:[]};
  if(n?.type==='ArrayExpression'){const id=n.elements.find(x=>x?.type==='Literal'&&typeof x.value==='string'&&wanted.has(x.value));return {id:id?.value??hint,keys:['tuple:'+n.elements.length]};}
  if(n?.type!=='ObjectExpression')return {id:hint,keys:[]};
  const keys=n.properties.filter(p=>p.type==='Property'&&!p.computed).map(p=>idOf(p.key)).filter(Boolean);
  const p=n.properties.find(p=>p.type==='Property'&&!p.computed&&idOf(p.key)==='id');
  const fallback=n.properties.find(p=>p.type==='Property'&&p.value?.type==='Literal'&&typeof p.value.value==='string'&&wanted.has(p.value.value));
  const id=p?.value?.type==='Literal'?p.value.value:hint??fallback?.value?.value;
  return {id,keys};
 }
 walk(ast,n=>{
  if(n.type==='Literal'&&typeof n.value==='string'&&wanted.has(n.value))seen.add(n.value);
  if(n.type==='ArrayExpression'&&n.elements.length>=20&&n.elements.length<=5000)shape(n,n.elements.map(v=>summary(v)));
  if(n.type==='ObjectExpression'){
   if(n.properties.length>=20&&n.properties.length<=5000)shape(n,n.properties.filter(p=>p.type==='Property'&&!p.computed).map(p=>summary(p.value,idOf(p.key))));
   if(n.properties.length<3||n.properties.length>80)return;
   const q=summary(n);if(!q.id||!slug.test(q.id)||!q.keys.includes('id'))return;
   if(wanted.has(q.id)){
    const k=q.keys.sort().join('|');const g=grouped.get(k)||{keys:q.keys,ids:new Set()};g.ids.add(q.id);grouped.set(k,g);
   }
   // Standalone complete declared rows may live in several arrays. Treat
   // these as leads, never merge conflicts or infer learnability.
   if(!q.keys.includes('type')||!q.keys.includes('kind')||!q.keys.includes('cd'))return;
   const r=moveRow(literal(n));if(!r)return;
   if(split.has(r.id)&&JSON.stringify(split.get(r.id))!==JSON.stringify(r))conflicts.add(r.id);
   else split.set(r.id,r);
  }
 });
 const rows=[...split.values()].filter(r=>!conflicts.has(r.id)).sort((a,b)=>a.id.localeCompare(b.id));
 return {knownLiteralCount:seen.size,missingLiteralIds:known.filter(id=>!seen.has(id)),shapes,declared442,knownRowShapes:[...grouped.values()].map(g=>({keys:g.keys,count:g.ids.size,examples:[...g.ids].slice(0,5)})).sort((a,b)=>b.count-a.count).slice(0,12),split:{count:rows.length,retained:rows.filter(r=>wanted.has(r.id)).length,conflictIds:[...conflicts].sort(),rows}};
}
// Missing profiles may now be generated by factory calls or contain dynamic
// fields. Record bounded AST shape evidence, never execute or infer a move.
function traceMissing(ast,ids){
 const wanted=new Set(ids),hits=new Map(ids.map(id=>[id,[]])),arrays=[];
 const shortIdentifier=n=>n?.type==='Identifier'&&/^[a-zA-Z_$][a-zA-Z0-9_$]{0,40}$/.test(n.name)?n.name:null;
 const describe=(n,depth=0)=>{
  if(!n)return {node:'null'};
  const out={node:n.type};
  if(n.type==='Literal'){if(typeof n.value==='number'&&Number.isFinite(n.value))out.number=n.value;else if(typeof n.value==='string')out.stringLength=n.value.length;else if(typeof n.value==='boolean')out.boolean=n.value;}
  else if(n.type==='Identifier')out.identifier=shortIdentifier(n);
  else if(n.type==='UnaryExpression'||n.type==='BinaryExpression')out.operator=n.operator;
  else if(n.type==='CallExpression'){out.callee=shortIdentifier(n.callee)||n.callee?.type;out.arity=n.arguments.length;if(depth<1)out.args=n.arguments.slice(0,12).map(x=>describe(x,depth+1));}
  else if(n.type==='ArrayExpression'){out.length=n.elements.length;if(depth<1&&n.elements.length<=12)out.items=n.elements.map(x=>describe(x,depth+1));}
  else if(n.type==='ObjectExpression'){out.fields=n.properties.filter(p=>p.type==='Property'&&!p.computed).map(p=>({key:idOf(p.key),value:depth<1?describe(p.value,depth+1):{node:p.value?.type}})).slice(0,50);}
  return out;
 };
 const remember=(id,kind,n)=>{if(!wanted.has(id))return;const a=hits.get(id);if(a.length>=12)return;const q={kind,...describe(n)};if(!a.some(x=>JSON.stringify(x)===JSON.stringify(q)))a.push(q);};
 walk(ast,n=>{
  if(n.type==='ObjectExpression'){
   const prop=n.properties.find(p=>p.type==='Property'&&!p.computed&&idOf(p.key)==='id');
   if(prop?.value?.type==='Literal')remember(prop.value.value,'object-id',n);
   for(const p of n.properties)if(p.type==='Property'&&!p.computed&&wanted.has(idOf(p.key)))remember(idOf(p.key),'keyed-value',p.value);
  }
  if(n.type==='CallExpression')for(const p of n.arguments)if(p?.type==='Literal'&&wanted.has(p.value))remember(p.value,'direct-call-argument',n);
  if(n.type==='ArrayExpression'){
   if(n.elements.length<=35)for(const p of n.elements)if(p?.type==='Literal'&&wanted.has(p.value))remember(p.value,'tuple-member',n);
   if(n.elements.length===442&&arrays.length<6){const counts={};for(const e of n.elements)counts[e?.type||'null']=(counts[e?.type||'null']||0)+1;arrays.push({length:n.elements.length,nodeTypes:counts,exampleDynamic:n.elements.filter(e=>e?.type==='CallExpression'||e?.type==='SpreadElement').slice(0,4).map(e=>describe(e))});}
  }
 });
 return {profiles:[...hits].map(([id,nodes])=>({id,nodes})),arrays};
}
function sameNumericStats(a,b){
 if(!a||!b)return false;
 const keys=Object.keys(a).sort(),other=Object.keys(b).sort();
 return JSON.stringify(keys)===JSON.stringify(other)&&keys.every(k=>a[k]===b[k]);
}

// Cross-source evidence for an opaque type/kind but a literal move ID.
 // Never resolve encoded strings, infer an ID from array order, or approve
 // release based on this secondary corroboration. Keep strict audit distinct.
function corroboratePartial(ast,profiles,literalRows,pageRows){
 const target=new Map(profiles.map(p=>[p.id,p])),byId=new Map(pageRows.map(p=>[p.id,p])),kindMap=new Map(),candidates=new Map();
 const label=s=>typeof s==='string'?s.trim().toLowerCase():'';
 for(const row of literalRows){
  const page=byId.get(row.id);
  if(!page||label(page.cells?.[1])!==row.type||!label(page.cells?.[2]))continue;
  const k=label(page.cells[2]);if(!kindMap.has(k))kindMap.set(k,new Set());kindMap.get(k).add(row.kind);
 }
 walk(ast,n=>{
  if(n.type!=='ObjectExpression')return;
  const keys=n.properties.filter(p=>p.type==='Property'&&!p.computed).map(p=>idOf(p.key));
  if(!['id','type','kind','cd'].every(k=>keys.includes(k)))return;
  const ident=n.properties.find(p=>p.type==='Property'&&!p.computed&&idOf(p.key)==='id')?.value;
  if(ident?.type!=='Literal'||!target.has(ident.value))return;
  const id=ident.value,records=candidates.get(id)||[];candidates.set(id,records);
  // Spread, duplicate or computed properties can conceal a conflicting owner
  // or stat. A candidate with any of them is not corroboratable.
  const plain=keys.length===n.properties.length&&new Set(keys).size===keys.length&&n.properties.every(p=>p.kind==='init'&&!p.method);
  const o=literal(n),unknown=Object.entries(o).filter(([,v])=>v===undefined).map(([k])=>k).sort();
  const stats=Object.fromEntries(Object.entries(o).filter(([k,v])=>/^[a-z][a-zA-Z0-9]{0,40}$/.test(k)&&typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=10000000));
  const owns=Object.hasOwn(o,'only'),owners=owns&&Array.isArray(o.only)&&o.only.every(x=>Number.isSafeInteger(x)&&x>0&&x<10000000)?o.only:null;
  const p=target.get(id),page=byId.get(id),k=kindMap.get(label(page?.cells?.[2]));
  const typeMatches=label(page?.cells?.[1])===p.type&&(o.type===undefined||o.type===p.type);
  const kindMatches=k?.size===1&&k.has(p.kind)&&(o.kind===undefined||o.kind===p.kind);
  const categoryMatches=label(page?.cells?.[3]).endsWith(p.cat);
  const ownersMatch=(!owns||owners!==null)&&JSON.stringify(owners)===JSON.stringify(p.only);
  const statsMatch=sameNumericStats(stats,p.stats),safeUnknown=unknown.every(k=>['type','kind','name','desc'].includes(k));
  const additionalBehaviorFields=Object.keys(o).filter(k=>!['id','name','type','kind','cat','desc','only'].includes(k)&&!Object.hasOwn(stats,k)).sort();
  records.push({plain,unknown,statsMatch,ownersMatch,typeMatches,kindMatches:!!kindMatches,categoryMatches,additionalBehaviorFields,eligible:plain&&safeUnknown&&statsMatch&&ownersMatch&&typeMatches&&kindMatches&&categoryMatches});
 });
 return profiles.map(p=>{const rows=candidates.get(p.id)||[];return {id:p.id,uniqueLiteralId:rows.length===1,crossSourceMatch:rows.length===1&&rows[0].eligible===true,rows};});
}

function pageEvidence(html,url){
 const base=new URL(url),links=new Map(),skins=new Map();
 for(const m of html.matchAll(/<a\b[^>]*\bhref\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a>/gi)){
  try{
   const u=new URL((m[1]||m[2]||m[3]).replace(/&amp;/g,'&'),base);
   if(u.origin!==ORIGIN||u.username||u.password||u.search||!/^[a-zA-Z0-9_/-]{1,180}$/.test(u.pathname))continue;
   const label=m[4].replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim().slice(0,100);
   if(/(?:move|skill|attack|movimiento|ataque|habilidad|costume|skin|christmas|navidad|pokedex|news|noticia|wiki)/i.test(u.pathname+' '+label)){
    u.hash='';links.set(u.href,{url:u.href,label});
   }
  }catch(_){}
 }
 for(const m of html.matchAll(/(?:\/|["'])assets\/pokemon\/([1-9]\d{0,3})\/k-([a-z0-9][a-z0-9-]{0,80})\/(?:(s)\/)?(Idle|Walk|Attack|Charge|Shoot|Hurt|Faint)\.png/gi)){
  const dex=Number(m[1]);if(dex>1025)continue;
  const id=m[2].toLowerCase(),k=dex+'/'+id,r=skins.get(k)||{dex,id,normal:[],shiny:[]};const a=m[3]?r.shiny:r.normal;if(!a.includes(m[4]))a.push(m[4]);skins.set(k,r);
 }
 return {url,title:(html.match(/<title[^>]*>([^<]{0,200})<\/title>/i)||[])[1]||null,links:[...links.values()].slice(0,60),skinReferences:[...skins.values()],announced442:/\b442\b/.test(html),announced68:/\b68\b/.test(html)};
}
// The English public Moves page is explicitly linked from official News and
// Pokédex. Use its visible markup to corroborate identities. A title alone,
// display-name slug, or a 442-element JS table is not a verified registry.
function movePageFacts(html,known){
 const $=require('cheerio').load(html),wanted=new Set(known),candidates=new Map(),patterns=[];
 $('script,style,template,noscript').remove();
 const clean=v=>String(v??'').trim().replace(/\s+/g,' ');
 const attrs=e=>Object.entries(e.attribs||{}).filter(([k,v])=>/^data-[a-z0-9-]+$/.test(k)&&clean(v).length<=100);
 const row=e=>{
  const el=$(e);if(e.tagName==='tr'&&!el.children('td').length)return null;
  const data=Object.fromEntries(attrs(e)),direct=['data-move-id','data-id','data-move','data-slug'].map(k=>data[k]).find(x=>typeof x==='string'&&slug.test(x));
  const key=direct||((e.attribs?.id||'').replace(/^move-/,''));
  const explicit=typeof key==='string'&&slug.test(key)?key:null;
  const heading=clean(el.find('h2,h3,h4,h5,[data-name],.move-name,.name,th,strong,b').first().text());
  const title=clean(data['data-name']||data['data-move-name']||heading||el.find('td').first().text());
  const nameSlug=title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const id=explicit||(slug.test(nameSlug)?nameSlug:null);
  if(!id)return null;
  const cells=el.children('td,th').map((i,x)=>clean($(x).text()).slice(0,140)).get();
  // Short numeric labels only. Never copy full prose descriptions.
  const details=Object.fromEntries(Object.entries(data).filter(([k,v])=>/^(data-(type|kind|category|cd|damage|dmg|cooldown|power|level|owner|dex|tm|id|move|move-id|slug|name|move-name))$/.test(k)));
  const facts=clean(el.text()).match(/(?:\b(?:cooldown|damage|radius|duration|range|power|dps)\s*[:=]?\s*\d+(?:[.,]\d+)?\s*(?:s\b|sec\b|%|px\b)?)/gi)||[];
  return {id,explicitId:!!explicit,title:title.slice(0,100),attributes:details,cells:cells.slice(0,10),numericLabels:[...new Set(facts)].slice(0,12)};
 };
 const add=(selector,els)=>{
  if(els.length<20||els.length>2000)return;
  const rows=els.map(row).filter(Boolean);
  const ids=[...new Set(rows.map(x=>x.id))],overlap=ids.filter(x=>wanted.has(x)).length;
  if(overlap<12)return;
  const p={selector,count:els.length,identified:rows.length,unique:ids.length,overlap,explicit:rows.filter(x=>x.explicitId).length,examples:rows.slice(0,3)};
  patterns.push(p);
  if(rows.length>=150&&rows.length===ids.length&&overlap>=140){
   const h=hash(JSON.stringify(ids.sort()));if(!candidates.has(h))candidates.set(h,{...p,rows});
  }
 };
 for(const sel of ['[data-move-id]','[data-move]','[data-id]','[data-slug]','table tbody tr','table tr','article','li','[id^="move-"]','.move-card','.move-row','.move-item','.move'])add(sel,$(sel).toArray());
 // Also inspect repeated classes actually present on the public page, not
 // guessed routes or hidden endpoints.
 const cls=new Map();
 $('article,div,li,section,tr').each((i,e)=>{
  for(const k of (e.attribs?.class||'').split(/\s+/)){
   if(!/^[a-zA-Z][a-zA-Z0-9_-]{0,60}$/.test(k))continue;
   if(!cls.has(k))cls.set(k,[]);const a=cls.get(k);if(a.length<=2000)a.push(e);
  }
 });
 const repeated=[...cls].filter(([k,a])=>a.length>=150&&a.length<=1000).sort((a,b)=>Math.abs(a[1].length-442)-Math.abs(b[1].length-442)).slice(0,30);
 for(const [k,a] of repeated)add('.'+k,a);
 const all=[...candidates.values()].sort((a,b)=>Math.abs(a.unique-442)-Math.abs(b.unique-442)||b.overlap-a.overlap||b.explicit-a.explicit);
 return {patterns:patterns.sort((a,b)=>b.overlap-a.overlap).slice(0,12),candidates:all.map(({rows,...p})=>p),rows:all.length===1?all[0].rows:[],ambiguous:all.length>1,title:clean($('title').text()).slice(0,160),tableHeaders:$('th').map((i,e)=>clean($(e).text())).get().slice(0,16),repeatedClasses:repeated.map(([k,a])=>({k,count:a.length}))};
}
async function publicPages(rootHtml){
 const start=[ORIGIN+'/',ORIGIN+'/en/news/',ORIGIN+'/en/pokedex/'],pages=[pageEvidence(rootHtml,start[0])],visited=new Set([start[0]]);
 async function inspect(url){
  if(visited.has(url))return;
  visited.add(url);
  try{const q=await read(url,4*1024*1024),html=q.bytes.toString('utf8');const p={...pageEvidence(html,url),sha256:q.sha256};if(new URL(url).pathname==='/en/moves/')p.moveFacts=movePageFacts(html,baseline.ids);pages.push(p);}
  catch(e){pages.push({url,error:String(e.message||e).slice(0,160)});}
 }
 await Promise.all(start.slice(1).map(inspect));
 // Follow at most four explicitly linked, same-origin catalog pages. Do
 // not enumerate species, guess internal API endpoints or follow accounts.
 const refs=pages.flatMap(p=>p.links||[]).filter(x=>/(move|skill|movimiento|ataque|costume|skin|christmas|navidad)/i.test(new URL(x.url).pathname)&&!/login|account|api|auth|admin|logout/i.test(new URL(x.url).pathname));
 const next=[...new Set(refs.map(x=>x.url))].filter(u=>!visited.has(u)).slice(0,4);
 await Promise.all(next.map(inspect));
 return pages;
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
  report.diagnostics=diagnose(ast,baseline.ids);
  report.costumeRegistry=costumeRegistry(ast,require('../data/qa/december-costume-candidates.json').skins);
  console.log('DECEMBER_COSTUME_REGISTRY='+JSON.stringify({candidates:report.costumeRegistry.candidates,unique:report.costumeRegistry.unique,identified:report.costumeRegistry.rows.length,unresolved:report.costumeRegistry.unresolved.length,publishAllowed:false}));
  for(let i=0;i<report.costumeRegistry.rows.length;i+=20)console.log('DECEMBER_COSTUME_IDENTITIES_'+(i/20+1)+'='+JSON.stringify(report.costumeRegistry.rows.slice(i,i+20)));
  report.publicPages=await publicPages(page.bytes.toString('utf8'));
  console.log('DECEMBER_CATALOG_STRUCTURE='+JSON.stringify({knownLiterals:report.diagnostics.knownLiteralCount,shapes:report.diagnostics.shapes,knownRowShapes:report.diagnostics.knownRowShapes,split:{count:report.diagnostics.split.count,retained:report.diagnostics.split.retained,conflicts:report.diagnostics.split.conflictIds}}));
  console.log('DECEMBER_PUBLIC_PAGES='+JSON.stringify(report.publicPages.map(p=>({url:p.url,title:p.title,links:p.links?.slice(0,15),skinCount:p.skinReferences?.length,error:p.error,announced442:p.announced442,announced68:p.announced68}))));
  const movePage=report.publicPages.find(p=>p.moveFacts)?.moveFacts,old=new Set(baseline.ids);
  const leads=report.diagnostics.split.rows.filter(r=>!old.has(r.id));
  const declared=report.diagnostics.declared442;
  console.log('DECEMBER_DECLARED_442='+JSON.stringify(declared.map(({ids,...q})=>({...q,uniqueIds:ids.length,newLiteralIds:ids.filter(x=>!old.has(x)).length}))));
  console.log('DECEMBER_MOVE_PAGE_SHAPE='+JSON.stringify(movePage?{title:movePage.title,patterns:movePage.patterns,candidates:movePage.candidates,repeatedClasses:movePage.repeatedClasses,headers:movePage.tableHeaders,ambiguous:movePage.ambiguous}:{unavailable:true}));
  // Compact, reviewable factual candidate manifest. Preserve unknown ownership
  // and do not turn any inferred IDs into runtime move definitions.
  const pageIds=new Set(movePage?.rows.map(r=>r.id)||[]);
  const declaredIds=new Set(declared.length===1?declared[0].ids:[]);
  const corroborated=leads.filter(r=>pageIds.has(r.id)||declaredIds.has(r.id));
  report.review={literalNew:leads.length,corroborated:corroborated.length,pageCount:movePage?.rows.length||0,ids:movePage?.rows.map(r=>r.id)||[],candidateRows:leads,corroboratedIds:corroborated.map(r=>r.id),publishAllowed:false};
  if(movePage?.rows.length===442){
   const installer=require('./install-december-moves-qa.cjs');
   const wave=process.env.GITHUB_REF==='refs/heads/feature/v4-endgame-20261215'||process.env.PKMSVV_V4_PREVIEW==='1'
    ?{profiles:installer.v4BaseProfiles()}:installer.profiles;
   const byId=new Map(movePage.rows.map(r=>[r.id,r]));
   report.wave1=wave.profiles.map(p=>{const r=leads.find(q=>q.id===p.id),v=byId.get(p.id);const cat=v?.cells?.[3]?.toLowerCase()||'';return {id:p.id,listed:!!v,name:v?.cells?.[0],type:v?.cells?.[1],kind:v?.cells?.[2],category:cat,sourceRow:!!r,sourceKind:r?.kind??null,stagedKind:p.kind,profileMatches:!!r&&!r.ownerUnresolved&&r.type===p.type&&r.kind===p.kind&&sameNumericStats(r.numericStats,p.stats)&&JSON.stringify(r.ownerIds)===JSON.stringify(p.only),categoryMatches:cat.endsWith(p.cat)};});
   console.log('DECEMBER_WAVE1_SOURCE_COMPARE='+JSON.stringify(report.wave1.slice(0,15)));
   console.log('DECEMBER_WAVE2_SOURCE_COMPARE='+JSON.stringify(report.wave1.slice(15,60)));
   console.log('DECEMBER_WAVE3_SOURCE_COMPARE='+JSON.stringify(report.wave1.slice(60,80)));
   console.log('DECEMBER_WAVE4_SOURCE_COMPARE='+JSON.stringify(report.wave1.slice(80)));
   const mismatches=report.wave1.filter(p=>!p.listed||!p.profileMatches||!p.categoryMatches);
   console.log('DECEMBER_SOURCE_PROFILE_SUMMARY='+JSON.stringify({total:report.wave1.length,verified:report.wave1.length-mismatches.length,mismatches}));
   if(mismatches.length){
    report.missingProfileTrace=traceMissing(ast,mismatches.filter(p=>!p.sourceRow).map(p=>p.id));
    for(const q of report.missingProfileTrace.profiles)console.log('DECEMBER_MISSING_PROFILE_TRACE='+JSON.stringify(q));
    console.log('DECEMBER_DYNAMIC_ARRAY_SHAPES='+JSON.stringify(report.missingProfileTrace.arrays));
    const missingIds=new Set(mismatches.filter(p=>!p.sourceRow).map(p=>p.id));
    report.crossSource=corroboratePartial(ast,wave.profiles.filter(p=>missingIds.has(p.id)),report.diagnostics.split.rows,movePage.rows);
    console.log('DECEMBER_CROSS_SOURCE_DETAIL='+JSON.stringify(report.crossSource));
    console.log('DECEMBER_CROSS_SOURCE_SUMMARY='+JSON.stringify({strict:report.wave1.length-mismatches.length,crossSource:report.crossSource.filter(p=>p.crossSourceMatch).length,stillMissing:mismatches.length-report.crossSource.filter(p=>p.crossSourceMatch).length,publishAllowed:false}));
    process.exitCode=1;
   }
  }else{report.profileAuditBlocker='Public Moves page did not expose a unique 442-row catalogue';process.exitCode=1;}
  if(report.wave1?.length===105){
   const archive=require('./v4-skill-provenance.cjs');
   archive.verify(require('../data/v4/skill-provenance.json'));
   report.pinnedEvidence=archive.review(report);
   console.log('DECEMBER_PINNED_EVIDENCE='+JSON.stringify(report.pinnedEvidence));
   if(report.pinnedEvidence.pageConflicts.length)process.exitCode=1;
  }
  console.log('DECEMBER_REVIEW_COUNTS='+JSON.stringify({literalNew:leads.length,corroborated:corroborated.length,pageCount:report.review.pageCount,byKind:Object.fromEntries([...new Set(leads.map(r=>r.kind))].sort().map(k=>[k,leads.filter(r=>r.kind===k).length]))}));
  // Emit facts, not prose, in bounded chunks for the next review.
  for(let i=0;i<leads.length;i+=24)console.log('DECEMBER_MOVE_CANDIDATES_'+(i/24+1)+'='+JSON.stringify(leads.slice(i,i+24).map(r=>({id:r.id,type:r.type,kind:r.kind,cat:r.category,only:r.ownerIds,ownerUnresolved:r.ownerUnresolved,stats:r.numericStats,unresolved:r.unresolvedFields,fields:r.fieldKeys,publicPage:pageIds.has(r.id),declared442:declaredIds.has(r.id)}))));
  for(let i=0;i<(movePage?.rows.length||0);i+=80)console.log('DECEMBER_PAGE_IDS_'+(i/80+1)+'='+JSON.stringify(movePage.rows.slice(i,i+80).map(r=>[r.id,r.explicitId,r.title])));
  report.skinReferences=found.skins;report.skinReferenceCount=found.skins.length;
  if(found.candidates.length===1){report.comparison=compare(found.candidates[0].rows,baseline.ids);report.catalogComplete=report.comparison.count===442&&report.comparison.retained===176;report.ownerUnresolved=report.comparison.additions.filter(r=>r.ownerUnresolved||r.unresolvedFields.length>0).map(r=>r.id);}
  else report.blocker=found.candidates.length?'Multiple possible catalogs; manual review required':'No sufficiently complete literal catalog; source format needs review';
  const end=await read(ORIGIN+'/version.json',1024*1024);assert.equal(end.sha256,v.sha256,'Upstream version changed during capture');
  report.stableVersion=true;
  if(process.env.GITHUB_REF==='refs/heads/feature/v4-endgame-20261215'||process.env.PKMSVV_V4_PREVIEW==='1'){
   try{
    report.v4Lock=require('./v4-skill-lock.cjs').check(ast,report,walk,literal);
    console.log('V4_LOCK='+JSON.stringify(report.v4Lock));
   }catch(e){report.lockError=e.message;console.error('V4_LOCK_ERROR',e.message);process.exitCode=1;}
  }
 }catch(e){report.error=String(e.message||e).slice(0,500);report.stableVersion=false;process.exitCode=1;}
 fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
 console.log('DECEMBER_CATALOG_AUDIT='+JSON.stringify({version:report.version,bundle:report.bundle,candidates:report.candidates,complete:report.catalogComplete===true,counts:report.comparison&&{moves:report.comparison.count,retained:report.comparison.retained,new:report.comparison.additions.length,byKind:report.comparison.byKind},skins:report.skinReferenceCount,blocker:report.blocker,error:report.error,stableVersion:report.stableVersion,publishAllowed:false}));
}
module.exports={catalog,compare,moveRow,literal,diagnose,pageEvidence,movePageFacts,traceMissing,sameNumericStats,corroboratePartial,costumeRegistry};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
