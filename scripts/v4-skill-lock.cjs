'use strict';
// Independently verify a reviewed V4 snapshot. Never assign an upstream ID
// from array position or from stats, or change the literal audit's verdict.
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const installer=require('./install-december-moves-qa.cjs');
const archived=require('./v4-skill-provenance.cjs');
const aliases={cone:'spray',meteor:'meteors',blitz:'chain jumps',nova:'burst',mine:'mines',hitrun:'hit and leap back'};
function inventory(){
 const ids=require('../data/qa/december-skill-baseline.json').ids;
 const profiles=[...installer.v4BaseProfiles(),...installer.alphaProfiles()];
 assert.equal(ids.length,176);assert.equal(profiles.length,189);
 assert.equal(new Set([...ids,...profiles.map(p=>p.id)]).size,365);
 archived.verify(require('../data/v4/skill-provenance.json'));
 return {ids,profiles};
}
function digest(data){
 return crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
}
function verifyRows(profiles,rows,guide){
 const used=new Set(),indirect=[];
 for(const p of profiles){
  const pages=guide.filter(g=>g.id===p.id);
  assert.equal(pages.length,1,p.id);
  const [,type,kind,category]=pages[0].cells.map(x=>x.trim().toLowerCase());
  assert.equal(type,p.type,p.id);
  assert.equal(kind,aliases[p.kind]||p.kind,p.id);
  assert.ok(p.support?category.endsWith('no damage'):category.endsWith(p.cat),p.id);
  const matches=r=>{
   const stats=Object.fromEntries(Object.entries(r).filter(([,v])=>typeof v==='number'));
   // Runtime explicitly stores zero damage for the five non-attacking moves.
   if(p.support&&!Object.hasOwn(r,'dmg'))stats.dmg=0;
   return Object.keys(stats).length===Object.keys(p.stats).length&&
    Object.keys(p.stats).every(k=>p.stats[k]===stats[k])&&
    (!Object.hasOwn(r,'only')?p.only===null:Array.isArray(r.only)&&JSON.stringify(r.only)===JSON.stringify(p.only));
  };
  const exact=rows.filter(r=>r.id===p.id);
  const candidates=exact.length?exact:rows.filter(matches);
  assert.equal(candidates.length,1,p.id);
  const row=candidates[0];
  assert.ok(matches(row)&&!used.has(row),p.id);
  used.add(row);
  if(!exact.length){
   assert.ok(Object.hasOwn(row,'id')&&row.id===undefined&&row.type===p.type,p.id);
   indirect.push(p.id);
  }
  for(const key of ['type','kind','cat'])if(row[key]!==undefined)assert.equal(row[key],p[key],p.id);
 }
 return {literalId:used.size-indirect.length,indirect};
}
function check(ast,report,walk,literal){
 const lock=require('../data/v4/skill-lock.json'),data=inventory();
 assert.equal(digest(data),lock.inventorySha256);
 assert.equal(report.bundle.sha256,lock.bundleSha256);
 assert.equal(report.version.v,lock.version);
 const pages=report.publicPages.find(p=>p.moveFacts)?.moveFacts;
 assert.ok(!pages.ambiguous&&pages.rows.length===442&&new Set(pages.rows.map(r=>r.id)).size===442);
 const rows=[];
 walk(ast,n=>{
  if(n.type!=='ObjectExpression')return;
  const keys=n.properties.map(p=>p.key?.name??p.key?.value);
  if(!['id','type','kind','cd'].every(k=>keys.includes(k)))return;
  assert.ok(new Set(keys).size===keys.length&&n.properties.every(p=>p.type==='Property'&&!p.computed&&!p.method&&p.kind==='init'));
  rows.push(literal(n));
 });
 assert.equal(rows.length,442);
 const result=verifyRows(data.profiles,rows,pages.rows);
 assert.deepEqual(result.indirect,lock.indirect);
 return {...result,checked:189,inventory:365,publishAllowed:false};
}
module.exports={check,digest,inventory,verifyRows};
