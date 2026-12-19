'use strict';
const test=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const core=require('../src/v4/prestige-core.cjs'),src=fs.readFileSync(path.join(__dirname,'../src/v4/box-preview.js'),'utf8');
function fixture(){
 const items=[{id:'b1-25-n',dex:25,shiny:false},{id:'b1-25-s',dex:25,shiny:true}];
 const s={pkmsvvBox:items,pkmsvvChapter10Done:true};
 const G={PKMSVVPrestigeV4:core,PKMSVVBoxHub:{valid:x=>x===s,item:(x,id)=>x.pkmsvvBox.find(y=>y.id===id)}};
 vm.runInNewContext(src,{G});return {s,items,api:G.PKMSVVV4BoxPreview};
}
test('Preview binds individual identity and real Rank, without creating or mutating data',()=>{
 const {s,items,api}=fixture(),before=JSON.stringify(s);
 a.equal(api.status(s,items[0],4).eligible,false);a.equal(api.status(s,items[0],5).eligible,true);
 a.equal(api.status(s,items[1],5).instanceId,'b1-25-s');a.equal(api.status(s,items[0],5).level,0);
 a.equal(JSON.stringify(s),before);
 s.pkmsvvV4Prestige={'b1-25-n':{...core.create('b1-25-n'),level:7}};
 const saved=JSON.stringify(s);
 a.equal(api.status(s,items[0],5).bonusBP,350);a.equal(api.status(s,items[1],5).bonusBP,0);
 a.equal(JSON.stringify(s),saved);
});
test('Malformed or mismatched records and unmigrated profiles fail closed',()=>{
 const {s,items,api}=fixture();
 s.pkmsvvV4Prestige={'b1-25-n':core.create('b1-25-s')};
 a.equal(api.status(s,items[0],5),null);
 a.equal(api.status({},items[0],5),null);
 s.pkmsvvV4Prestige=[];a.equal(api.status(s,items[0],5),null);
});
test('V4 installer is opt-in only and rejects public or unrelated CI',()=>{
 const {install}=require('../scripts/v4-install-preview.cjs');
 a.equal(install('/missing',{}),false);
 for(const env of [{PKMSVV_V4_PREVIEW:'1'},{PKMSVV_V4_PREVIEW:'1',PKMSVV_LAN_BUILD:'1',GITHUB_REF:'refs/heads/main'},{PKMSVV_V4_PREVIEW:'1',PKMSVV_LAN_BUILD:'1',PKMSVV_PUBLIC_WEB_APPROVED:'1'}])a.throws(()=>install('/missing',env),/isolated/);
});
test('Captured review inventory distinguishes IDs from proven implementations',()=>{
 const r=require('../data/v4/skill-review-20261215.json');
 a.equal(r.installedCount,281);a.equal(r.referenceCount,442);a.equal(r.exactMatches,278);a.equal(r.candidates.length,164);
 a.deepEqual(r.localOnly,['ember','giga-drain','leaf-storm']);a.equal(r.importAllowed,false);
 a.equal(r.strictProfileAudit.verified,76);a.equal(r.strictProfileAudit.reviewRequired.length,29);
 a.equal(new Set(r.candidates.map(x=>x.id)).size,164);a.ok(r.candidates.every(x=>x.status==='review-required'));
});

