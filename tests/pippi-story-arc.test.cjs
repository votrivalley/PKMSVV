'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const P=require('../src/pkmsvv-pippi.js');
const source=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-story.js'),'utf8');
const G={};vm.runInNewContext(source.replace(' let lines=[],idx=0',' G.__storyScript=chapters;\n let lines=[],idx=0'),{G});
const scripts=G.__storyScript;
test('Visible Chapter 5 reunites the actual cousin before recognition for every gameplay starter',()=>{
 assert.ok(scripts.reveal.some(l=>l.pippi&&/Em họ|em họ/.test(l.text[0])));
 for(const key of ['chapter1','chapter2','chapter3']){
  assert.ok(scripts[key].some(l=>l.pippi&&/em|Em/.test(l.text[0])));
  assert.ok(!scripts[key].some(l=>l.cousin||/nhận lộn người rồi|Từ nay ní là bạn tui/.test(l.text[0])));
 }
 const reunion=scripts.chapter5.findIndex(l=>l.cousin===true),recognition=scripts.chapter5.findIndex(l=>/nhận lộn người rồi/.test(l.text[0])),training=scripts.chapter5.findIndex(l=>/Gọi Em Họ/.test(l.text[0]));
 assert.ok(reunion>=0&&reunion<recognition&&recognition<training);
 assert.ok(Object.values(scripts).flat().every(l=>!l.pikachuOnly&&!l.legacyOnly),'single canonical story');
 const ending=scripts.chapter10;
 assert.equal(ending.filter(l=>l.pippiFinal).length,2);
 assert.ok(ending.some(l=>l.speaker[0]==='Arceus'));assert.ok(ending.at(-1).text[0].includes('HẾT — Chương 10'));
});
test('Chapter 5 scene plus Bond 4 and a point; old levels and other skills preserved',()=>{
 const s={starter:25,partner:25,pkmsvvChapter3Seen:true,pkmsvvPippi:{xp:54}};
 assert.equal(P.mistakenCousin(s),true);
 const before=JSON.stringify(s);
 assert.deepEqual(P.train(s,'cousin',()=>{throw Error('must not write');}),{ok:false,reason:'locked-story'});
 assert.equal(JSON.stringify(s),before);
 assert.equal(P.train(s,'heal',()=>true).ok,true);
 s.pkmsvvChapter5Seen=true;
 assert.equal(P.mistakenCousin(s),false);assert.equal(P.cousinStoryReady(s),true);
 assert.equal(P.train(s,'cousin',()=>true).level,1);
 assert.equal(P.train({pkmsvvChapter5Seen:true,pkmsvvPippi:{xp:5}},'cousin',()=>true).reason,'locked');
 const legacy={starter:1,pkmsvvChapter10Done:true,pkmsvvPippi:{xp:14,training:{cousin:2}}};
 assert.equal(P.cousinStoryReady(legacy),true);assert.equal(P.mistakenCousin(legacy),false);assert.equal(P.data(legacy).training.cousin,2);
});
test('Actual HP-loss rolls respect story even for stored training and QA; preserve old level',()=>{
 const s={starter:25,pkmsvvPippi:{xp:14,training:{cousin:2}}};
 const pl={x:100,y:100,hp:90,maxHp:100};
 const foe={x:110,y:100,dead:false,applyStun(v){this.stun=v;}};
 const G={DB:{save:s},PKMSVVQuickRegion:{active:true},Game:{state:'playing',player:pl,st:{time:20}},EnemyMgr:{all:()=>[foe]}};
 const r=P.newRun(pl,20);
 for(const qa of [false,true]){G.PKMSVV_PIPPI_COUSIN_QA_100=qa;assert.equal(P.rollCousinOnHit(G,r,pl,100,90,()=>0).reason,'locked-story');}
 assert.equal(foe.stun,undefined);assert.equal(s.pkmsvvPippi.training.cousin,2);
 G.PKMSVV_PIPPI_COUSIN_QA_100=false;s.pkmsvvChapter5Seen=true;
 assert.equal(P.rollCousinOnHit(G,r,pl,100,90,()=>.099).triggered,true);assert.equal(foe.stun,1.1);
});
test('Pre-reunion speech is canonical for all gameplay starters; changes only after reunion',()=>{
 const s={starter:25,partner:150},g={DB:{save:s}};
 for(const event of ['intro','heal','buff','slow','shield','revive','boss','chest','danger','cheer']){
  const vi=P.speechPool(g,event).lines,en=P.speechPool(g,event,true).lines;
  assert.ok(vi.some(l=>/anh|em/i.test(l[1])),event);assert.notEqual(vi[0][1],en[0][1]);
 }
 const early=P.speechPool(g,'heal').lines[0][1];
 s.pkmsvvChapter5Seen=true;assert.notEqual(P.speechPool(g,'heal').lines[0][1],early);
 s.starter=54;s.partner=150;delete s.pkmsvvChapter5Seen;assert.equal(P.mistakenCousin(s),true);
 assert.equal(P.speechPool(g,'heal').lines[0][1],early);
 s.pkmsvvChapter10Done=true;assert.equal(P.mistakenCousin(s),false);
 assert.equal(P.mistakenCousin(null),false);
});

