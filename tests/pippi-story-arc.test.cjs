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
