'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),R=require('../src/pkmsvv-legendary-raid-rewards-qa.js');
const id=n=>n.toString(16).padStart(32,'0');
const profile=()=>({pkmsvvChapter10Done:true,owned:{},shiny:{}});
const clear=(s,dex,variant,n,roll=.99,reason='win')=>R.planClear(s,{dex,variant,reason,receipt:id(n),roll});
function apply(s,p){assert.ok(p);if(p.grant){s.owned[p.grant.dex]??={at:1,from:p.grant.from};if(p.grant.shiny)s.shiny[p.grant.dex]={at:1,from:p.grant.from};}R.writeLedger(s,p.ledger);}
test('first Normal clear unlocks only that species after Chapter 10 and a real success intent',()=>{
 const s=profile(),before=JSON.stringify(s);s.pkmsvvChapter10Done=false;
 assert.equal(clear(s,150,'normal',1),null);s.pkmsvvChapter10Done=true;
 assert.equal(clear(s,150,'shiny',1),null);assert.equal(clear(s,150,'normal',1,.01,'quit'),null);
 assert.equal(clear(s,151,'normal',1),null);assert.equal(JSON.stringify(s),before);
 const p=clear(s,150,'normal',1);assert.equal(p.grant,null);assert.equal(p.unlocked,true);
 assert.equal(JSON.stringify(s),before);apply(s,p);
 assert.equal(s.owned[150],undefined);assert.equal(R.discovered(s,150),true);assert.equal(R.validateProfile(s)[150].unlockOnly,true);
 assert.equal(clear(s,150,'normal',2),null);assert.equal(clear(s,384,'normal',1),null);
 assert.equal(clear(s,384,'shiny',2),null);
 assert.equal(R.progress(s,150).clears,0);
});
test('5 percent success, species-specific guarantee at 15 wins, failures and duplicates do not progress',()=>{
 const s=profile();s.owned={150:{at:1},384:{at:1}};
 for(let n=1;n<=14;n++){
  const p=clear(s,150,'shiny',n);assert.equal(p.grant,null);apply(s,p);
  assert.equal(clear(s,150,'shiny',n),null);
 }
 assert.equal(R.progress(s,150).nextGuaranteed,true);assert.equal(R.progress(s,384).clears,0);
 assert.equal(clear(s,150,'shiny',15,.99,'lost'),null);
 const p=clear(s,150,'shiny',15);assert.equal(p.guaranteed,true);assert.equal(p.grant.shiny,true);apply(s,p);
 assert.equal(R.progress(s,150).collected,true);assert.equal(clear(s,150,'shiny',16,.01),null);
 const ray=clear(s,384,'shiny',16,.049);assert.deepEqual(ray.grant,{dex:384,shiny:true,from:'legendary-raid'});
});
test('existing lawful ownership qualifies, divergent histories and corrupt receipts are rejected',()=>{
 const s=profile();s.owned[150]={at:1};
 const first=clear(s,150,'shiny',1,.05);assert.equal(first.grant,null);apply(s,first);
 const old=JSON.parse(JSON.stringify(s[R.KEY]));apply(s,clear(s,150,'shiny',2));
 assert.equal(R.retains(s[R.KEY],old),true);assert.equal(R.retains(old,s[R.KEY]),false);
 const branch=profile();branch.owned[150]={at:1};apply(branch,clear(branch,150,'shiny',3));
 assert.equal(R.retains(s[R.KEY],branch[R.KEY]),false);
 assert.throws(()=>R.validate({150:{normal:id(1),hunts:[{id:id(1),won:false}]}}),/Invalid/);
 assert.throws(()=>R.validate({150:{normal:null,hunts:Array.from({length:15},(_,i)=>({id:id(i+1),won:false}))}}),/Invalid/);
 s.shiny[150]={at:1};assert.equal(clear(s,150,'shiny',4,.01),null);
});

