'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {plan,verifyBytes,cachedBytes,browserPolicy}=require('../scripts/import-winter-costumes-qa.cjs');
const lock=require('../data/qa/winter-costumes-pinned-685936d8b4.json'),policy=require('../src/pkmsvv-winter-costume-policy.cjs');
const {create}=require('../src/pkmsvv-winter-costume-runtime.cjs'),vm=require('node:vm');
test('pin: 7 normal, 3 real shiny, 69 usable source actions; no fabricated Faint',()=>{
 const forms=plan();assert.equal(forms.length,7);assert.equal(forms.filter(f=>f.shinyReady).length,3);assert.equal(forms.reduce((n,f)=>n+f.records.length,0),69);
 const f=forms.find(f=>f.dex===234);assert.deepEqual(f.fallback,['Faint']);assert.equal(f.native.a.Faint,undefined);
 const bad=structuredClone(lock);bad.forms[0].assets[0].path='/bad.png';assert.throws(()=>plan(bad));assert.throws(()=>verifyBytes(forms[0].records[0],Buffer.alloc(32)));
 const G={};vm.runInNewContext(browserPolicy(),{G});assert.ok(G.PKMSVVWinterCostumePolicy.unlocked({pkmsvvWinterCalendar2026:{4:'a'.repeat(32)}},'gorro-piplup'));
});
function setup(dex=393,shiny=false){
 const f=plan().find(x=>x.dex===dex),skin=policy.catalog.find(s=>s.dex===dex),rows={};const s={created:1,owned:{[dex]:{at:1}},shiny:{[dex]:{at:2}},pkmsvvWinterCalendar2026:{[skin.unlock.day]:('a'.repeat(32))}};
 const g={w:24,h:32,n:2,r:8,d:[5,5],ax:12,ay:25},p={dex,shiny,scale:2,hp:20,baseAtk:7,r:8,anim:{dex,shiny,cur:'Attack',frame:1,t:0,dir:3,scale:2}},calls=[];
 class Anim{constructor(dex,scale,shiny){Object.assign(this,{dex,scale,shiny});}draw(ctx,x,y,opts){calls.push({dex:this.dex,shiny:this.shiny,cur:this.cur,frame:this.frame,dir:this.dir,scale:this.scale});}}
 const G={DB:{save:s,mode:'local'},Game:{state:'ui',player:p},DEX_BY:{[dex]:{}},SPRITE_META:{[f.spriteId]:f.native},PKMSVV_WINTER_COSTUME_ART:{[f.id]:{...f,verified:true}},PKMSVVQuickRegion:{active:true},Sprites:{Animator:Anim,hasShiny:()=>f.shinyReady,preload:()=>Promise.resolve(),sheet:()=>({ready:true}),animMeta:(id,k,sh)=>id===dex?g:(sh?f.native.sa[k]:f.native.a[k])}};
 const storage={getItem:k=>rows[k]||null,setItem:(k,v)=>rows[k]=v,removeItem:k=>delete rows[k]},api=create(G,policy,storage);return {api,s,G,p,calls,f,storage};
}
test('wear/undo profile-scoped visual preference, never modifies save or unlock',()=>{
 const {api,s,G,f}=setup(),before=JSON.stringify(s);
 assert.ok(api.wear(s,393,false,true));assert.equal(api.preview({dex:393,shiny:false}),f.spriteId);assert.equal(api.preview({dex:393,shiny:true}),393);assert.equal(JSON.stringify(s),before);
 const copy={...s,created:2};G.DB.save=copy;assert.equal(api.selected(copy,393),null);G.DB.save=s;assert.ok(api.wear(s,393,false,false));assert.equal(api.preview({dex:393,shiny:false}),393);
});
test('draw uses separate visual animator, preserves native timing/identity and suppresses powers/coop/evolution',()=>{
 const {api,s,G,p,calls,f}=setup();assert.ok(api.wear(s,393,false,true));assert.ok(api.begin(s,p,null));G.Game.state='playing';
 const before=JSON.stringify(p);assert.ok(api.draw(p,{},0,0,{}));assert.equal(calls[0].dex,f.spriteId);assert.equal(JSON.stringify(p),before);
 p._megaActive=true;assert.equal(api.draw(p,{},0,0,{}),false);p._megaActive=false;assert.ok(api.draw(p,{},0,0,{}));
 p._pkmsvvSpecialPowerActive='gigantamax';assert.equal(api.draw(p,{},0,0,{}),false);delete p._pkmsvvSpecialPowerActive;
 G.Coop={active:true};assert.equal(api.draw(p,{},0,0,{}),false);G.Coop.active=false;
 p.dex=394;assert.equal(api.draw(p,{},0,0,{}),false);p.dex=393;G.Sprites.sheet=()=>({ready:false});assert.equal(api.draw(p,{},0,0,{}),false);
});
test('Stantler uses unchanged original Faint, Shiny cannot borrow Normal',()=>{
 const {api,s,G,p}=setup(234);assert.equal(api.wear(s,234,true,true),false);assert.ok(api.wear(s,234,false,true));assert.ok(api.begin(s,p,null));G.Game.state='playing';p.anim.cur='Faint';assert.equal(api.draw(p,{},0,0,{}),false);
});

test('reviewed cache rejects altered bytes, missing entries are not implicitly trusted',()=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'winter-pinned-'));
 try{
  const row=plan()[0].records[0];
  assert.equal(cachedBytes(row,dir),null);
  const file=path.join(dir,row.path.replace(/^\/assets\/pokemon\//,''));fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,Buffer.alloc(row.bytes));assert.throws(()=>cachedBytes(row,dir),/pinned image changed/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
