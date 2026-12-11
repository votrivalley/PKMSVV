'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
function setup(overrides={}){
 const save={partner:25,starter:25,pkmsvvStorySeen:true,
  pkmsvvChapter1Seen:true,pkmsvvChapter2Seen:true,pkmsvvChapter3Seen:true,
  pkmsvvChapter5Seen:true,tickets:{t1:0,t10:0},arenas:{},...overrides};
 const messages=[];
 const G={I18n:{lang:'vi'},DB:{save,commit(){this.count=(this.count||0)+1}},
  UI:{toast:(str)=>messages.push(str)}};
 vm.runInNewContext(read('src/pkmsvv-story.js'),{G,console});
 return {G,save,api:G.PKMSVVStory,messages};
}
const result=(n=4)=>({standings:Array.from({length:n},(_,i)=>({uid:'user'+i})),finishedAt:720});
test('Chapter 5 requires Sống Sót + Sống Còn; skipped, quit and unranked runs do not count',()=>{
 const {api,save}=setup();
 assert.equal(api.multiplayerProgress().count,0);
 assert.equal(api.chapter6(()=>{}),false,'Arena cannot begin before required modes and Berry chapter');
 assert.equal(api.recordMultiplayerCompletion('coop',{time:5}),false);
 assert.equal(api.recordMultiplayerCompletion('coop',{time:300,abandoned:true}),false);
 assert.equal(api.recordMultiplayerCompletion('royale',{time:300}),false);
 assert.equal(api.recordMultiplayerCompletion('eggrush',{result:{standings:[],finishedAt:720}}),false);
 assert.equal(api.recordMultiplayerCompletion('unknown',{time:900,result:result()}),false);
 assert.equal(save.pkmsvvMultiplayerDone,undefined);
});
test('Valid Co-op and Royale results count even before Chapter 4, but cannot bypass Chapter 5/6',()=>{
 const {api,save}=setup({pkmsvvChapter3Seen:false,pkmsvvChapter5Seen:false});
 assert.equal(api.recordMultiplayerCompletion('coop',{time:5}),false,'instant exits do not count');
 assert.equal(api.recordMultiplayerCompletion('coop',{time:75,completed:true}),true);
 assert.equal(api.recordMultiplayerCompletion('royale',{time:180}),false,'an unranked room never counts');
 assert.equal(api.recordMultiplayerCompletion('royale',{time:180,result:result()}),true);
 assert.deepEqual(Array.from(api.multiplayerProgress().done),['coop','royale']);
 assert.equal(save.pkmsvvMultiplayerDone.coop,true);
 assert.equal(save.pkmsvvMultiplayerDone.royale,true);
 assert.equal(api.arenaUnlocked(),false,'two real modes cannot skip story chapters');
 assert.equal(api.chapter6(()=>{}),false,'Chapter 5 and Berry stay required');
 save.pkmsvvChapter3Seen=true;save.pkmsvvChapter5Seen=true;save.pkmsvvBerryChapterDone=true;
 assert.equal(api.arenaUnlocked(),false,'must view Chapter 7 Arena story');
 save.pkmsvvChapter6Seen=true;
 assert.equal(api.arenaUnlocked(),true,'earned modes survive chapter progress');
});
test('Only two genuine modes open Berry Chapter 6; using five distinct Berry types opens Arena Chapter 7',()=>{
 const {api,save,G}=setup();
 assert.equal(api.recordMultiplayerCompletion('eggrush',{time:720,result:result()}),true,'Egg Rush is optional');
 assert.equal(api.allMultiplayerCompleted(),false,'Egg Rush alone never counts');
 assert.equal(api.recordMultiplayerCompletion('coop',{time:90}),true);
 assert.equal(api.multiplayerProgress().count,1);
 assert.equal(api.chapter6(()=>{}),false);
 assert.equal(api.recordMultiplayerCompletion('royale',{time:180,result:result()}),true);
 assert.deepEqual(Array.from(api.multiplayerProgress().done),['coop','royale']);
 assert.equal(api.multiplayerProgress().total,2);
 assert.equal(api.allMultiplayerCompleted(),true);
 assert.equal(api.recordMultiplayerCompletion('eggrush',{result:result()}),false);
 assert.equal(api.chapter6(()=>{}),false,'two modes open Berry, NOT Arena');
 assert.equal(api.arenaUnlocked(),false,'cannot enter Arena before completing Berry');
 save.pkmsvvBerryChapterDone=true;
 assert.match(read('src/pkmsvv-story.js'),/allMultiplayerCompleted\(\)\|\|!G\.DB\.save\.pkmsvvBerryChapterDone/);
 // Scene completion is asynchronous in the actual UI. Simulate its persisted result.
 save.pkmsvvChapter6Seen=true;
 assert.equal(api.arenaUnlocked(),true);
 assert.equal(api.megaUnlocked(),false,'Arena never directly grants Mega');
 assert.equal(G.DB.count,4,'three saved mode milestones plus one-time Chapter 5 ticket reconciliation');
});
test('Chapter 7 requires the first earned Champion Crown Seal, not a cup',()=>{
 const {api,save}=setup({pkmsvvChapter6Seen:true,
  pkmsvvMultiplayerDone:{coop:true,royale:true,eggrush:true}});
 assert.equal(api.earnedChampion(),false);
 assert.equal(api.chapter7(()=>{}),false);
 assert.equal(api.megaUnlocked(),false);
 save.arenas.pkmChampion={trophies:{Kanto:true},seals:{}};
 assert.equal(api.earnedChampion(),false);
 assert.equal(api.megaUnlocked(),false);
 save.arenas.pkmChampion.seals.Kanto=true;
 assert.equal(api.earnedChampion(),true);
 assert.equal(api.megaUnlocked(),false,'seal unlocks chapter, not free Mega');
 save.pkmsvvChapter7Seen=true;
 assert.equal(api.megaUnlocked(),true);
});
test('Chapter 8 introduces Champion, one seal unlocks powers, actual activation completes Chapter 9, ten seals gate Chapter 10',()=>{
 const {save,api,G}=setup({pkmsvvChapter6Seen:true,pkmsvvChapter8IntroSeen:true});
 save.arenas.pkmChampion={seals:{Kanto:true},trophies:{Kanto:true}};
 assert.equal(api.megaUnlocked(),false);
 assert.equal(api.onChampionSeal(),false);
 assert.equal(api.megaUnlocked(),true,'one genuine seal is enough to open Mega Gacha');
 assert.equal(api.championSealCount(save),1);
 assert.equal(api.tenChampionCompleted(save),false);
 assert.equal(api.firstMegaUnlocked(save),false);
 G.PKMSVV_MEGA_CATALOG=[{dex:6,key:'charizardmegax',artReady:true}];
 G.PKMSVVMegaPhase3={isUnlocked:()=>true,isBattleReady:()=>false};
 assert.equal(api.onMegaUnlocked(),false,'owning a stone without battle-ready sprite is not a completed Mega');
 G.PKMSVVMegaPhase3.isBattleReady=f=>f.key==='charizardmegax';
 assert.equal(api.onMegaUnlocked(),false,'battle-ready stone still needs actual activation');
 assert.equal(api.chapter9Completed(),false);
 const f=G.PKMSVV_MEGA_CATALOG[0];f.spriteId=10006;
 G.PKMSVVMegaPhase3.publicCombatSupported=()=>true;
 const actor={dex:6,_megaActive:true,_megaFormSprite:10006};
 save.owned={6:{at:1}};G.Game={state:'playing',player:actor};
 assert.equal(api.onSpecialPowerUsed(actor,'mega',f),true);
 assert.equal(save.pkmsvvChapter9MegaDone,true);
 assert.equal(api.onSpecialPowerUsed(actor,'mega',f),false,'first power milestone pays only once');
 assert.equal(save.pkmsvvChapter10Pending,undefined);
 for(const region of ['Johto','Hoenn','Sinnoh','Unova','Kalos','Alola','Galar','Paldea','Votri Valley'])
  save.arenas.pkmChampion.seals[region]=true;
 assert.equal(api.tenChampionCompleted(save),true);
 assert.equal(api.onChampionSeal(),true);
 assert.equal(save.pkmsvvChapter10Pending,true);
 assert.notEqual(save.pkmsvvChapter10Done,true,'ten seals only unlock the boss');
});
test('Chapter 10 Rayquaza sky battle remains real gameplay and the main story has a final ending',()=>{
 const runtime=read('src/pkmsvv-champion-arena.js'),story=read('src/pkmsvv-story.js');
 assert.match(runtime,/function startSky\(/);
 assert.match(runtime,/target=G\.EnemyMgr\.add\(new G\.Enemy\(/);
 assert.match(runtime,/if\(stage==='sky'&&target\?\.dead\)\{finishSky\(true\)/);
 assert.match(story,/chapter10:\[/);
 assert.match(story,/pkmsvvRayquazaDefeated/);
 assert.match(story,/HẾT — Chương 10/);
 assert.match(story,/Ta là Arceus/);
 assert.match(story,/function endgameUnlocked/);
 assert.doesNotMatch(story,/save\.pkmsvvShadowBonusTeased\s*=\s*true/);
 const ending=story.slice(story.indexOf('  chapter10:['),story.indexOf('  reveal:['));
 assert.doesNotMatch(ending,/chưa phải hồi kết|Câu chuyện của mình chưa hết|chặng phiêu lưu kế tiếp|Shadow Mega Rayquaza flies/);
});
test('Old earned cups retain Arena entitlement; old story flags do not fabricate completed modes',()=>{
 const {api,save}=setup({pkmsvvChapter6Seen:true,pkmsvvMultiplayerDone:{}});
 assert.equal(api.arenaUnlocked(),false);
 assert.equal(api.allMultiplayerCompleted(),false);
 save.arenas.pkmChampion={trophies:{Johto:true},seals:{},rewards:{}};
 assert.equal(api.arenaUnlocked(),true,'existing Champion cup is grandfathered');
 assert.equal(api.megaUnlocked(),false);
});
test('Modes and chapters are merged across saves; game hooks run only at actual multiplayer end',()=>{
 const p=read('scripts/patch-champion-arena.cjs');
 for(const word of ['pkmsvvMultiplayerDone','pkmsvvChapter7Seen',
  'pkmsvvFinishedMode','recordMultiplayerCompletion','G.Coop.active',
  "G.Royale?.outcome","G.EggRush?.outcome"])
  assert.ok(p.includes(word),word);
 assert.match(p,/for\(const mode of \[/);
 assert.match(read('src/pkmsvv-champion-arena.js'),/allMultiplayerCompleted/);
 assert.match(read('src/pkmsvv-mega-lucario.js'),/pkmsvvChapter7Seen/);
 assert.match(read('src/pkmsvv-mega-phase3.js'),/pkmsvvChapter7Seen/);
 assert.match(read('src/pkmsvv-mega-entry.js'),/pkmsvvChapter7Seen/);
 const s=read('src/pkmsvv-story.js');
 assert.match(s,/chapter7:\[/);
 assert.doesNotMatch(s,/chapter8:\[|chapter9:\[/,'no invented Chapter 8/9 narrative');
});

test('Required modes never count fake completed matches as Berry chapter progress',()=>{
 const {save,api}=setup();
 save.pkmsvvMultiplayerDone={coop:true,royale:true};
 assert.equal(api.allMultiplayerCompleted(),true);
 assert.equal(api.chapter6(()=>{}),false);
 assert.equal(save.pkmsvvBerryChapterDone,undefined);
});
test('Endless Co-op exit after a genuine session records progress and renders a result milestone',()=>{
 const patch=read('scripts/patch-champion-arena.cjs');
 assert.match(patch,/pkmsvvQuitMode=pkmsvvActiveMode/,'quitting stores active room mode');
 assert.match(patch,/pkmsvvActiveMode=coop\?/,'mode must be captured at game start');
 assert.match(patch,/\|\|pkmsvvActiveMode\|\|pkmsvvQuitMode/,'run end has stored mode fallback');
 assert.match(patch,/G\.PKMSVVStory\?\.recordMultiplayerCompletion\?\./);
 assert.match(patch,/Sống Sót đã được tính/);
 assert.match(patch,/over-stats/);
 const {api,save}=setup();
 assert.equal(api.recordMultiplayerCompletion('coop',{time:59}),false,'one-minute minimum prevents instant quits');
 assert.equal(api.recordMultiplayerCompletion('coop',{time:600}),true,'legitimate 10 minute play qualifies even if exited via menu');
 assert.equal(save.pkmsvvMultiplayerDone.coop,true);
 assert.equal(api.multiplayerProgress().count,1);
});
test('A completed match after Chapter 4 is remembered even before viewing Chapter 5',()=>{
 const h=setup({pkmsvvChapter5Seen:false}),{api,save}=h;
 assert.equal(api.recordMultiplayerCompletion('coop',{time:80}),true);
 assert.equal(api.multiplayerProgress().count,1);
 assert.equal(api.chapter6(()=>{}),false,'Chapter 5 storyline remains required');
 save.pkmsvvChapter5Seen=true;
 assert.equal(api.multiplayerProgress().count,1,'earned mode completion survives the cutscene');
});
test('Chapter 5 automatically follows Chapter 4 for new players without hijacking Multiplayer menu',()=>{
 const s=read('src/pkmsvv-story.js');
 assert.match(s,/if\(G\.DB\.save&&!G\.DB\.save\.pkmsvvChapter5Seen\)chapter5/);
 assert.match(s,/Hoàn thành Sống Sót và Sống Còn/);
 assert.doesNotMatch(read('src/pkmsvv-champion-arena.js'),/stopImmediatePropagation/);
});

test('Chapter 5 uses its own two uploaded cinematic scenes, not Chapter 2 or Chapter 6 artwork',()=>{
 const story=read('src/pkmsvv-story.js'),patch=read('scripts/patch-story.cjs');
 const scene=story.split('  chapter5:[')[1]?.split('  // Chapter 6')[0];
 assert.ok(scene,'Chapter 5 scene exists');
 assert.equal(scene.split('{art:16,').length-1,3,'Companion Gate tells the first three beats');
 const context={G:{}};
 vm.runInNewContext(story.replace(' let lines=[],idx=0',' G.__storyScript=chapters;\n let lines=[],idx=0'),context);
 const beats=context.G.__storyScript.chapter5;
 for(const starter of [25,1]){
  const actual=beats.filter(l=>!(l.pikachuOnly&&starter!==25)&&!(l.legacyOnly&&starter===25));
  assert.ok(actual.slice(3).every(l=>l.art===17),'trials and reunion use only the approved second Chapter 5 scene');
  const cousin=actual.findIndex(l=>l.cousin===true),call=actual.findIndex(l=>/Gọi Em Họ/.test(l.text[0]));
  assert.ok(cousin>=3&&call>cousin,'actual reunion precedes the training explanation');
  for(const instruction of ['Sống Sót, Sống Còn và Tranh Trứng','một bạn đồng hành Huyền thoại','Tranh Trứng là thử thách tự chọn'])assert.ok(actual.some(l=>l.text[0].includes(instruction)),instruction);
 }
 assert.doesNotMatch(scene,/Mew\/Jirachi|Ditto 10|Shiny nhân đôi|Shiny doubles points/,'keep the egg rewards mysterious');
 assert.ok(!scene.includes('{art:10,'),'old memory artwork cannot appear in Chapter 5');
 assert.match(story,/16:'chapter5-gate', 17:'chapter5-trials'/);
 for(const name of ['chapter5-gate','chapter5-trials']){
  const image=read('src/story-art/'+name+'.webp');
  assert.ok(image.length>10000, name+' artwork is missing');
  assert.ok(patch.includes("'"+name+"'"),name+' must be copied into the build');
  assert.ok(story.includes("'"+name+"'"),name+' must be mapped into runtime');
 }
 assert.match(patch,/chapter5-'.*chapter6-'.*chapter7-/,'Chapter 5 art required at build time');
});


test('Short natural Survival team wipe counts Chapter 5, short manual quit never does',()=>{
 const h=setup(),{api,save}=h;
 assert.equal(api.recordMultiplayerCompletion('coop',{time:25,completed:true}),true,
  'genuine loss must not need a one-minute timer');
 assert.equal(api.multiplayerProgress().count,1);
 assert.equal(api.recordMultiplayerCompletion('coop',{time:25,completed:true}),false,'only once');
 assert.equal(save.pkmsvvMultiplayerDone.coop,true);
 const quit=setup();
 assert.equal(quit.api.recordMultiplayerCompletion('coop',{time:25,abandoned:true,completed:false}),false);
 assert.equal(quit.api.multiplayerProgress().count,0);
 const finish=setup();
 assert.equal(finish.api.recordMultiplayerCompletion('coop',{time:0,completed:true}),false,'empty sessions do not count');
 assert.equal(finish.api.recordMultiplayerCompletion('royale',{time:120,completed:true}),false,'Royale still requires true standings');
});
test('Memories displays per-chapter unlock hints and exact Survival/Royale, Berry, seal counters',()=>{
 const h=setup({pkmsvvMultiplayerDone:{coop:true},pkmsvvBerry:{used:{oran:true,liechi:true}}});
 const hints=h.api.chapterUnlockHints();
 assert.match(hints.berry,/Sống Sót ✅/);
 assert.match(hints.berry,/Sống Còn ⬜/);
 assert.match(hints.berry,/1\/2/);
 assert.match(hints.chapter6,/2\/5/);
 assert.match(hints.chapter10,/0\/10/);
 const source=read('src/pkmsvv-story.js'),css=read('src/pkmsvv-story.css');
 assert.match(source,/Object\.keys\(labels\)\.map/,'all ten chapters, not only unlocked ones');
 assert.match(source,/disabled aria-disabled/);
 assert.match(source,/pkmsvv-memory-requirement/);
 assert.match(css,/\.pkmsvv-memory-chapter\.is-locked/);
 assert.match(css,/\.pkmsvv-memory-summary/);
});
test('Arena shows Chapter 6 gate instead of Chapter 5 tasks; Memories and run results keep accurate progress',()=>{
 const arena=read('src/pkmsvv-champion-arena.js'),notice=read('scripts/patch-v15-offline-save-notice.cjs');
 assert.match(arena,/Hoàn thành Chương 6 để mở Arena/);
 assert.match(arena,/Xem cốt truyện Chương 7 để mở Arena/);
 assert.doesNotMatch(arena,/p\?\.done\?\.includes\('coop'\)/);
 assert.doesNotMatch(arena,/p\?\.done\?\.includes\('royale'\)/);
 assert.match(read('src/pkmsvv-story.js'),/tr\('Chương 5 · Sống Sót '/);
 assert.match(notice,/background:#fff0a6!important/);
 assert.match(notice,/-webkit-text-fill-color:#142e3d!important/);
 const patch=read('scripts/patch-champion-arena.cjs');
 assert.match(patch,/pkmsvvActiveMode=coop\?/);
 assert.match(patch,/completed:!pkmsvvWasManualExit/);
 assert.match(patch,/pkmsvvWasManualExit&&time<60/);
});

test('Raid and Shiny Hunter share the actual Chapter 10 completion gate and per-species ownership',()=>{
 const {G,save,api}=setup({pkmsvvRayquazaDefeated:true,pkmsvvChapter10Seen:true,pkmsvvChapter10Pending:true,owned:{150:{at:1}},shiny:{}});
 G.DEX_BY={150:{leg:true},249:{leg:true},25:{leg:false},385:{leg:true}};
 G.PKMSVVBigUpdateQA={isEggOnly:dex=>dex===385};
 const original=JSON.stringify(save);
 assert.equal(api.endgameUnlocked(),false);assert.equal(api.legendaryRaidProgress(150),'locked-story');
 assert.equal(JSON.stringify(save),original,'read-only eligibility');
 save.pkmsvvChapter10Done='true';assert.equal(api.endgameUnlocked(),false);
 save.pkmsvvChapter10Done=true;assert.equal(api.endgameUnlocked(),true);
 assert.equal(api.legendaryRaidProgress(150),'hunt');
 assert.equal(api.legendaryRaidProgress(249),'normal');
 assert.equal(api.legendaryRaidProgress(25),'unavailable');
 assert.equal(api.legendaryRaidProgress(385),'unavailable','preserve egg-only special species policy');
 assert.equal(api.legendaryRaidProgress(90890),'unavailable','no synthetic rendering key');
 save.shiny[150]={at:2};assert.equal(api.legendaryRaidProgress(150),'collected');
 assert.equal(api.legendaryRaidProgress(249),'normal','one Legendary does not unlock another species hunt');
 const old={pkmsvvChapter10Done:true,owned:{249:{at:3}},shiny:{}};
 assert.equal(api.endgameUnlocked(old),true);assert.equal(api.legendaryRaidProgress(249,old),'hunt');
});


test('Story unlock hints use the actual eight learned skills and six used Orb rules',()=>{
 const h=setup({stats:{pkmsvvOrbTypeMask:5}}),hints=h.api.chapterUnlockHints();
 assert.match(hints.chapter1,/trận đầu tiên/);
 assert.match(hints.chapter2,/Học đủ 8 kỹ năng trong một trận/);
 assert.match(hints.chapter3,/Sử dụng đủ 6 loại Mystery Orb: 2\/6/);
 const source=read('src/pkmsvv-story.js'),orbs=read('src/v14/orbs.js');
 assert.match(source,/nhặt Orb ngay từ đầu trận/);
 assert.match(orbs,/function notifyUnlock\(p\)/);
 assert.match(orbs,/!hasEightSkills\(p\)/);
 assert.match(orbs,/function useNext\(pl\)/);
});

test('Chapter 9 rejects purchase-only, remote/AI/guest, wrong item/type and failed save; legacy completion stays complete',()=>{
 const {G,save,api}=setup({pkmsvvChapter6Seen:true,pkmsvvChapter7Seen:true,owned:{25:{at:1}},pkmsvvChapterPurpleRewards:{0:true,1:true,2:true,3:true,4:true,5:true,7:true,8:true,9:true}});
 const p={dex:25},r={id:'zmove',remaining:15,powerType:'electric'};
 G.Game={state:'playing',player:p};
 G.PKMSVVSpecialPowerQA={state:()=>r,unlocked:()=>true,availableTypes:()=>['electric']};
 assert.equal(api.onSpecialPowerUsed(p,'zmove'),false,'no activation');
 p._pkmsvvSpecialPowerActive='zmove';
 for(const k of ['lanBot','remote','dead','regionalIdentity']){p[k]=true;assert.equal(api.onSpecialPowerUsed(p,'zmove'),false,k);delete p[k];}
 assert.equal(api.onSpecialPowerUsed({...p},'zmove'),false);
 G.DB.guest=true;assert.equal(api.onSpecialPowerUsed(p,'zmove'),false);G.DB.guest=false;
 G.PKMSVVSpecialPowerQA.unlocked=()=>false;assert.equal(api.onSpecialPowerUsed(p,'zmove'),false);
 G.PKMSVVSpecialPowerQA.unlocked=()=>true;r.powerType='fire';assert.equal(api.onSpecialPowerUsed(p,'zmove'),false);r.powerType='electric';
 G.DB.commit=()=>false;assert.equal(api.onSpecialPowerUsed(p,'zmove'),false);assert.equal(api.chapter9Completed(),false);assert.equal(save.tickets.t10,0);
 G.DB.commit=()=>true;assert.equal(api.onSpecialPowerUsed(p,'zmove'),true);assert.equal(save.tickets.t10,1);
 assert.equal(api.onSpecialPowerUsed(p,'zmove'),false);assert.equal(save.tickets.t10,1);
 const old=setup({pkmsvvChapter9MegaDone:true});assert.equal(old.api.chapter9Completed(),true);
 const older=setup({pkmsvvChapter7Seen:true,pkmsvvChapterPurpleRewards:{6:true}});assert.equal(older.api.chapter9Completed(),true);
});