test('Prestige store commits individual progress and rolls back failed writes',()=>{
 const {s,items}=fixture();let fail=false,commits=0,rank=5;
 const G={PKMSVVPrestigeV4:core,DB:{save:s,commit:()=>{commits++;return !fail;}},PKMSVVBoxHub:{valid:x=>x===s,item:(x,id)=>x.pkmsvvBox.find(y=>y.id===id),rankOverview:()=>({rank})}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/v4/prestige-store.js'),'utf8'),{G});
 const api=G.PKMSVVV4PrestigeStore,id=items[0].id,event={id:'run1',instanceId:id,targetLevel:1,task:'defeats',mode:'explore',amount:500};
 rank=4;a.equal(api.recordLocalRun(event),false);rank=5;
 fail=true;a.equal(api.recordLocalRun(event),false);a.equal(Object.hasOwn(s,'pkmsvvV4Prestige'),false);
 fail=false;a.equal(api.recordLocalRun(event),true);a.equal(api.recordLocalRun(event),false);
 a.equal(api.advance(id),false);
 a.equal(api.recordLocalRun({...event,id:'run2',task:'arena-win',mode:'arena-ai',amount:1}),true);
 a.equal(api.recordLocalRun({...event,id:'run3',task:'explore-clear',amount:1}),true);
 a.equal(api.advance(id),false);
 s.pkmsvvV4Tower={schema:1,met:true,highest:10,claimed:[10],points:9};
 a.equal(api.advance(id),false);s.pkmsvvV4Tower.points=10;
 const before=JSON.stringify(s);fail=true;a.equal(api.advance(id),false);a.equal(JSON.stringify(s),before);
 fail=false;a.equal(api.advance(id),true);a.equal(s.pkmsvvV4Tower.points,0);a.equal(s.pkmsvvV4Prestige[id].level,1);a.equal(s.pkmsvvV4Prestige[items[1].id],undefined);
 a.equal(api.recordLocalRun(event),false);a.equal(api.advance('missing'),false);
});

test('Arena receipt binds final individual, consumes once, rejects loss, cancellation and changed save',()=>{
 const {s,items}=fixture(),p={};let serial=0;
 const G={PKMSVVPrestigeV4:core,DB:{save:s,commit:()=>true},PKMSVVBoxHub:{valid:x=>x===s,item:(x,id)=>x.pkmsvvBox.find(y=>y.id===id),rankOverview:()=>({rank:5})}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/v4/prestige-store.js'),'utf8'),{G,crypto:{randomUUID:()=> 'arena-'+(++serial)}});
 const api=G.PKMSVVV4PrestigeStore,id=items[0].id,other=items[1].id;
 a.equal(api.beginArena(p,id),true);a.equal(api.finishArena(p,other,true),false);
 a.equal(api.beginArena(p,id),true);a.equal(api.finishArena(p,id,false),false);
 a.equal(api.beginArena(p,id),true);api.cancelArena(p);a.equal(api.finishArena(p,id,true),false);
 a.equal(api.beginArena(p,id),true);a.equal(api.finishArena(p,id,true),true);
 a.equal(api.finishArena(p,id,true),false);a.equal(s.pkmsvvV4Prestige[id].progress[1],1);
 a.equal(s.pkmsvvV4Prestige[other],undefined);
});

test('Raid Prestige binds active individual and rejects duplicate, loss, LAN and changed save',()=>{
 const {s,items}=fixture();let active=items[0],serial=0,fail=false;
 const G={PKMSVVPrestigeV4:core,DB:{save:s,commit:()=>!fail},Coop:{active:false},PKMSVVBoxHub:{valid:x=>x===s,item:(x,id)=>x.pkmsvvBox.find(y=>y.id===id),active:()=>active,rankOverview:()=>({rank:5})}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/v4/prestige-store.js'),'utf8'),{G,crypto:{randomUUID:()=> 'raid-'+(++serial)}});
 const api=G.PKMSVVV4PrestigeStore,p={dex:25,shiny:false},id=items[0].id;
 s.pkmsvvV4Prestige={[id]:{...core.create(id),level:2}};
 a.equal(api.beginRaid(p,s),true);a.equal(api.finishRaid(p,false),false);
 a.equal(api.beginRaid(p,s),true);G.Coop.active=true;a.equal(api.finishRaid(p,true),false);G.Coop.active=false;
 a.equal(api.beginRaid(p,s),true);G.DB.save={};a.equal(api.finishRaid(p,true),false);G.DB.save=s;
 a.equal(api.beginRaid(p,s),true);const before=JSON.stringify(s);fail=true;a.equal(api.finishRaid(p,true),false);a.equal(JSON.stringify(s),before);fail=false;
 a.equal(api.beginRaid(p,s),true);a.equal(api.finishRaid(p,true),true);a.equal(api.finishRaid(p,true),false);
 a.equal(s.pkmsvvV4Prestige[id].progress[0],1);a.equal(s.pkmsvvV4Prestige[id].progress[2],1);
 active=items[1];a.equal(api.beginRaid(p,s),false);p.shiny=true;a.equal(api.beginRaid(p,s),true);a.equal(api.finishRaid(p,true),true);
 a.equal(s.pkmsvvV4Prestige[items[1].id].progress[0],1);a.equal(s.pkmsvvV4Prestige[id].progress[0],1);
});

test('individual combat stats apply once in eligible modes, including max level, never LAN or the other skin',()=>{
 const {s,items}=fixture(),id=items[0].id;
 let rank=5;
 const G={PKMSVVPrestigeV4:core,DB:{save:s},Coop:{active:false},PKMSVVBoxHub:{valid:x=>x===s,item:(x,id)=>x.pkmsvvBox.find(y=>y.id===id),active:()=>items[0],rankOverview:()=>({rank})}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/v4/prestige-store.js'),'utf8'),{G,crypto:{randomUUID:()=> 'stats'}});
 const api=G.PKMSVVV4PrestigeStore,actor=()=>({dex:25,shiny:false,hp:500,maxHp:1000,atkMul:1.5});
 for(const level of [0,1,7,100]){
  s.pkmsvvV4Prestige={[id]:{...core.create(id),level}};
  for(const begin of [p=>api.beginArena(p,id),p=>api.beginTower(p,s),p=>api.beginExplore(s,p),p=>api.beginRaid(p,s)]){
   const p=actor();begin(p);begin(p);
   a.equal(p.maxHp,1000+level*5);a.equal(p.hp,Math.round(500*(1+level*.005)));a.ok(Math.abs(p.atkMul-1.5*(1+level*.005))<1e-8);
  }
 }
 for(const key of ['remote','lanBot','shiny']){const p=actor();p[key]=true;api.beginTower(p,s);a.equal(p.maxHp,1000);}
 const p=actor();G.Coop.active=true;api.beginExplore(s,p);G.Coop.active=false;
 rank=4;api.beginTower(p,s);a.deepEqual(p,actor());
});

test('4.1 old CS100 data, local Tower party, awakening timers and one revival',()=>{
 const {s,items}=fixture(),it=items[0];
 s.pkmsvvV4Prestige={[it.id]:{...core.create(it.id),level:100}};
 const snapshot=JSON.stringify(s);
 const G={DB:{save:s},PKMSVVPrestigeV4:core,Coop:{active:true},V4Tower:{active:true},Social:{room:{}},
  PKMSVVBoxHub:{valid:()=>true,item:()=>it,active:()=>it,rankOverview:()=>({rank:5})}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/v4/prestige-store.js'),'utf8'),{G});
 const api=G.PKMSVVV4PrestigeStore;
 for(let i=0;i<2;i++){
  const p={dex:25,hp:100,maxHp:1000,atkMul:1,slowT:2};
  G.Game={player:p};api.beginTower(p,s);api.beginTower(p,s);
  a.equal(p.maxHp,1500);a.equal(p.spdMul,1.15);a.equal(p.critChance,.05);a.equal(p.cdMul,.95);a.equal(p.csCrit,1.25);
  let saved=0;
  const ctx={save(){saved++},getTransform(){return {a:2}}};
  a.equal(api.beginHalo(ctx,p),true);a.match(ctx.shadowColor,/^hsl/);a.ok(ctx.shadowBlur>0);
  s.csHideFX=true;a.equal(api.beginHalo(ctx,p),false);delete s.csHideFX;
  a.equal(api.beginHalo(ctx,{...p}),false);a.equal(saved,1);
  api.tick(p,5);a.equal(p.hp,165);a.equal(p.slowT,0);a.equal(api.incoming(p),.46);
  a.equal(api.outgoing(p,{boss:true}),2.25);api.tick(p,12);a.equal(api.incoming(p),.92);
  api.tick(p,77);a.equal(api.outgoing(p,{}),1);api.tick(p,1);a.equal(api.outgoing(p,{}),1.8);
  p.hp=0;a.ok(api.revive(p));a.equal(p.hp,450);p.hp=0;a.equal(api.revive(p),false);
  a.equal(JSON.stringify(s),snapshot);
 }
});
test('Prestige card is collapsed by default: only header, level bar and bonus stay outside the details block',()=>{
 const src=fs.readFileSync(path.join(__dirname,'../src/v4/box-preview.js'),'utf8');
 a.match(src,/className='v4-more'/);
 a.match(src,/host=more/);
 const head=src.slice(src.indexOf("const heading="),src.indexOf("const more="));
 a.doesNotMatch(head,/fold\(/,'guide/rewards must not be built before the collapsed block');
 a.doesNotMatch(src,/fold\(el,/);
});
