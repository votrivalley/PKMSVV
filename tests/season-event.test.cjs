'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const NOV=Date.parse('2026-11-15T12:00:00Z'),JAN=Date.parse('2027-01-15T12:00:00Z');
function setup(){
 const saves={owned:{25:{}},coins:700,pkmsvvMultiplayerDone:{coop:true},pkmsvvBerry:{bag:{oran:2}}};
 const G={I18n:{lang:'vi'},MenuUI:{open(){}},DB:{save:saves}};
 const doc={readyState:'loading',addEventListener(){},
  getElementById(){return null}};
 vm.runInNewContext(read('src/pkmsvv-season-event.js'),{G,document:doc,Date,Math,Number});
 return {G,api:G.PKMSVVSeason};
}
test('Nov 2026 UTC season ends on schedule; no unsupported loot or stat boosts',()=>{
 const {api}=setup();
 assert.equal(api.nowActive(Date.parse('2026-10-31T23:59:59Z')),false);
 assert.equal(api.nowActive(Date.parse('2026-11-01T00:00:00Z')),true);
 assert.equal(api.nowActive(Date.parse('2026-12-01T00:00:00Z')),false);
 assert.equal(api.nowActive(JAN),false);
 assert.equal(api.CONFIG.maxDraw<=50,true);
 assert.deepEqual(Array.from(api.CONFIG.activeModes),['solo','coop']);
});
test('Same host seed and season packet yield identical landscape on PC/Web/Android',()=>{
 for(const seed of [0,1,42,845771,2**31-1]){
  const h=setup(),packet=h.api.hostPacket(seed,'coop',NOV);
  const client=setup();
  assert.equal(packet.seasonId,'mist-memory-2026');
  const one=h.api.begin({...packet,seed,mode:'coop',utc:NOV});
  const two=client.api.begin({...packet,seed,mode:'coop',utc:NOV});
  assert.equal(one.active,true);assert.equal(one.skin,two.skin);
  assert.equal(one.weatherState,two.weatherState);
  assert.equal(h.api.skinFor(seed).id,two.skin);
  assert.equal(h.api.hash(seed,3,5),client.api.hash(seed,3,5));
 }
});
test('Deterministic variant set contains three distinct map skins',()=>{
 const {api}=setup();
 const seen=new Set(Array.from({length:180},(_,seed)=>api.skinFor(seed).id));
 assert.equal(seen.size,3);
 assert.equal(api.VARIANTS.length,3);
});
test('Competitive, Berry Rescue and expired season remain untouched',()=>{
 const {api,G}=setup(),before=JSON.stringify(G.DB.save);
 for(const mode of ['royale','eggrush','berry','berryeasy','champion','solo-arena']){
  assert.equal(api.hostPacket(44,mode,NOV).seasonId,null);
  assert.equal(api.begin({seed:44,mode,seasonId:'mist-memory-2026',utc:NOV}).active,false);
 }
 assert.equal(api.begin({seed:45,mode:'solo',utc:JAN}).active,false);
 assert.equal(api.begin({seed:45,mode:'coop',seasonId:null,utc:NOV}).active,false);
 assert.equal(JSON.stringify(G.DB.save),before);
});
test('Canvas seasonal draw is capped, respects world camera and does not change collisions',()=>{
 const {api,G}=setup(),before=JSON.stringify(G.DB.save);
 api.begin({seed:42,mode:'solo',utc:NOV});
 const draws=[];
 const canvas={width:1280,height:720},ctx={canvas,globalAlpha:1,fillStyle:'',
  save(){},restore(){},fillRect(...a){draws.push(a)}};
 const cam={scale:1,left:()=>0,top:()=>0};
 api.draw(ctx,cam);assert.ok(draws.length>0);assert.ok(draws.length<=api.CONFIG.maxDraw*2);
 assert.equal(JSON.stringify(G.DB.save),before);
 const patch=read('scripts/patch-season-event.cjs');
 assert.match(patch,/G\.World\.drawGround\(ctx, cam\)/);
 assert.doesNotMatch(patch,/collide|drawProp|damageProp|walkable/);
 assert.match(patch,/hostPacket/);
 assert.match(read('scripts/prepare-game.cjs'),/patch-season-event\.cjs/);
});
test('December is opt-in, UTC boundary and host stamp survive a date change',()=>{
 const {G,api}=setup(),dec=Date.parse('2026-12-01T00:00:00Z'),end=Date.parse('2027-01-01T00:00:00+07:00');
 assert.equal(api.nowActive(dec),false);
 G.PKMSVV_DECEMBER_EVENT_QA=true;
 assert.equal(api.nowActive(dec-1),true);
 assert.equal(api.currentSeason(dec-1).id,'mist-memory-2026');
 assert.equal(api.currentSeason(dec).id,'winter-lights-2026');
 assert.equal(api.nowActive(end-1),true);assert.equal(api.nowActive(end),false);
 for(const seed of [0,1,42,845771]){
  const packet=api.hostPacket(seed,'coop',dec);
  const c=setup();c.G.PKMSVV_DECEMBER_EVENT_QA=true;
  const one=api.begin({...packet,seed,mode:'coop',utc:dec});
  const two=c.api.begin({...packet,seed,mode:'coop',utc:end});
  assert.deepEqual(JSON.parse(JSON.stringify(one)),JSON.parse(JSON.stringify(two)));
  assert.equal(one.visualOnly,true);
  c.G.PKMSVV_DECEMBER_EVENT_QA=false;
  assert.equal(c.api.begin({...packet,seed,mode:'coop',utc:dec}).active,false);
 }
 assert.equal(api.begin({seed:1,mode:'coop',seasonId:'unknown',utc:dec}).active,false);
 assert.equal(api.begin({seed:1,mode:'solo',seasonId:null,utc:dec}).active,false);
 const seen=new Set(Array.from({length:180},(_,seed)=>api.skinFor(seed,api.WINTER.id).id));assert.equal(seen.size,3);
});
test('retired winter event stays closed on every date, for hosts and guests alike',()=>{
 const {G,api}=setup();G.PKMSVV_DECEMBER_EVENT_QA=true;G.PKMSVV_WINTER_RETIRED=true;
 for(let t=Date.parse('2026-12-01T00:00:00Z');t<Date.parse('2027-02-01T00:00:00Z');t+=43200000)
  assert.equal(api.currentSeason(t),null,new Date(t).toISOString());
 const dec=Date.parse('2026-12-15T00:00:00Z');
 assert.equal(api.hostPacket(7,'coop',dec).seasonId,null);
 assert.equal(api.begin({seed:7,mode:'coop',seasonId:'winter-lights-2026',weatherState:'snow',utc:dec}).active,false);
 assert.equal(api.currentSeason(Date.parse('2026-11-15T00:00:00Z')).id,'mist-memory-2026','other seasons are untouched');
 assert.match(read('scripts/patch-season-event.cjs'),/PKMSVV_WINTER_RETIRED=/);
});
test('Winter decor follows actual graphics quality and calm; zero gameplay or save mutations',()=>{
 const {G,api}=setup(),dec=Date.parse('2026-12-15T00:00:00Z'),before=JSON.stringify(G.DB.save);
 G.PKMSVV_DECEMBER_EVENT_QA=true;let fx=2,calm=false,off=false;
 G.Settings={get fx(){return fx},get:k=>k==='calm'?calm:k==='pkmsvvWinterDecor'?!off:undefined};
 G.Game={st:{time:20}};
 const draw=()=>{const rows=[],ctx={canvas:{width:1920,height:1080},save(){},restore(){},fillRect(...a){rows.push(a)}};
  api.draw(ctx,{scale:1,left:()=>0,top:()=>0});return rows;};
 api.begin({seed:42,mode:'solo',utc:dec,weatherState:'frost-stars'});
 assert.equal(api.visualBudget(),32);const high=draw();assert.ok(high.length>0&&high.length<=32*5);
 fx=1;assert.equal(api.visualBudget(),16);assert.ok(draw().length<=16*5);
 fx=0;assert.deepEqual(draw(),[]);
 fx=2;off=true;assert.deepEqual(draw(),[]);off=false;
 calm=true;const quiet=draw();G.Game.st.time=80;assert.deepEqual(draw(),quiet);
 G.Rift={inArena:true};assert.deepEqual(draw(),[]);G.Rift.inArena=false;
 G.PKMSVVBerryRescue={active:true};assert.deepEqual(draw(),[]);G.PKMSVVBerryRescue.active=false;
 for(const mode of ['royale','eggrush','berry','berryeasy','champion','arena-solo','arena-pvp']){
  assert.equal(api.hostPacket(42,mode,dec).seasonId,null);assert.equal(api.begin({seed:42,mode,utc:dec}).active,false);
 }
 assert.equal(JSON.stringify(G.DB.save),before);
});