test('native transactional grant intent rolls back collection and receipt on failed commit',()=>{
 const s=profile();
 let fails=true,commits=0;
 const db={save:s,guest:false,mode:'local',grant(d,from){s.owned[d]={at:1,from};},grantShiny(d,from){if(s.shiny[d])return false;s.shiny[d]={at:1,from};return true;}};
 const shop={transaction(kind,fn,draft){assert.equal(kind,'legendary-raid-clear');assert.equal(draft,s);const before=JSON.parse(JSON.stringify(s));try{const result=fn(s);if(!result||fails)throw Error('storage');commits++;return result;}catch(_){for(const k of Object.keys(s))delete s[k];Object.assign(s,before);return null;}}};
 const q={dex:150,variant:'normal',reason:'win',receipt:id(30),roll:.9},before=JSON.stringify(s);
 assert.equal(R.settle(s,q,db,shop),null);assert.equal(JSON.stringify(s),before);
 fails=false;const win=R.settle(s,q,db,shop);assert.equal(win.award,null);assert.equal(win.unlocked,true);assert.equal(s.owned[150],undefined);assert.equal(commits,1);
 assert.equal(R.settle(s,q,db,shop).unchanged,true);assert.equal(commits,1);
 const shiny={dex:150,variant:'shiny',reason:'win',receipt:id(31),roll:0};
 const got=R.settle(s,shiny,db,shop);assert.equal(got.award.shiny,true);assert.equal(commits,2);
 assert.equal(R.settle(s,shiny,db,shop).unchanged,true);assert.equal(commits,2);
 const lost={...shiny,receipt:id(32),reason:'lost'};assert.equal(R.settle(s,lost,db,shop).unchanged,true);
});

test('actual random encounters unlock Normal without granting, award Shiny without another roll',()=>{
 const s=profile(),q=(dex,variant,n,extra={})=>R.planClear(s,{dex,variant,receipt:id(n),reason:'win',encounter:true,...extra});
 assert.equal(q(150,'shiny',100,{reason:'lost'}),null);
 apply(s,q(150,'normal',100));
 assert.equal(s.owned[150],undefined);assert.equal(s.shiny[150],undefined);assert.equal(R.discovered(s,150),true);
 const firstShiny=profile();const direct=q(384,'shiny',118,{roll:.999});assert.equal(direct.grant.shiny,true);apply(firstShiny,direct);assert.equal(R.discovered(firstShiny,384),true);
 const old=JSON.parse(JSON.stringify(s[R.KEY]));
 for(let n=101;n<=114;n++){const p=q(150,'normal',n);assert.equal(p.grant,null);apply(s,p);assert.equal(q(150,'normal',n),null);}
 assert.deepEqual(R.pityDexes(s),[150]);assert.equal(R.progress(s,384).clears,0);
 assert.equal(q(150,'normal',115),null);
 const final=q(150,'shiny',115,{roll:.999});assert.equal(final.grant.shiny,true);assert.equal(final.guaranteed,true);apply(s,final);
 assert.equal(R.retains(s[R.KEY],old),true);assert.deepEqual(R.pityDexes(s),[]);assert.equal(q(150,'shiny',116),null);
 s.owned[384]={at:1};const ray=q(384,'shiny',117,{roll:.999});assert.equal(ray.grant.shiny,true);
});

test('expanded species receipts are independent and preserve old history without schema migration',()=>{
 const s=profile();apply(s,clear(s,150,'normal',200));const old=JSON.parse(JSON.stringify(s[R.KEY]));
 let n=201;
 for(const dex of R.DEXES.filter(d=>d!==150)){
  const req={dex,variant:'normal',reason:'win',receipt:id(n++),encounter:true};
  const p=R.planClear(s,req);assert.equal(p.grant,null);assert.equal(p.unlocked,true);apply(s,p);assert.equal(s.owned[dex],undefined);
  const q=R.planClear(s,{...req,variant:'shiny',receipt:id(n++)});assert.equal(q.grant.shiny,true);apply(s,q);
  assert.equal(R.planClear(s,req),null);
 }
 assert.equal(R.retains(R.validateProfile(s),old),true);assert.equal(Object.keys(R.validateProfile(s)).length,27);
 assert.deepEqual(Object.keys(s[R.KEY]).sort(),['150','384']);assert.equal(Object.keys(s[R.EXPANSION_KEY]).length,25);
 assert.equal(R.progress(s,150).clears,0);
});

test('expanded rewards use a separate field and reject cross-field duplicates or misplaced rows',()=>{
 const s=profile();apply(s,clear(s,150,'normal',301));const old=JSON.stringify(s[R.KEY]);
 apply(s,clear(s,144,'normal',302));assert.equal(JSON.stringify(s[R.KEY]),old);assert.ok(s[R.EXPANSION_KEY][144]);
 const bad=structuredClone(s);bad[R.EXPANSION_KEY][144].normal=id(301);assert.throws(()=>R.validateProfile(bad),/Invalid/);
 const misplaced=structuredClone(s);misplaced[R.KEY][144]=misplaced[R.EXPANSION_KEY][144];delete misplaced[R.EXPANSION_KEY][144];
 assert.throws(()=>R.validateProfile(misplaced),/Invalid/);
 const legacyOnly=profile();apply(legacyOnly,clear(legacyOnly,384,'normal',303));assert.equal(legacyOnly[R.EXPANSION_KEY],undefined);
 const newer=structuredClone(s);apply(newer,clear(newer,144,'shiny',304,0));
 assert.equal(R.retains(R.validateProfile(newer),R.validateProfile(s)),true);
});

