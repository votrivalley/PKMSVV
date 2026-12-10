'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{apply}=require('../src/pkmsvv-progression-merge.js');
const egg=(kills=0,dex=175)=>({dex,kills,region:1,from:'baby-egg',shiny:false});
const inc=(kills=0)=>({serial:1,active:'egg-1',eggs:{'egg-1':egg(kills)},hatched:{}});
test('legacy save does not erase newer feature data; no double-counting Mastery',()=>{
 const a={pkmsvvMastery:{25:20},pkmsvvEggEvolutions:{176:true},pkmsvvIncubator:inc(40)};
 const b={pkmsvvMastery:{25:10,7:30},pkmsvvEggEvolutions:{468:true}};
 const r=apply({},b,a);
 assert.deepEqual(r.pkmsvvMastery,{25:20,7:30});assert.deepEqual(r.pkmsvvEggEvolutions,{468:true,176:true});
 assert.deepEqual(r.pkmsvvIncubator,a.pkmsvvIncubator);assert.notEqual(r.pkmsvvIncubator,a.pkmsvvIncubator);
 assert.deepEqual(apply({}, {}, {}),{});
});
test('advanced incubation survives newer timestamp on an older snapshot and legitimate hatch remains spent',()=>{
 const old={pkmsvvIncubator:inc(100)},next={pkmsvvIncubator:inc(499)};
 assert.equal(apply({},old,next).pkmsvvIncubator.eggs['egg-1'].kills,499);
 const hatch={pkmsvvIncubator:{serial:1,active:null,eggs:{},hatched:{'egg-1':175}}};
 assert.deepEqual(apply({owned:{175:{at:1}}},old,hatch).pkmsvvIncubator,hatch.pkmsvvIncubator);
 assert.throws(()=>apply({},old,hatch),/PROGRESSION_CONFLICT/);
});
test('divergent egg IDs or pre-rolled shiny results are blocked, not merged or rerolled',()=>{
 const a={pkmsvvIncubator:inc(10)},b={pkmsvvIncubator:inc(20)};
 b.pkmsvvIncubator.eggs['egg-1'].dex=447;
 const merged={owned:{25:{at:1}}};const before=JSON.stringify(merged);
 assert.throws(()=>apply(merged,a,b),/PROGRESSION_CONFLICT/);assert.equal(JSON.stringify(merged),before);
 b.pkmsvvIncubator.eggs['egg-1'].dex=175;b.pkmsvvIncubator.eggs['egg-1'].shiny=true;
 assert.throws(()=>apply(merged,a,b),/PROGRESSION_CONFLICT/);
});
test('two incompatible concurrent histories and invalid old saves fail closed',()=>{
 const a={pkmsvvIncubator:inc(100)},b={pkmsvvIncubator:inc(20)};
 a.pkmsvvIncubator.serial=2;a.pkmsvvIncubator.eggs['egg-2']=egg(0,447);
 b.pkmsvvIncubator.serial=2;b.pkmsvvIncubator.eggs['egg-2']=egg(0,440);
 assert.throws(()=>apply({},a,b),/PROGRESSION_CONFLICT/);
 assert.throws(()=>apply({}, {pkmsvvMastery:{25:-1}}, {}),/PROGRESSION_CONFLICT/);
 const shiny={pkmsvvIncubator:inc(500)};shiny.pkmsvvIncubator.eggs['egg-1'].shiny=true;
 const hatch={pkmsvvIncubator:{serial:1,active:null,eggs:{},hatched:{'egg-1':175}}};
 assert.throws(()=>apply({owned:{175:{at:1}}},shiny,hatch),/PROGRESSION_CONFLICT/);
 assert.equal(apply({owned:{175:{at:1}},shiny:{175:{at:1}}},shiny,hatch).pkmsvvIncubator.hatched['egg-1'],175);
});

test('Co-op high water receipts survive stale save merge without summing or replay',()=>{
 const a={pkmsvvCoopProgress:{'room-A':{serial:3,at:100}}},b={pkmsvvCoopProgress:{'room-A':{serial:2,at:200},'room-B':{serial:1,at:300}}};
 const r=apply({},a,b);assert.deepEqual(r.pkmsvvCoopProgress,{'room-A':{serial:3,at:100},'room-B':{serial:1,at:300}});
 assert.throws(()=>apply({}, {pkmsvvCoopProgress:{bad:{serial:-1,at:10}}}, {}),/PROGRESSION_CONFLICT/);
});

