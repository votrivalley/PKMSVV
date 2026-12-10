'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
function setup(){
 const forms=[
 {name:'Charizard-Mega-X',key:'charizardmegax',stone:'Charizardite X',stoneKey:'charizarditex',storyLocked:false},
 {name:'Lucario-Mega',key:'lucariomega',stone:'Lucarionite',stoneKey:'lucarionite',storyLocked:false},
 {name:'Mewtwo-Mega-X',key:'mewtwomegax',stone:'Mewtwonite X',stoneKey:'mewtwonitex',storyLocked:true},
 {name:'Rayquaza-Mega',key:'rayquazamega',stone:null,stoneKey:null,storyLocked:true}];
 const save={pkmsvvChapter7Seen:true,megaStones:{},arenaGacha:{points:500,pity:0,pulls:0,championPaid:{}}};
 const G={DB:{save,commit(){this.commits=(this.commits||0)+1}},PKMSVV_MEGA_CATALOG:forms,
  PKMSVVMegaPhase3:{publicCombatSupported:()=>true},
  I18n:{lang:'vi'},UI:{toast(){}},Audio:{sfx(){}}};
 const document={readyState:'loading',addEventListener(){}};
 vm.runInNewContext(read('src/pkmsvv-mega-gacha.js'),{G,document});
 return {G,save,gacha:G.PKMSVVMegaGacha};
}
test('Arena Gacha is separate: 100 points, base 1.5% legendary, 30 roll guaranteed',()=>{
 const {gacha}=setup();
 assert.equal(gacha.COST,100);assert.equal(gacha.LEGEND_RATE,.015);
 assert.equal(gacha.LEGEND_PITY,30);
 assert.ok(read('src/pkmsvv-mega-gacha.js').includes('pkmsvv-gacha-tab-pokemon'));
 assert.ok(read('src/pkmsvv-mega-gacha.js').includes('pkmsvv-gacha-tab-mega'));
});
test('Champion grants 140 points per new regional Seal, not for repeated claims',()=>{
 const {save,gacha}=setup();
 save.arenaGacha.points=0;
 assert.equal(gacha.grantChampion(save,'Kanto'),140);
 assert.equal(gacha.grantChampion(save,'Kanto'),0);
 assert.equal(gacha.grantChampion(save,'Hoenn'),140);
 assert.equal(gacha.balance(save),280);
 assert.equal(Object.keys(save.arenaGacha.championPaid).length,2);
});
test('Real Arena tournament rewards, repeat champions and no participation exploit',()=>{
 const {save,gacha}=setup();save.arenaGacha.points=0;
 assert.equal(gacha.grantTournament(save,'Kanto',1,true),60);
 assert.equal(gacha.grantTournament(save,'Kanto',1,false),50);
 assert.equal(gacha.grantTournament(save,'Kanto',2,false),30);
 assert.equal(gacha.grantTournament(save,'Kanto',3,false),15);
 assert.equal(gacha.grantTournament(save,'Kanto',9,false),0);
 assert.equal(gacha.balance(save),155);
 for(const [rank,replay,league] of [[1,50,80],[2,25,40],[3,10,20],[4,0,0]]){
  assert.equal(gacha.grantTournament(save,'Kanto',rank,false,true),replay);
  assert.equal(gacha.grantTournament(save,'League',rank,false),league);
 }
});
test('Pull costs exactly 100, cannot bypass Chapter 7 or grant Pokémon/story',()=>{
 const {G,save,gacha}=setup();
 save.pkmsvvChapter7Seen=false;
 const initial=JSON.stringify(save);
 assert.equal(gacha.pull(save,()=>0),null);
 assert.equal(JSON.stringify(save),initial);
 save.pkmsvvChapter7Seen=true;
 const rare=gacha.pull(save,()=>0);
 assert.equal(rare.legendary,true);
 assert.equal(rare.stone,'Mewtwonite X');
 assert.equal(gacha.balance(save),400);
 assert.equal(save.megaStones.mewtwonitex,1);
 assert.equal(save.owned,undefined,'never grant the original Pokémon');
 assert.equal(save.megaStoryCleared,undefined,'never bypass legendary quest');
 assert.equal(G.DB.commits,1);
 save.arenaGacha.points=99;
 assert.equal(gacha.pull(save,()=>0),null);
 assert.equal(save.arenaGacha.points,99);
});
test('Duplicate Mega Stones can still roll, reimburse 50 ordinary or 200 legendary points',()=>{
 const {save,gacha}=setup();
 let r=gacha.pull(save,()=>.4);
 assert.equal(r.name,'Charizard-Mega-X');assert.equal(r.duplicate,false);
 const bal=gacha.balance(save);
 r=gacha.pull(save,()=>.4);
 assert.equal(r.name,'Charizard-Mega-X');assert.equal(r.duplicate,true);
 assert.equal(r.refund,50);assert.equal(gacha.balance(save),bal-50);
 save.arenaGacha.points=300;
 r=gacha.pull(save,()=>0);
 assert.equal(r.legendary,true);assert.equal(r.duplicate,false);
 const pre=gacha.balance(save);
 r=gacha.pull(save,()=>0);
 assert.equal(r.duplicate,true);assert.equal(r.refund,200);
 assert.equal(gacha.balance(save),pre+100);
 assert.ok(gacha.canPull(save));
 assert.ok(!gacha.pool(save,true).some(f=>f.key==='rayquazamega'),'no-stone forms are not prize stones');
});
test('Legendary pity triggers on pull 30 and resets on a true legendary stone',()=>{
 const {save,gacha}=setup();
 save.arenaGacha.pity=28;
 let r=gacha.pull(save,()=>.5);
 assert.equal(r.legendary,false);
 assert.equal(save.arenaGacha.pity,29);
 r=gacha.pull(save,()=>.5);
 assert.equal(r.legendary,true);
 assert.equal(save.arenaGacha.pity,0);
 assert.equal(save.arenaGacha.pulls,2);
});
test('Legacy Pokémon ticket Gacha no longer grants random Mega Stones',()=>{
 const phase=read('src/pkmsvv-mega-phase3.js');
 assert.doesNotMatch(phase,/G\.Gacha\.pull\s*=\s*function/);
 assert.match(read('scripts/patch-champion-arena.cjs'),/pkmsvv-mega-gacha\.js/);
 assert.match(read('scripts/patch-champion-arena.cjs'),/pkmsvv-mega-gacha\.css/);
 const runtime=read('src/pkmsvv-champion-arena.js');
 assert.match(runtime,/G\.PKMSVVMegaGacha\?\.grantTournament/);
 assert.match(runtime,/G\.PKMSVVMegaGacha\?\.grantChampion/);
});
test('Prepared offline bundle loads physical Mega machine without network and outside Pokémon Gacha',()=>{
 const base=path.join(root,'vendor','pokesurvivor');
 if(!fs.existsSync(path.join(base,'dev.html')))return;
 const html=fs.readFileSync(path.join(base,'dev.html'),'utf8');
 assert.match(html,/js\/ui\/pkmsvv-mega-gacha\.js/);
 assert.ok(html.indexOf('pkmsvv-mega-phase3.js')<html.indexOf('pkmsvv-mega-gacha.js'));
 assert.ok(html.indexOf('pkmsvv-mega-gacha.js')<html.indexOf('pkmsvv-champion-arena.js'));
 assert.ok(fs.statSync(path.join(base,'js','ui','pkmsvv-mega-gacha.js')).size>1000);
});

