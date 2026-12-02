'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {KNOWN,ACTIONS}=require('../scripts/inspect-web-gmax-ast.cjs');
const {plan,chooseAliases,validateSheet}=require('../scripts/import-web-gmax-qa.cjs');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),sharp=require('sharp');
function fixture(){
 const g={w:4,h:4,n:1,r:8,d:[8],ax:2,ay:3};
 const mapping=[...KNOWN].map(dex=>({dex,spriteId:dex+150000,metadata:{a:Object.fromEntries(ACTIONS.map(a=>[a,g])),sh:true,sa:{},s:1,hv:false}}));
 const assetChecks=mapping.flatMap(m=>[false,true].flatMap(shiny=>ACTIONS.map(action=>({dex:m.dex,spriteId:m.spriteId,shiny,action,path:'/assets/pokemon/'+m.spriteId+'/'+(shiny?'s/':'')+action+'.png',sha256:'a'.repeat(64),bytes:128,width:4,height:32,rows:8,frames:1,ok:['Idle','Walk','Faint'].includes(action)}))));
 return {origin:'https://pokesurvivor.com',bundle:{sha256:'5dea9309a7bc9a28a65532f62a8a472ebc42ad30c03f6577a1bf84f912e4bd9c'},version:{data:{v:'4355c81065'}},structure:{candidateMapping:mapping,publicPathEvidence:{normalExamples:['a','b','c']}},assetChecks};
}
test('32 original candidates import only real actions, preserve labeled fallbacks and all owner identities',()=>{
 const p=plan(fixture());assert.equal(p.length,32);assert(p.every(x=>x.trialReady&&!x.complete&&Object.keys(x.native.a).length===3&&x.native.a.Attack===undefined&&x.native.a.Hurt===undefined));
 assert.equal(p.find(x=>x.dex===25).spriteId,150025);
});
test('reject wrong version, collision, unverified path or mismatched geometry',()=>{
 for(const mutate of [r=>r.bundle.sha256='bad',r=>r.structure.candidateMapping[0].spriteId=999999,r=>r.assetChecks[0].path='/wrong.png',r=>r.assetChecks[0].height=1]){
  const r=fixture();mutate(r);assert.throws(()=>plan(r),/G-Max Web QA/);
 }
});
test('fallback only refers to real sheet, prefer matching geometry',()=>{
 const m={a:{Idle:{w:4},Walk:{w:8},Attack:{w:12},Shoot:{w:12},Hurt:{w:100}}};
 const a=chooseAliases(m,['Idle','Walk','Attack'],false);
 assert.equal(a.Shoot,'Attack');assert.equal(a.Hurt,'Idle');
});
test('validate real decoded PNG rows, exact hash and reject transparent directions',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gmax-qa-'));
 try{
  const file=path.join(dir,'sheet.png'),g={w:2,h:2,n:1,r:2,d:[8],ax:1,ay:1};
  const write=async transparent=>{
   const raw=Buffer.alloc(2*4*4,255);if(transparent)raw.fill(0,2*2*4);
   const png=await sharp(raw,{raw:{width:2,height:4,channels:4}}).png().toBuffer();fs.writeFileSync(file,png);
   return {geometry:g,bytes:png.length,sha256:crypto.createHash('sha256').update(png).digest('hex')};
  };
  const r=await write(false);assert.equal((await validateSheet(file,r)).visibleRows,2);
  await assert.rejects(()=>validateSheet(file,{...r,sha256:'a'.repeat(64)}),/hash/);
  const e=await write(true);await assert.rejects(()=>validateSheet(file,e),/empty source direction/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('QA trial requires real eight-direction Idle, Walk and Faint for both variants',()=>{
 const r=fixture(),m=r.structure.candidateMapping[0],row=r.assetChecks.find(x=>x.dex===m.dex&&x.shiny&&x.action==='Faint');
 row.ok=false;
 assert.equal(plan(r).find(x=>x.dex===m.dex).trialReady,false);
});
