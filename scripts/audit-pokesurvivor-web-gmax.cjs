'use strict';
// Read-only audit of public release metadata. No account, source execution,
// protected endpoint, game bundle import or third-party asset redistribution.
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const CACHE=path.resolve('vendor/gmax-web-qa-cache');
const PIN='547e78fdb5db2299a4a82253351f40f5cf7cbc121f50e699ade368a845e7b384',VERSION='c85b135cc1';
function matchesImportPin(report){return report.bundle?.sha256===PIN&&report.version?.data?.v===VERSION;}
const {inspectAst,pngSize,assetTasks,ACTIONS,publicPaths}=require('./inspect-web-gmax-ast.cjs');
const ORIGIN='https://pokesurvivor.com';
const MAX=25*1024*1024;
const sha256=b=>crypto.createHash('sha256').update(b).digest('hex');
function bundleUrls(html){
 const urls=new Set();
 for(const m of html.matchAll(/<script\b[^>]*\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi)){
  const raw=(m[1]||m[2]||m[3]).replace(/&amp;/g,'&');
  try{const u=new URL(raw,ORIGIN+'/');if(u.origin===ORIGIN&&/\/app(?:\.min)?\.js$/.test(u.pathname))urls.add(u.href);}catch(_){}
 }
 return [...urls];
}
function inspect(text){
 const counts={};
 for(const word of ['gigantamax','gigamax','g-max','gmax','wildfire','volt crash','reloaded','spritemeta','sprite_meta','stellar','eternamax']){
  const needle=word.toLowerCase();let i=0,n=0,hay=text.toLowerCase();while((i=hay.indexOf(needle,i))!==-1){n++;i+=needle.length;}counts[word]=n;
 }
 const refs=new Set();
 for(const m of text.matchAll(/["'`]([^"'\x60\s]{1,300}(?:gigantamax|gigamax|gmax|g-max|reloaded)[^"'\x60\s]{0,200}\.(?:png|webp|json|js))(?:\?[^"'\x60\s]{0,100})?["'`]/gi)){
  const v=m[1];try{const u=new URL(v,ORIGIN+'/');if(u.origin===ORIGIN&&/\.(png|webp|json|js)$/i.test(u.pathname))refs.add(u.pathname);}catch(_){}
 }
 return {counts,explicitLocalAssetReferences:[...refs].slice(0,100),note:'Literal-only audit; absence of a word in minified code is not proof of absence. No executable source or sprite bytes are exported.'};
}
async function read(url){
 const u=new URL(url);if(u.origin!==ORIGIN)throw Error('Off-origin '+u.origin);
 const res=await fetch(u,{redirect:'manual',signal:AbortSignal.timeout(45000)});
 if(!res.ok)throw Error(u.pathname+' HTTP '+res.status);
 const declared=Number(res.headers.get('content-length')||0);
 if(declared>MAX)throw Error('Response too large');
 const chunks=[];let size=0;
 for await(const chunk of res.body){size+=chunk.length;if(size>MAX)throw Error('Response too large');chunks.push(Buffer.from(chunk));}
 const b=Buffer.concat(chunks);return {body:b.toString('utf8'),bytes:b.length,sha256:sha256(b),contentType:res.headers.get('content-type'),lastModified:res.headers.get('last-modified')};
}
// Fetch only files identified by the exact static form mapping and observed
// public sprite path template. Sequential batches limit upstream load.
// Hash and dimensions only; never export the PNGs themselves.
async function verifyAssets(tasks){
 const rows=[];
 async function check(t){
  const {geometry:g,...row}=t;
  try{
   const u=new URL(t.path,ORIGIN);if(u.origin!==ORIGIN)throw Error('off origin');
   const res=await fetch(u,{redirect:'manual',signal:AbortSignal.timeout(15000)});
   if(!res.ok)throw Error('HTTP '+res.status);
   const chunks=[];let size=0;
   for await(const chunk of res.body){size+=chunk.length;if(size>8*1024*1024)throw Error('PNG too large');chunks.push(Buffer.from(chunk));}
   const b=Buffer.concat(chunks),p=pngSize(b);
   const ok=!!p&&p.width===g.w*g.n&&p.height===g.h*g.r;
   if(ok&&process.env.PKMSVV_WEB_GMAX_QA==='1'){
    const dest=path.join(CACHE,String(t.spriteId),t.shiny?'s':'',t.action+'.png');
    fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,b,{flag:'wx'});
   }
   return {...row,...p,bytes:size,sha256:sha256(b),rows:g.r,frames:g.n,expectedWidth:g.w*g.n,expectedHeight:g.h*g.r,ok};
  }catch(e){return {...row,ok:false,error:String(e)};}
 }
 // First verify Idle for every exact variant. If none match, do not
 // request hundreds of other actions based on a mistaken template.
 const idle=tasks.filter(t=>t.action==='Idle'),other=tasks.filter(t=>t.action!=='Idle');
 for(let i=0;i<idle.length;i+=4)rows.push(...await Promise.all(idle.slice(i,i+4).map(check)));
 const good=new Set(rows.filter(x=>x.ok).map(x=>x.spriteId+':'+x.shiny));
 const remaining=other.filter(t=>good.has(t.spriteId+':'+t.shiny));
 for(let i=0;i<remaining.length;i+=4)rows.push(...await Promise.all(remaining.slice(i,i+4).map(check)));
 return rows;
}
async function main(){
 const out='dist/pokesurvivor-web-gmax-audit';fs.mkdirSync(out,{recursive:true});
 const report={origin:ORIGIN,checkedAt:new Date().toISOString(),licenseStatus:'Code license per official legal page: PolyForm Noncommercial 1.0.0. Third-party G-Max sprite permissions require separate verification.',sourceReady:false,assetReady:false};
 try{
  const index=await read(ORIGIN+'/');
  report.index={bytes:index.bytes,sha256:index.sha256,lastModified:index.lastModified};
  try{const v=await read(ORIGIN+'/version.json');report.version={data:JSON.parse(v.body),sha256:v.sha256};}catch(e){report.versionError=String(e);}
  const urls=bundleUrls(index.body);report.bundleUrls=urls;
  if(urls.length!==1)throw Error('Expected one public app bundle reference; inspect index manually');
  const b=await read(urls[0]);
  if(!/javascript|ecmascript|text\/plain|application\/octet-stream/i.test(b.contentType||''))throw Error('Unexpected bundle content type '+b.contentType);
  report.bundle={url:urls[0],bytes:b.bytes,sha256:b.sha256,lastModified:b.lastModified,inspection:inspect(b.body)};
  // Acorn parses static data only. No eval, VM execution or browser session.
  const acorn=require('acorn');
  const ast=acorn.parse(b.body,{ecmaVersion:'latest',sourceType:'script',allowHashBang:true});
  // Even a changed release gets static structure diagnostics. Native import
  // must still fail closed before fetching/caching any sprite until its
  // exact version/hash and read-only audit have been reviewed.
  report.pin={expectedVersion:VERSION,expectedSHA256:PIN,match:matchesImportPin(report)};
  report.structure=inspectAst(ast);
  // Public Pokédex HTML can corroborate actual filenames even when the
  // current client bundle obfuscates all string literals.
  try{
   const dex=await read(ORIGIN+'/en/pokedex/');
   report.structure.publicPathEvidence=publicPaths(dex.body);
  }catch(e){report.structure.publicPathError=String(e);}
  const tasks=assetTasks(report.structure,{allowCandidate:true});
  report.plannedAssetChecks=tasks.length;
  if(process.env.PKMSVV_WEB_GMAX_QA==='1'){
   if(!report.pin.match)throw Error('Public Web QA pin changed: review read-only structure and PNG audit before importing');
   if(fs.existsSync(CACHE))throw Error('Use a clean ephemeral sprite cache');
   fs.mkdirSync(CACHE,{recursive:true});
  }
  report.assetChecks=await verifyAssets(tasks);
  const candidateOnly=!report.structure.uniqueFullMapping;
  report.coverageMode=candidateOnly?'unique-offset candidate (not confirmed resolver)':'confirmed static resolver';
  report.coverage=(candidateOnly?report.structure.candidateMapping:report.structure.mapping).map(m=>{
   const checks=report.assetChecks.filter(x=>x.spriteId===m.spriteId);
   const count=shiny=>checks.filter(x=>x.shiny===shiny&&x.ok).length;
   const core=shiny=>['Idle','Walk','Attack','Hurt'].every(a=>checks.some(x=>x.shiny===shiny&&x.action===a&&x.ok));
   return {dex:m.dex,spriteId:m.spriteId,normal:count(false),shiny:count(true),normalCore:core(false),shinyCore:core(true),normalAll:count(false)===ACTIONS.length,shinyAll:count(true)===ACTIONS.length};
  });
  report.actionDiagnostics=Object.fromEntries(ACTIONS.map(action=>{
   const rows=report.assetChecks.filter(x=>x.action===action);
   const reasons={};
   for(const x of rows.filter(x=>!x.ok)){
    const k=x.error||'dimension mismatch '+x.width+'x'+x.height+' vs '+x.expectedWidth+'x'+x.expectedHeight;
    reasons[k]=(reasons[k]||0)+1;
   }
   return [action,{checked:rows.length,ok:rows.filter(x=>x.ok).length,rows:[...new Set(rows.filter(x=>x.ok).map(x=>x.rows))],failures:reasons}];
  }));
  report.sourceReady=report.structure.uniqueFullMapping;
  report.structuralAssetsReady=report.coverage.length===32&&report.coverage.every(x=>x.normalCore);
  // Public availability is not permission, and PNG geometry is not a
  // review of actual frame appearance. No release authorization.
  report.assetReady=false;
 }catch(e){report.error=String(e);process.exitCode=1;}
 fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2)+'\n');
 console.log('POKESURVIVOR_PUBLIC_WEB_AUDIT='+JSON.stringify({version:report.version,bundle:report.bundle,pin:report.pin,plannedAssetChecks:report.plannedAssetChecks,metadata:report.structure?.metadata,
  members:report.structure?.gmaxMemberNames,labels:report.structure?.gmaxLabels,patterns:report.structure?.pathPatterns,
  tables:report.structure?.candidateTables?.map(c=>({label:c.label,overlap:c.overlap,linked:c.linked,distinctIds:c.distinctIds,
    samples:c.label==='GMAX'?c.rows.filter(r=>[3,6,25,892].includes(r.dex)):undefined})),
  offsetCoverage:report.structure?.offsetCoverage,definitions:report.structure?.definitions,
  publicPathEvidence:report.structure?.publicPathEvidence,mappingMethod:report.structure?.mappingMethod,
  mapping:report.structure?.mapping?.map(m=>({dex:m.dex,spriteId:m.spriteId,description:m.description})),
  candidates:report.structure?.candidateMapping?.map(m=>({dex:m.dex,spriteId:m.spriteId,description:m.description})),
  coverageMode:report.coverageMode,coverage:report.coverage,
  assetChecks:report.assetChecks?.length,actionDiagnostics:report.actionDiagnostics,sourceReady:report.sourceReady,structuralAssetsReady:report.structuralAssetsReady,assetReady:report.assetReady,error:report.error}));
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={bundleUrls,inspect,matchesImportPin};
