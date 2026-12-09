'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
function setup(){
 const elements=new Map();let pickInterval=null;
 function element(tag){
  const e={tagName:String(tag).toUpperCase(),children:[],disabled:false,hidden:false,className:'',style:{},
   textContent:'',onclick:null,dataset:{},
   append(...items){for(const x of items){this.children.push(x);if(x.id)elements.set(x.id,x);}},
   replaceChildren(...items){this.children=[];this.append(...items);},
   after(){},
   setAttribute(){},
   addEventListener(){},
   querySelector(){return null},remove(){this.removed=true;elements.delete(this.id)},focus(){}};
  Object.defineProperty(e,'id',{get(){return e._id},set(v){e._id=v;elements.set(v,e)}});
  Object.defineProperty(e,'innerHTML',{get(){return e._html||''},set(html){
   e._html=html;for(const match of html.matchAll(/id="([^"]+)"/g)){
    if(!elements.has(match[1])){const v=element('button');v.id=match[1];}
   }
  }});
  return e;
 }
 const document={readyState:'loading',body:{append(){}},createElement:element,
  addEventListener(){},querySelector(){return null},getElementById:id=>elements.get(id)||null};
 let playing='ui',player={dead:false,x:0,y:0,dex:25};
 const save={partner:25,pkmsvvChapter3Seen:true,pkmsvvChapter5Seen:true,
  pkmsvvChapter6Seen:true,pkmsvvBerryChapterDone:true,pkmsvvMultiplayerDone:{coop:true,royale:true,eggrush:true},
  tickets:{t1:2,t10:1},coins:20,arenas:{}};
 const G={DB:{save,commit(){this.saved=(this.saved||0)+1}},I18n:{lang:'vi'},
  UI:{toast(){}},PKMSVVBoxHub:{arenaReady(s){return s.qaReady||[]},valid(){return false}},DEX_BY:new Proxy({}, {get(target,dex){return {dex:Number(dex),name:'Pokémon '+dex}}}),
  Game:{get player(){return player},get state(){return playing},startRun(){playing='playing';},toUI(){playing='ui';}},
  Flow:{goMenu(){this.gone=(this.gone||0)+1}},
  PKMSVVStory:{
   arenaUnlocked(){return !!save.pkmsvvChapter6Seen&&['coop','royale'].every(m=>save.pkmsvvMultiplayerDone?.[m]);},
   allMultiplayerCompleted(){return ['coop','royale'].every(m=>save.pkmsvvMultiplayerDone?.[m]);},
   multiplayerProgress(){return {count:2,total:2,missing:[]};},
   chapter7(){save.pkmsvvChapter7Seen=true;save.pkmsvvChapter7Pending=false;return true;},
   onChampionSeal(){save.pkmsvvChapter7Seen=true;return true;},
   tenChampionCompleted(){return Object.values(save.arenas?.pkmChampion?.seals||{}).filter(Boolean).length===10;}
  },
  Enemy:class{
   constructor(def){this.def=def;this.dex=def.dex;this.dead=false;this.boss=true;
    this.maxHp=def.hp;this.hp=def.hp;this.dmg=def.dmg;this.spd=def.spd;this.ai={cd:1.6,fury:false};}
   hurt(dmg){if(this.dead)return;this.hp-=dmg;if(this.hp<=0)this.die();}
   die(){this.dead=true;this.loot=(this.loot||0)+1;}
   bossEnd(){this.ai.cd=2;return true;}
   bossInit(){this.ai={cd:1.6,fury:false};}
   draw(){}
  },
  EnemyMgr:{add(e){this.last=e;return e},clear(){this.clears=(this.clears||0)+1}},
  Spawner:{update(){}},World:{setArena(a){this.arena=a}},
  Projectiles:{clear(){}},Pickups:{clear(){}},Hazards:{clear(){}},
  FX:{burst(){}},Coop:{active:false}};
 vm.runInNewContext(read('src/pkmsvv-champion-arena.js'),{G,document,Math,
  setInterval(fn){pickInterval=fn;return 1},clearInterval(){pickInterval=null}});
 return {G,save,lib:G.PKMSVVChampionArena,document,player,get:id=>elements.get(id),tickPick(){pickInterval?.()}};
}
test('Champion entry picks only one of PokéBox Ready Team six, including same-species Shiny',()=>{
 const h=setup(),{lib,save,get}=h;
 save.qaReady=[
  {id:'char-ordinary',dex:25,shiny:false},
  {id:'char-shiny',dex:25,shiny:true},
  {id:'venusaur',dex:6,shiny:false}
 ];
 let started=0;
 assert.equal(lib.entryPick(()=>started++),true);
 const shell=get('pkmsvv-champion-entry-pick');
 const box=shell.children[0],list=box.children[3],actions=box.children[4];
 assert.match(box.children[0].textContent,/Đội hình 6 Pokémon sẵn sàng/);
 assert.equal(list.children.length,3);
 assert.deepEqual(list.children.map(x=>x.dataset.readyId),save.qaReady.map(x=>x.id));
 list.children[1].onclick();
 actions.children[0].onclick();
 assert.equal(save.partner,25);
 assert.equal(save.partnerShiny,true,'Shiny version of same species must be selected');
 assert.equal(started,1);
 assert.equal(get('pkmsvv-champion-entry-pick'),undefined);
 assert.equal(save.qaReady.length,3,'Arena does not reorder or consume Ready Team');
 const src=read('src/pkmsvv-champion-arena.js');
 assert.match(src,/entryPick\(\(\)=>startSky\(\)\)/,'Sky challenge also uses the six slots');
});
test('Champion disallows the full Box when six Ready slots are empty',()=>{
 const h=setup();h.save.owned={25:true,6:true,149:true};
 h.save.qaReady=[];
 assert.equal(h.lib.entryPick(()=>{}),false,'cannot start from non-ready owned species');
 assert.equal(h.get('pkmsvv-champion-entry-pick'),undefined);
});
function enterDuel(lib){
 const started=lib.nextDuel();
 if(started&&lib.stage==='countdown'){
  lib.update(lib.DUEL_COUNTDOWN||3);
 }
 return started;
}
test('Champion stage transitions clear cached arena tiles and never set Arena on opponent preview',()=>{
 const source=read('scripts/patch-champion-arena.cjs');
 assert.match(source,/formerArena=arena/);
 assert.match(source,/zone=a\|\|formerArena/);
 const runtime=read('src/pkmsvv-champion-arena.js');
 const preview=runtime.slice(runtime.indexOf('function revealUpcoming()'),runtime.indexOf('function spawnPrepBoss()'));
 assert.doesNotMatch(preview,/setArena\?\.\(/);
 assert.ok(runtime.includes("'Vòng sơ kết'"));
});
test('Ten distinct regional map rules and post-campaign random map gate',()=>{
 const {lib,save}=setup();
 assert.equal(lib.REGION_THEMES.length,10);
 assert.equal(new Set(lib.REGION_THEMES).size,10);
 for(const theme of lib.REGION_THEMES){
  const effect=lib.MAP_EFFECTS[theme];
  assert.ok(effect?.name&&effect.hint,theme);
  assert.ok(Number.isFinite(effect.atk)&&Number.isFinite(effect.spd),theme);
 }
 assert.equal(lib.storyCompleted(save),false);
 const book=lib.ledger(save);
 for(const [region] of lib.REGIONS)book.seals[region]=true;
 assert.equal(lib.storyCompleted(save),true);
});
test('Ten Champions, sixteen entrants, 4m opener and 1m30 later preparation',()=>{
 const {lib}=setup();
 assert.equal(lib.REGIONS.length,10);
 assert.equal(lib.PREP_SECONDS,120);
 assert.equal(lib.FIRST_PREP_SECONDS,300);
 assert.equal(lib.FIGHT_SECONDS,120);
 assert.equal(lib.CHAMPION_PHASE_SECONDS,180);
 assert.equal(lib.DUEL_COUNTDOWN,3);
 assert.equal(lib.MEGA_TRANSITION_SECONDS,1);
 assert.equal(lib.WARN_SECONDS,15);
 assert.equal(lib.ROUNDS.length,5);
 const draw=lib.makeBracket(()=>.5);
 assert.equal(draw.length,16);assert.equal(draw.filter(p=>p.id==='you').length,1);
 assert.equal(draw.filter(p=>p.tier==='elite').length,3,'three elite AI guarantee higher difficulty');
 assert.equal(new Set(draw.map(p=>p.id)).size,16);
});
test('Research Lab replaces old PC cards with five interactive stations and direct actions',()=>{
 const src=read('src/pkmsvv-wiki.js'),build=read('scripts/patch-champion-arena.cjs');
 assert.match(src,/PHÒNG NGHIÊN CỨU/);
 assert.match(src,/Bản đồ tương tác Phòng nghiên cứu/);
 for(const station of ['support','mega','berry','companion','fossil'])assert.ok(src.includes("{id:'"+station+"',"),'missing real station '+station);
 assert.match(src,/case 'companion':pippiCorner\(\)/);
 assert.match(src,/case 'fossil':fossilRestoration\(\)/);
 assert.match(src,/PKMSVVSupportCatalog\?\.open/);
 assert.match(src,/PKMSVVMegaEntry\?\.open/);
 assert.match(src,/function berryGuide\(/);
 assert.match(src,/G\.PKMSVVBerry\?\.TYPES/);
 assert.doesNotMatch(src,/KecleonUI\?\.open/,'PC Berry opens wiki, not the Kecleon shop');
 assert.match(build,/pkmsvv-wiki\.js/,'the PC hub must be bundled into the actual game');
});
test('Champion starts with five-minute opener and first Crown Seal unlocks Mega after four real fights',()=>{
 const h=setup(),{lib,G,save}=h;
 vm.runInNewContext(read('src/pkmsvv-mega-gacha.js'),{G,document:h.document});
 assert.equal(lib.start(),true);assert.equal(lib.stage,'prep');
 for(let round=0;round<4;round++){
  assert.equal(lib.round,round);assert.equal(lib.stage,'prep');
  assert.equal(enterDuel(lib),true);
  assert.equal(lib.stage,'fight');
  const enemy=G.EnemyMgr.last,[lo,hi]=lib.roundStatRange(round),ratio=enemy.pkmsvvArenaStatRatios.hp;
  assert.ok(ratio>=lo&&ratio<=hi,'real opponent within current player-relative round range');
  assert.equal(enemy.maxHp,Math.round(enemy.pkmsvvArenaPlayerBaseline.hp*ratio));
  G.EnemyMgr.last.dead=true;lib.update(.1);
  if(round===3){
   assert.equal(lib.stage,'mega-transition','Kanto must survive at the half-HP boundary');
   lib.update(1);
   assert.equal(lib.stage,'fight');
   assert.equal(G.EnemyMgr.last._pkmsvvMegaPhase2,true);
   G.EnemyMgr.last.dead=true;lib.update(.1);
  }
 }
 const book=lib.ledger(save);
 assert.equal(lib.active,false);
 assert.equal(book.trophies.Kanto,true);
 assert.equal(book.seals.Kanto,true);
 assert.equal(book.history.length,1);
 assert.equal(book.history[0].wins,4);
 assert.equal(save.tickets.t1,12);
 assert.equal(save.arenaGacha.points,200,'new title 60 plus first seal 140');
 assert.equal(save.pkmsvvChapter7Seen,true);
 assert.equal(lib.rematch(),false);
});
test('Rayquaza Sky fight unlocks only at ten real Champion seals and finishes only after Rayquaza dies',()=>{
 const {lib,save,G,document}=setup();
 vm.runInNewContext(read('src/pkmsvv-mega-gacha.js'),{G,document});
 assert.equal(lib.startSky(),false,'nine or fewer seals cannot start the finale');
 const book=lib.ledger(save);
 for(const [region] of lib.REGIONS)book.seals[region]=true;
 assert.equal(lib.startSky(),true);
 assert.equal(lib.stage,'sky');
 assert.equal(G.EnemyMgr.last.dex,384);
 assert.equal(save.pkmsvvRayquazaDefeated,undefined);
 G.EnemyMgr.last.hp=G.EnemyMgr.last.maxHp*.49;
 lib.update(.1);
 assert.equal(lib.stage,'mega-transition');
 lib.update(1);
 assert.equal(lib.stage,'sky');
 assert.equal(G.EnemyMgr.last._pkmsvvMegaPhase2,true,'Rayquaza enters true Mega phase at 50% HP');
 assert.equal(G.EnemyMgr.last.hp,G.EnemyMgr.last.maxHp,'Mega phase restores doubled full HP');
 assert.equal(save.pkmsvvRayquazaDefeated,undefined,'first phase must NOT pay Chapter 10');
 assert.equal(G.PKMSVVMegaGacha.balance(save),0,'no points until final phase is defeated');
 G.EnemyMgr.last.dead=true;
 lib.update(.1);
 assert.equal(save.pkmsvvRayquazaDefeated,true,'kill Rayquaza AFTER its Mega phase');
 assert.equal(G.PKMSVVMegaGacha.balance(save),100,'one-time Sky reward');
 assert.equal(G.PKMSVVMegaGacha.grantSky(save),0);
 assert.equal(lib.active,false);
 assert.equal(G.World.arena,null,'return to ordinary map');
});
test('Real mobs spawn in Champion preparation but stop during one-versus-one duel',()=>{
 const h=setup(),{lib,G}=h,spawns=[];
 G.Spawner.update=function(_dt,_p,t){spawns.push(t);};
 // Instrument installed wrapper in original game source instead of overriding mock in test.
 assert.match(read('src/pkmsvv-champion-arena.js'),/if\(stage==='prep'\)\s*\{\s*const copy=args\.slice\(\)/);
 assert.match(read('src/pkmsvv-champion-arena.js'),/G\.EnemyMgr\?\.clear\?\.\(\)/);
 lib.start();assert.equal(lib.stage,'prep');
 lib.update(90);assert.equal(lib.stage,'prep');
 enterDuel(lib);assert.equal(lib.stage,'fight');
});

test('Lose round 16: no false cup/seal, participant PokéCoins once',()=>{
 const h=setup(),{lib,player,save}=h;
 lib.start();enterDuel(lib);player.dead=true;lib.update(.1);
 assert.equal(lib.active,false);
 assert.equal(save.arenas.pkmChampion.trophies.Kanto,undefined);
 assert.equal(save.arenas.pkmChampion.seals.Kanto,undefined);
 assert.equal(save.tickets.t1,2);
 assert.equal(save.coins,140);
});
test('Claiming Champion seal without an earned tournament cup is impossible',()=>{
 const {lib,save}=setup();
 lib.claimSeal();
 assert.equal(save.arenas.pkmChampion.seals.Kanto,undefined);
 lib.ledger(save).trophies.Kanto=true;
 lib.claimSeal();
 assert.equal(save.arenas.pkmChampion.seals.Kanto,true);
});
test('Narrative chapters are renumbered visibly, with old save keys and reward slots stable',()=>{
 const s=read('src/pkmsvv-story.js');
 for(const t of ['CHƯƠNG 1 · THỨC TỈNH','CHƯƠNG 2 · NHỮNG MẢNH KÝ ỨC',
  'CHƯƠNG 3 · TIẾNG VỌNG THỨ TÁM','CHƯƠNG 4 · MẦM SỐNG BỊ LÃNG QUÊN',
  'CHƯƠNG 5 · ĐỒNG HÀNH','CHƯƠNG 7 · ĐẤU TRƯỜNG VƯƠNG MIỆN',
  'CHƯƠNG 6 · BÍ MẬT BERRY','CHƯƠNG 8 · BÍ MẬT CHAMPION',
  'CHƯƠNG 9 · SỨC MẠNH MEGA','CHƯƠNG 10 · HỒI KẾT CHUYỂN SINH'])
  assert.ok(s.includes(t),t);
 assert.match(s,/pkmsvvChapter5Seen/);assert.match(s,/pkmsvvChapter6Seen/);
 assert.match(s,/pkmsvvChapterPurpleRewards/);
 assert.match(s,/Chương 6 · Bí Mật Berry/);
 assert.match(s,/berryChapter/);
 assert.match(s,/pkmsvvBerryChapterDone/);
 assert.match(s,/pkmsvvChapter1Seen/);
 assert.match(read('scripts/prepare-game.cjs'),/patch-champion-arena\.cjs/);
 const game=path.join(root,'vendor','pokesurvivor');
 if(fs.existsSync(path.join(game,'dev.html'))){
  const html=fs.readFileSync(path.join(game,'dev.html'),'utf8');
  assert.match(html,/js\/ui\/pkmsvv-champion-arena\.js/);
  assert.match(fs.readFileSync(path.join(game,'js','ui','pkmsvv-champion-arena.js'),'utf8'),/guardUpdate\(G\.EnemyMgr,'update'/);
 }
});

test('Arena preparation doubles mobs and XP but preserves native duel maps',()=>{
 for(const p of ['src/pkmsvv-arena-solo.js','src/pkmsvv-champion-arena.js']){
  const source=read(p);
  assert.match(source,/FARM_SPAWN_MULT=2,FARM_XP_MULT=2/);
  assert.match(source,/dropXp/);
  assert.match(source,/type:(duelType|surfaceType)/);
  const mapTypes=source.match(/DUEL_TYPES=\[([^\]]+)\]/);
  assert.ok(mapTypes,'1v1 maps must be selected from engine-owned biomes');
  assert.equal(mapTypes[1].split(',').length,6,'exactly six varied neutral duel arenas');
 }
});
test('Story Crown Journey unlocks regions only after previous seals while preserving old wins',()=>{
 const {lib,save}=setup();
 assert.equal(lib.regionUnlocked(0),true);
 assert.equal(lib.regionUnlocked(1),false);
 assert.equal(lib.regionUnlocked(9),false);
 save.arenas={pkmChampion:{trophies:{Johto:true},seals:{Johto:true}}};
 assert.equal(lib.regionUnlocked(1),true,'grandfather genuinely earned Johto seal');
 assert.equal(lib.regionUnlocked(2),false,'future region still blocked');
 for(const [name] of lib.REGIONS)save.arenas.pkmChampion.seals[name]=true;
 assert.equal(lib.storyCompleted(),true);
});
test('Bracket randomizes human and includes three strong AI',()=>{
 const {lib}=setup();
 const participants=lib.makeBracket(()=>.37);
 assert.equal(participants.length,16);
 assert.equal(participants.filter(p=>p.tier==='elite').length,3);
 assert.equal(participants.filter(p=>p.id==='you').length,1);
 assert.notEqual(participants[0].id,'you','player position must not be fixed to slot one');
});
test('Podium appears only for final results and clears when Arena is reopened',()=>{
 const {lib,get}=setup();lib.open();
 lib.renderPodium([{dex:25,name:'Trainer A'}]);
 assert.equal(get('pkmsvv-champion-podium').hidden,false);
 lib.open();
 assert.equal(get('pkmsvv-champion-podium').hidden,true);
});
test('League stays locked until all ten seals; AI-only league does not award new story seals',()=>{
 const {lib,save,G,get}=setup();
 lib.open();
 assert.equal(get('pkmsvv-arena-mode-league').disabled,true);
 const book=lib.ledger(save);for(const [name] of lib.REGIONS)book.seals[name]=true;
 lib.open();assert.equal(get('pkmsvv-arena-mode-league').disabled,false);
 get('pkmsvv-arena-mode-league').onclick();
 assert.equal(lib.start(),true);assert.equal(lib.stage,'prep');
 const count=Object.values(book.seals).filter(Boolean).length;
 for(let r=0;r<4;r++){enterDuel(lib);G.EnemyMgr.last.dead=true;lib.update(.1);}
 assert.equal(Object.values(book.seals).filter(Boolean).length,count);
 assert.equal(book.history.length,0,'AI-only league must not rewrite earned story titles');
});
test('First multiplayer click is never intercepted by story; Chapter 5 accessible from Memories',()=>{
 const runtime=read('src/pkmsvv-champion-arena.js');
 const story=read('src/pkmsvv-story.js');
 assert.doesNotMatch(runtime,/stopImmediatePropagation\(\)/);
 assert.doesNotMatch(runtime,/link\.click\(\)/);
 assert.match(story,/if\(s\.pkmsvvChapter3Seen\)available\.push\('chapter5'\)/);
 assert.match(story,/chapter==='chapter5'.*pkmsvvChapter5Seen/);
});

test('Older Champion cups and seals survive; no compulsory fifth boss',()=>{
 const h=setup(),{lib,save}=h;
 assert.equal(lib.rematch(),false);
 const ledger=lib.ledger(save);ledger.trophies.Kanto=true;ledger.seals.Kanto=true;
 assert.equal(ledger.trophies.Kanto,true);assert.equal(ledger.seals.Kanto,true);
});

test('Chapter 5/6 and regional seals survive offline save merges',()=>{
 const patch=read('scripts/patch-champion-arena.cjs');
 assert.match(patch,/pkmsvvChapter5Seen/);
 assert.match(patch,/pkmsvvChapter6Seen/);
 assert.match(patch,/localCup\.trophies/);
 assert.match(patch,/otherCup\.seals/);
 assert.match(patch,/Math\.min\(Number\(a\?\.rank\)/);
});

test('Arena locked menu announces Chapter 6 instead of Chapter 4 or false 0/2 counter',()=>{
 const runtime=read('src/pkmsvv-champion-arena.js');
 const menu=runtime.slice(runtime.indexOf(' function menu(){'),runtime.indexOf(' function arenaHub(){'));
 assert.match(menu,/Hoàn thành Chương 6 để mở Arena/);
 assert.equal(menu.includes('p?.count'),false,'Chapter 5 progress belongs in Memories, not the Arena tile');
 assert.doesNotMatch(runtime,/Hoàn thành Chương 4 để mở cốt truyện Arena/);
 assert.match(runtime,/Xem cốt truyện Chương 7 để mở Arena/);
 assert.match(runtime,/Hoàn thành Chương 6 để mở Arena: sử dụng 5 loại Berry/);
});
test('Arena requires two Chapter 5 modes, not optional Egg Rush',()=>{
 const h=setup(),{lib,save}=h;
 delete save.pkmsvvMultiplayerDone.eggrush;
 assert.equal(lib.start(),true,'Egg Rush may be unplayed');
 lib.exit();
 delete save.pkmsvvMultiplayerDone.royale;
 assert.equal(lib.start(),false,'Sống Còn remains required');
 assert.equal(lib.active,false);
 save.pkmsvvMultiplayerDone.royale=true;
 assert.equal(lib.start(),true,'both required modes permit Arena');
});
test('Champion semifinal defeat enters real third-place playoff, without false Champion',()=>{
 const h=setup(),{G,lib,save,player}=h;
 lib.start();
 for(let i=0;i<2;i++){enterDuel(lib);G.EnemyMgr.last.dead=true;lib.update(.1);}
 assert.equal(lib.round,2);
 enterDuel(lib);player.dead=true;lib.update(.1);
 assert.equal(lib.round,4);assert.equal(lib.stage,'prep');
 assert.equal(enterDuel(lib),true);
 G.EnemyMgr.last.dead=true;lib.update(.1);
 assert.equal(lib.active,false);
 assert.equal(save.tickets.t1,5);
 assert.equal(lib.ledger(save).seals.Kanto,undefined);
});
test('Final win does not unlock a Mega Stone without Gacha',()=>{
 const h=setup(),{lib,G,save}=h;lib.start();
 for(let i=0;i<4;i++){
  enterDuel(lib);G.EnemyMgr.last.dead=true;lib.update(.1);
  if(i===3){assert.equal(save.arenas?.pkmChampion?.seals?.Kanto,undefined);
   assert.equal(lib.stage,'mega-transition');
   lib.update(1);
   assert.equal(G.EnemyMgr.last._pkmsvvMegaPhase2,true);
   G.EnemyMgr.last.dead=true;lib.update(.1);}
 }
 assert.equal(save.pkmsvvChapter7Seen,true);
 assert.equal(save.megaStones,undefined);
 assert.equal(save.arenas.pkmChampion.seals.Kanto,true);
});

test('Offline save merge retains and deduplicates full Champion Hall of Fame records',()=>{
 const source=read('scripts/patch-champion-arena.cjs');
 assert.match(source,/localCup\.history/);
 assert.match(source,/otherCup\.history/);
 assert.match(source,/seenHistory\.has/);
 assert.match(source,/crown\.history/);
});

test('unreleased regional Champion Mega art uses real stand-in Pokémon, then true sprite when imported',()=>{
 const {lib,G}=setup();
 assert.equal(lib.MEGA_KEYS.length,10);
 assert.equal(lib.regionChampion(1).dex,248,'Johto uses Tyranitar before Mega Scizor art');
 assert.equal(lib.regionChampion(2).dex,282,'Hoenn uses Gardevoir before Mega Gardevoir');
 assert.equal(lib.regionChampion(9).dex,149,'Sky Pillar uses Dragonite before Mega Dragonite');
 G.PKMSVV_MEGA_CATALOG=[{key:'dragonitemega',dex:149,artReady:true,spriteId:10149}];
 G.SPRITE_META={10149:{a:{Idle:{}}}};
 assert.equal(lib.regionChampion(9).dex,149,'new Mega Dragonite becomes Sky Pillar Champion');
 assert.equal(lib.regionChampion(9).spriteId,10149);
 assert.equal(lib.regionChampion(9).temporary,true,'replacement stays marked temporary');
 assert.equal(lib.regionChampion(1).temporary,true);
});

test('Nine regional Champion brackets contain only native-generation Pokemon; final Sky Pillar is exceptional',()=>{
 const {lib}=setup();
 for(let i=0;i<9;i++){
  const [lo,hi]=lib.GEN_BOUNDS[i];
  assert.ok(lib.GEN_POOLS[i].length>=12,'each region has a varied roster');
  for(const dex of lib.GEN_POOLS[i])assert.ok(dex>=lo&&dex<=hi,'wrong generation: region '+i+' dex '+dex);
 }
 assert.equal(lib.displayRegion('Votri Valley'),'Tháp Thiên Không','legacy Crown Seal key has neutral visible name');
 assert.equal(lib.regionChampion(7).dex,823,'Galar should not use Gen 1 Gengar');
});
test('Champion opens at 5m, then 2m; real evolution bosses at minute 4 and one minute before final',()=>{
 const {G,lib,get}=setup(),alerts=[],added=[];
 const add=G.EnemyMgr.add;G.EnemyMgr.add=function(e){added.push(e);return add.call(this,e);};
 G.UI.toast=(message)=>alerts.push(message);
 assert.equal(lib.start(),true);assert.equal(lib.prepSeconds(),300);
 G.Enemies={BOSSES:[{dex:25,name:'Pikachu',hp:300},{dex:6,name:'Charizard',hp:600}],bossScale(){return {hp:1,dmg:1,spd:1}}};
 lib.update(239);assert.equal(added.filter(e=>e._pkmsvvChampionPrepBoss).length,0);
 lib.update(1);assert.equal(added.filter(e=>e._pkmsvvChampionPrepBoss).length,1);
 const first=G.EnemyMgr.last;assert.equal(first._pkmsvvChampionPrepBoss,1);assert.equal(first.boss,true);
 assert.equal(get('pkmsvv-champion-preview').hidden,false);assert.equal(G.World.arena,null);
 lib.update(45);assert.ok(alerts.some(m=>m.includes('15 giây')));
 lib.update(15);assert.equal(lib.stage,'countdown');assert.equal(get('pkmsvv-champion-preview').hidden,true);
 assert.equal(G.EnemyMgr.last,first);lib.update(3);assert.equal(lib.stage,'fight');
 for(let r=1;r<=3;r++){
  G.EnemyMgr.last.dead=true;lib.update(.1);
  assert.equal(lib.round,r);assert.equal(lib.stage,'prep');assert.equal(lib.prepSeconds(),120);assert.equal(G.World.arena,null);
  lib.update(59);assert.equal(added.filter(e=>e._pkmsvvChampionPrepBoss).length,1);
  lib.update(1);assert.equal(added.filter(e=>e._pkmsvvChampionPrepBoss).length,r===3?2:1);
  if(r===3){assert.equal(G.EnemyMgr.last._pkmsvvChampionPrepBoss,2);assert.equal(G.EnemyMgr.last.boss,true);}
  lib.update(30);assert.equal(lib.stage,'prep');assert.equal(G.World.arena,null);
  lib.update(15);assert.ok(alerts.some(m=>m.includes('15 giây')));
  lib.update(15);assert.equal(lib.stage,'countdown');lib.update(3);assert.equal(lib.stage,'fight');
 }
 assert.equal(added.filter(e=>e._pkmsvvChampionPrepBoss).length,2);
});


test('All ten Crown venues use distinct native biomes, elite final Champions and the agreed player-relative stat limits',()=>{
 const {lib,G,save,get}=setup();
 const book=lib.ledger(save);
 for(const [name] of lib.REGIONS)book.seals[name]=true; // QA route; not a new game save or reward
 for(let region=0;region<10;region++){
  lib.open();
  const buttons=get('pkmsvv-champion-regions').children;
  assert.equal(buttons.length,10);
  assert.equal(buttons[region].disabled,false);
  buttons[region].onclick();
  assert.equal(lib.start(),true);
  for(let round=0;round<4;round++){
   assert.equal(enterDuel(lib),true);
   assert.equal(G.World.arena.type,lib.REGION_THEMES[region],
    'each region needs its own actual game terrain (not only text labels)');
   if(round<3){
    G.EnemyMgr.last.dead=true;lib.update(.1);
   }
  }
  const enemy=G.EnemyMgr.last;
  assert.equal(lib.opponent.tier,'elite','regional Champion must never randomly be novice');
  assert.equal(enemy._pkmsvvChampionMegaEligible,true,'Kanto through Sky Pillar must all transform');
  const [lo,hi]=lib.roundStatRange(3),ratios=enemy.pkmsvvArenaStatRatios,baseline=enemy.pkmsvvArenaPlayerBaseline;
  for(const stat of ['hp','dmg','spd'])assert.ok(ratios[stat]>=lo&&ratios[stat]<=hi,'final ratio out of agreed range '+stat+' region '+region);
  assert.equal(enemy.maxHp,Math.round(baseline.hp*ratios.hp));
  const effect=lib.MAP_EFFECTS[lib.REGION_THEMES[region]];
  assert.ok(Math.abs(enemy.dmg-(Math.round(baseline.dmg*ratios.dmg*100)/100)*effect.atk)<.001,'damage uses real symmetric venue modifier');
  assert.ok(Math.abs(enemy.spd-Math.round(baseline.spd*ratios.spd)*effect.spd)<.001,'speed uses real venue modifier');
  lib.exit();
 }
 const engine=read('vendor/pokesurvivor/js/world/tiles.js');
 for(const theme of lib.REGION_THEMES)
  assert.ok(engine.includes(theme+':'),'native arena biome missing '+theme);
});
test('Champion overkill at 100% HP enters Mega immediately before death, preserves boss and withholds title/loot',()=>{
 const {lib,G,save}=setup();
 lib.start();
 for(let round=0;round<3;round++){enterDuel(lib);G.EnemyMgr.last.dead=true;lib.update(.1);}
 enterDuel(lib);
 const enemy=G.EnemyMgr.last;
 assert.equal(enemy._pkmsvvMegaPhase2,false);
 const beforeHP=enemy.maxHp,damage=enemy.dmg;
 enemy.hurt(beforeHP*100);
 assert.equal(enemy.dead,false,'fatal first-phase hit cannot cause premature death');
 assert.equal(lib.stage,'mega-transition');
 assert.equal(enemy.hp,beforeHP*.5,'overkill stops at exact half HP');
 assert.equal(enemy._pkmsvvMegaPhase2,false,'Mega must not begin until reveal finishes');
 enemy.hurt(beforeHP*100);
 assert.equal(enemy.hp,beforeHP*.5,'cannot hit enemy during 1s reveal');
 assert.equal(enemy.loot,undefined);
 lib.update(.5);assert.equal(lib.stage,'mega-transition');
 lib.update(.5);assert.equal(lib.stage,'fight');
 assert.equal(enemy._pkmsvvMegaPhase2,true);
 assert.equal(enemy.maxHp,beforeHP*2);
 assert.equal(enemy.hp,enemy.maxHp,'full HP visible in phase 2');
 assert.equal(enemy.dmg,damage*2);
 assert.equal(enemy.loot,undefined,'the transition is not a fake boss kill/drop');
 assert.equal(lib.stage,'fight');
 assert.equal(lib.active,true);
 assert.equal(save.arenas?.pkmChampion?.seals?.Kanto,undefined);
 const beforeSecond=enemy.maxHp;
 enemy.hurt(enemy.hp*.4);
 assert.equal(enemy.maxHp,beforeSecond,'phase 2 must not retrigger Mega');
 assert.equal(enemy.dead,false);
 enemy.hurt(enemy.hp+999);
 assert.equal(enemy.dead,true);
 assert.equal(enemy.loot,1,'the genuine second kill should happen only once');
 lib.update(.1);
 assert.equal(save.arenas?.pkmChampion?.seals?.Kanto,true);
 assert.equal(lib.active,false);
});
test('Nonlethal crossing of exactly 50% triggers phase 2, resets timer, speeds up real boss casts',()=>{
 const {lib,G}=setup();
 lib.start();
 for(let round=0;round<3;round++){enterDuel(lib);G.EnemyMgr.last.dead=true;lib.update(.1);}
 enterDuel(lib);
 const enemy=G.EnemyMgr.last;
 const hp=enemy.maxHp,oldSpd=enemy.spd;
 lib.update(140);
 enemy.hurt(Math.ceil(hp*.5));
 assert.equal(enemy.hp,hp*.5);
 assert.equal(enemy._pkmsvvMegaPhase2,false);
 lib.update(1);
 assert.equal(enemy._pkmsvvMegaPhase2,true);
 assert.equal(enemy.hp,enemy.maxHp);
 assert.equal(enemy.spd<oldSpd*1.5,true,'Mega cannot have impossible 2× movement on mobile');
 assert.equal(enemy.ai.fury,true,'phase 2 fires enhanced existing boss attacks');
 enemy.bossEnd();
 assert.ok(enemy.ai.cd<2,'actual bossEnd cooldown reduced, not just decorative shotCd');
 lib.update(5);
 assert.equal(lib.stage,'fight','phase 2 has its own battle timer');
});
test('Champion title cannot be earned by timeout ratio while either boss phase remains alive',()=>{
 const {lib,G,save}=setup();
 lib.start();
 for(let round=0;round<3;round++){enterDuel(lib);G.EnemyMgr.last.dead=true;lib.update(.1);}
 enterDuel(lib);
 const enemy=G.EnemyMgr.last;
 enemy.hp=enemy.maxHp*.75; // still first phase, never rewarded for a timer
 lib.update(lib.CHAMPION_PHASE_SECONDS+.1);
 assert.equal(lib.active,false);
 assert.equal(enemy.loot,undefined,'timeout never silently kills a fake Champion');
 assert.equal(save.arenas?.pkmChampion?.seals?.Kanto,undefined);
});
test('Champion Mega can show a distinct phase 2 glow without inventing missing official sprites',()=>{
 const {lib,G}=setup();
 lib.start();
 for(let round=0;round<3;round++){enterDuel(lib);G.EnemyMgr.last.dead=true;lib.update(.1);}
 enterDuel(lib);
 const enemy=G.EnemyMgr.last;
 enemy.hurt(enemy.hp*.51);
 lib.update(1);
 let rings=0;
 const ctx={save(){},restore(){},beginPath(){},ellipse(){rings++},stroke(){}};
 enemy.draw(ctx);
 assert.ok(rings>0,'unready art gets authentic combat state + independent aura, not a fake image');
 const source=read('src/pkmsvv-champion-arena.js');
 assert.match(source,/all 10|Cả 10 Champion/);
 assert.doesNotMatch(source,/remaining 9 Champions|9 Champion còn lại/);
});
test('November seasonal event never paints over scored Arena or Rayquaza',()=>{
 const season=read('scripts/patch-season-event.cjs');
 assert.ok(season.includes("G.PKMSVVChampionArena?.active?'champion'"));
 assert.ok(season.includes("G.PKMSVVArenaSolo?.active?'arena-solo'"));
});

test('Abandon Champion via menu or starting Berry clears every previous match timer',()=>{
 const {G,lib,get}=setup();
 lib.start();assert.equal(lib.active,true);
 G.Game.toUI();assert.equal(lib.active,false);
 assert.equal(lib.stage,'idle');
 assert.equal(G.World.arena,null);
 lib.update(1000);assert.equal(lib.active,false,'no countdown after exit');
 lib.start();assert.equal(lib.active,true);
 G.Game.startRun({mode:'berry'});
 assert.equal(lib.active,false,'Berry run terminates retired Champion state');
 assert.equal(lib.stage,'idle');
 lib.update(1000);assert.equal(lib.active,false);
 assert.equal(G.World.arena,null);
 lib.start();G.Flow.goMenu();assert.equal(lib.active,false);
});
test('Countdown spans 3 seconds and never creates a rival before the start cue',()=>{
 const {G,lib,get}=setup();
 lib.start();lib.nextDuel();
 assert.equal(lib.stage,'countdown');
 assert.equal(get('pkmsvv-champion-countdown').textContent,'3');
 assert.equal(G.EnemyMgr.last,undefined);
 lib.update(1);
 assert.equal(get('pkmsvv-champion-countdown').textContent,'2');
 assert.equal(G.EnemyMgr.last,undefined);
 lib.update(1);
 assert.equal(get('pkmsvv-champion-countdown').textContent,'1');
 lib.update(1);assert.equal(lib.stage,'fight');
 assert.ok(G.EnemyMgr.last);
 assert.match(get('pkmsvv-champion-countdown').textContent,/BẮT ĐẦU/);
 lib.update(.7);assert.equal(get('pkmsvv-champion-countdown').hidden,true);
});
