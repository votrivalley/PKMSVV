'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../src/cloudflare/save-guardian.js'),'utf8');
const SAVE='ps.save.pkmsvv_offline',HEAD='pkmsvv.safe.v1.pkmsvv_offline.';
function save(){return {name:'QA',stats:{runs:9,bestTime:490},owned:{25:{at:1},6:{at:2}},shiny:{25:{at:3}},
 coins:3000,tickets:{t1:4,t10:1},megaStones:{lucarionite:1},megaForms:{lucariomega:true},
 pkmsvvBerry:{bag:{oran:4,sitrus:2},used:{oran:true},rescueWins:3},pkmsvvChapter7Seen:true,
 pkmsvvChapter9Seen:true,arenas:{pkmChampion:{seals:{Kanto:true},trophies:{Kanto:true}}},
 arenaGacha:{points:400,pulls:7}};}
function setup(initial=save(),extra={}){
 const data=new Map(Object.entries(extra));if(initial)data.set(SAVE,JSON.stringify(initial));
 const events={},writes=[];
 const storage={getItem:k=>data.has(k)?data.get(k):null,
  setItem(k,v){data.set(k,String(v));writes.push(k)},removeItem(k){data.delete(k)}};
 const window={addEventListener(n,fn){events[n]=fn}};
 const document={hidden:false,addEventListener(n,fn){events[n]=fn}};
 vm.runInNewContext(src,{window,document,localStorage:storage,
  Date,Math,JSON,console,setInterval(){}});
 return {guardian:window.PKMSVVSaveGuardian,data,events,writes};
}
test('v2 journal logs only committed snapshots and exposes immutable metadata rather than full save payload',()=>{
 const h=setup(),g=h.guardian;
 assert.equal(g.journal().length>=0,true);
 const old=save(),next=structuredClone(old);
 next.coins=1200;next.tickets.t1=2;next.pkmsvvBerry.bag.oran=2;
 h.data.set(SAVE,JSON.stringify(next));
 const ticket=g.beginTransaction('berry-purchase');
 assert.ok(ticket);
 assert.equal(g.snapshot(),false,'unfinished purchase cannot replace latest');
 assert.deepEqual(JSON.parse(h.data.get(HEAD+'latest')),old);
 assert.equal(g.endTransaction(ticket,true),true);
 assert.deepEqual(JSON.parse(h.data.get(HEAD+'latest')),next);
 const log=g.journal().at(-1);
 assert.ok(log.type.includes('transaction:berry-purchase'));
 assert.equal(log.balances.find(x=>x.name==='PokéCoins').delta,-1800);
 assert.ok(!JSON.stringify(log).includes('lucarionite'),'journal stores summaries, not raw save content');
 assert.equal(g.endTransaction(ticket,true),false,'transaction can close only once');
});
test('v2 previews permanent chapter loss and tickets, Berry, Mega Stone balance without autoselecting richer snapshot',()=>{
 const h=setup(),g=h.guardian,a=save(),b=structuredClone(a);
 b.coins=20000;b.tickets.t1=0;b.pkmsvvBerry.bag.oran=0;b.megaStones={};
 b.pkmsvvChapter7Seen=false;b.pkmsvvChapter9Seen=false;
 const diff=g.compare(JSON.stringify(a),JSON.stringify(b));
 assert.equal(diff.compatible,true);assert.equal(diff.risk,true);
 assert.ok(diff.chapters.lost.includes('pkmsvvChapter9Seen'));
 assert.ok(diff.balances.some(x=>x.name==='Vé x1'&&x.delta===-4));
 assert.ok(diff.balances.some(x=>x.name==='Berry trong túi'&&x.delta<0));
 assert.ok(diff.balances.some(x=>x.name==='Đá Mega'&&x.delta<0));
 assert.ok(diff.balances.some(x=>x.name==='PokéCoins'&&x.delta>0));
 assert.equal(g.regress(JSON.stringify(a),JSON.stringify(b)),true);
 const spent=structuredClone(a);spent.coins=1;spent.tickets.t1=0;spent.pkmsvvBerry.bag.oran=0;
 assert.equal(g.regress(JSON.stringify(a),JSON.stringify(spent)),false,'legal consumption must not be rejected');
});
test('explicit manual restore preserves current valid save before replacing it and never chooses biggest inventory',()=>{
 const a=save(),b=structuredClone(a);b.coins=100;b.tickets.t1=0;
 const h=setup(a,{[HEAD+'previous']:JSON.stringify(b)}),g=h.guardian;
 const choices=g.previewRecovery();
 assert.equal(choices.length,2);
 assert.equal(choices[1].available,true);
 assert.equal(choices[1].comparison.balances.find(x=>x.name==='PokéCoins').delta,-2900);
 assert.equal(g.restoreSnapshot('previous',false).ok,false,'must not restore without explicit consent');
 assert.deepEqual(JSON.parse(h.data.get(SAVE)),a);
 assert.equal(g.restoreSnapshot('previous',true).ok,true);
 assert.deepEqual(JSON.parse(h.data.get(SAVE)),b);
 assert.deepEqual(JSON.parse(h.data.get('pkmsvv.safe.v2.pkmsvv_offline.prerestore')),a);
 assert.equal(g.journal().at(-1).type,'manual-restore');
});
test('corrupt primary can recover from v1 snapshot, never from unverified larger inventory',()=>{
 const a=save(),h=setup(null,{[SAVE]:'CORRUPT',[HEAD+'latest']:JSON.stringify(a)});
 assert.deepEqual(JSON.parse(h.data.get(SAVE)),a);
 assert.equal(h.guardian.journal().some(x=>x.type==='recovery-invalid-primary'),true);
});
test('Save UI requires visible comparison and cannot silently overwrite imported save if preimport backup fails',()=>{
 const src=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-save-ui.js'),'utf8');
 assert.match(src,/await reviewRestore\(current,save,\{replaceProfile,revised\}\)/);
 assert.match(src,/Tiến trình & cờ chương/);
 assert.match(src,/Vật phẩm và số dư \(chỉ cảnh báo\)/);
 assert.match(src,/pkmsvv.preimport.previous/);
 assert.match(src,/function mountGuardianDetails/);
 assert.match(src,/Lịch sử thay đổi Save/);
 assert.match(src,/Hai bản Save dự phòng/);
 assert.match(src,/guardian\.restoreSnapshot\(slot,true\)/);
 assert.match(src,/guardian\?\.beginTransaction/);
 assert.match(src,/location.reload\(\)/);
});

