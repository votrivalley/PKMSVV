'use strict';
// The actual upstream costume renderer expands base frame geometry:
// w + 2*horizontal padding, h + top padding, ax + horizontal, ay + top.
// Derive padding only from exact-owner base metadata and published Idle frame.
// Every downloaded action must independently confirm the geometry.
const {geometry,ACTIONS}=require('./inspect-web-gmax-ast.cjs');
const manifest=require('../data/qa/winter-costumes-2026.json');
const key=n=>n?.type==='Identifier'?n.name:n?.type==='Literal'?String(n.value):null;
function literal(n,d=0){
 if(!n||d>18)return undefined;
 if(n.type==='Literal')return ['number','string','boolean'].includes(typeof n.value)?n.value:undefined;
 if(n.type==='UnaryExpression'&&['!','-','+'].includes(n.operator)){const v=literal(n.argument,d+1);return v===undefined?undefined:n.operator==='!'?!v:n.operator==='-'?-v:+v;}
 if(n.type==='BinaryExpression'&&['+','-','*'].includes(n.operator)){const a=literal(n.left,d+1),b=literal(n.right,d+1);if(!Number.isFinite(a)||!Number.isFinite(b))return undefined;return n.operator==='+'?a+b:n.operator==='-'?a-b:a*b;}
 if(n.type==='ArrayExpression')return n.elements.map(x=>literal(x,d+1));
 if(n.type==='ObjectExpression'){const o=Object.create(null);for(const p of n.properties){if(p.type!=='Property'||p.method||p.kind!=='init')continue;const k=p.computed?literal(p.key,d+1):key(p.key);if(typeof k==='string'||typeof k==='number')o[k]=literal(p.value,d+1);}return o;}
 if(n.type==='CallExpression'&&n.callee?.type==='MemberExpression'&&key(n.callee.object)==='JSON'&&key(n.callee.property)==='parse'){const s=literal(n.arguments[0],d+1);if(typeof s==='string'&&s.length<25*1024*1024){try{return JSON.parse(s);}catch(_){}}}
}
function normalize(raw){
 if(!raw||!geometry(raw.a?.Idle))return null;
 const a={},sa={};
 for(const k of ACTIONS){
  const r=raw.a[k],t=raw.sa?.[k],g=geometry(r),sg=geometry(t);
  if(g)a[k]={...g,...(typeof r.f==='string'?{f:r.f}:{})};
  if(sg)sa[k]={...sg,...(typeof t.f==='string'?{f:t.f}:{})};
 }
 return {a,sa,sh:!!raw.sh,sm:Array.isArray(raw.sm)?raw.sm.filter(k=>ACTIONS.includes(k)):[],s:Number.isFinite(raw.s)?raw.s:1,hv:!!raw.hv};
}
function baseTable(ast,skins=manifest.skins){
 const ids=[...new Set(skins.map(s=>String(s.dex)))],out=[];
 const todo=[[ast,null]];
 function consider(raw,name,count){
  if(!raw||ids.some(id=>!raw[id]))return;
  const rows=Object.fromEntries(ids.map(id=>[id,normalize(raw[id])]));
  if(Object.values(rows).some(x=>!x))return;
  out.push({name,count,rows});
 }
 while(todo.length){
  const [n,p]=todo.pop();if(!n?.type)continue;
  const name=p?.type==='VariableDeclarator'?key(p.id):p?.type==='AssignmentExpression'?key(p.left?.property)||key(p.left):p?.type==='Property'?key(p.key):null;
  if(n.type==='ObjectExpression'&&n.properties.length>=1000){
   const props=n.properties.filter(x=>x.type==='Property'),map=new Map(props.map(x=>[String(x.computed?literal(x.key):key(x.key)),x.value]));
   if(ids.every(id=>map.has(id)))consider(Object.fromEntries(ids.map(id=>[id,literal(map.get(id))])),name,props.length);
  }else if(n.type==='CallExpression'&&n.callee?.type==='MemberExpression'&&key(n.callee.object)==='JSON'&&key(n.callee.property)==='parse'){
   const raw=literal(n);if(raw&&typeof raw==='object'&&Object.keys(raw).length>=1000)consider(raw,name,Object.keys(raw).length);
  }
  for(const v of Object.values(n)){if(Array.isArray(v)){for(const x of v)if(x?.type)todo.push([x,n]);}else if(v?.type)todo.push([v,n]);}
 }
 const unique=new Map();
 for(const t of out){const sig=JSON.stringify(t.rows);if(!unique.has(sig))unique.set(sig,t);}
 return {tables:out.map(t=>({name:t.name,count:t.count})),unique:unique.size,base:unique.size===1?[...unique.values()][0].rows:null};
}
function pad(g,x,y){return {...g,w:g.w+2*x,h:g.h+y,ax:g.ax+x,ay:g.ay+y};}
function derive(s,base){
 const idle=base?.a?.Idle;
 if(!idle||idle.r!==8||s.idle.n!==idle.n||s.idle.r!==idle.r)return null;
 const x=(s.idle.w-idle.w)/2,y=s.idle.h-idle.h;
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>64||y<0||y>128)return null;
 const a={},sa={};
 for(const k of ACTIONS){
  const g=base.a[k],sg=base.sa[k]||g;
  if(g?.r===8&&(!g.f||g.f===k))a[k]=pad(g,x,y);
  if(base.sh&&!base.sm.includes(k)&&sg?.r===8&&(!sg.f||sg.f===k))sa[k]=pad(sg,x,y);
 }
 return {padding:{x,y},metadata:{a,sa,sh:base.sh,sm:base.sm,s:base.s,hv:base.hv},completeNormal:Object.keys(a).length===7,completeShiny:Object.keys(sa).length===7};
}
function padConstants(ast){
 const rows=[],stack=[ast];
 while(stack.length){
  const n=stack.pop();if(!n?.type)continue;
  if(n.type==='ObjectExpression'&&n.properties.some(p=>p.type==='Property'&&key(p.key)==='PAD_T')){
   const entries=n.properties.filter(p=>p.type==='Property').map(p=>({key:key(p.key),computed:p.computed,value:literal(p.value),ref:p.value?.type==='Identifier'?p.value.name:undefined})).filter(p=>p.key==='PAD_T'||p.key?.startsWith('PAD_')||Number.isInteger(p.value)||p.ref);
   rows.push(entries.slice(0,30));
  }
  for(const v of Object.values(n)){if(Array.isArray(v)){for(const x of v)if(x?.type)stack.push(x);}else if(v?.type)stack.push(v);}
 }
 return rows.slice(0,8);
}
module.exports={baseTable,padConstants,derive,pad};