test('Rewarded native Raid coins include repeat random clears without changing Pokemon ownership; duplicate and save rollback guarded',()=>{
 const s=profile();let fail=false;
 const db={save:s,guest:false,mode:'local',grant(d,from){s.owned[d]={at:1,from};},grantShiny(d,from){s.shiny[d]={at:1,from};return true;}};
 const shop={transaction(kind,fn){const old=JSON.parse(JSON.stringify(s));try{const r=fn(s);if(!r||fail)throw Error('save');return r;}catch(_){for(const k of Object.keys(s))delete s[k];Object.assign(s,old);return null;}}};
 const q={dex:150,variant:'normal',reason:'win',receipt:id(999),encounter:true,coinReward:true};
 assert.equal(R.settle(s,q,db,shop).coopCoins,200);assert.equal(s.pkmsvvCoopLab.coopCoins,200);assert.equal(s.owned[150],undefined);assert.equal(R.discovered(s,150),true);
 assert.equal(R.settle(s,q,db,shop).unchanged,true);assert.equal(s.pkmsvvCoopLab.coopCoins,200);
 const shiny={...q,variant:'shiny',receipt:id(1000)};
 fail=true;const before=JSON.stringify(s);assert.equal(R.settle(s,shiny,db,shop),null);assert.equal(JSON.stringify(s),before);
 fail=false;assert.equal(R.settle(s,shiny,db,shop).coopCoins,300);assert.ok(s.shiny[150]);
 assert.equal(R.settle(s,{...q,receipt:id(1001)},db,shop).coopCoins,200);assert.equal(s.pkmsvvCoopLab.coopCoins,700);
 assert.equal(R.settle(s,{...q,receipt:id(1002),reason:'quit'},db,shop).unchanged,true);assert.equal(s.pkmsvvCoopLab.coopCoins,700);
 const old=structuredClone(s);delete old.pkmsvvRaidCoinReceipts;assert.equal(R.coinRetains(old,s),false);
 assert.throws(()=>require('../src/pkmsvv-progression-merge.js').apply(structuredClone(old),old,s));
});

test('Raid incubation is atomic with the rewarded clear receipt; retry once and ignore practice/loss',()=>{
 const s=profile();s.pkmsvvIncubator={eggs:{'egg-1':{kills:10}},active:'egg-1'};let fail=true;
 const db={save:s,guest:false,mode:'local',grant(d,from){s.owned[d]={at:1,from};}};
 const shop={transaction(kind,fn){const old=JSON.parse(JSON.stringify(s));try{const r=fn(s);if(!r||fail)throw Error('save');return r;}catch(_){for(const k of Object.keys(s))delete s[k];Object.assign(s,old);return null;}}};
 const previous=global.G;global.G={PKMSVVBigUpdateQA:{creditMatchEggProgress(d,ids,kills){assert.deepEqual(ids,['egg-1']);assert.equal(kills,1);d.pkmsvvIncubator.eggs['egg-1'].kills++;return 1;}}};
 try{
  const q={dex:150,variant:'normal',reason:'win',receipt:id(2001),encounter:true,coinReward:true,eggSlots:['egg-1']};
  assert.equal(R.settle(s,q,db,shop),null);assert.equal(s.pkmsvvIncubator.eggs['egg-1'].kills,10);
  fail=false;assert.equal(R.settle(s,q,db,shop).eggProgress,1);assert.equal(s.pkmsvvIncubator.eggs['egg-1'].kills,11);
  assert.equal(R.settle(s,q,db,shop).unchanged,true);assert.equal(s.pkmsvvIncubator.eggs['egg-1'].kills,11);
  assert.equal(R.settle(s,{...q,receipt:id(2002),reason:'lost'},db,shop).unchanged,true);
  // The legacy species ledger may still record a legitimate non-coin clear.
  // The incubator specifically must not advance without the rewarded-clear receipt.
  assert.equal(R.settle(s,{...q,receipt:id(2003),coinReward:false},db,shop).eggProgress,undefined);
  assert.equal(s.pkmsvvIncubator.eggs['egg-1'].kills,11);
 }finally{if(previous===undefined)delete global.G;else global.G=previous;}
});

