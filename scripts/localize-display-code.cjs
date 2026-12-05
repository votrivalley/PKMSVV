'use strict';
// Display-only codemod for old inline VI/EN conditionals in generated UI.
// Does not touch locale IDs, data tables, paths, URLs, numeric or boolean logic.
const acorn=require('acorn');
const vietnamese=/[ăâđêôơư\u1ea0-\u1ef9]/iu;
function strings(n){if(!n)return '';if(n.type==='Literal')return typeof n.value==='string'?n.value:'';if(n.type==='TemplateLiteral')return n.quasis.map(q=>q.value.cooked).join('');if(n.type==='BinaryExpression'&&n.operator==='+')return strings(n.left)+strings(n.right);return '';}
function localizeDisplayCode(source){
 const tree=acorn.parse(source,{ecmaVersion:'latest'}),edits=[],protectedRanges=[],aliases=new Map();
 function collect(n){if(!n?.type)return;
 if(n.type==='LogicalExpression'&&n.operator==='??'&&source.slice(n.left.start,n.left.end).includes('PKMSVVLocale'))protectedRanges.push([n.start,n.end]);
 if(n.type==='VariableDeclarator'&&n.id.type==='Identifier'&&n.init?.type==='BinaryExpression'){
  const raw=source.slice(n.init.start,n.init.end);if(/I18n.*lang.*={2,3}\s*['"]en['"]/.test(raw))aliases.set(n.id.name,true);if(/I18n.*lang.*={2,3}\s*['"]vi['"]/.test(raw))aliases.set(n.id.name,false);
 }
if(n.type==='VariableDeclarator'&&['L','tr','t','T'].includes(n.id.name)&&n.init&&source.slice(n.init.start,n.init.end).includes('PKMSVVLocale'))protectedRanges.push([n.init.start,n.init.end]);for(const v of Object.values(n)){if(Array.isArray(v))v.forEach(collect);else if(v?.type)collect(v);}}
 collect(tree);
 function visit(n){if(!n?.type)return;
  if(n.type==='ConditionalExpression'&&!protectedRanges.some(([a,b])=>n.start>=a&&n.end<=b)){
   const condition=source.slice(n.test.start,n.test.end),yes=strings(n.consequent),no=strings(n.alternate);
   let trueEnglish=aliases.has(condition)?aliases.get(condition):null;
   if(/\blang\s*={2,3}\s*['"]en['"]/.test(condition)||/^(?:en|isEn)\(\)$/.test(condition)||/\blang\s*!==?\s*['"]vi['"]/.test(condition))trueEnglish=true;
   if(/\blang\s*={2,3}\s*['"]vi['"]/.test(condition)||/^vi\(\)$/.test(condition)||/\blang\s*!==?\s*['"]en['"]/.test(condition))trueEnglish=false;
   const vi=trueEnglish?no:yes,en=trueEnglish?yes:no;
   if(trueEnglish!==null&&yes&&no&&vietnamese.test(vi)&&!vietnamese.test(en)&&!/^https?:|\.(?:png|webp|svg|js|css|html)$/i.test(en)){
    const a=source.slice(n.consequent.start,n.consequent.end),b=source.slice(n.alternate.start,n.alternate.end);
    const original=source.slice(n.start,n.end),base="(typeof G!=='undefined'?G:globalThis.G)";
    edits.push({start:n.start,end:n.end,text:'('+base+'?.PKMSVVLocale?.text?.('+(trueEnglish?b:a)+','+(trueEnglish?a:b)+')??('+original+'))'});return;
   }
  }
  for(const v of Object.values(n)){if(Array.isArray(v))v.forEach(visit);else if(v?.type)visit(v);}
 }
 visit(tree);let result=source;for(const e of edits.sort((a,b)=>b.start-a.start))result=result.slice(0,e.start)+e.text+result.slice(e.end);
 return {source:result,count:edits.length};
}
module.exports={localizeDisplayCode};
if(require.main===module){const fs=require('fs'),path=require('path'),root=path.resolve(__dirname,'..'),changes=[];function scan(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const f=path.join(dir,e.name);if(e.isDirectory())scan(f);else if(/\.js$/.test(e.name)){const old=fs.readFileSync(f,'utf8'),next=localizeDisplayCode(old);if(next.count){fs.writeFileSync(f,next.source);changes.push({file:path.relative(root,f),count:next.count});}}}}scan(path.join(root,'src'));console.log(JSON.stringify(changes));}
