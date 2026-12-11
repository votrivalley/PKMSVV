'use strict';
// Import only the owner's explicitly authorized, reviewed QA costume bytes.
// Never write source art to Git, never publish, never replace species art.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const {geometry,ACTIONS,pngSize}=require('./inspect-web-gmax-ast.cjs');
const {fetchReviewedResponse}=require('./fetch-web-gmax-pinned-qa.cjs');
const catalog=require('../data/qa/winter-costumes-2026.json');
const pin=require('../data/qa/winter-costumes-pinned-685936d8b4.json');
const ROOT=path.resolve(__dirname,'..'),ORIGIN='https://pokesurvivor.com';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),ok=(x,m)=>{if(!x)throw Error('Winter costume QA: '+m);};
function plan(lock=pin){
 ok(lock.schema===1&&lock.qaOnly===true&&lock.version==='685936d8b4'&&lock.bundleSha256==='2e5e9ebc3ea11a1eccf0e8732b9852395df364c6028dc3b8d4859fc31c7a83a7'&&lock.padding?.x===8&&lock.padding?.y===16,'source pin');
 ok(lock.source===ORIGIN&&lock.forms?.length===7,'source or roster');
 const seen=new Set(),files=new Set(),forms=[];
 for(const f of lock.forms){
  const s=catalog.skins.find(x=>x.id===f.id&&x.dex===f.dex);
  ok(s&&!seen.has(f.id)&&f.spriteId===700000+f.dex&&f.normalReady===true,'wrong costume identity');seen.add(f.id);
  ok(Array.isArray(f.normalFallback)&&JSON.stringify(f.normalFallback)===JSON.stringify(f.dex===234?['Faint']:[]),'unexpected fallback');
  ok(typeof f.shinyReady==='boolean'&&f.shinyReady===[393,730,428].includes(f.dex),'incorrect palette');
  const a={},sa={},records=[],normal=new Set(),shiny=new Set();
  for(const row of f.assets){
   const {action,shiny:isShiny}=row,rel=(isShiny?'s/':'')+action+'.png',expected='/assets/pokemon/'+f.dex+'/k-'+f.id+'/'+rel;
   ok(typeof isShiny==='boolean'&&ACTIONS.includes(action)&&row.path===expected&&!files.has(expected),'invalid or repeated path');
   files.add(expected);
   const g=geometry(row.geometry);
   ok(g?.r===8&&row.geometryVerified===true&&row.width===g.w*g.n&&row.height===g.h*g.r&&row.width*row.height<=20*1024*1024&&/^[a-f0-9]{64}$/.test(row.sha256)&&Number.isSafeInteger(row.bytes)&&row.bytes>24&&row.bytes<=8*1024*1024,'invalid pinned geometry/digest');
   const fallback=!isShiny&&f.normalFallback.includes(action);
   ok(row.pixelStats?.nonemptyRows===(fallback?1:8),'source row evidence changed');
   if(!fallback){(isShiny?sa:a)[action]=g;records.push({...row,rel});}
   (isShiny?shiny:normal).add(action);
  }
  ok(normal.size===7&&shiny.size===(f.shinyReady?7:0),'incomplete source set');
  ok(['w','h','n','r'].every(k=>a.Idle[k]===s.idle[k]),'Idle source mismatch');
  forms.push({id:f.id,dex:f.dex,spriteId:f.spriteId,normalReady:true,shinyReady:f.shinyReady,normalActions:Object.keys(a),shinyActions:Object.keys(sa),fallback:f.normalFallback,records,native:{a,sa,sh:f.shinyReady,sm:[],s:1,hv:false}});
 }
 ok(files.size===70&&forms.reduce((n,f)=>n+f.records.length,0)===69,'asset count');
 return forms;
}
function verifyBytes(row,bytes){
 const p=pngSize(bytes);
 ok(bytes.length===row.bytes&&sha(bytes)===row.sha256&&p?.width===row.width&&p?.height===row.height,'pinned image changed '+row.path);
 return true;
}
const reviewedCache=path.join(ROOT,'vendor/winter-reviewed-cache');
function cachedBytes(row,dir=reviewedCache){
 const file=path.join(dir,row.path.replace(/^\/assets\/pokemon\//,''));
 if(!fs.existsSync(file))return null;
 ok(fs.lstatSync(file).isFile()&&!fs.lstatSync(file).isSymbolicLink(),'invalid cache file '+row.path);
 const b=fs.readFileSync(file);verifyBytes(row,b);return b;
}
async function fetchOne(row){
 // Prior Beta bytes are accepted only against the original immutable pin.
 // A corrupt cache is an error, not an excuse to accept changed upstream art.
 const cached=cachedBytes(row);if(cached)return cached;
 const url=new URL(row.path,ORIGIN);ok(url.origin===ORIGIN,'off origin');
 const res=await fetchReviewedResponse(url),chunks=[];let size=0;
 for await(const c of res.body){size+=c.length;ok(size<=row.bytes,'response grew '+row.path);chunks.push(Buffer.from(c));}
 const b=Buffer.concat(chunks);verifyBytes(row,b);return b;
}
function literalReplace(src,old,replacement){
 ok(src.split(old).length===2,'source anchor '+old);
 return src.replace(old,()=>replacement);
}
function browserPolicy(){
 const receipts=require('../src/pkmsvv-winter-calendar.js').receipts;
 let text=fs.readFileSync(path.join(ROOT,'src/pkmsvv-winter-costume-policy.cjs'),'utf8');
 text=literalReplace(text,"require('../data/qa/winter-costumes-2026.json').skins",JSON.stringify(catalog.skins));
 text=literalReplace(text,"const {receipts}=require('./pkmsvv-winter-calendar.js');",receipts.toString());
 return '(function(){const module={exports:{}};\n'+text+'\nG.PKMSVVWinterCostumePolicy=Object.freeze(module.exports);})();\n';
}
async function install(game){
 ok(process.env.PKMSVV_WINTER_COSTUME_QA==='1'&&process.env.PKMSVV_DECEMBER_EVENT_QA==='1'&&process.env.PKMSVV_BIG_UPDATE_QA==='1'&&process.env.PKMSVV_LAN_BUILD==='1','explicit integrated QA only');
 const forms=plan(),metaPath=path.join(game,'js/data/sprites-meta.js'),creditPath=path.join(game,'CREDITS.md'),devPath=path.join(game,'dev.html'),assets=path.join(game,'assets/pokemon');
 const original=fs.readFileSync(metaPath,'utf8'),credits=fs.readFileSync(creditPath,'utf8'),dev=fs.readFileSync(devPath,'utf8'),G={};
 vm.runInNewContext(fs.readFileSync(path.join(game,'js/data/pokedex.js'),'utf8'),{G});
 vm.runInNewContext(original,{G});
 for(const f of forms)ok(G.DEX_BY[f.dex]&&!G.DEX_BY[f.spriteId]&&!G.SPRITE_META[f.spriteId]&&!fs.existsSync(path.join(assets,String(f.spriteId))),'native visual collision '+f.id);
 const policyPath=path.join(game,'js/systems/pkmsvv-winter-costume-policy.js'),runtimePath=path.join(game,'js/systems/pkmsvv-winter-costume-runtime.js');
 ok(!fs.existsSync(policyPath)&&!fs.existsSync(runtimePath),'use clean checkout');
 const updatedDev=literalReplace(dev,'<script defer src="js/main.js"></script>','<script defer src="js/systems/pkmsvv-winter-costume-policy.js"></script>\n<script defer src="js/systems/pkmsvv-winter-costume-runtime.js"></script>\n<script defer src="js/main.js"></script>');
 const stage=fs.mkdtempSync(path.join(assets,'.winter-costumes-qa-')),installed=[];
 try{
  const all=forms.flatMap(f=>f.records.map(row=>({f,row})));
  for(let i=0;i<all.length;i+=4){
   const batch=await Promise.allSettled(all.slice(i,i+4).map(async({f,row})=>{
    const bytes=await fetchOne(row),dest=path.join(stage,String(f.spriteId),row.rel);
    fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,bytes,{flag:'wx'});
   }));
   const fail=batch.find(x=>x.status==='rejected');if(fail)throw fail.reason;
  }
  const art=Object.fromEntries(forms.map(({records,native,...f})=>[f.id,{...f,verified:true,qaOnly:true}]));
  const native=Object.fromEntries(forms.map(f=>[f.spriteId,f.native]));
  const snippet='\n/* PKMSVV WINTER COSTUME QA: visual IDs only */\nfor(const [id,m] of Object.entries('+JSON.stringify(native)+')){if(G.SPRITE_META[id])throw Error("Winter costume visual collision");G.SPRITE_META[id]=m;}\nG.PKMSVV_WINTER_COSTUME_ART='+JSON.stringify(art)+';\n';
  const runtime=fs.readFileSync(path.join(ROOT,'src/pkmsvv-winter-costume-runtime.cjs'),'utf8');
  for(const f of forms){const to=path.join(assets,String(f.spriteId));fs.renameSync(path.join(stage,String(f.spriteId)),to);installed.push(to);}
  fs.writeFileSync(metaPath,original+snippet);
  fs.writeFileSync(policyPath,browserPolicy());
  fs.writeFileSync(runtimePath,'(function(){const module={exports:{}};\n'+runtime+'\nG.PKMSVVWinterCostumeQA=module.exports.create(G,G.PKMSVVWinterCostumePolicy,globalThis.localStorage);})();\n');
  fs.writeFileSync(devPath,updatedDev);
  fs.writeFileSync(creditPath,credits+'\n\n## December 2026 costume QA\nSource: https://pokesurvivor.com/ (version 685936d8b4), seven costume directories identified by PokéSurvivor Wiki Advent catalogue. Original artwork retained unchanged. Maintainer states permission obtained; individual artist attribution and distribution scope must be recorded before public release. Stantler Faint uses original base sprite fallback.\n'+forms.map(f=>'- '+f.id+' — https://pokesurvivor.com/assets/pokemon/'+f.dex+'/k-'+f.id+'/Idle.png').join('\n')+'\n');
  const report={qaOnly:true,publicDeploy:false,sourceVersion:pin.version,sourceRun:pin.run,forms:Object.values(art),files:all.length,bytes:all.reduce((n,x)=>n+x.row.bytes,0)};
  const out=path.join(ROOT,'dist/winter-costume-native-qa');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'import.json'),JSON.stringify(report,null,2)+'\n');
  console.log('WINTER_COSTUME_IMPORT_PASS='+JSON.stringify(report));return report;
 }catch(e){
  fs.writeFileSync(metaPath,original);fs.writeFileSync(creditPath,credits);fs.writeFileSync(devPath,dev);
  for(const file of [policyPath,runtimePath])fs.rmSync(file,{force:true});
  for(const dir of installed.reverse())fs.rmSync(dir,{recursive:true,force:true});throw e;
 }finally{fs.rmSync(stage,{recursive:true,force:true});}
}
if(require.main===module)install(path.join(ROOT,'vendor/pokesurvivor')).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={plan,verifyBytes,cachedBytes,browserPolicy,install};