test('committed purchase is journaled once; failed or pending DB transaction cannot replace safe latest',async()=>{
 const initial=save(),data=new Map([[SAVE,JSON.stringify(initial)]]),events={};
 const storage={getItem:k=>data.get(k)||null,setItem(k,v){data.set(k,String(v))}};
 const G={DB:{commit(){return true}}},window={addEventListener(k,fn){events[k]=fn}};
 const document={hidden:false,addEventListener(k,fn){events[k]=fn}};
 vm.runInNewContext(src,{G,window,document,localStorage:storage,
  Date,Math,JSON,console,setInterval(){}});
 const guardian=window.PKMSVVSaveGuardian;
 assert.equal(G.DB._pkmsvvGuardianV2Hook,true);
 const next=structuredClone(initial);next.coins=650;next.tickets.t1=2;
 data.set(SAVE,JSON.stringify(next));G.DB.commit();
 assert.deepEqual(JSON.parse(data.get(HEAD+'latest')),next);
 assert.equal(guardian.journal().at(-1).type,'db-commit');
 const count=guardian.journal().length;
 G.DB.commit();assert.equal(guardian.journal().length,count,'unchanged save creates no duplicate journal row');
 G.DB.commit=()=>false;
 const failure=structuredClone(next);failure.coins=100;data.set(SAVE,JSON.stringify(failure));
 assert.equal(G.DB.commit(),false);
 assert.equal(guardian.journal().length,count,'false commit does not create new transaction');
 const token=guardian.beginTransaction('shop');
 assert.ok(token);assert.equal(guardian.snapshot(),false);
 assert.deepEqual(JSON.parse(data.get(HEAD+'latest')),next);
 guardian.endTransaction(token,false);
});

test('Guardian is bundled in PC, Android and Web and Cloudflare preloader cannot initialize it twice',()=>{
 const prep=fs.readFileSync(path.join(__dirname,'../scripts/prepare-game.cjs'),'utf8');
 const build=fs.readFileSync(path.join(__dirname,'../scripts/patch-save-guardian-v2.cjs'),'utf8');
 assert.match(prep,/patch-save-guardian-v2\.cjs/);
 assert.match(build,/pkmsvv-save-guardian\.js/);
 assert.match(build,/pkmsvv-save-ui\.js/);
 assert.match(src,/if\(window\.PKMSVVSaveGuardian\?\.compare\)return;/);
});

