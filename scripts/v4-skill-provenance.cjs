'use strict';
// Verify the original release profiles independently of the rolling upstream audit.
// An archive match never changes the live audit's exit code or authorizes publication.
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const waves=[1,2,3,4].map(n=>require('../data/qa/december-moves-wave'+n+'.json'));
const ids='dual-chop magma-storm make-it-rain population-bomb wildbolt-storm scale-shot assurance bitter-blade rage-fist ruination supercell-slam'.split(' ');
const digest=row=>crypto.createHash('sha256').update(JSON.stringify([row.type,row.kind,row.only,Object.entries(row.stats).sort(([a],[b])=>a<b?-1:a>b?1:0)])).digest('hex');
function capture(folder){
 return [waves[3].source,waves[3].corroboratedSource].map((source,index)=>{
  const log=fs.readFileSync(require('node:path').join(folder,'catalog-'+source.job+'.log'),'utf8');
  const summary=JSON.parse(log.split('DECEMBER_CATALOG_AUDIT=')[1].split('\n')[0]);
  assert.equal(summary.stableVersion,true);
  assert.equal(summary.bundle.sha256,source.bundleSha256);
  assert.equal(summary.version.v,source.version);
  const candidates=Array.from(log.matchAll(/DECEMBER_MOVE_CANDIDATES_\d+=(.*)/g),m=>JSON.parse(m[1])).flat();
  const rows={};
  for(const p of waves.flatMap(w=>w.profiles)){
   if(index&&!ids.includes(p.id))continue;
   const found=candidates.filter(x=>x.id===p.id);
   assert.equal(found.length,1,p.id);
   const r=found[0];
   assert.ok(r.publicPage===true&&r.ownerUnresolved===false&&r.unresolved.every(k=>k==='name'||k==='desc'),p.id);
   assert.equal(digest(r),digest(p),p.id);
   rows[p.id]=digest(r);
  }
  return {job:source.job,version:source.version,bundle:source.bundleSha256,rows};
 });
}
function verify(records,profiles=waves.flatMap(w=>w.profiles)){
 assert.equal(records.length,2);
 assert.equal(new Set(profiles.map(p=>p.id)).size,105);
 for(const [i,source] of [waves[3].source,waves[3].corroboratedSource].entries()){
  const rec=records[i];
  assert.equal(rec.job,source.job);assert.equal(rec.bundle,source.bundleSha256);assert.equal(rec.version,source.version);
  assert.equal(Object.keys(rec.rows).length,i?ids.length:105);
  for(const p of profiles)if(!i||ids.includes(p.id))assert.equal(rec.rows[p.id],digest(p),p.id);
 }
}
function review(report){
 const changes=[];
 for(const id of ids){
  const p=waves.flatMap(w=>w.profiles).find(x=>x.id===id);
  const rows=report.wave1.filter(x=>x.id===id),r=rows[0];
  const partial=report.crossSource?.find(x=>x.id===id)?.rows||[];
  if(rows.length!==1||!r.listed||!r.categoryMatches||r.type?.toLowerCase()!==p.type||
     r.kind?.toLowerCase()!==(p.kind==='meteor'?'meteors':p.kind)||
     (r.sourceRow&&!r.profileMatches)||partial.length>1||partial.some(x=>!x.plain||!x.statsMatch||!x.ownersMatch||!x.typeMatches||!x.categoryMatches))changes.push(id);
 }
 return {archiveVerified:105,secondSourceVerified:ids.length,pageConflicts:changes,publishAllowed:false};
}
module.exports={verify,review};
if(require.main===module){
 const file='data/v4/skill-provenance.json';
 const records=process.argv[2]?capture(process.argv[2]):JSON.parse(fs.readFileSync(file));
 verify(records);
 if(process.argv[2])fs.writeFileSync(file,JSON.stringify(records,null,2)+'\n');
 console.log('Verified 105 pinned profiles including 11 independently matched in a second source snapshot.');
}
