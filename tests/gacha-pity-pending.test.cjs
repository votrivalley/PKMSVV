'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {patchGachaSource,patchGachaUI}=require('../scripts/patch-gacha-legend-100.cjs');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
function fixture({legacy=false,credit=225,gen=0}={}){
 // Exact pinned source, with the preceding ALL GEN and x100 production
 // patches applied in the same order; no player's backup is committed.
 let code=read('vendor/pokesurvivor/js/systems/gacha.js').replace(/\r\n/g,'\n');
 const once=(a,b)=>{assert.equal(code.split(a).length,2);code=code.replace(a,()=>b);};
 once('function inBanner(p, gen) { return p.gen === gen && !!G.SPRITE_META[p.dex]; }','function inBanner(p, gen) { return (gen === 0 || p.gen === gen) && !!G.SPRITE_META[p.dex]; }');
 once("    if (n === 10 && use === 't10') return t.t10 >= 1 ? { t1: 0, t10: 1 } : null;","    if (n === 10 && use === 't10') return t.t10 >= 1 ? { t1: 0, t10: 1 } : null;\n    if(n===100&&use==='t10')return t.t10>=10?{t1:0,t10:10}:null;");
 once("  function pull(save, n, gen = 1, use = 't1') {\n    const cost = costOf(save, n, use);","  function pull(save, n, gen = 1, use = 't1') {\n    if(n===100){\n      if(!costOf(save,100,use))return null;\n      const all=[];\n      for(let j=0;j<10;j++)all.push(...pull(save,10,gen,use));\n      return all;\n    }\n    const cost = costOf(save, n, use);");
 if(legacy){once('const PITY_5 = 70;','const PITY_5 = 150;');once('[[1, 45], [2, 30], [3, 17], [4, 6.5], [5, 1.5]]','[[1, 45.7], [2, 30], [3, 17], [4, 6.5], [5, 0.8]]');}
 else code=patchGachaSource(code);
 const mons=[{dex:19,rarity:1,gen:1},{dex:25,rarity:2,gen:1},{dex:42,rarity:3,gen:1},{dex:59,rarity:4,gen:1},{dex:149,rarity:5,gen:1},{dex:152,rarity:1,gen:2},{dex:249,rarity:5,gen:2}];
 const s={owned:{},shiny:{},stats:{pulls:225},tickets:{t1:500,t10:20},pity:{[gen]:credit},coins:0,pkmsvvDefeatedDex:{19:true,25:true,42:true,59:true}};
 let rand=.1;
 const G={DEX:mons,DEX_BY:Object.fromEntries(mons.map(m=>[m.dex,m])),SPRITE_META:Object.fromEntries(mons.map(m=>[m.dex,{}])),Sprites:{hasShiny:()=>false},U:{pick:list=>list[0]},DB:{save:s},UI:{toast(){}},I18n:{lang:'vi'}};
 const rng=Object.create(Math);rng.random=()=>rand;const context=vm.createContext({G,Math:rng,Date,console});
 vm.runInContext(code,context);
 vm.runInContext(read('src/pkmsvv-dex-defeats-qa.js'),context);
 return {G,s,roll:n=>rand=n,pull:(n,g=gen,use='t1')=>G.Gacha.pull(s,n,g,use)};
}
const rarities=r=>Array.from(r,x=>x.rarity);
test('reproduce original 225-pity all-Epic loop using pinned native logic',()=>{
 const f=fixture({legacy:true});
 assert.deepEqual(rarities(f.pull(10)),Array(10).fill(4));
 assert.equal(f.s.pity[0],235);
});
test('pending ALL GEN pity keeps exact credit and normal/ten-pull rates',()=>{
 const f=fixture();assert.equal(f.G.Gacha.pool(5,0).length,0);
 assert.deepEqual(rarities(f.pull(10,0,'t10')),[1,1,1,1,1,1,1,1,1,4]);
 assert.deepEqual(rarities(f.pull(1)),[1]);assert.equal(f.s.pity[0],225);
 assert.deepEqual(f.s.tickets,{t1:499,t10:19});
 assert.equal(f.s.stats.pulls,236);
 assert.equal(f.s.coins,9*15); // duplicate 1★ on nine subsequent hits
 f.s.pkmsvvDefeatedDex[149]=true;
 assert.deepEqual(rarities(f.pull(10)),[5,1,1,1,1,1,1,1,1,1]);
 assert.equal(f.s.pity[0],9);
});
test('new pity reaches 150 while 5★ unavailable, then freezes; 100x remains 10 ordinary batches',()=>{
 const f=fixture({credit:149});assert.deepEqual(rarities(f.pull(1)),[1]);assert.equal(f.s.pity[0],150);
 const batch=f.pull(100,0,'t10');assert.equal(batch.length,100);
 assert.equal(rarities(batch).filter(n=>n===4).length,10);assert.equal(f.s.pity[0],150);
 assert.equal(f.s.tickets.t10,10);assert.equal(f.s.stats.pulls,326);
 f.s.pkmsvvDefeatedDex[149]=true;assert.equal(f.pull(1)[0].rarity,5);assert.equal(f.s.pity[0],0);
});
test('independent Gen pity, ordinary 0.8% 5★ odds, and no locked/spriteless award',()=>{
 const f=fixture({credit:225,gen:1});f.s.pkmsvvDefeatedDex[249]=true;
 assert.equal(f.G.Gacha.pool(5,1).length,0);assert.deepEqual(rarities(f.pull(1,1)),[1]);assert.equal(f.s.pity[1],225);
 f.s.pkmsvvDefeatedDex[149]=true;
 assert.equal(f.pull(1,1)[0].dex,149);assert.equal(f.s.pity[1],0);
 f.roll(.999);assert.equal(f.pull(1,1)[0].rarity,5);
 assert.deepEqual(Array.from(f.G.Gacha.RATES,x=>Array.from(x)),[[1,45.7],[2,30],[3,17],[4,6.5],[5,.8]]);
 f.s.pkmsvvDefeatedDex={152:true};delete f.G.SPRITE_META[152];
 const before=JSON.stringify(f.s);assert.equal(f.pull(100,2),null);assert.equal(JSON.stringify(f.s),before);
});
test('bilingual UI explains banked guarantee and never displays 225/150',()=>{
 const code=patchGachaUI(read('vendor/pokesurvivor/js/ui/gacha-ui.js'));new vm.Script(code);
 assert.match(code,/Math.min\(G.Gacha.PITY_5/);assert.match(code,/Đã giữ bảo hiểm Huyền thoại/);assert.match(code,/Legendary guarantee saved/);
});
