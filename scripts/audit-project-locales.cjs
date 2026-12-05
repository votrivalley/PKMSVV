'use strict';
// Read-only inventory: project-owned bilingual strings and pinned upstream coverage.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),acorn=require('acorn');
const root=path.resolve(__dirname,'..'),vendor=path.resolve(process.argv[2]||path.join(root,'vendor/pokesurvivor'));
const languages=['fr','it','pt-BR','zh-Hans','zh-Hant'],dictionaries={};
for(const entry of fs.readdirSync(path.join(vendor,'js/data')).filter(n=>/^lang-.*\.js$/.test(n)&&n!=='lang-vi.js')){
 vm.runInNewContext(fs.readFileSync(path.join(vendor,'js/data',entry),'utf8'),{G:{I18n:{add(d,lang='en'){Object.assign(dictionaries[lang]||(dictionaries[lang]={}),d);}}}},{timeout:3000});
}
const pairs=new Map(),errors=[];let helpers=0;
function collect(vi,en,file,line){en=dictionaries.en?.[en]||en;if(typeof vi!=='string'||typeof en!=='string'||vi===en||!/[àáạảãăằắặẳẵâầấậẩẫđèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹ]/iu.test(vi)||!/[a-z]/i.test(en))return;if(/[ăđơư\u1ea0-\u1ef9]/iu.test(en.replace(/Pokémon Chuyển Sinh|Pokemon Chuyển sinh|Pokémon Sống Sót|Sống Sót|Sống Còn/g,'')))return;const row=pairs.get(en)||{en,vi:[],sources:[]};if(!row.vi.includes(vi))row.vi.push(vi);row.sources.push(file+':'+line);pairs.set(en,row);}
function template(n){
 if(!n)return null;if(n.type==='MemberExpression'&&n.property?.name==='name'||n.type==='Identifier'&&/^(?:name|nickname|trainerName)$/.test(n.name))return '{name}';if(n.type==='Literal'&&typeof n.value==='string')return n.value;
 if(n.type==='BinaryExpression'&&n.operator==='+')return (template(n.left)??'{x}')+(template(n.right)??'{x}');
 if(n.type==='TemplateLiteral')return n.quasis.map((q,i)=>q.value.cooked+(i<n.expressions.length?'{x}':'')).join('');
 return null;
}
function visit(n,file,source){if(!n?.type)return;
 if(n.type==='CallExpression'&&n.arguments.length>=2&&['L','tr','text','t','T','local','txt'].includes(n.callee.name||n.callee.property?.name)){const a=n.arguments.slice(-2);collect(template(a[0]),template(a[1]),file,n.loc.start.line);}
 if(n.type==='ObjectExpression'){
  const fields=Object.fromEntries(n.properties.filter(p=>p.type==='Property').map(p=>[p.key.name||p.key.value,p.value]));
  for(const [vi,en] of [['vi','en'],['viPair','enPair'],['viEffect','enEffect'],['titleVi','titleEn']])if(fields[vi]&&fields[en])collect(template(fields[vi]),template(fields[en]),file,n.loc.start.line);
 }
 if(n.type==='TemplateLiteral'&&file.endsWith('pkmsvv-ability-text.js'))for(const row of n.quasis.map(q=>q.value.cooked).join('').split('\n')){const parts=row.split('|');if(parts.length===3)collect(parts[1],parts[2],file,n.loc.start.line);}
 if(n.type==='ArrayExpression'&&n.elements.length>=2){const a=n.elements.slice(-2);collect(template(a[0]),template(a[1]),file,n.loc.start.line);}
 if(n.type==='ConditionalExpression'&&/lang|\ben\(|pippiEn/.test(source.slice(n.test.start,n.test.end))){const a=template(n.consequent),b=template(n.alternate);collect(a,b,file,n.loc.start.line);collect(b,a,file,n.loc.start.line);}
 if(n.type==='Property'&&/pkmsvv-(?:ui-en-coverage|extended-en)\.js$/.test(file))collect(n.key.value,n.value.value,file,n.loc.start.line);
 if(n.type==='VariableDeclarator'&&['L','tr'].includes(n.id.name))helpers++;
 for(const value of Object.values(n)){if(Array.isArray(value))for(const x of value)visit(x,file,source);else if(value?.type)visit(value,file,source);}
}
function scan(folder){for(const e of fs.readdirSync(folder,{withFileTypes:true})){const f=path.join(folder,e.name);if(e.isDirectory())scan(f);else if(/\.(?:c?js)$/.test(e.name)){const source=fs.readFileSync(f,'utf8');try{visit(acorn.parse(source,{ecmaVersion:'latest',sourceType:'script',locations:true}),path.relative(root,f).replaceAll('\\','/'),source);}catch(e){errors.push({file:path.relative(root,f),error:e.message});}}}}
scan(path.join(root,'src'));
if(process.argv[3])for(const sub of ['ui','core','systems'])scan(path.join(path.resolve(process.argv[3]),'js',sub));
for(const name of ['vi-overrides.json','vi-phrases.json','vi-words.json'])for(const [en,vi] of Object.entries(JSON.parse(fs.readFileSync(path.join(root,'src',name),'utf8'))))collect(vi,en,'src/'+name,1);
const summary={languages,helpers,projectPairs:pairs.size,parseErrors:errors,coverage:{}};
const english=dictionaries.en||{};
for(const lang of languages){const bridge=new Map();for(const [es,en] of Object.entries(english))if(dictionaries[lang]?.[es])bridge.set(en,dictionaries[lang][es]);const found=[...pairs.values()].filter(p=>bridge.has(p.en)||dictionaries[lang]?.[p.en]||p.vi.some(v=>dictionaries[lang]?.[v]));summary.coverage[lang]={upstreamEntries:Object.keys(dictionaries[lang]||{}).length,projectPairsCovered:found.length,missing:pairs.size-found.length};}
const out=path.join(root,'dist/locale-audit');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'inventory.json'),JSON.stringify({summary,pairs:[...pairs.values()],dictionaries},null,2));console.log(JSON.stringify(summary));
