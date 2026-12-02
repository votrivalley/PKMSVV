'use strict';
// Ephemeral, read-only source verification + isolated native asset import.
// No source art is checked into git or published in artifacts/releases.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm'),sharp=require('sharp');
const {KNOWN,ACTIONS,geometry}=require('./inspect-web-gmax-ast.cjs');
const ROOT=path.resolve(__dirname,'..'),PIN='5dea9309a7bc9a28a65532f62a8a472ebc42ad30c03f6577a1bf84f912e4bd9c';
// Web audit proves Reloaded supplies Idle/Walk/Faint (eight actual directions).
const core=['Idle','Walk','Faint'],fail=msg=>{throw Error('G-Max Web QA: '+msg);};
const ok=(x,msg)=>{if(!x)fail(msg);};
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function sourceGeometry(m,shiny,a){
 return shiny?m.sa?.[a]||m.a?.[a]:m.a?.[a];
}
function chooseAliases(meta,real,shiny){
 const out={};
 for(const a of ACTIONS){
  if(real.includes(a))continue;
  const g=sourceGeometry(meta,shiny,a);
  const identical=real.find(k=>JSON.stringify(sourceGeometry(meta,shiny,k))===JSON.stringify(g));
  // Exact identical original metadata is stronger evidence for reuse.
  // Otherwise use a consciously labeled native Idle fallback; never
  // fabricate an Attack/Hurt/Faint PNG or pretend the action exists.
  out[a]=identical||'Idle';
 }
 return out;
}
function plan(report){
 ok(report.origin==='https://pokesurvivor.com'&&report.bundle?.sha256===PIN&&report.version?.data?.v==='4355c81065','wrong pinned Web release');
 const mapping=report.structure?.uniqueFullMapping?report.structure.mapping:report.structure?.candidateMapping;
 ok(Array.isArray(mapping)&&mapping.length===KNOWN.size&&new Set(mapping.map(m=>m.dex)).size===KNOWN.size,'exact 32 owner inventory required');
 ok(report.structure.publicPathEvidence?.normalExamples?.length>=3,'actual public sprite paths required');
 ok(Array.isArray(report.assetChecks),'missing PNG checks');
 const forms=[];
 for(const m of mapping){
  ok(KNOWN.has(m.dex)&&m.spriteId===150000+m.dex,'wrong owner / visual mapping');
  ok(m.metadata?.sh===true,'expected source Shiny declaration '+m.dex);
  const variants={normal:[],shiny:[]};
  for(const shiny of [false,true]){
   for(const action of ACTIONS){
    const checks=report.assetChecks.filter(r=>r.dex===m.dex&&r.spriteId===m.spriteId&&r.shiny===shiny&&r.action===action);
    ok(checks.length===1,'ambiguous or missing check '+m.dex+'/'+action);
    const r=checks[0];if(!r.ok)continue;
    const g=geometry(sourceGeometry(m.metadata,shiny,action)),rel=(shiny?'s/':'')+action+'.png';
    ok(g&&r.path==='/assets/pokemon/'+m.spriteId+'/'+rel&&/^[a-f0-9]{64}$/.test(r.sha256)&&Number.isSafeInteger(r.bytes)&&r.bytes>0&&r.bytes<=8*1024*1024,'invalid verified image record');
    ok(r.width===g.w*g.n&&r.height===g.h*g.r&&r.rows===g.r&&r.frames===g.n,'geometry mismatch '+r.path);
    variants[shiny?'shiny':'normal'].push({action,rel,geometry:g,sha256:r.sha256,bytes:r.bytes});
   }
  }
  const normal=variants.normal.map(x=>x.action),shiny=variants.shiny.map(x=>x.action);
  ok(normal.includes('Idle')&&shiny.includes('Idle'),'missing original Idle '+m.dex);
  const common=normal.filter(k=>shiny.includes(k));
  // The old native renderer uses the source row count. Do not declare
  // eight unique directions if the original sheet has fewer rows.
  const native={s:m.metadata.s,hv:!!m.metadata.hv,sh:true,
   a:Object.fromEntries(variants.normal.map(x=>[x.action,x.geometry])),
   sa:Object.fromEntries(variants.shiny.filter(x=>normal.includes(x.action)).map(x=>[x.action,x.geometry])),
   sm:normal.filter(x=>!shiny.includes(x)),
   pkmsvvGmaxAliases:{normal:chooseAliases(m.metadata,normal,false),shiny:chooseAliases(m.metadata,common,true)}};
  // In this engine a Shiny-only animation cannot exist without the same
  // normal registry key. Reject rather than silently use unrelated art.
  ok(shiny.every(k=>normal.includes(k)),'Shiny-only native action '+m.dex);
  const trialReady=core.every(k=>common.includes(k)&&sourceGeometry(m.metadata,false,k)?.r===8&&sourceGeometry(m.metadata,true,k)?.r===8)&&
   ['normal','shiny'].every(v=>ACTIONS.every(action=>variants[v].some(x=>x.action===action)||
    variants[v].some(x=>x.action===native.pkmsvvGmaxAliases[v][action])));
  forms.push({dex:m.dex,spriteId:m.spriteId,normal,shiny,aliases:native.pkmsvvGmaxAliases,trialReady,complete:normal.length===7&&shiny.length===7,native,variants,description:m.description});
 }
 return forms.sort((a,b)=>a.dex-b.dex);
}
async function validateSheet(file,record){
 const b=fs.readFileSync(file),g=record.geometry;
 ok(b.length===record.bytes&&hash(b)===record.sha256,'source hash changed '+file);
 const md=await sharp(b,{limitInputPixels:32000000}).metadata();
 ok(md.format==='png'&&md.width===g.w*g.n&&md.height===g.h*g.r,'decoded geometry '+file);
 const {data,info}=await sharp(b,{limitInputPixels:32000000}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 let visibleRows=0;
 for(let row=0;row<g.r;row++){
  let visible=false;
  for(let y=row*g.h;y<(row+1)*g.h&&!visible;y++)
   for(let x=0;x<info.width;x++)if(data[(y*info.width+x)*4+3]>0){visible=true;break;}
  ok(visible,'empty source direction '+file+' row '+row);visibleRows++;
 }
 return {bytes:b.length,rows:g.r,frames:g.n,visibleRows};
}
async function install(report,cache,game){
 const forms=plan(report),metaPath=path.join(game,'js/data/sprites-meta.js'),assetsRoot=path.join(game,'assets/pokemon');
 const original=fs.readFileSync(metaPath,'utf8'),G={};
 // These are already trusted local, pinned, original native data files,
 // not executable code downloaded from the obfuscated live Web client.
 vm.runInNewContext(fs.readFileSync(path.join(game,'js/data/pokedex.js'),'utf8'),{G});
 vm.runInNewContext(original,{G});
 for(const f of forms){
  ok(G.DEX_BY[f.dex]&&!G.DEX_BY[f.spriteId]&&!G.SPRITE_META[f.spriteId]&&!fs.existsSync(path.join(assetsRoot,String(f.spriteId))),'native visual collision or missing owner '+f.dex);
 }
 const stage=fs.mkdtempSync(path.join(assetsRoot,'.web-gmax-qa-')),installed=[],checks=[];
 try{
  for(const f of forms){
   for(const r of [...f.variants.normal,...f.variants.shiny]){
    const from=path.join(cache,String(f.spriteId),r.rel),to=path.join(stage,String(f.spriteId),r.rel);
    const dim=await validateSheet(from,r);fs.mkdirSync(path.dirname(to),{recursive:true});fs.copyFileSync(from,to,fs.constants.COPYFILE_EXCL);
    checks.push({dex:f.dex,id:f.spriteId,action:r.action,shiny:r.rel.startsWith('s/'),sha256:r.sha256,...dim});
   }
  }
  const summary=forms.map(({dex,spriteId,normal,shiny,aliases,trialReady,complete,description})=>({dex,spriteId,normal,shiny,aliases,trialReady,complete,description}));
  const catalog={enabled:true,qaOnly:true,version:'4355c81065',bundleSHA256:PIN,sourceIdentityConfirmed:report.structure.uniqueFullMapping===true,forms:summary};
  // All 32 original owner candidates can be tested with the isolated
  // Web-inspired wave catalog. Nothing becomes release-authorized.
  const waves=require('../src/pkmsvv-web-gmax-waves-qa.js').catalog;
  for(const f of forms){
   const def=waves[f.dex],labels=f.description?.labels||{};
   ok(def&&(!labels.type||labels.type===def.type),'wave owner/type mismatch '+f.dex);
   // Directly decoded source effects corroborate the QA category.
   // Unresolved strings are documented provisional adapters.
   ok(!labels.fx||labels.fx===def.effect,'wave effect mismatch '+f.dex+' '+labels.fx);
  }
  const art=Object.fromEntries(forms.filter(f=>f.trialReady).map(f=>[f.dex,{dex:f.dex,spriteId:f.spriteId,verified:true,qaOnly:true}]));
  const snippet='\n/* ORIGINAL WEB G-MAX EPHEMERAL QA, NOT FOR DISTRIBUTION */\n'+
   'for(const [id,m] of Object.entries('+JSON.stringify(Object.fromEntries(forms.map(f=>[f.spriteId,f.native])))+')){if(G.SPRITE_META[id])throw Error("G-Max visual collision");G.SPRITE_META[id]=m;}\n'+
   'G.PKMSVV_WEB_GMAX_QA='+JSON.stringify(catalog)+';\nG.PKMSVV_GMAX_ART='+JSON.stringify(art)+';\n';
  for(const f of forms){
   const to=path.join(assetsRoot,String(f.spriteId));fs.renameSync(path.join(stage,String(f.spriteId)),to);installed.push(to);
  }
  fs.writeFileSync(metaPath,original+snippet,'utf8');
  return {forms:summary,checks,normal:summary.length,shiny:summary.length,complete:summary.filter(f=>f.complete).length,liveTrials:Object.keys(art).map(Number),sourceIdentityConfirmed:catalog.sourceIdentityConfirmed,qaOnly:true};
 }catch(e){
  fs.writeFileSync(metaPath,original,'utf8');
  for(const p of installed.reverse())fs.rmSync(p,{recursive:true,force:true});
  throw e;
 }finally{fs.rmSync(stage,{recursive:true,force:true});}
}
async function main(){
 ok(process.env.PKMSVV_WEB_GMAX_QA==='1'&&process.env.PKMSVV_BIG_UPDATE_QA==='1'&&process.env.PKMSVV_BETA_176_SKILLS_QA==='1','explicit isolated QA required');
 const out=path.join(ROOT,'dist/pokesurvivor-web-gmax-audit'),report=JSON.parse(fs.readFileSync(path.join(out,'report.json'),'utf8'));
 const result=await install(report,path.join(ROOT,'vendor/gmax-web-qa-cache'),path.join(ROOT,'vendor/pokesurvivor'));
 const dest=path.join(ROOT,'dist/gmax-web-native-qa');fs.mkdirSync(dest,{recursive:true});
 fs.writeFileSync(path.join(dest,'source-import.json'),JSON.stringify(result,null,2));
 console.log('WEB_GMAX_SOURCE_IMPORT_PASS='+JSON.stringify({normal:result.normal,shiny:result.shiny,complete:result.complete,sheets:result.checks.length,rows:result.checks.reduce((n,x)=>n+x.rows,0),liveTrials:result.liveTrials,sourceIdentityConfirmed:result.sourceIdentityConfirmed,examples:result.forms.filter(f=>[3,6,12,25].includes(f.dex)).map(({dex,normal,shiny,aliases,trialReady})=>({dex,normal,shiny,aliases,trialReady}))}));
}
module.exports={plan,chooseAliases,validateSheet};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