test('canonical starter migration is additive, idempotent, and does not touch an unstarted profile',()=>{
 const ctx={G:{PKMSVVBox:require('../src/pkmsvv-box-stage1.js')},console};
 vm.runInNewContext(source,ctx);
 const S=ctx.G.PKMSVVStory;
 const blank={starter:null,partner:null,owned:{},shiny:{}};
 assert.equal(S.canonicalStarterPatch(blank),null);
 const old={starter:54,partner:150,partnerShiny:true,created:17,owned:{54:{at:1},150:{at:2}},shiny:{150:{at:2}},coins:90,pkmsvvChapter5Seen:true};
 const oldBox=ctx.G.PKMSVVBox.migrate(old).save;
 const before=JSON.stringify(oldBox);
 const next=S.canonicalStarterPatch(oldBox,100);
 assert.equal(JSON.stringify(oldBox),before);
 assert.equal(next.starter,25);assert.equal(next.owned[25].from,'starter');
 assert.equal(next.owned[25].at,17);assert.deepEqual(next.owned[54],oldBox.owned[54]);
 assert.equal(next.pkmsvvBox.length,oldBox.pkmsvvBox.length+1);
 assert.equal(next.pkmsvvBox.at(-1).id,'b1-25-n');
 const oldSelected=oldBox.pkmsvvSelectedInstanceId,oldTeam=JSON.stringify(oldBox.pkmsvvTeam6);
 let writes=0;
 ctx.G.DB={save:oldBox,commit:()=>{writes++;return false;}};
 assert.equal(S.migrateStarter(),false);assert.equal(JSON.stringify(oldBox),before);
 ctx.G.DB.commit=()=>{writes++;return true;};assert.equal(S.migrateStarter(),true);
 assert.equal(oldBox.starter,25);assert.equal(oldBox.partner,150);assert.equal(oldBox.partnerShiny,true);
 assert.equal(oldBox.pkmsvvSelectedInstanceId,oldSelected);assert.equal(JSON.stringify(oldBox.pkmsvvTeam6),oldTeam);
 assert.equal(S.migrateStarter(),false);assert.equal(writes,2);assert.equal(S.canonicalStarterPatch(oldBox),null);
 assert.equal(oldBox.coins,90);assert.equal(oldBox.pkmsvvChapter5Seen,true);
 const hasPika={...old,owned:{...old.owned,25:{at:9}}};
 assert.equal(Object.keys(S.canonicalStarterPatch(hasPika)).join(','),'starter');
 const broken={...old,pkmsvvBoxSchema:99};assert.throws(()=>S.canonicalStarterPatch(broken),/Unrecognized/);
});
test('Pippi chat mute defaults off, is device local, and never disables Explore eligibility or support logic',()=>{
 const player={hp:30,maxHp:100,dead:false};
 let muted=false;const G={Settings:{get:k=>k==='pkmsvvMutePippiExplore'?muted:undefined},Game:{state:'playing',player},PKMSVVQuickRegion:{active:true}};
 assert.equal(P.chatMuted({}),false);assert.equal(P.chatMuted(G),false);
 muted=true;assert.equal(P.chatMuted(G),true);assert.equal(P.eligible(G),true);
 assert.equal(P.heal(player,4),true);assert.ok(player.hp>30);
});
