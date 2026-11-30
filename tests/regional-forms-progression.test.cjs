'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {FIELD,RULES,points,records,merge,forGame}=require('../src/pkmsvv-regional-progression-qa.js');
const manifest=require('../data/qa/regional-forms-3ds-manifest.json');
const forms=manifest.packs.map(x=>({...x,shiny:!!x.sprite.sh}));
test('17 exact same-region evolution routes, no invented cross-species target or regional loss',()=>{
 assert.equal(RULES.length,17);assert.equal(new Set(RULES.map(r=>r.from+':'+r.to)).size,17);
 for(const r of RULES){const a=forms.find(f=>f.id===r.from),b=forms.find(f=>f.id===r.to);assert(a&&b&&a.region===b.region);}
 assert.equal(RULES.find(r=>r.from===500019).time,'night');
 assert.equal(RULES.find(r=>r.from===500037).item,'ice-stone');
 assert.equal(RULES.find(r=>r.from===500100).item,'leaf-stone');
 assert.equal(RULES.filter(r=>r.from===500079).length,2);
 assert(!RULES.some(r=>r.from===510052||r.from===510194));
});
test('regional Mastery uses existing points schedule, caps and exact form keys; merge max not sum',()=>{
 assert.equal(points(59.9,1000,5),0);assert.equal(points(60,100,1),7);assert.equal(points(1800,1000000,100),120);
 assert.deepEqual(merge(forms,{500019:20},{500019:30,500037:60}),{500019:30,500037:60});
 assert.equal(merge(forms,undefined,undefined),undefined);
 for(const bad of [{19:2},{500019:-1},{500019:1.5},{500019:1000001}])assert.throws(()=>records(forms,bad),/Regional Mastery/);
});
test('run-bound starter credit once, mode/profile/auth guards, no national or evolved-target leak',()=>{
 const id={baseDex:37,formId:500037,shiny:true},p={dex:id.formId,shiny:true,anim:{dex:id.formId},regionalIdentity:id,kills:100,bosses:1};
 const s={pkmsvvRegionalOwnershipQA:{},owned:{25:true},pkmsvvMastery:{25:8}};
 const G={DB:{save:s,mode:'local'},Game:{player:p,state:'playing'},PKMSVVQuickRegion:{active:true},
 PKMSVV_REGIONAL_FORMS_QA:{previewOnly:true,forms},PKMSVVRegionalActorsQA:{isPlayer:x=>x===p,resolve:i=>{const f=forms.find(x=>x.id===i.formId&&x.baseDex===i.baseDex&&(!i.shiny||x.shiny));if(!f)throw Error('missing');return f;}},
 PKMSVVRegionalOwnershipQA:{FIELD:'pkmsvvRegionalOwnershipQA',owned:()=>[{formId:500037,baseDex:37,shiny:true}]}};
 const api=forGame(G);
 assert(api.begin(s,p,false));assert.equal(api.routes(p).length,1);assert.equal(api.target(p,{...RULES.find(r=>r.from===500037)}),null);
 const r=api.routes(p)[0];assert.equal(api.target(p,r).id,500038);
 p.dex=500038;p.anim.dex=p.dex;p.regionalIdentity={baseDex:38,formId:p.dex,shiny:true};G.Game.state='over';
 assert.equal(api.settle(s,p,60,false).points,7);assert.equal(api.settle(s,p,60,false),null);
 assert.deepEqual(s[FIELD],{500037:7});assert.deepEqual(s.pkmsvvMastery,{25:8});assert.deepEqual(s.owned,{25:true});assert.equal(api.summary(s,500038).points,0);
});
