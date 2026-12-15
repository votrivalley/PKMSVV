'use strict';
// Read-only comparison; no runtime import, no guessed learnset or move parity.
function catalogTools(){
 'use strict';
 const slug=s=>typeof s==='string'&&/^[a-z][a-z0-9-]{0,95}$/.test(s);
 function inventory(base,waves){
  if(base?.count!==176||base.ids?.length!==176||!Array.isArray(waves)||waves.map(w=>w.profiles?.length).join(',')!=='15,45,20,25')throw Error('Unexpected Build58 catalog baseline');
  const ids=[...base.ids,...waves.flatMap(w=>w.profiles.map(p=>p.id))];
  if(!ids.every(slug)||new Set(ids).size!==281)throw Error('Duplicate or invalid current move ID');
  return ids.sort();
 }
 function compare(ids,report,tmIds=null){
  if(!Array.isArray(ids)||ids.length!==281||!ids.every(slug)||new Set(ids).size!==281)throw Error('Invalid local catalog');
  if(report?.stableVersion!==true)throw Error('Upstream snapshot unstable or unavailable');
  const fact=report.publicPages?.find(p=>p.moveFacts)?.moveFacts;
  const rows=fact?.rows;
  if(fact?.ambiguous||!Array.isArray(rows)||rows.length!==442||!rows.every(r=>slug(r.id))||new Set(rows.map(r=>r.id)).size!==442)throw Error('Expected unique public 442-move catalog');
  const local=new Set(ids),up=new Set(rows.map(r=>r.id));
  const literals=new Set((report.diagnostics?.split?.rows||[]).map(r=>r.id));
  const candidates=rows.filter(r=>!local.has(r.id)).map(r=>({id:r.id,explicitId:r.explicitId===true,literalCorroboration:literals.has(r.id),status:'review-required'}));
  const localOnly=ids.filter(id=>!up.has(id));
  let tm={status:'runtime-snapshot-required',count:null,unknownMoveIds:[]};
  if(tmIds!==null){
   if(!Array.isArray(tmIds)||!tmIds.every(slug)||new Set(tmIds).size!==tmIds.length)throw Error('Invalid runtime TM IDs');
   tm={status:'runtime-snapshot',count:tmIds.length,unknownMoveIds:tmIds.filter(id=>!local.has(id)).sort()};
  }
  return {schema:1,localCount:ids.length,upstreamCount:rows.length,exactIdMatches:ids.length-localOnly.length,localOnly,candidates,tm,upstreamVersion:report.version??null,upstreamBundleSha256:report.bundle?.sha256??null,publishAllowed:false};
 }
 return {inventory,compare};
}
const api=catalogTools();
const baseline=require('../data/qa/december-skill-baseline.json');
const waves=[1,2,3,4].map(n=>require('../data/qa/december-moves-wave'+n+'.json'));
const currentIds=()=>api.inventory(baseline,waves);
module.exports={...api,currentIds};
if(require.main===module){
 const fs=require('node:fs');
 const source=process.argv[2];
 if(!source)throw Error('Usage: node scripts/v4-catalog-delta.cjs <stable audit report.json> [runtime-tm-ids.json]');
 const result=api.compare(currentIds(),JSON.parse(fs.readFileSync(source,'utf8')),process.argv[3]?JSON.parse(fs.readFileSync(process.argv[3],'utf8')):null);
 fs.mkdirSync('dist/v4-audit',{recursive:true});
 fs.writeFileSync('dist/v4-audit/catalog-delta.json',JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({local:result.localCount,upstream:result.upstreamCount,exact:result.exactIdMatches,candidates:result.candidates.length,localOnly:result.localOnly.length,tm:result.tm,publishAllowed:false}));
}
