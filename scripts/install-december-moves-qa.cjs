'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),first=require('../data/qa/december-moves-wave1.json'),second=require('../data/qa/december-moves-wave2.json'),third=require('../data/qa/december-moves-wave3.json'),fourth=require('../data/qa/december-moves-wave4.json');
assert.equal(first.profiles.length,15);assert.equal(second.profiles.length,45);assert.equal(third.profiles.length,20);assert.equal(first.baseline,third.baseline);assert.equal(first.source.bundleSha256,third.source.bundleSha256);
assert.equal(first.baseline,second.baseline);assert.equal(first.source.bundleSha256,second.source.bundleSha256);
assert.equal(fourth.profiles.length,25);assert.equal(first.baseline,fourth.baseline);assert.equal(first.source.bundleSha256,fourth.source.bundleSha256);
assert.equal(fourth.effectParityVerified,false);assert.ok(fourth.profiles.every(p=>Array.isArray(p.pendingEffectFields)&&p.pendingEffectFields.length>0&&p.pendingEffectFields.every(k=>Object.hasOwn(p.stats,k))));
const waves=[first,second,third,fourth];
const profiles={...first,waveCounts:waves.map(w=>w.profiles.length),profiles:waves.flatMap(w=>w.profiles)};
assert.equal(new Set(profiles.profiles.map(p=>p.id)).size,105);
const rel='js/systems/pkmsvv-december-moves-qa.js',anchor='<script defer src="js/systems/pkmsvv-3ds-combat-stage10.js"></script>';
function render(){
 const s=fs.readFileSync(path.join(ROOT,'src/pkmsvv-december-moves-qa.js'),'utf8'),marker='/*PKMSVV_DECEMBER_PROFILE_DATA*/null';
 assert.equal(s.split(marker).length,2);return s.replace(marker,()=>JSON.stringify(profiles));
}
function install(game){
 const dev=path.join(game,'dev.html'),html=fs.readFileSync(dev,'utf8');
 assert.equal(html.split(anchor).length,2,'December install native anchor drift');assert.ok(!html.includes(rel),'December already installed');
 fs.writeFileSync(path.join(game,rel),render(),'utf8');
 fs.writeFileSync(dev,html.replace(anchor,anchor+'\n<script defer src="'+rel+'"></script>'),'utf8');
 console.log('DECEMBER_WAVES_SOURCE_INSTALL='+profiles.profiles.length+' QA only');
}
module.exports={render,install,profiles};
if(require.main===module)install(path.resolve(process.argv[2]||'vendor/pokesurvivor'));