test('asynchronous DB commit is never logged before confirmation or after a rejected result',async()=>{
 const initial=save(),data=new Map([[SAVE,JSON.stringify(initial)]]),callbacks=[],events={};
 const storage={getItem:k=>data.get(k)||null,setItem(k,v){data.set(k,String(v))}};
 const G={DB:{commit(){return new Promise(resolve=>callbacks.push(resolve))}}};
 const window={addEventListener(k,fn){events[k]=fn}};
 vm.runInNewContext(src,{G,window,document:{hidden:false,addEventListener(k,fn){events[k]=fn}},
  localStorage:storage,Date,Math,JSON,console,setInterval(){}});
 const guardian=window.PKMSVVSaveGuardian,count=guardian.journal().length;
 const after=structuredClone(initial);after.coins=700;
 data.set(SAVE,JSON.stringify(after));
 const done=G.DB.commit();assert.equal(guardian.journal().length,count);
 callbacks.shift()(false);assert.equal(await done,false);
 assert.equal(guardian.journal().length,count);
 const approved=G.DB.commit();callbacks.shift()(true);assert.equal(await approved,true);
 assert.equal(guardian.journal().at(-1).type,'db-commit');
});
test('manual restore refuses to overwrite the only good save when pre-restore backup fails',()=>{
 const initial=save(),older=structuredClone(initial);older.coins=30;
 const data=new Map([[SAVE,JSON.stringify(initial)],[HEAD+'previous',JSON.stringify(older)]]);
 const storage={getItem:k=>data.get(k)||null,
  setItem(k,v){if(k.endsWith('.prerestore'))throw Error('quota');data.set(k,String(v))}};
 const window={addEventListener(){}};
 vm.runInNewContext(src,{window,document:{hidden:false,addEventListener(){}},
  localStorage:storage,Date,Math,JSON,console,setInterval(){}});
 assert.equal(window.PKMSVVSaveGuardian.restoreSnapshot('previous',true).ok,false);
 assert.deepEqual(JSON.parse(data.get(SAVE)),initial);
});

test('Guardian recovery preview refuses lost or replaced winter gift receipt while allowing spent balances',()=>{
 const {guardian:g}=setup(),a=save(),b=structuredClone(a);
 a.pkmsvvWinterCalendar2026={1:'a'.repeat(32)};b.pkmsvvWinterCalendar2026={1:'a'.repeat(32),2:'b'.repeat(32)};b.coins=1;
 assert.equal(g.compare(JSON.stringify(a),JSON.stringify(b)).risk,false);
 assert.equal(g.compare(JSON.stringify(b),JSON.stringify(a)).risk,true);
 b.pkmsvvWinterCalendar2026={1:'c'.repeat(32)};
 assert.equal(g.compare(JSON.stringify(a),JSON.stringify(b)).risk,true);
 b.pkmsvvWinterCalendar2026={99:'c'.repeat(32)};
 assert.equal(g.compare(JSON.stringify(a),JSON.stringify(b)).risk,true);
});

test('Guardian detects missing Raid receipt and Shiny pity history without treating legal spending as loss',()=>{
 const {guardian:g}=setup(),a=save();a.pkmsvvChapter10Done=true;a.owned[150]={at:1};
 a.pkmsvvLegendaryRaidV1={150:{normal:'a'.repeat(32),hunts:[]}};
 const b=structuredClone(a);b.pkmsvvLegendaryRaidV1[150].hunts.push({id:'b'.repeat(32),won:false});b.coins=1;
 assert.equal(g.regress(JSON.stringify(a),JSON.stringify(b)),false);
 assert.equal(g.regress(JSON.stringify(b),JSON.stringify(a)),true);
 assert.equal(g.compare(JSON.stringify(b),JSON.stringify(a)).risk,true);
 const c=structuredClone(b);c.pkmsvvLegendaryRaidV1[150].hunts[0].won=true;
 assert.equal(g.compare(JSON.stringify(b),JSON.stringify(c)).risk,true);
});

test('Guardian protects legacy plus expanded Raid receipts and refuses cross-field reuse',()=>{
 const a=save(),R=require('../src/pkmsvv-legendary-raid-rewards-qa.js');a.pkmsvvChapter10Done=true;a.owned[150]={at:1};a.owned[144]={at:2};
 a[R.KEY]={150:{normal:'a'.repeat(32),hunts:[]}};
 a[R.EXPANSION_KEY]={144:{normal:'b'.repeat(32),hunts:[]}};
 const h=setup(a),g=h.guardian,b=structuredClone(a);b[R.EXPANSION_KEY][144].hunts.push({id:'c'.repeat(32),won:false});b.coins=1;
 assert.equal(g.regress(JSON.stringify(a),JSON.stringify(b)),false);
 assert.equal(g.regress(JSON.stringify(b),JSON.stringify(a)),true);
 const corrupt=structuredClone(b);corrupt[R.EXPANSION_KEY][144].hunts[0].id='a'.repeat(32);
 assert.equal(g.regress(JSON.stringify(a),JSON.stringify(corrupt)),true);
 const missing=structuredClone(b);delete missing[R.EXPANSION_KEY];
 assert.equal(g.compare(JSON.stringify(b),JSON.stringify(missing)).risk,true);
 h.data.set(SAVE,JSON.stringify(b));g.snapshot('raid-expanded-fixture');assert.deepEqual(JSON.parse(h.data.get(HEAD+'latest')),b);
 h.data.set(SAVE,JSON.stringify(missing));assert.equal(g.snapshot('raid-expanded-loss'),false);assert.deepEqual(JSON.parse(h.data.get(HEAD+'latest')),b);
});

