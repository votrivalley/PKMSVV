'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const progression=require('../src/pkmsvv-regional-progression-qa.js');
const ownership=require('../src/pkmsvv-regional-ownership-qa.js');
const manifest=require('../data/qa/regional-forms-3ds-manifest.json');
function fixture(){
 const forms=manifest.packs.map(f=>({...f,shiny:!!f.sprite.sh}));
 let fail=false,writes=0;
 const s={coins:100000,owned:{37:{at:1}},shiny:{},pupg:{37:{atk:2}},pkmsvvRegionalOwnershipQA:{schema:1,entries:[]}};
 const G={DB:{save:s,mode:'local',commit(){writes++;return !fail;}},Game:{state:'ui'},
  PKMSVV_REGIONAL_FORMS_QA:{previewOnly:true,forms},PKMSVVRegionalActorsQA:{resolve(i){const f=forms.find(f=>f.id===i.formId&&f.baseDex===i.baseDex);if(!f)throw Error('bad form');return f;}},
  Moves:{BY_ID:{ice:{},snow:{}},startFor:()=> 'ice',poolFor:()=>['ice','snow']},
  Upgrades:{BY:{hp:{max:10},atk:{max:10},start:{max:1},ban:{max:3}},cost:(id,n)=>60*(n+1),perks:levels=>({hp:(levels.hp||0)*8})},
  GlobalPower:{combine:(per)=>per},PKMSVVBox2:{statBonus:(mon,x)=>({...mon,hp:mon.hp*(1+.06*x.rank)})}};
 G.PKMSVVRegionalOwnershipQA=ownership.forGame(G);
 G.PKMSVVRegionalProgressionQA=progression.forGame(G);
 function capture(formId=500037,shiny=false,receipt){const f=forms.find(f=>f.id===formId);return G.PKMSVVRegionalOwnershipQA.persistFixture({receipt:receipt||'regional:rank-unit:'+String(s.pkmsvvRegionalOwnershipQA.entries.length+1),baseDex:f.baseDex,formId,shiny});}
 return {G,s,api:G.PKMSVVRegionalProgressionQA,capture,fail:()=>{fail=true;},writes:()=>writes};
}
test('real ordinary exact-form copies pay 1+2+3+4+5; preserve frozen base, Shiny and other species',()=>{
 const f=fixture(),{s,api}=f;for(let i=0;i<16;i++)f.capture();f.capture(500037,true);f.capture(500038);
 const national=JSON.stringify({owned:s.owned,shiny:s.shiny,pupg:s.pupg});
 const costs=[];for(let rank=1;rank<=5;rank++){costs.push(api.rankState(s,500037).cost);assert.equal(api.rankUp(500037).rank,rank);if(rank===3)api.chooseRankBranch(500037,'offense');}
 const plan=api.rankState(s,500037);assert.deepEqual(costs,[1,2,3,4,5]);assert.equal(plan.used.length,15);assert.equal(plan.copies,1);assert(!plan.used.includes(plan.base));assert.equal(plan.branch,'offense');
 assert.throws(()=>api.rankUp(500037),/not enough/);
 assert.equal(api.rankState(s,500038).rank,0);assert.equal(JSON.stringify({owned:s.owned,shiny:s.shiny,pupg:s.pupg}),national);
 // A later UUID may sort before the old base. Never change the protected base.
 f.capture(500037,false,'regional:aaa-later-capture:1');assert.equal(api.rankState(s,500037).base,plan.base);
 assert.equal(api.rankState(s,500037).copies,2);
});
test('first ordinary + Shiny cannot rank; commit failures roll back the complete Rank purchase',()=>{
 const f=fixture();f.capture();f.capture(500037,true);assert(!f.api.rankState(f.s,500037).canRank);f.capture();
 const before=JSON.stringify(f.s);f.fail();assert.throws(()=>f.api.rankUp(500037),/save failed/);assert.equal(JSON.stringify(f.s),before);
});
test('same ordinary upgrade definitions/costs, isolated form keys, move preferences and coin rollback',()=>{
 const f=fixture(),{api,s,G}=f;f.capture();api.buyUpgrade(500037,'hp');assert.equal(s.coins,99940);assert.equal(api.actorPerks(500037,{}).hp,8);assert.equal(s.pupg[37].hp,undefined);
 api.buyUpgrade(500037,'start');api.setMovePreference(500037,'start','snow');assert.equal(G.Moves.startFor({dex:500037}),'snow');
 api.buyUpgrade(500037,'ban');api.setMovePreference(500037,'banned',['ice']);assert.deepEqual(G.Moves.poolFor({dex:500037}),['snow']);assert.deepEqual(G.Moves.poolFor({dex:37}),['ice','snow']);
 assert.throws(()=>api.setMovePreference(500037,'banned',['snow']),/invalid move/);
 G.Coop={active:true};assert.deepEqual(api.actorPerks(500037,{hp:1}),{hp:1});assert.equal(G.Moves.startFor({dex:500037}),'ice');G.Coop.active=false;
 const before=JSON.stringify(s);f.fail();assert.throws(()=>api.buyUpgrade(500037,'atk'),/save failed/);assert.equal(JSON.stringify(s),before);
});
test('forged receipt use (Shiny/another form/base) and malformed future schemas fail closed',()=>{
 const f=fixture();f.capture();f.capture(500037,true);f.capture(500038);
 for(const used of ['regional:rank-unit:1','regional:rank-unit:2','regional:rank-unit:3']){
  f.s[f.api.RANK_FIELD]={schema:1,forms:{500037:{rank:1,base:'regional:rank-unit:1',used:[used]}}};assert.throws(()=>f.api.rankState(f.s,500037),/Rank receipt/);
 }
 f.s[f.api.UPGRADE_FIELD]={schema:2,forms:{}};assert.throws(()=>f.api.upgradeState(f.s,500037),/schema/);
});

test('save merge keeps coherent move preferences and deliberate newer clears',()=>{
 const f=fixture();f.capture();f.api.buyUpgrade(500037,'start');f.api.buyUpgrade(500037,'ban');
 f.api.setMovePreference(500037,'start','snow');f.api.setMovePreference(500037,'banned',['ice']);
 const older=structuredClone(f.s);
 f.api.setMovePreference(500037,'banned',[]);f.api.setMovePreference(500037,'start',null);f.api.setMovePreference(500037,'banned',['snow']);
 const merged=structuredClone(f.s);f.api.mergeSave(merged,f.s,older);
 assert.equal(f.api.upgradeState(merged,500037).start,null);assert.deepEqual(f.api.upgradeState(merged,500037).banned,['snow']);
});

test('equal-rank merge retains a committed permanent branch and rejects divergent choices',()=>{
 const f=fixture();for(let i=0;i<7;i++)f.capture();for(let rank=1;rank<=3;rank++)f.api.rankUp(500037);
 const beforeBranch=structuredClone(f.s);f.api.chooseRankBranch(500037,'offense');
 const merged=structuredClone(beforeBranch);f.api.mergeSave(merged,beforeBranch,f.s);
 assert.equal(f.api.rankState(merged,500037).branch,'offense');
 const other=structuredClone(f.s);other[f.api.RANK_FIELD].forms[500037].branch='defense';
 assert.throws(()=>f.api.mergeSave(structuredClone(f.s),other,f.s),/conflicting Rank histories/);
});
