'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../src/pkmsvv-bond-fusion.js'),'utf8');
function fixture(){
 const p={moves:[],slots:[],dmgDealt:0,bonds:2},enemies=[],saved={coins:55};
 const G={Game:{state:'playing',st:{time:1},player:p},PKMSVVQuickRegion:{active:true},DB:{save:saved},Coop:{active:false},LevelUp:{offer:()=>[{type:'up'},{type:'up'},{type:'up'}]},EnemyMgr:{all:()=>enemies},FX:{ring(){},burst(){}}};
 vm.runInNewContext(src,{G});const api=G.PKMSVVFusionPilot;
 const move=(id,type,cat='special',lvl=3)=>({id,type,cat,lvl,def:{maxLvl:3}});
 const enemy=(x=0)=>({x,y:0,hp:1000,hurt(d){this.hp-=d;if(this.hp<=0)this.dead=true;},applySlow(){},applyStun(){}});
 const set=(...m)=>{p.moves=m;p.slots=m.map(x=>[x]);};
 return {p,G,api,move,enemy,enemies,set,saved};
}
test('MAX+MAX guaranteed card keeps skills, slots, Bonds and save, one resonance',()=>{
 const h=fixture(),a=h.move('flamethrower','fire'),b=h.move('gust','flying','special',2);h.set(a,b);assert.equal(h.api.options(h.p),null);b.lvl=3;
 const cards=h.G.LevelUp.offer(h.p);assert.equal(cards.length,3);assert.equal(cards[2].type,'fusion');assert.equal(cards[2].apply(h.p),true);assert.equal(h.p.moves[0],a);assert.equal(h.p.moves[1],b);assert.equal(h.p.slots.length,2);assert.equal(h.p.bonds,2);assert.equal(h.saved.coins,55);assert.equal(h.api.activate(h.p,'fire-wind'),false);
});
test('five groups react to actual native hit amounts, distinct marks and bounded targets',()=>{
 const pairs=[['fire-wind','flamethrower','fire','gust','flying'],['water-electric','surf','water','thunderbolt','electric'],['ice-physical','ice-beam','ice','tackle','normal'],['poison-grass','toxic','poison','razor-leaf','grass'],['ghost-psychic','shadow-ball','ghost','psychic','psychic']];
 for(const [id,a,ta,b,tb] of pairs){const h=fixture(),m=h.move(a,ta),n=h.move(b,tb,'physical');h.set(m,n);assert.equal(h.api.activate(h.p,id),true,id);const e=h.enemy();h.enemies.push(e,...Array.from({length:9},(_,i)=>h.enemy(i+1)));assert.equal(h.api.afterHit(h.p,e,m,100),0);if(id==='poison-grass')e.dead=true;const count=h.api.afterHit(h.p,e,n,100);assert.ok(count>0&&count<=5,id);assert.ok(h.enemies[1].hp<1000,id);assert.equal(h.api.afterHit(h.p,e,n,100),0);}
});
test('reject unlearned attacks, expired marks, other owner, co-op, non-MAX and cooldown',()=>{
 const h=fixture(),a=h.move('surf','water'),b=h.move('thunderbolt','electric');h.set(a,b);h.api.activate(h.p,'water-electric');const e=h.enemy(),other=h.enemy(20);h.enemies.push(e,other);h.api.afterHit(h.p,e,a,100);h.G.Game.st.time=7;assert.equal(h.api.afterHit(h.p,e,b,100),0);h.api.afterHit(h.p,e,a,100);assert.equal(h.api.afterHit(h.p,e,b,100,{}),0);assert.equal(h.api.afterHit(h.p,e,h.move('unknown','electric'),100),0);assert.ok(h.api.afterHit(h.p,e,b,100)>0);h.api.afterHit(h.p,e,a,100);assert.equal(h.api.afterHit(h.p,e,b,100),0);h.G.Game.st.time=11;h.G.Coop.active=true;assert.equal(h.api.afterHit(h.p,e,b,100),0);h.G.Coop.active=false;b.lvl=2;assert.equal(h.api.afterHit(h.p,e,b,100),0);h.api.reset(h.p);assert.equal(h.p._pkmsvvFusionUsed,undefined);
});
test('native source has both direct and projectile hooks, guide uses text',()=>{const prep=fs.readFileSync(path.join(__dirname,'../scripts/prepare-game.cjs'),'utf8');assert.match(prep,/PKMSVVFusionPilot\?\.afterHit\?\.\(pl,e,m,dmg\)/);assert.match(prep,/PKMSVVFusionPilot\?\.afterHit\?\.\(pl,e,p.src,p.dmg\*k/);assert.doesNotMatch(src,/assets\/fusion-icons/);assert.match(src,/icon:'move:'\+source.id/);});

test('real categories: special Fighting is not physical; non-damaging moves and duplicate IDs are excluded',()=>{const h=fixture();const ice=h.move('blizzard','ice');const sword=h.move('secret-sword','fighting','special');h.set(ice,sword);assert.equal(h.api.options(h.p),null);const crunch=h.move('crunch','dark','physical');h.set(ice,crunch);assert.equal(h.api.options(h.p).recipes[0].id,'ice-physical');const support=h.move('rain-dance','water');support.dmg=0;h.set(support,h.move('thunderbolt','electric'));assert.equal(h.api.options(h.p),null);h.set({...ice,id:'same',cat:'physical'},{...ice,id:'same',cat:'physical'});assert.equal(h.api.options(h.p),null);});
test('boss damage capped, foreign/friendly enemies excluded, original skills unchanged',()=>{const h=fixture(),a=h.move('surf','water'),b=h.move('thunderbolt','electric');h.set(a,b);h.api.activate(h.p,'water-electric');const e=h.enemy(),boss=h.enemy(10),ally=h.enemy(20);boss.boss=true;ally.friendly=true;h.enemies.push(e,boss,ally);h.api.afterHit(h.p,e,a,100);assert.equal(h.api.afterHit(h.p,e,b,100),1);assert.equal(boss.hp,1000-27.5);assert.equal(ally.hp,1000);assert.equal(h.p.moves.length,2);});

test('positive placeholder damage on weather, shields and status moves cannot unlock a reaction',()=>{const h=fixture(),electric=h.move('thunderbolt','electric');for(const m of [{...h.move('rain-dance','water'),dmg:10,kind:'weather'},{...h.move('fake-water','water'),dmg:10,cat:'status'},{...h.move('fake-shield','water'),dmg:10,kind:'guard'}]){h.set(m,electric);assert.equal(h.api.options(h.p),null);}h.set(h.move('surf','water'),electric);assert.ok(h.api.options(h.p));});

test('Fusion 2.0 adapts only allied ring alpha, without reducing real reaction damage or radius',()=>{
 const h=fixture(),a=h.move('surf','water'),b=h.move('thunderbolt','electric');
 h.set(a,b);h.api.activate(h.p,'water-electric');const e=h.enemy(),other=h.enemy(20);h.enemies.push(e,other);
 let ring;h.G.FX.ring=(...args)=>ring=args;h.G.PKMSVVHordePerformance={allyAlpha:()=>.34};
 h.api.afterHit(h.p,e,a,100);assert.equal(h.api.afterHit(h.p,e,b,100),1);
 assert.equal(other.hp,945);assert.equal(ring[3],180);assert.equal(ring[4],'rgba(255,225,99,0.34)');
 h.G.Game.st.time=5;h.G.PKMSVVHordePerformance.allyAlpha=()=>1;
 h.api.afterHit(h.p,e,a,100);h.api.afterHit(h.p,e,b,100);assert.equal(other.hp,890);assert.equal(ring[4],'#ffe163');
});

test('Fusion preserves all golden evolutions; uses the last non-evolution card only',()=>{
 const h=fixture(),a=h.move('surf','water'),b=h.move('thunder-shock','electric');h.set(a,b);
 // Install another fresh instance over a native-style offer array.
 const gold={type:'evo',key:'evo:psystrike'},gold2={type:'evo',key:'evo:psychic'},up={type:'up'};
 h.G.LevelUp.offer=()=>[gold,up,gold2];h.api.installSkillHints();
 const cards=h.G.LevelUp.offer(h.p);assert.equal(cards[0],gold);assert.equal(cards[2],gold2);assert.equal(cards[1].type,'fusion');
 h.G.LevelUp.offer=()=>[gold,gold2];h.api.installSkillHints();assert.deepEqual(h.G.LevelUp.offer(h.p),[gold,gold2]);
});
test('Fusion checks actual exclusive owner and exact learned move/mark identity',()=>{
 const h=fixture(),a=h.move('shadow-ball','ghost'),b=h.move('psystrike','psychic');
 h.p.dex=150;b.only=[150];h.set(a,b);assert.equal(h.api.activate(h.p,'ghost-psychic'),true);
 const e=h.enemy(),other=h.enemy(10);h.enemies.push(e,other);
 h.api.afterHit(h.p,e,a,100);const copy={...b};
 assert.equal(h.api.afterHit(h.p,e,copy,170),0);
 h.p.dex=25;assert.equal(h.api.afterHit(h.p,e,b,170),0);
 h.p.dex=150;const next={...a};h.set(next,b);
 assert.equal(h.api.afterHit(h.p,e,b,170),0,'forgotten source mark cannot survive same-ID relearn');
 h.api.afterHit(h.p,e,next,100);
 assert.ok(h.api.afterHit(h.p,e,b,170)>0);
 assert.equal(other.hp,1000-170*.6,'reaction consumes the final native hit once');
});

test('Fusion lifecycle is installed in native start/end/toUI, not a pre-Game wrapper',()=>{
 const patch=fs.readFileSync(path.join(__dirname,'../scripts/patch-bond-fusion.cjs'),'utf8');
 for(const anchor of ['function startRun(coop = null) {','function endRun(dead = true) {',"toUI() { state = 'ui';"])assert.ok(patch.includes(anchor),anchor);
 assert.equal((patch.match(/PKMSVVFusionPilot\?\.reset\(pl\)/g)||[]).length,3);
 const h=fixture(),a=h.move('ember','fire'),b=h.move('air-slash','flying');h.set(a,b);
 assert.equal(h.api.activate(h.p,'fire-wind'),true);h.api.reset(h.p);h.G.Game.state='ui';
 assert.equal(h.p._pkmsvvFusionUsed,undefined);assert.equal(h.api.options(h.p),null);assert.equal(h.api.activate(h.p,'fire-wind'),false);
 h.G.Game.state='playing';assert.equal(h.api.activate(h.p,'fire-wind'),true);
 h.api.reset(h.p);h.api.reset(h.p);assert.equal(h.p._pkmsvvFusionUsed,undefined);
});


// Validate the actual patch fragments in the same order as prepare-web,
// against the verified native source. Exercise the resulting toUI method
// with the real Fusion module, not a hand-written replacement.
test('native Fusion lifecycle composes with Web Egg Rush exit and clears all four modes',t=>{
 const native=path.join(__dirname,'../vendor/pokesurvivor/js/game.js');
 if(!fs.existsSync(native)){
  if(process.env.PKMSVV_BIG_UPDATE_QA==='1')assert.fail('Pinned native game source missing');
  return t.skip('Pinned upstream checkout not present');
 }
 let code=fs.readFileSync(native,'utf8').replace(/\r\n/g,'\n');
 const source=f=>fs.readFileSync(path.join(__dirname,'../scripts',f),'utf8');
 const fragment=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j);};
 const patch=(file,from,to)=>{
  assert.equal(file,'js/game.js');
  assert.equal(code.split(from).length,2,'Missing or duplicate anchor '+from);
  code=code.replace(from,()=>to);
 };
 const fusion=source('patch-bond-fusion.cjs'),egg=source('patch-v15-egg-rush-web.cjs');
 vm.runInNewContext(fragment(fusion,"patch('js/game.js','  function startRun(coop = null) {",'\n// Original Rift Bonds'),{patch});
 // The offline engine has exactly one reset for each lifecycle boundary.
 assert.equal((code.match(/G\.PKMSVVFusionPilot\?\.reset\(pl\);/g)||[]).length,3);
 new vm.Script(code);
 vm.runInNewContext(fragment(egg,"patch('js/game.js',\n \"toUI() {", "\npatch('js/game.js',\n \"if(d&&d.royale)"),{patch});
 assert.equal((code.match(/G\.PKMSVVFusionPilot\?\.reset\(pl\);/g)||[]).length,3);
 new vm.Script(code);
 const method=code.match(/^\s+toUI\(\) \{[^\n]+\},$/m)?.[0]?.trim().slice(0,-1);
 assert.ok(method,'Expected real patched toUI method');
 const h=fixture(),a=h.move('ember','fire'),b=h.move('air-slash','flying');
 h.set(a,b);assert.equal(h.api.activate(h.p,'fire-wind'),true);
 const calls=[];
 for(const key of ['EggRush','Royale','Arena'])h.G[key]={begin(v){assert.equal(v,null);calls.push(key);}};
 const context={G:h.G,pl:h.p,state:'playing',cv:{style:{cursor:'crosshair'}},Backdrop:{restore(){calls.push('Backdrop');}}};
 const ui=vm.runInNewContext('({'+method+'})',context);
 ui.toUI();
 assert.equal(h.p._pkmsvvFusionUsed,undefined);
 assert.equal(context.state,'ui');assert.equal(context.cv.style.cursor,'');
 assert.deepEqual(calls,['Backdrop','EggRush','Royale','Arena']);
 assert.equal(h.p.moves[0],a);assert.equal(h.p.moves[1],b);assert.equal(h.p.bonds,2);assert.equal(h.saved.coins,55);
});
