'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-rift-roster.js'),'utf8');
const {patchRift,patchProgress}=require('../scripts/patch-rift-roster.cjs');
const bounds=[[1,151],[152,251],[252,386],[387,493],[494,649],[650,721],[722,809],[810,905],[906,1025]];
function fixture(){
 const G={DEX:[],DEX_BY:{},SPRITE_META:{},DB:{save:{}},PKMSVVQuickRegion:{active:true,selectedRegion:0,isAllowed:(id,i)=>i===9||id>=bounds[i][0]&&id<=bounds[i][1]}};
 function add(dex,rarity,extra={}){
  const p={dex,rarity,leg:rarity===5,types:['normal'],...extra};G.DEX.push(p);G.DEX_BY[dex]=p;G.SPRITE_META[dex]={a:{Idle:1,Walk:1}};return p;
 }
 for(const [lo] of bounds)for(let tier=1;tier<=5;tier++)add(lo+tier-1,tier);
 vm.runInNewContext(source,{G,Math});
 return {G,api:G.PKMSVVRiftRoster,add};
}
const rolls=(tier,index=.5)=>{const a=[tier,index];return ()=>a.shift();};
test('9,000 deterministic rolls: tier-first 75% Rare / 25% Epic, strict National Gen despite incorrect tags',()=>{
 const {G,api}=fixture();for(const p of G.DEX)p.gen=99;
 for(let i=0;i<9;i++){
  G.PKMSVVQuickRegion.selectedRegion=i;let rare=0,epic=0;
  for(let n=0;n<1000;n++){
   const p=api.pick(null,rolls(n/1000));
   assert.ok(p.dex>=bounds[i][0]&&p.dex<=bounds[i][1]);assert.equal(p.leg,false);
   if(p.rarity===3)rare++;else if(p.rarity===4)epic++;else assert.fail('invalid tier');
  }
  assert.equal(rare,750);assert.equal(epic,250);
 }
});
test('Missing tier falls back only to the other local eligible tier; no local target closes Rift safely',()=>{
 const {G,api}=fixture();
 delete G.SPRITE_META[4];assert.equal(api.pick(null,rolls(.1)).dex,3);
 delete G.SPRITE_META[3];assert.equal(api.pick(null,rolls(.9)),null);
 assert.equal(api.pick('dragon',rolls(.1)),null);
 G.PKMSVVQuickRegion.selectedRegion=9;assert.ok(api.pick(null,rolls(.1)));
 G.PKMSVVQuickRegion.active=false;assert.ok(api.pick(null,rolls(.9)));
 G.PKMSVVQuickRegion.active=true;G.PKMSVVQuickRegion.selectedRegion=-1;assert.equal(api.pick(null,rolls(.1)),null);
});
test('Real target excludes egg-only, fossil, fake Legendary, alternate visual IDs and missing art',()=>{
 const {G,api,add}=fixture();add(40,3,{legendary:true});add(41,3);add(42,3);add(43,3);add(500037,3);
 delete G.SPRITE_META[43].a.Walk;
 G.PKMSVVBigUpdateQA={isEggOnly:id=>id===41};G.PKMSVVFossils={isFossilDex:id=>id===42};
 for(const id of [40,41,42,43,500037,5,1,154])assert.equal(api.isAllowed(id,0),false);
 assert.equal(api.isAllowed(3,0),true);
 G.PKMSVVQuickRegion.isAllowed=()=>false;assert.equal(api.pick(null,rolls(.8)),null,'must honor actual Gacha roster');
});
test('Native Rift and Progress patch actual pinned source, not a duplicate debug-only selector',()=>{
 const root=path.join(__dirname,'../vendor/pokesurvivor/js/systems');
 if(!fs.existsSync(root)){if(process.env.PKMSVV_BIG_UPDATE_QA==='1')assert.fail('Pinned upstream missing');return;}
 const original=fs.readFileSync(path.join(root,'rift.js'),'utf8'),progress=fs.readFileSync(path.join(root,'progress.js'),'utf8');
 const patched=patchRift(original),reward=patchProgress(progress);
 assert.match(patched,/const mon = G\.PKMSVVRiftRoster\.pick\(forceType\)/);
 assert.doesNotMatch(patched,/let pool = G\.DEX\.filter\(p => p\.leg/);
 assert.match(patched,/dex: mon\.dex, name: mon\.name, pkmsvvRiftBoss: true/);
 assert.match(patched,/e\.legend = true;[^\n]*\n    e\.pkmsvvRiftBoss = true/);
 assert.match(reward,/&& G\.DEX_BY\?\.\[e\.dex\]\?\.leg \? e\.dex : 0/);
 new vm.Script(patched);new vm.Script(reward);
});

test('Undiscovered Rift Pokémon receive only 1.5x weight within the chosen rarity; repeats remain possible',()=>{
 const {G,api,add}=fixture();
 for(let id=10;id<=18;id++)add(id,3);
 const locked=18;G.PKMSVVDexDefeats={unlocked:(_s,id)=>id!==locked};
 assert.equal(api.UNDISCOVERED_WEIGHT,1.5);
 const n=10500;let newCount=0,oldCount=0;
 for(let i=0;i<n;i++){
  const p=api.pick(null,rolls(.9,(i+.5)/n));
  assert.equal(p.rarity,3);
  if(p.dex===locked)newCount++;else oldCount++;
 }
 assert.equal(newCount,1500);assert.equal(oldCount,9000);
 // Completing the Dex neither blocks Rift nor alters rarity; equal weights.
 G.PKMSVVDexDefeats.unlocked=()=>true;
 const counts={};
 for(let i=0;i<1000;i++){
  const p=api.pick(null,rolls(.9,(i+.5)/1000));counts[p.dex]=(counts[p.dex]||0)+1;
 }
 assert.equal(Object.keys(counts).length,10);
 assert.ok(Object.values(counts).every(v=>v===100));
 // Ownership is never used to choose rarity or allow other generations.
 G.PKMSVVDexDefeats.unlocked=()=>false;
 assert.equal(api.pick(null,rolls(.2499)).rarity,4);
 assert.equal(api.pick(null,rolls(.25)).rarity,3);
});
