'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const fullActions=()=>Object.fromEntries(['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint'].map(k=>[k,{r:8,n:1}]));
function setup(){
 let active='playing',coop=false,pl=null,sent=[],mountedMegaButton=null;
 const s={partner:6,owned:{6:{at:1}},megaStones:{charizarditex:1},
  pkmsvvChapter3Seen:true,pkmsvvChapter7Seen:true,megaForms:{},megaStoryCleared:{}};
 class Animator{constructor(dex,scale,shiny){this.dex=dex;this.scale=scale;this.shiny=shiny;this.dir=0}}
 class Player{update(){return true}}
 const makeButton=()=>({style:{},addEventListener(){},append(){},querySelector(){return {textContent:''}},setAttribute(){}});
 const forms=[
  {dex:6,key:'charizardmegax',stone:'Charizardite X',stoneKey:'charizarditex',
   storyLocked:false,sharedStone:false,spriteId:10006,artReady:true,
   stats:{hp:78,atk:130,def:111,spa:130,spd:85,spe:100}},
  {dex:530,key:'excadrillmega',stone:'Excadrite',stoneKey:'excadrite',
   storyLocked:false,sharedStone:false,spriteId:10530,artReady:true,
   stats:{hp:110,atk:165,def:100,spa:65,spd:85,spe:108}},
  {dex:448,key:'lucariomega',stone:'Lucarionite',stoneKey:'lucarionite',
   storyLocked:false,sharedStone:false,spriteId:10448,artReady:true,
   stats:{hp:70,atk:145,def:88,spa:140,spd:70,spe:112}},
  ...['scizormega','swampertmega','garchompmega','greninjamega','golisopodmega',
   'falinksmega','baxcaliburmega','dragonitemega'].map((key,i)=>({
   dex:100+i,key,stone:'Stone '+key,stoneKey:'stone'+key,
   storyLocked:false,sharedStone:false,spriteId:40000+i,artReady:false,
   stats:{hp:100,atk:100,def:100,spa:100,spd:100,spe:100}})),
  {dex:384,key:'rayquazamega',stone:null,stoneKey:null,storyLocked:true,
   sharedStone:false,spriteId:10384,artReady:false,stats:{}}
 ];
 const G={
  PKMSVV_MEGA_CATALOG:forms,
  DB:{save:s,commit(){}},Gacha:{pull(save,n){if(n<1)return null;return Array.from({length:n},()=>({dex:6}));}},
  Game:{get player(){return pl},get state(){return active},startRun(){return true},
   toUI(){active='ui'},quit(){active='ui'}},
  Player,Sprites:{Animator,playerScale(){return 1},playerRadius(){return 18},bodyHeight(){return 36},
   preload:async()=>{},sheet(){return {ready:true}}},
  SPRITE_META:Object.fromEntries([10006,10530,10448].map(id=>[id,{a:fullActions(),sa:fullActions(),sh:true}])),
  Coop:{get active(){return coop},isHost:false,toHost(ev){sent.push(ev)}},UI:{toast(){}},FX:{ring(){}},Audio:{sfx(){}},
  DEX_BY:{6:{name:'Charizard'},530:{name:'Excadrill'},448:{name:'Lucario'}}
 };
 const context={G,document:{body:{append(el){mountedMegaButton=el;}},readyState:'complete',getElementById(){return null},
  addEventListener(){},createElement:makeButton},setInterval(){},console};
 vm.runInNewContext(read('src/pkmsvv-mega-phase3.js'),context);
 pl={uid:'qa-player',dex:6,dead:false,shiny:false,anim:new Animator(6,1,false),scale:1,r:18,bodyH:36,
  mon:{dex:6,pa:1.16,sa:1.30,atk:1.30,df:78,sd:85,spd:120,types:['fire','flying']},
  baseAtk:1.30,baseSpd:120,cdMul:1,moves:[{t:10}],x:0,y:0,
  kills:0,bosses:0,_megaEnergy:100};
 return {G,s,pl,sent,lib:G.PKMSVVMegaPhase3,forms,
  getMegaButton:()=>mountedMegaButton,coop:v=>{coop=v},state:v=>{active=v}};
}
test('10 regional Champions remain fixed and never mark a tournament victory',()=>{
 const {lib,s}=setup();
 assert.equal(lib.CHAMPIONS.length,10);
 assert.deepEqual(Array.from(lib.CHAMPIONS,c=>c.region),[
  'Kanto','Johto','Hoenn','Sinnoh','Unova','Kalos','Alola','Galar','Paldea','Votri Valley']);
 assert.equal(lib.STONE_CHANCE,.01);
 assert.equal(lib.DURATION,30);assert.equal(lib.REUSE_COOLDOWN,200);
 assert.equal(lib.ENERGY_MAX,100);assert.equal(lib.CD_FACTOR,.7);
 assert.equal(s.megaChampions,undefined);
});
test('only paid successful Gacha pulls can receive 1% bonus and duplicates are skipped',()=>{
 const {lib,G,s}=setup();
 let calls=0;
 const r=[{dex:6},{dex:6}];
 const bonus=lib.rewardStone(s,r,()=>{calls++;return 0;});
 assert.equal(bonus.length,2);
 assert.equal(bonus[0],'Stone scizormega'); // Charizard stone already owned
 assert.equal(bonus[1],'Stone swampertmega');
 assert.equal(s.megaStones.stonescizormega,1);
 assert.equal(s.megaStones.stoneswampertmega,1);
 assert.equal(r[0].megaStone,bonus[0]);
 const before=JSON.stringify(s.megaStones);
 assert.equal(lib.rewardStone(s,[{}],()=>.5).length,0);
 assert.equal(JSON.stringify(s.megaStones),before);
 assert.equal(G.Gacha.pull(s,0),null,'invalid unpaid pull does not run bonus');
});
test('owner + right stone + Chapters 3 and 7 required; Rayquaza opens by its Sky victory',()=>{
 const {lib,s,forms}=setup(),char=forms[0],ray=forms.at(-1);
 assert.equal(lib.isUnlocked(char),true);
 assert.deepEqual(JSON.parse(JSON.stringify(lib.progress(char))),{pokemon:true,stone:true,story:true});
 s.pkmsvvChapter3Seen=false;assert.equal(lib.isUnlocked(char),false);
 s.pkmsvvChapter3Seen=true;delete s.megaStones.charizarditex;
 assert.equal(lib.isUnlocked(char),false);
 s.megaStones.charizarditex=1;delete s.owned[6];
 assert.equal(lib.isUnlocked(char),false);
 s.owned[384]={at:1};s.megaStoryCleared.rayquazamega=false;
 assert.equal(lib.isUnlocked(ray),false);
 s.megaStoryCleared.rayquazamega=true;
 assert.equal(lib.isUnlocked(ray),true,'Rayquaza does not use a stone but requires its Sky victory');
 s.megaStoryCleared={};assert.equal(lib.isUnlocked(ray),false);
 s.pkmsvvRayquazaDefeated=true;assert.equal(lib.isUnlocked(ray),true);
 s.pkmsvvChapter7Seen=false;assert.equal(lib.isUnlocked(ray),false,'Chapter 7 still opens the Mega system');
 s.pkmsvvChapter7Seen=true;
 assert.equal(lib.isBattleReady(ray),false);
});
test('authentic Mega Charizard X uses individual original stat ratios and reverts after 30s',()=>{
 const {lib,pl,G,coop,sent}=setup(),original=pl.mon;
 assert.equal(lib.eligible(),true);
 assert.equal(lib.activate(pl),true);
 assert.equal(pl.anim.dex,10006);
 assert.ok(Math.abs(pl.mon.pa-1.16*130/84)<1e-8);
 assert.ok(Math.abs(pl.mon.sa-1.30*130/109)<1e-8);
 assert.equal(pl.mon.df,111);
 assert.equal(pl.mon.types.join('/'),'fire/dragon');
 assert.equal(pl.baseSpd,120);
 assert.equal(pl.cdMul,.7);
 assert.equal(pl.moves[0].t,7);
 assert.equal(pl.dex,6);
 lib.tick(pl,30.1);
 assert.equal(pl.anim.dex,6);
 assert.strictEqual(pl.mon,original);
 assert.equal(pl.baseSpd,120);
 assert.ok(Math.abs(pl.cdMul-1)<1e-9);
 assert.equal(lib.eligible(),false,'200s cooldown begins after form expires');
 assert.equal(pl._megaCooldownRemaining,200);
 lib.addEnergy(pl,100);
 lib.tick(pl,199);assert.equal(pl._megaCooldownRemaining,1);
 assert.equal(lib.eligible(),false,'even full energy cannot bypass cooldown');
 lib.tick(pl,1);assert.equal(pl._megaCooldownRemaining,0);
 assert.equal(lib.eligible(),true,'Mega can be reused after 200s if energy is full');
 coop(true);assert.equal(lib.eligible(),true,'unlocked Mega is usable in Co-op');
 assert.equal(lib.activate(pl),true,'local Co-op Mega transforms normally');
 assert.equal(JSON.stringify(sent[0]),JSON.stringify(['mg',10006]),'guest announces selected Mega sprite to Host');
});
test('owned Mega Lucario appears and transforms in Co-op without the old Solo button',()=>{
 const {G,s,pl,lib,coop,getMegaButton,sent}=setup();
 s.owned[448]={at:1};s.megaStones.lucarionite=1;
 pl.dex=448;pl.mon={dex:448,pa:110,sa:115,atk:115,df:70,sd:70,spd:90,types:['fighting','steel']};
 pl.baseAtk=115;pl.baseSpd=90;
 const initial=pl.mon;
 coop(true);
 // Old Solo controller is deliberately unavailable in LAN; this shared
 // controller must not hide the only usable Mega button.
 G.MegaLucario={BASE:448,eligible(){return false}};
 assert.equal(lib.isUnlocked(G.PKMSVV_MEGA_CATALOG.find(f=>f.key==='lucariomega')),true);
 assert.equal(lib.isBattleReady(G.PKMSVV_MEGA_CATALOG.find(f=>f.key==='lucariomega')),true);
 lib.sync();
 assert.equal(getMegaButton().style.display,'flex','Co-op Lucario must show the Mega button');
 assert.equal(getMegaButton().disabled,false,'enough charge, stone and story enable the button');
 assert.equal(lib.eligible(),true);
 assert.equal(lib.activate(pl),true);
 assert.equal(pl.anim.dex,10448,'real bundled Lucario combat sprite');
 assert.equal(pl.mon.pa,145,'correct physical stat ratio, never multiply by raw mega base stat');
 assert.equal(pl.mon.sa,140);
 assert.equal(pl.mon.df,88);
 assert.equal(pl.mon.sd,70);
 assert.equal(pl.mon.spd,112);
 assert.equal(JSON.stringify(sent[0]),JSON.stringify(['mg',10448]),'network notifies the Host');
 lib.tick(pl,30.1);
 assert.strictEqual(pl.mon,initial,'Mega returns to the original stats');
 assert.equal(pl._megaCooldownRemaining,200);
 coop(false);G.MegaLucario.eligible=()=>true;lib.sync();
 assert.equal(getMegaButton().style.display,'none','Solo legacy controller must not overlap Phase 3');
});
test('compiled Phase 3 assets are loaded after Phase 2 catalog and original Gacha saves stay intact',()=>{
 const html=read('vendor/pokesurvivor/dev.html');
 assert.ok(html.indexOf('js/data/pkmsvv-mega-catalog.js')<html.indexOf('js/ui/pkmsvv-mega-phase3.js'));
 const script=read('vendor/pokesurvivor/js/ui/pkmsvv-mega-phase3.js');
 assert.match(script,/STONE_CHANCE=\.01/);
 const gacha=read('vendor/pokesurvivor/js/ui/gacha-ui.js');
 assert.match(gacha,/r\.megaStone/);
 const db=read('vendor/pokesurvivor/js/core/db.js');
 assert.match(db,/megaStoryCleared/);assert.match(db,/megaForms/);
 const runtime=read('src/pkmsvv-mega-phase3.js');
 assert.doesNotMatch(runtime,/save\.stats\.runs\s*\+\+|megaChampions\s*=|G\.DEX_BY\[/);
});

test('Shiny Mega Charizard X keeps its genuine Shiny animation and returns Shiny after 30s',()=>{
 const {lib,G,pl}=setup();
 G.Sprites.hasShiny=dex=>dex===10006;
 pl.shiny=true;
 assert.equal(lib.eligible(),true);
 assert.equal(lib.activate(pl),true);
 assert.equal(pl.anim.dex,10006);
 assert.equal(pl.anim.shiny,true);
 assert.equal(pl.shiny,true);
 lib.tick(pl,30.1);
 assert.equal(pl.anim.dex,6);
 assert.equal(pl.anim.shiny,true);
 assert.equal(pl.shiny,true);
 G.Sprites.hasShiny=()=>false;
 G.Game.startRun();
 pl._megaCooldownRemaining=0;pl._megaEnergy=100;
 assert.equal(lib.eligible(),false,'no Shiny Mega until genuine Shiny art exists');
});

test('Phase 3 cannot activate normal or Shiny Mega before Chapter 7 even with the stone',()=>{
 const h=setup(),{s,lib,forms}=h;
 assert.equal(lib.eligible(),true);
 s.pkmsvvChapter7Seen=false;
 assert.equal(lib.isUnlocked(forms[0]),false);
 assert.equal(lib.eligible(),false);
 assert.equal(lib.progress(forms[0]).story,false);
 s.pkmsvvChapter7Seen=true;
 assert.equal(lib.eligible(),true);
});

test('solo Mega energy gains from actual hits, credited kills and boss defeats',()=>{
 const {lib,pl,coop,state}=setup();
 pl._megaEnergy=0;
 assert.equal(lib.eligible(),false,'fresh run needs 100 energy');
 const enemy={dead:false,remote:false,arceus:false};
 lib.onEnemyHurt(enemy,10);
 assert.equal(pl._megaEnergy,1);
 lib.onEnemyHurt({...enemy,remote:true},50);
 lib.onEnemyHurt({...enemy,arceus:true},50);
 lib.onEnemyHurt({...enemy,dead:true},50);
 lib.onEnemyHurt(enemy,0);
 assert.equal(pl._megaEnergy,1,'remote/invincible/dead/zero hits never charge');
 pl.kills=2;pl.bosses=1;lib.tick(pl,.1);
 assert.equal(pl._megaEnergy,8,'1 hit + 2x2 kills + 3 boss = 8');
 lib.tick(pl,.1);assert.equal(pl._megaEnergy,8,'counters do not double-credit');
 lib.addEnergy(pl,10000);assert.equal(pl._megaEnergy,100,'energy caps at 100');
 assert.equal(lib.activate(pl),true);
 assert.equal(pl._megaEnergy,0,'activation consumes full energy');
 lib.onEnemyHurt(enemy,10);assert.equal(pl._megaEnergy,0,'cannot recharge while Mega active');
 lib.tick(pl,30);assert.equal(pl._megaCooldownRemaining,200);
 pl.kills=3;lib.tick(pl,1);assert.equal(pl._megaEnergy,2,'can charge during cooldown');
 assert.equal(lib.eligible(),false,'charged energy still respects cooldown');
 coop(true);lib.onEnemyHurt(enemy,10);assert.equal(pl._megaEnergy,3,'Co-op can earn Mega energy');
 coop(false);state('ui');lib.onEnemyHurt(enemy,10);assert.equal(pl._megaEnergy,3,'no menu charge');
});
test('phase3 build pipeline wires real Enemy.hurt hit credit and does not write save currency',()=>{
 const patcher=read('scripts/patch-ui-phase3-mega.cjs');
 assert.match(patcher,/onEnemyHurt/);
 assert.match(patcher,/js\/entities\/enemy\.js/);
 const source=read('src/pkmsvv-mega-phase3.js');
 assert.match(source,/REUSE_COOLDOWN=200/);
 assert.doesNotMatch(source,/G\.DB\.commit\(|megaStones\[.*\]=\s*100/);
});

test('Phase 3 never double-ticks the independent Mega Lucario BETA timer',()=>{
 const {lib,pl}=setup();
 pl._megaActive=true;pl._megaPhase3Backup=null;pl._megaRemaining=25;
 lib.tick(pl,5);
 assert.equal(pl._megaRemaining,25,'separate Lucario BETA module owns its timer');
});

test('QA4 preview never grants permanent unlocks and remains isolated to imported private art',()=>{
 const {lib,G,s,pl,forms}=setup();
 const f=forms.find(x=>x.key==='dragonitemega');
 assert.ok(f);s.owned={};s.megaStones={};s.pkmsvvChapter7Seen=false;
 assert.equal(lib.isUnlocked(f),false);
 f.artReady=true;f.qa4dir=true;
 G.SPRITE_META[f.spriteId]={a:{Idle:{}},sh:true,sa:{Idle:{}}};
 G.PKMSVV_MEGA_4DIR_QA={enabled:false,forms:[f.key]};
 assert.equal(lib.isUnlocked(f),false,'disabled flag cannot bypass gates');
 G.PKMSVV_MEGA_4DIR_QA.enabled=true;
 assert.equal(lib.privateQaPreview(f),true);
 assert.equal(lib.isUnlocked(f),true,'visible only with authenticated isolated PC QA flag');
 assert.equal(lib.isBattleReady(f),true,'QA sprite can be tested without story flags');
 pl.dex=f.dex;
 assert.equal(lib.eligible(),true,'PC QA can test when energy reaches 100%');
 assert.equal(lib.activate(pl),true,'PC QA Mega transformation starts');
 lib.tick(pl,30);
 assert.equal(pl._megaCooldownRemaining,200);
 assert.equal(s.pkmsvvChapter7Seen,false);
 assert.equal(s.owned[f.dex],undefined);
 assert.equal(s.megaStones[f.stoneKey],undefined,'QA never grants a permanent stone');
 G.PKMSVV_MEGA_4DIR_QA.enabled=false;
 assert.equal(lib.privateQaPreview(f),false);
 assert.equal(lib.isUnlocked(f),false,'ordinary release keeps story and stone gates');
});

test('Mega hotkey uses remappable Digit5 or controller action without hard-coded M',()=>{
 const phase=read('src/pkmsvv-mega-phase3.js'),lucario=read('src/pkmsvv-mega-lucario.js');
 const keymap=read('scripts/patch-keybind-title.cjs'),pad=read('scripts/patch-v14-gamepad-orbs.cjs');
 assert.match(keymap,/mega:'digit5',orb:'digit4'/);
 assert.match(pad,/orbital\.mega/);
 assert.match(read('scripts/patch-v14-orb-fifo.cjs'),/G\.Input\.tap\('digit4'\)/);
 assert.match(read('src/pkmsvv-upgrade-select.js'),/G\.Input\?\.bound\?\.\('orb'\)/);
 for(const source of [phase,lucario]){
  assert.ok(source.includes("G.Input?.tap?.('digit5')"));
  assert.ok(source.includes("G.Input?.tap?.('pkmsvv-mega')"));
  assert.doesNotMatch(source,/event\.key.*!==\s*'m'/);
 }
});

test('Mega is visible in real combat for Rayquaza even when art or story is locked',()=>{
 const {lib,pl,getMegaButton}=setup();
 const button=getMegaButton();
 assert.ok(button,'Mega button mounts in document.body');
 pl.dex=384;pl._megaEnergy=0;
 lib.sync();
 assert.equal(button.style.display,'flex','do not hide Rayquaza Mega button during combat');
 assert.equal(button.disabled,true,'cannot activate missing sprite or unfinished story');
 assert.match(button.className,/is-locked/);
 assert.match(button.title,/sprite/i);
});
test('Shiny Rayquaza displays a truthful missing-art hint but keeps the Mega control',()=>{
 const {lib,G,pl,forms,getMegaButton}=setup();
 const ray=forms.at(-1);ray.artReady=true;
 G.SPRITE_META[10384]={a:{Idle:{}}};
 G.Sprites.hasShiny=()=>false;
 pl.dex=384;pl.shiny=true;
 lib.sync();
 const btn=getMegaButton();
 assert.equal(btn.style.display,'flex');
 assert.equal(btn.disabled,true);
 assert.match(btn.title,/Shiny/);
});
test('Mega and Fusion HUD CSS only hide for actually OPEN pause/menu/settings screens',()=>{
 const mega=read('src/pkmsvv-mega-lucario.css'),fusion=read('scripts/patch-bond-fusion.cjs');
 for(const name of ['scr-pause','scr-menu','scr-settings']){
  const regex=new RegExp('#'+name+':not\\(\\.hidden\\):not\\(\\[hidden\\]\\)');
  assert.match(mega,regex,name+' must check CSS hidden class');
  // Fusion moved inside Pause in v1.5.75, no floating HUD to hide.
  const old=new RegExp('#'+name+':not\\(\\[hidden\\]\\)(?![\\w:])');
  assert.doesNotMatch(mega,old,'old rule permanently hid Mega during gameplay');
  assert.doesNotMatch(fusion,/#pkmsvv-fusion-action/,'legacy floating Fusion HUD must be gone');
 }
});

test('Power lifecycle regression: Phase3 pause/choice/hold and cooldown freeze, stale backup cannot revert new species',()=>{
 const {lib,pl,state}=setup();assert.equal(lib.activate(pl),true);
 for(const s of ['paused','levelup','choice','held']){state(s);lib.tick(pl,20);assert.equal(pl._megaActive,true);assert.equal(pl._megaRemaining,30);}
 state('playing');lib.tick(pl,1);assert.equal(pl._megaRemaining,29);
 const newMon={dex:26,atk:2,spd:140};pl.dex=26;pl.mon=newMon;pl.baseAtk=2;pl.baseSpd=140;pl.cdMul*=.8;
 lib.tick(pl,.1);assert.equal(pl._megaActive,false);assert.equal(pl.mon,newMon);assert.equal(pl.baseAtk,2);assert.equal(pl.anim.dex,26);assert.ok(Math.abs(pl.cdMul-.8)<1e-9);
 state('paused');lib.tick(pl,90);assert.equal(pl._megaCooldownRemaining,200);
 state('playing');lib.tick(pl,1);assert.equal(pl._megaCooldownRemaining,199);
});
test('Power lifecycle regression: active special power forbids a second Mega controller even with charge',()=>{
 const {lib,pl}=setup();pl._pkmsvvSpecialPowerActive='terastal';assert.equal(lib.canActivate(pl),false);assert.equal(lib.activate(pl),false);
});

test('Engine P0 weather lifecycle uses real Mega controller and isolated Tyranitar eligibility policy',()=>{
 const {G,s,pl,lib,forms,coop}=setup(),calls=[],settings={};
 const entry=JSON.parse(read('data/mega-source-catalog.json')).forms.find(f=>f.showdownKey==='tyranitarmega');
 assert.equal(entry.megaAbility,'Sand Stream');
 // Mock metadata and registry only to exercise the policy. Native compiled
 // sheet loading and HUD input are independently tested in browser QA.
 const f={dex:entry.dex,key:entry.showdownKey,stoneKey:'tyranitarite',spriteId:10248,artReady:true,storyLocked:false,sharedStone:false,stats:entry.megaStats,ability:entry.megaAbility};
 forms.push(f);G.SPRITE_META[10248]={a:Object.fromEntries(['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint'].map(k=>[k,{r:8,n:1}]))};
 G.DEX_BY[248]={name:'Tyranitar'};
 G.PKMSVV_MEGA_READY=[{dex:248,spriteId:10248,source:'sprite/0248/0001',imported:true,assetOnly:true,qaRequired:true}];
 G.PKMSVVQuickRegion={active:true};
 G.Settings={get:k=>settings[k],set:(k,v)=>{settings[k]=v;}};
 G.Weather={force:(kind,duration)=>calls.push([kind,duration])};
 vm.runInNewContext(read('src/pkmsvv-engine-p0.js'),{G});
 Object.assign(pl,{dex:248,mon:{dex:248,pa:134,sa:95,atk:134,df:110,sd:100,spd:61,types:['rock','dark']},baseAtk:134,baseSpd:61,_megaEnergy:100});
 s.owned[248]={at:1};s.megaStones.tyranitarite=1;
 // Owner rule 2026-12-30: complete art opens the form, no private flag needed.
 assert.equal(lib.isBattleReady(f),true);
 const art=G.SPRITE_META[10248].a.Faint;delete G.SPRITE_META[10248].a.Faint;
 assert.equal(lib.isBattleReady(f),false);assert.equal(lib.activate(pl),false,'incomplete art stays out of battle');
 G.SPRITE_META[10248].a.Faint=art;
 delete s.megaStones.tyranitarite;
 assert.equal(lib.activate(pl),false);assert.deepEqual(calls,[]);
 s.megaStones.tyranitarite=1;
 pl.shiny=true;assert.equal(lib.activate(pl),false,'no Shiny Mega without Shiny art');pl.shiny=false;
 // A guest may transform but never changes the shared weather.
 coop(true);assert.equal(lib.activate(pl),true);assert.deepEqual(calls,[]);
 lib.tick(pl,30);lib.tick(pl,200);pl._megaEnergy=100;coop(false);
 assert.equal(lib.activate(pl),true);assert.deepEqual(calls,[['sand',30]]);
 assert.equal(lib.activate(pl),false);assert.equal(calls.length,1);
 lib.tick(pl,30);assert.equal(pl._megaActive,false);assert.equal(pl._megaCooldownRemaining,200);
 pl._megaEnergy=100;assert.equal(lib.activate(pl),false);assert.equal(calls.length,1);
 lib.tick(pl,200);pl._megaEnergy=100;assert.equal(lib.activate(pl),true);
 assert.deepEqual(calls,[['sand',30],['sand',30]]);
});

test('Reported six Mega Stones support Normal and real Shiny battle; incomplete art stays excluded',()=>{
 const {G,s,pl,lib,forms}=setup();
 const catalog=JSON.parse(read('data/mega-source-catalog.json')).forms;
 const ratios={steelixmega:[85,200,55,65,30],houndoommega:[90,50,110,80,95],sableyemega:[75,75,65,65,50],medichammega:[60,75,60,75,80],lopunnymega:[76,84,54,96,105],dragalgemega:[75,90,97,123,44]};
 for(const [key,base] of Object.entries(ratios)){
  const d=catalog.find(x=>x.showdownKey===key),f={key,dex:d.dex,stoneKey:d.megaStone.toLowerCase(),spriteId:10000+d.dex,artReady:true,stats:d.megaStats,storyLocked:false,sharedStone:false};
  forms.push(f);G.SPRITE_META[f.spriteId]={a:fullActions(),sa:fullActions(),sh:key!=='medichammega'};G.Sprites.hasShiny=id=>G.SPRITE_META[id]?.sh===true;
  assert.equal(lib.publicCombatSupported(f),true);assert.equal(lib.isUnlocked(f),false);
  s.owned[f.dex]={at:1};s.megaStones[f.stoneKey]=1;
  for(const shiny of [false,true]){
   const old={dex:f.dex,pa:2,df:3,sa:4,sd:5,spd:6,atk:4,types:['steel']};
   Object.assign(pl,{dex:f.dex,shiny,mon:old,baseAtk:old.atk,baseSpd:old.spd,cdMul:1,_megaEnergy:100,_megaCooldownRemaining:0});
   const before=JSON.stringify(s);
   if(shiny&&key==='medichammega'){assert.equal(lib.eligible(),false);assert.equal(lib.activate(pl),false);continue;}
   assert.equal(lib.isBattleReady(f,shiny),true);assert.equal(lib.activate(pl),true);
   assert.equal(pl.anim.dex,f.spriteId);assert.equal(pl.anim.shiny,shiny);assert.equal(pl.dex,f.dex);
   for(const [k,stat,i] of [['pa','atk',0],['df','def',1],['sa','spa',2],['sd','spd',3],['spd','spe',4]])assert.ok(Math.abs(pl.mon[k]-old[k]*f.stats[stat]/base[i])<1e-9);
   assert.equal(pl._megaEnergy,0);lib.tick(pl,30);assert.equal(pl._megaCooldownRemaining,200);assert.strictEqual(pl.mon,old);assert.equal(pl.anim.dex,f.dex);assert.equal(JSON.stringify(s),before);
  }
  delete G.SPRITE_META[f.spriteId].a.Faint;assert.equal(lib.publicCombatSupported(f),false);
  G.SPRITE_META[f.spriteId].a=fullActions();f.qa4dir=true;assert.equal(lib.publicCombatSupported(f),false);f.qa4dir=false;
 }
});

test('Successful genuine local Mega activation completes Chapter 9 once without another stone purchase',()=>{
 const {G,s,pl,lib}=setup();
 s.pkmsvvChapter6Seen=true;s.tickets={t1:0,t10:0};s.pkmsvvChapterPurpleRewards={0:true,1:true,2:true,3:true,4:true,5:true,7:true,8:true,9:true};
 vm.runInNewContext(read('src/pkmsvv-story.js'),{G,console});
 const story=G.PKMSVVStory;
 assert.equal(story.chapter9Completed(),false);assert.equal(story.onMegaUnlocked(),false);
 pl._megaEnergy=99;assert.equal(lib.activate(pl),false);assert.equal(story.chapter9Completed(),false);
 pl._megaEnergy=100;assert.equal(lib.activate(pl),true);assert.equal(story.chapter9Completed(),true);assert.equal(s.tickets.t10,1);
 assert.equal(lib.activate(pl),false);assert.equal(s.tickets.t10,1);
});

test('Two-form species use the player choice, legendary stones work, and incomplete forms never open',()=>{
 const {G,s,pl,lib,forms}=setup();
 const stats=forms[0].stats,add=(dex,key,stoneKey,spriteId,extra={})=>{const f={dex,key,stone:key,stoneKey,spriteId,artReady:true,storyLocked:false,sharedStone:false,stats,...extra};
  forms.push(f);G.SPRITE_META[spriteId]={a:fullActions(),sa:fullActions(),sh:true};return f;};
 G.Sprites.hasShiny=id=>G.SPRITE_META[id]?.sh===true;
 const y=add(6,'charizardmegay','charizarditey',20006);
 assert.equal(lib.isBattleReady(y),false,'the second stone is needed');
 s.megaStones.charizarditey=1;assert.equal(lib.isBattleReady(y),true);
 assert.equal(lib.pickForm(y.key),true);assert.equal(s.megaPick[6],'charizardmegay');
 assert.equal(lib.activate(pl),true);assert.equal(pl.anim.dex,20006);
 lib.tick(pl,30);lib.tick(pl,200);pl._megaEnergy=100;
 assert.equal(lib.pickForm('charizardmegax'),true);assert.equal(lib.activate(pl),true);assert.equal(pl.anim.dex,10006);
 const two=add(150,'mewtwomegax','mewtwonitex',10150,{storyLocked:true});
 s.megaStones.mewtwonitex=1;assert.equal(lib.isBattleReady(two),false);
 s.owned[150]={at:1};assert.equal(lib.isBattleReady(two),true,'legendary Mega opens by its stone');
 two.artReady=false;assert.equal(lib.isBattleReady(two),false);
});