test('upgraded incubators, long goals and pending rank credits survive merge without additive prizes',()=>{
 const a=inc(20);a.level=3;a.serial=2;a.extra=['egg-2'];a.eggs['egg-2']={...egg(750),goal:1000};a.prizes={'room-A.1':{count:2,claimed:[]}};
 const b=JSON.parse(JSON.stringify(a));b.prizes['room-A.1'].claimed=['egg-3'];b.serial=3;
 b.eggs['egg-3']={...egg(0,447),goal:1000,from:'egg-rush-baby',prize:'room-A.1'};
 assert.deepEqual(apply({}, {pkmsvvIncubator:a},{pkmsvvIncubator:b}).pkmsvvIncubator,b);
 const bad=JSON.parse(JSON.stringify(b));bad.prizes['room-A.1'].claimed=['egg-1'];
 assert.throws(()=>apply({}, {pkmsvvIncubator:bad},{}),/PROGRESSION_CONFLICT/);
 const conflict=JSON.parse(JSON.stringify(b));conflict.prizes={'room-B.1':{count:2,claimed:[]}};delete conflict.eggs['egg-3'].prize;conflict.eggs['egg-3'].from='baby-egg';
 assert.throws(()=>apply({}, {pkmsvvIncubator:b},{pkmsvvIncubator:conflict}),/PROGRESSION_CONFLICT/);
});

test('paid incubator upgrade cannot merge with an older higher wallet on a newer timestamp',()=>{
 const a={pkmsvvIncubator:inc(10),pkmsvvCoopLab:{coopCoins:120}};
 const b=JSON.parse(JSON.stringify(a));b.pkmsvvIncubator.level=2;b.pkmsvvCoopLab.coopCoins=0;
 assert.throws(()=>apply({},a,b),/PROGRESSION_CONFLICT/);
 assert.equal(apply({},b,a).pkmsvvIncubator.level,2);
});

test('Recruitment milestone counters and exact redeemed IDs survive stale merge and reject alternate claims',()=>{
 const a=inc(10);a.gacha={pulls:199,claimed:[]};
 const b=JSON.parse(JSON.stringify(a));b.gacha={pulls:200,claimed:['egg-2']};b.serial=2;
 b.eggs['egg-2']={...egg(0,447),goal:1000,from:'gacha-baby',gachaMilestone:100};
 assert.deepEqual(apply({}, {pkmsvvIncubator:a},{pkmsvvIncubator:b}).pkmsvvIncubator,b);
 const bad=JSON.parse(JSON.stringify(b));bad.eggs['egg-2'].gachaMilestone=200;
 assert.throws(()=>apply({}, {pkmsvvIncubator:bad},{}),/PROGRESSION_CONFLICT/);
 const different=JSON.parse(JSON.stringify(b));different.eggs['egg-2'].dex=175;
 assert.throws(()=>apply({}, {pkmsvvIncubator:b},{pkmsvvIncubator:different}),/PROGRESSION_CONFLICT/);
});

test('Blank TM receipt prevents legacy union resurrection and rejects divergent or rolled-back edit history',()=>{
 const a={ptm:{25:['surf','ice-beam']},pstart:{25:'surf'},bag:{blankTm:1},owned:{25:true}};
 const b=JSON.parse(JSON.stringify(a));
 const {eraseTM,recordTM}=require('../src/pkmsvv-progression-merge.js');
 eraseTM(b,{dex:25,move:'surf'});
 const merged=apply({ptm:{25:['surf','ice-beam']},pstart:{25:'surf'}},b,a);
 assert.deepEqual(merged.ptm[25],['ice-beam']);assert.equal(merged.pstart[25],undefined);
 assert.throws(()=>apply({},a,b),/PROGRESSION_CONFLICT/);
 const other=JSON.parse(JSON.stringify(a));eraseTM(other,{dex:25,move:'ice-beam'});
 assert.throws(()=>apply({},b,other),/PROGRESSION_CONFLICT/);
 const re=JSON.parse(JSON.stringify(b));re.ptm[25].push('surf');recordTM(re,{dex:25,move:'surf',instance:null,legacy:true,action:'teach'});
 assert.ok(apply({ptm:{25:['surf','ice-beam']}},re,b).ptm[25].includes('surf'));
});