test('Pre-existing Arena cups and Champion seals receive backfilled points once, never on reopen',()=>{
 const {G,save,gacha}=setup();
 save.arenaGacha.points=0;
 save.arenas={pkmChampion:{trophies:{Kanto:true,Johto:true},seals:{Kanto:true,Johto:false},rewards:{}}};
 assert.equal(gacha.syncLegacyArena(save),180);
 assert.equal(gacha.balance(save),180);
 assert.equal(gacha.syncLegacyArena(save),0,'no repeat awards on reload');
 assert.equal(G.DB.commits,1);
 assert.equal(gacha.grantChampion(save,'Kanto'),0);
 assert.equal(gacha.grantChampion(save,'Johto'),140);
 assert.equal(gacha.balance(save),320);
});
test('Fresh earned cup never triggers duplicate backfill in Mega tab',()=>{
 const {save,gacha}=setup();
 save.arenaGacha.points=0;
 assert.equal(gacha.grantTournament(save,'Kanto',1,true),60);
 save.arenas={pkmChampion:{trophies:{Kanto:true},seals:{},rewards:{}}};
 assert.equal(gacha.syncLegacyArena(save),0);
 assert.equal(gacha.balance(save),60);
});

test('All 92 named Mega Stones have correct sprite offsets in the 16-column Showdown atlas',()=>{
 const source=JSON.parse(read('src/mega-stone-sprite-map.json'));
 const forms=JSON.parse(read('data/mega-source-catalog.json')).forms;
 const keys=[...new Set(forms.filter(f=>f.megaStone).map(f=>f.megaStone.toLowerCase().replace(/[^a-z0-9]/g,'')))];
 assert.equal(keys.length,92);
 assert.equal(source.columns,16);
 assert.equal(source.tileSize,24);
 for(const k of keys)assert.ok(Number.isInteger(source.icons[k])&&source.icons[k]>=0,'missing stone art '+k);
 const builder=read('scripts/install-mega-stone-icons.cjs');
 assert.match(builder,/itemicons-sheet\.png/);
 assert.match(builder,/requiredHeight/);
 assert.match(read('scripts/patch-champion-arena.cjs'),/pkmsvv-mega-item-map\.js/);
});
test('Mega Gacha reuses the real Pokémon machine, then reveals the drawn item without rerolling',()=>{
 const script=read('src/pkmsvv-mega-gacha.js');
 assert.match(script,/G\.Slots\.play\(canvas,\[\{rarity:r\.legendary\?5:3,shiny:false\}\],\{/);
 assert.match(script,/function revealStone\(root,r\)/);
 assert.match(script,/stoneIcon\(r\.stoneKey,112\)/);
 assert.match(script,/drawStoneSlot\(ctx,key,x,y,size=24\)/);
 assert.match(script,/preloadStoneSheet\(\)/);
 assert.match(script,/mega:\{prize:r\.stoneKey,keys\}/);
 assert.match(read('scripts/patch-mega-slot-reels.cjs'),/megaReels/);
 assert.match(read('scripts/patch-champion-arena.cjs'),/patch-mega-slot-reels\.cjs/);
 assert.match(script,/if\(busy\)return;/);
 assert.match(script,/const r=pull\(\)/);
 assert.match(script,/role','dialog/);
 const css=read('src/pkmsvv-mega-gacha.css');
 assert.match(css,/itemicons-sheet\.png/);
 assert.match(css,/image-rendering:pixelated/);
 assert.match(css,/prefers-reduced-motion/);
});
test('Built Mega assets are offline and ship with PC, Web and signed Android',t=>{
 const game=path.join(root,'vendor','pokesurvivor');
 const icon=path.join(game,'assets','mega-items','itemicons-sheet.png');
 const map=path.join(game,'js','data','pkmsvv-mega-item-map.js');
 if(!fs.existsSync(game)){t.skip('Run npm run prepare:game first');return;}
 assert.ok(fs.existsSync(icon),'Mega Stone sprite atlas must be bundled for offline runtime');
 assert.ok(fs.statSync(icon).size>30000);
 assert.ok(fs.readFileSync(map,'utf8').includes('charizarditex'));
 const html=fs.readFileSync(path.join(game,'dev.html'),'utf8');
 assert.match(html,/js\/data\/pkmsvv-mega-item-map\.js/);
});

test('Mega draw excludes missing real sprites while existing stones and pity remain intact',()=>{
 const {G,save,gacha}=setup();
 G.PKMSVVMegaEntry={hasSprite:f=>f.key==='charizardmegax'};
 save.megaStones.lucarionite=1;save.arenaGacha.pity=29;
 assert.equal(gacha.pool(save,false).length,1);assert.equal(gacha.pool(save,true).length,0);
 const r=gacha.pull(save,()=>0);assert.equal(r.stoneKey,'charizarditex');
 assert.equal(save.megaStones.lucarionite,1);assert.equal(save.arenaGacha.pity,29);
});

test('Solo and Sky only award on actual eligible arena stages, rollback failed writes and never repay old Rayquaza',()=>{
 const {G,save,gacha}=setup();save.arenaGacha.points=0;
 G.PKMSVVArenaSolo={active:true,stage:'prep'};
 assert.equal(gacha.grantSolo(save,false),0);
 G.PKMSVVArenaSolo.stage='fight';G.DB.commit=()=>false;
 assert.equal(gacha.grantSolo(save,true),0);assert.equal(gacha.balance(save),0);
 G.DB.commit=()=>true;assert.equal(gacha.grantSolo(save,true),30);assert.equal(gacha.grantSolo(save,false),10);
 G.PKMSVVArenaSolo.active=false;assert.equal(gacha.grantSolo(save,true),0);
 G.PKMSVVChampionArena={active:true,stage:'sky'};G.DB.commit=()=>false;
 assert.equal(gacha.grantSky(save),0);assert.equal(save.pkmsvvRayquazaDefeated,undefined);assert.equal(gacha.balance(save),40);
 G.DB.commit=()=>true;assert.equal(gacha.grantSky(save),100);assert.equal(save.pkmsvvRayquazaDefeated,true);assert.equal(gacha.grantSky(save),0);
 assert.equal(gacha.balance(save),140);
});

test('Gacha rejects art-only candidates and fails closed without combat readiness',()=>{
 const {G,save,gacha}=setup();
 G.PKMSVVMegaEntry={hasSprite:()=>true};
 G.PKMSVVMegaPhase3={publicCombatSupported:f=>f.key==='charizardmegax'};
 save.megaStones.lucarionite=1;save.arenaGacha.pity=29;
 assert.deepEqual(Array.from(gacha.pool(save,false),f=>f.key),['charizardmegax']);
 assert.equal(gacha.pool(save,true).length,0);
 assert.equal(gacha.pull(save,()=>0).stoneKey,'charizarditex');
 assert.equal(save.megaStones.lucarionite,1);assert.equal(save.arenaGacha.pity,29);
 delete G.PKMSVVMegaPhase3;
 const before=JSON.stringify(save);assert.equal(gacha.canPull(save),false);
 assert.equal(gacha.pull(save,()=>0),null);assert.equal(JSON.stringify(save),before);
});

function compensationFixture(){
 const h=setup(),{G,save}=h;
 const source=JSON.parse(read('data/mega-source-catalog.json')).forms;
 G.PKMSVV_MEGA_CATALOG=source.map(f=>({key:f.showdownKey,stoneKey:f.megaStone?.toLowerCase().replace(/[^a-z0-9]/g,''),storyLocked:false,name:f.name,stone:f.megaStone}));
 G.PKMSVVMegaPhase3={publicCombatSupported:f=>['steelixmega','lucariomega','houndoommega'].includes(f.key)};
 return h;
}
test('Legacy unavailable stones receive 200 each exactly once, including repaired forms; all stones retained',()=>{
 const {G,save,gacha}=compensationFixture();
 save.megaStones={steelixite:1,houndoominite:true,venusaurite:{unlocked:true},lucarionite:1,unknownstone:1,absolite:0};
 const before=JSON.stringify(save.megaStones);save.arenaGacha.pity=29;save.arenaGacha.pulls=18;
 const r=gacha.syncMegaCompensation(save);
 assert.equal(r.amount,600);assert.equal(gacha.balance(save),1100);
 assert.deepEqual(JSON.parse(JSON.stringify(save.pkmsvvMegaCompensationV1)),{schema:1,paid:{houndoominite:200,steelixite:200,venusaurite:200}});
 assert.equal(JSON.stringify(save.megaStones),before);assert.equal(save.arenaGacha.pity,29);assert.equal(save.arenaGacha.pulls,18);
 const reloaded=JSON.parse(JSON.stringify(save));G.DB.save=reloaded;reloaded.arenaGacha.points=0;
 assert.equal(gacha.syncMegaCompensation(reloaded),null);assert.equal(reloaded.arenaGacha.points,0);assert.equal(G.DB.commits,1);
});
test('Compensation rollback and guest guard: no money or receipt before successful commit',()=>{
 const {G,save,gacha}=compensationFixture();save.megaStones={steelixite:1,venusaurite:1};
 const before=JSON.stringify(save);G.DB.guest=true;assert.equal(gacha.syncMegaCompensation(save),null);
 G.DB.guest=false;G.DB.commit=()=>false;assert.equal(gacha.syncMegaCompensation(save),null);assert.equal(JSON.stringify(save),before);
 G.DB.commit=()=>true;assert.equal(gacha.syncMegaCompensation(save).amount,400);assert.equal(gacha.balance(save),900);
});
test('First legitimate post-update spin seals empty receipt before awarding repaired Mega',()=>{
 const {G,save,gacha}=compensationFixture();G.PKMSVVMegaPhase3.publicCombatSupported=f=>f.key==='steelixmega';
 assert.equal(gacha.syncMegaCompensation(save),null);assert.equal(save.pkmsvvMegaCompensationV1,undefined);
 assert.equal(gacha.pull(save,()=>0).stoneKey,'steelixite');assert.equal(gacha.balance(save),400);
 assert.deepEqual(JSON.parse(JSON.stringify(save.pkmsvvMegaCompensationV1)),{schema:1,paid:{}});
 assert.equal(gacha.syncMegaCompensation(save),null);assert.equal(gacha.balance(save),400);
});