test('save and giftcode screens are independent; explicit import adaptation is scoped to file restore',()=>{
 const ui=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-save-ui.js'),'utf8');
 const gift=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-giftcode.js'),'utf8');
 assert.doesNotMatch(ui,/PKMSVVGiftcode\?\.mount\(wrap\)/);
 assert.match(ui,/modal\.id='scr-pkmsvv-giftcode'/);
 assert.match(ui,/gift\.onclick=openGift/);
 assert.match(ui,/const incoming=validate\(await f\.text\(\)\)/);
 assert.match(ui,/prepareImportedSave\(incoming,current\)/);
 assert.match(gift,/#scr-pkmsvv-giftcode \[data-giftcode-input\]/);
});

test('explicit independent save replacement retains old archive and never mixes reward receipts',()=>{
 const a={...save(),created:100,coins:50000,pkmsvvGiftProfileV1:'a'.repeat(32),pkmsvvGiftClaimsV1:{'community-test':'1'.repeat(64)+':'+ '2'.repeat(32)},pkmsvvRaidCoinReceipts:{['3'.repeat(32)]:200},pkmsvvMegaCompensationV1:{schema:1,paid:{steelixite:200}}};
 const b={...save(),created:200,coins:263923,pkmsvvGiftProfileV1:'b'.repeat(32)};
 const h=setup(a),g=h.guardian,old=JSON.stringify(a),next=JSON.stringify(b);
 assert.equal(g.independentProfile(a,b),true);
 assert.equal(g.independentProfile(a,{...b,created:100}),false);
 assert.equal(g.independentProfile(a,{...b,pkmsvvGiftProfileV1:a.pkmsvvGiftProfileV1}),false);
 assert.equal(g.replaceImportedProfile(next,old,false).ok,false);
 assert.equal(g.replaceImportedProfile(next,'stale',true).reason,'changed');
 assert.equal(g.replaceImportedProfile(next,old,true).ok,true);
 assert.equal(h.data.get(SAVE),next);assert.equal(h.data.get(HEAD+'latest'),next);
 assert.equal(h.data.has(HEAD+'previous'),false);
 assert.equal(h.data.get('pkmsvv.preimport.pkmsvv_offline'),old);
 assert.equal(g.journal().at(-1).type,'manual-profile-replacement');
 const stale={...a};delete stale.pkmsvvGiftClaimsV1;
 assert.equal(g.replaceImportedProfile(JSON.stringify(stale),next,true).reason,'stale-profile');
 assert.equal(h.data.get(SAVE),next);
 assert.equal(g.replaceImportedProfile(old,next,true).ok,true);
 assert.equal(h.data.get(SAVE),old);
 assert.equal(h.data.get('pkmsvv.preimport.pkmsvv_offline'),next);
 assert.equal(h.data.get('pkmsvv.preimport.previous.pkmsvv_offline'),old);
});
test('independent import storage failure leaves original active save and snapshot intact',()=>{
 const a={...save(),created:100},b={...save(),created:200},old=JSON.stringify(a),next=JSON.stringify(b);
 const h=setup(a),data=new Map(h.data),storage={getItem:k=>data.has(k)?data.get(k):null,removeItem:k=>data.delete(k),setItem(k,v){if(k===HEAD+'latest'&&v===next)throw Error('quota');data.set(k,String(v));}};
 const window={addEventListener(){}};
 vm.runInNewContext(src,{window,document:{hidden:false,addEventListener(){}},localStorage:storage,Date,Math,JSON,console,setInterval(){}});
 assert.equal(window.PKMSVVSaveGuardian.replaceImportedProfile(next,old,true).reason,'storage');
 assert.equal(data.get(SAVE),old);assert.equal(data.get(HEAD+'latest'),old);
});

test('import preview ignores only save bookkeeping timestamp, not progress or receipt changes',()=>{
 const a={...save(),created:100,updated:200},h=setup(a),g=h.guardian,raw=JSON.stringify(a);
 assert.equal(g.sameImportState(raw,JSON.stringify({...a,updated:300})),true);
 assert.equal(g.sameImportState(raw,JSON.stringify({...a,updated:300,coins:a.coins+1})),false);
 assert.equal(g.sameImportState(raw,JSON.stringify({...a,updated:300,pkmsvvMegaCompensationV1:{schema:1,paid:{}}})),false);
 assert.equal(g.sameImportState(raw,JSON.stringify({...a,updated:300,pkmsvvGiftProfileV1:'a'.repeat(32)})),false);
 assert.equal(g.sameImportState(raw,'invalid'),false);
});