test('paid power unlock cannot disappear into a newer pre-purchase Arena wallet',()=>{
 const before={arenaGacha:{points:200}},after={arenaGacha:{points:100},pkmsvvPowerItems:{dynamax:true}};
 assert.throws(()=>apply({},before,after),/PROGRESSION_CONFLICT/);
 assert.deepEqual(apply(JSON.parse(JSON.stringify(after)),after,before),after);
 const second={arenaGacha:{points:0},pkmsvvPowerItems:{dynamax:true,'gigantamax:6':true}};
 assert.deepEqual(apply(JSON.parse(JSON.stringify(second)),second,after),second);
 assert.throws(()=>apply({}, {pkmsvvPowerItems:{dynamax:true,'gigantamax:25':true}},second),/PROGRESSION_CONFLICT/);
});

test('Winter calendar merge refuses stale and independent reward receipts',()=>{
 const a={pkmsvvWinterCalendar2026:{1:'a'.repeat(32)}},b={pkmsvvWinterCalendar2026:{1:'a'.repeat(32),2:'b'.repeat(32)}};
 assert.deepEqual(apply({},b,a).pkmsvvWinterCalendar2026,b.pkmsvvWinterCalendar2026);
 assert.throws(()=>apply({},a,b),/PROGRESSION_CONFLICT/);
 assert.throws(()=>apply({},a,{pkmsvvWinterCalendar2026:{1:'c'.repeat(32)}}),/PROGRESSION_CONFLICT/);
 assert.throws(()=>apply({}, {pkmsvvWinterCalendar2026:{25:'d'.repeat(32)}}, {}),/PROGRESSION_CONFLICT/);
 assert.throws(()=>apply({}, {pkmsvvWinterCalendar2026:{1:'a'.repeat(32),2:'a'.repeat(32)}}, {}),/PROGRESSION_CONFLICT/);
});

test('Raid receipts merge only compatible complete profiles; no additive pity or orphan grant',()=>{
 const base={pkmsvvChapter10Done:true,owned:{150:{at:1}},shiny:{},pkmsvvLegendaryRaidV1:{150:{normal:'a'.repeat(32),hunts:[]}}};
 const advanced=structuredClone(base);advanced.pkmsvvLegendaryRaidV1[150].hunts.push({id:'b'.repeat(32),won:false});
 assert.deepEqual(apply({},advanced,base).pkmsvvLegendaryRaidV1,advanced.pkmsvvLegendaryRaidV1);
 assert.throws(()=>apply({},base,advanced),/PROGRESSION_CONFLICT/);
 const branch=structuredClone(advanced);branch.pkmsvvLegendaryRaidV1[150].hunts[0].id='c'.repeat(32);
 assert.throws(()=>apply({},branch,advanced),/PROGRESSION_CONFLICT/);
 const orphan=structuredClone(advanced);orphan.pkmsvvLegendaryRaidV1[150].hunts[0].won=true;
 assert.throws(()=>apply({},orphan,base),/PROGRESSION_CONFLICT/);
});

test('expanded Raid history is an independent protected prefix, not a migration of the legacy key',()=>{
 const R=require('../src/pkmsvv-legendary-raid-rewards-qa.js');
 const a={pkmsvvChapter10Done:true,owned:{150:{at:1},144:{at:1}},shiny:{}};
 a[R.KEY]={150:{normal:'a'.repeat(32),hunts:[]}};a[R.EXPANSION_KEY]={144:{normal:'b'.repeat(32),hunts:[]}};
 const b=structuredClone(a);b[R.EXPANSION_KEY][144].hunts.push({id:'c'.repeat(32),won:false});
 const merged=apply({},b,a);assert.deepEqual(merged[R.KEY],a[R.KEY]);assert.deepEqual(merged[R.EXPANSION_KEY],b[R.EXPANSION_KEY]);
 assert.throws(()=>apply({},a,b),/PROGRESSION_CONFLICT/);
 const lost=structuredClone(b);delete lost[R.EXPANSION_KEY];assert.throws(()=>apply({},lost,b),/PROGRESSION_CONFLICT/);
 const reused=structuredClone(b);reused[R.EXPANSION_KEY][144].hunts[0].id='a'.repeat(32);assert.throws(()=>apply({},reused,a),/PROGRESSION_CONFLICT/);
 const misplaced=structuredClone(b);misplaced[R.KEY][144]=misplaced[R.EXPANSION_KEY][144];delete misplaced[R.EXPANSION_KEY][144];assert.throws(()=>apply({},misplaced,a),/PROGRESSION_CONFLICT/);
});