test('only valid awarded normal or Shiny Raid receipts unlock discovery for every boss; never mutate defeat history',()=>{
 const s=profile();s.pkmsvvDefeatedDex={25:true};let n=4000;
 for(const d of R.DEXES){
  assert.equal(R.discovered(s,d),false);
  const p=clear(s,d,'normal',n++);apply(s,p);
  assert.equal(R.discovered(s,d),true);
 }
 assert.deepEqual(s.pkmsvvDefeatedDex,{25:true});
 assert.equal(R.discovered({...s,pkmsvvChapter10Done:false},249),false);
 const malformed=JSON.parse(JSON.stringify(s));malformed[R.EXPANSION_KEY][249].normal='bad';assert.equal(R.discovered(malformed,249),false);
 const onlyHunt=profile();onlyHunt.owned[249]={at:1};apply(onlyHunt,clear(onlyHunt,249,'shiny',n++,.99));assert.equal(R.discovered(onlyHunt,249),false);
 apply(onlyHunt,clear(onlyHunt,249,'shiny',n++,0));assert.equal(R.discovered(onlyHunt,249),true);
});
test('legacy Raid Box repair is idempotent and atomic; existing copies and balances remain unchanged',()=>{
 const s=profile();s.owned[249]={at:1,from:'legendary-raid'};s.owned[150]={at:1,from:'legendary-raid'};
 R.writeLedger(s,{249:{normal:id(5001),hunts:[]},150:{normal:id(5003),hunts:[]}});
 apply(s,clear(s,249,'shiny',5002,0));
 // Also verify a new unlock-only receipt never materializes a Normal.
 apply(s,clear(s,384,'normal',5004));s.pkmsvvBoxSchema=1;s.pkmsvvBox=[{id:'existing',dex:150,shiny:false,rank:4}];s.pkmsvvCoopLab={coopCoins:200};s.coins=12345;
 const boxApi={validBox:x=>Array.isArray(x.pkmsvvBox),listLegacy:x=>Object.keys(x.owned).flatMap(d=>[false,true].filter(sh=>!sh||x.shiny[d]).map(sh=>({id:'b1-'+d+'-'+(sh?'s':'n'),dex:Number(d),shiny:sh,rank:0,natureId:'hardy',abilitySlot:0})))};
 const box2={valid:boxApi.validBox,MAX_SAVE_CHARS:1400000},db={save:s,mode:'local'};let fail=true,commits=0;
 const shop={transaction(kind,fn,draft){assert.equal(kind,'legendary-raid-box-repair');const old=JSON.parse(JSON.stringify(draft));try{const res=fn(draft);if(fail||!res)throw Error('storage');commits++;return res;}catch(_){for(const k of Object.keys(draft))delete draft[k];Object.assign(draft,old);return null;}}};
 const old=JSON.stringify(s);assert.equal(R.repairBox(s,db,shop,boxApi,box2),null);assert.equal(JSON.stringify(s),old);
 fail=false;assert.deepEqual(R.repairBox(s,db,shop,boxApi,box2),{ok:true,restored:2});
 assert.equal(s.pkmsvvBox.length,3);assert.equal(s.pkmsvvBox[0].rank,4);assert.deepEqual(s.pkmsvvBox.slice(1).map(x=>[x.dex,x.shiny]),[[249,false],[249,true]]);
 const after=JSON.stringify(s);assert.deepEqual(R.repairBox(s,db,shop,boxApi,box2),{ok:true,restored:0});assert.equal(JSON.stringify(s),after);assert.equal(commits,1);
 assert.equal(s.coins,12345);assert.equal(s.pkmsvvCoopLab.coopCoins,200);assert.deepEqual(s[R.EXPANSION_KEY],JSON.parse(old)[R.EXPANSION_KEY]);
});

test('unlock-only receipt is permanent and never materializes a Normal, even after acquiring a Shiny',()=>{
 const s=profile();apply(s,clear(s,249,'normal',6001));
 assert.equal(R.discovered(s,249),true);assert.equal(s.owned[249],undefined);
 apply(s,clear(s,249,'shiny',6002,0));s.pkmsvvBoxSchema=1;s.pkmsvvBox=[];
 assert.deepEqual(R.missingBoxAwards(s),[{dex:249,shiny:true}]);
 const old=R.validateProfile(s),changed=structuredClone(old);delete changed[249].unlockOnly;
 assert.equal(R.retains(changed,old),false);
 const M=require('../src/pkmsvv-progression-merge.js');const altered=structuredClone(s);delete altered[R.EXPANSION_KEY][249].unlockOnly;
 assert.throws(()=>M.apply(structuredClone(altered),altered,s));
});