test('December menu uses explicit Christmas Event title without altering season ids or windows',()=>{
 const s=read('src/pkmsvv-season-event.js'),c=read('src/pkmsvv-winter-calendar.js');
 assert.match(s,/Sự kiện Giáng sinh · Ánh Đèn Mùa Đông/);assert.match(s,/Christmas Event · Winter Lights/);
 assert.match(s,/mist-memory-2026/);assert.match(s,/winter-lights-2026/);
 assert.match(c,/🎄 Sự kiện Giáng sinh/);assert.match(c,/🎄 Christmas Event/);
 assert.match(c,/Lịch quà Giáng sinh: 24 ô quà/);
 assert.match(c,/3\.550 PokéCoins \+ 8 vé chiêu mộ/);
 assert.match(c,/if\(G\.PKMSVVWinterCostumeQA&&G\.PKMSVV_WINTER_COSTUME_ART\)/);
 for(const name of ['Piplup','Glaceon','Stantler','Primarina','Lopunny','Tropius','Snorlax','Abomasnow'])assert.ok(c.includes(name));
});

test('Christmas reuses the original Event card and November only follows its own season',()=>{
 const c=read('src/pkmsvv-winter-calendar.js'),m=read('src/pkmsvv-pc-menu-clean-qa.js'),css=read('src/pkmsvv-winter-calendar.css');
 assert.match(c,/querySelector\('#scr-menu \.pkmsvv-v15-event'\)/);
 assert.match(c,/entry\.replaceChildren\(heading,label\)/);
 assert.doesNotMatch(c,/banner\.insertAdjacentElement\('afterend',entry\)/);
 assert.match(m,/if\(G\.PKMSVVWinterCalendar\?\.mount\?\.\(\)\)return/);
 assert.match(m,/season==='mist-memory-2026'\?L\('Sương Ký Ức/);
 assert.match(css,/\.pkmsvv-v15-event\[data-winter-event="true"\]\{\s*display:flex!important/);
});
