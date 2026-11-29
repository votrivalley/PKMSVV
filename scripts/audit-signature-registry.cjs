'use strict';
// Run only catalogue source modules, using the final dev.html order and the
// exact patched vendor source. The build, not the player's browser, fails
// for manifest drift; no fabricated defs, no network, no game save.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const game=path.resolve(process.argv[2]||'vendor/pokesurvivor');
const html=fs.readFileSync(path.join(game,'dev.html'),'utf8');
const begin=html.indexOf('<!-- scripts:begin -->'),end=html.indexOf('<!-- scripts:end -->');
assert.ok(begin>=0&&end>begin,'Native script block missing');
const all=[...html.slice(begin,end).matchAll(/<script[^>]*src="(js\/[^"]+\.js)"/g)].map(m=>m[1]);
const names=['js/data/moves.js',...['move-families','stage3-moves','stage4-moves','stage5-moves','stage6-projectiles','stage7-dash-meteor','stage8-beam-nova-charge','stage9-homing-cone-melee','stage10-final-moves'].map(n=>'js/systems/pkmsvv-3ds-'+n+'.js'),'js/systems/pkmsvv-signature-plus-qa.js'];
const actual=all.filter(n=>names.includes(n));
assert.deepEqual(actual,names,'Signature registry script order/availability drift');
const G={Coop:{active:false}},context=vm.createContext({G,console,Math});
for(const rel of actual)vm.runInContext(fs.readFileSync(path.join(game,rel),'utf8'),context,{filename:rel,timeout:3000});
const api=G.PKMSVVSignaturePlusQA;
assert.ok(api?.validation?.ok,'Actual signature registry validation: '+JSON.stringify(api?.validation));
assert.equal(Object.keys(G.Moves.BY_ID).length,176);assert.equal(Object.keys(api.OWNERS).length,26);
// Stage5 had six damaging definitions with missing category metadata.
for(const id of ['x-scissor','stone-axe','extreme-speed','acrobatics','shadow-force','explosion'])
 assert.equal(G.Moves.BY_ID[id]?.cat,'physical',id+' category missing');
const catalog=[];
for(const [id,owners] of Object.entries(api.OWNERS)){
 const d=G.Moves.BY_ID[id],m=G.Moves.instance(id,d.maxLvl),plus=api.project(m);
 assert.ok(plus&&Math.abs(plus.dmg/m.dmg-api.FACTOR)<1e-9,id);
 for(const dex of owners)assert.ok(G.Moves.poolFor({dex,types:[d.type]}).includes(id),id+' owner '+dex);
 assert.ok(!G.Moves.poolFor({dex:19,types:[d.type]}).includes(id),id+' leaked to non-owner');
 assert.equal(m.evolved,undefined);
 catalog.push({id,owners,kind:d.kind,max:d.maxLvl,damage:m.dmg,plus:plus.dmg});
}
console.log('SIGNATURE_REAL_SOURCE_PREFLIGHT_PASS='+JSON.stringify({moves:176,signature:catalog.length,actual,catalog}));
