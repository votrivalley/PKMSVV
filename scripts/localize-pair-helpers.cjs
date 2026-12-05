'use strict';
const acorn=require('acorn');
function localizePairHelpers(source){const tree=acorn.parse(source,{ecmaVersion:'latest'}),edits=[];
 function visit(n){if(!n?.type)return;if(n.type==='ArrowFunctionExpression'&&n.params.length===2&&n.params.every(p=>p.type==='Identifier')&&n.body.type==='ConditionalExpression'){
  const c=n.body,a=c.consequent,b=c.alternate,raw=source.slice(c.test.start,c.test.end);if(a.type==='Identifier'&&b.type==='Identifier'&&a.name!==b.name&&n.params.some(p=>p.name===a.name)&&n.params.some(p=>p.name===b.name)&&/I18n|lang|^(?:en|vi|english|isEn|isVi)(?:\(\))?$/.test(raw)){
   const vi=n.params.find(p=>p.name==='vi')?.name||n.params[0].name,en=n.params.find(p=>/^(?:en|eng)$/.test(p.name))?.name||n.params[1].name;
   edits.push({start:c.start,end:c.end,text:"((typeof G!=='undefined'?G:globalThis.G)?.PKMSVVLocale?.text?.("+vi+','+en+')??('+source.slice(c.start,c.end)+'))'});return;
  }
 }
 for(const v of Object.values(n)){if(Array.isArray(v))v.forEach(visit);else if(v?.type)visit(v);}}
 visit(tree);let result=source;for(const e of edits.sort((a,b)=>b.start-a.start))result=result.slice(0,e.start)+e.text+result.slice(e.end);return {source:result,count:edits.length};}
module.exports={localizePairHelpers};
if(require.main===module){const fs=require('fs'),path=require('path');function scan(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const f=path.join(dir,e.name);if(e.isDirectory())scan(f);else if(e.name.endsWith('.js')){const r=localizePairHelpers(fs.readFileSync(f,'utf8'));if(r.count){fs.writeFileSync(f,r.source);console.log(f+' '+r.count);}}}}scan(path.resolve('src'));}