test('Confirmed national Pokédex discoveries are monotonic in a conservative save merge',()=>{const a={pkmsvvDefeatedDex:{25:true,33:true}},b={pkmsvvDefeatedDex:{25:true,34:true,33:false}};assert.deepEqual(apply({},b,a).pkmsvvDefeatedDex,{25:true,33:true,34:true});assert.deepEqual(apply({}, {},a).pkmsvvDefeatedDex,a.pkmsvvDefeatedDex);assert.throws(()=>apply({}, {pkmsvvDefeatedDex:{9999:true}},a),/PROGRESSION_CONFLICT/);});

test('Explore final clears are monotonic and distinct from 15-minute badges',()=>{const a={pkmsvvExploreFinals:{Kanto:true,Alola:true}},b={pkmsvvExploreFinals:{Kanto:false,Galar:true}};assert.deepEqual(apply({},b,a).pkmsvvExploreFinals,{Kanto:true,Alola:true,Galar:true});assert.deepEqual(apply({}, {},a).pkmsvvExploreFinals,a.pkmsvvExploreFinals);assert.equal(apply({}, {pkmsvvExploreSeals:{Kanto:true}},{}).pkmsvvExploreFinals,undefined);assert.throws(()=>apply({}, {pkmsvvExploreFinals:{Invalid:true}},a),/PROGRESSION_CONFLICT/);});

test('Rank cash sale receipts travel with newer wallet; stale and divergent histories cannot merge',()=>{
 const old={pkmsvvBox:[{id:'b2-9',dex:25}],coins:100};
 const sold={pkmsvvBox:[],coins:130,pkmsvvRankCashSales:{'b2-9':25}};
 assert.deepEqual(apply({...sold},sold,old).pkmsvvRankCashSales,{'b2-9':25});
 assert.throws(()=>apply({...old},old,sold),/PROGRESSION_CONFLICT/);
 const reintroduced={...sold,pkmsvvBox:old.pkmsvvBox};
 assert.throws(()=>apply({...reintroduced},reintroduced,sold),/PROGRESSION_CONFLICT/);
 assert.throws(()=>apply({...reintroduced},sold,old),/PROGRESSION_CONFLICT/);
 assert.throws(()=>apply({}, {...sold,pkmsvvRankCashSales:{'b2-9':6}},sold),/PROGRESSION_CONFLICT/);
});

test('Mega compensation receipt stays with the newer Arena wallet and rejects stale or divergent saves',()=>{
 const old={arenaGacha:{points:100},megaStones:{steelixite:1}},paid={...old,arenaGacha:{points:300},pkmsvvMegaCompensationV1:{schema:1,paid:{steelixite:200}}};
 assert.deepEqual(apply({...paid},paid,old).pkmsvvMegaCompensationV1,paid.pkmsvvMegaCompensationV1);
 assert.throws(()=>apply({...old},old,paid),/PROGRESSION_CONFLICT/);
 const spent={...paid,arenaGacha:{points:0}};assert.deepEqual(apply({...spent},spent,paid).pkmsvvMegaCompensationV1,paid.pkmsvvMegaCompensationV1);
 assert.throws(()=>apply({}, {...paid,pkmsvvMegaCompensationV1:{schema:1,paid:{}}},paid),/PROGRESSION_CONFLICT/);
 assert.throws(()=>apply({}, {...paid,pkmsvvMegaCompensationV1:{schema:1,paid:{steelixite:999}}},old),/PROGRESSION_CONFLICT/);
});
