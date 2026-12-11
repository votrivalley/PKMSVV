'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),profiles=require('../data/qa/december-moves-wave1.json');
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
 console.log('DECEMBER_WAVE1_SOURCE_INSTALL=15 QA only');
}
module.exports={render,install,profiles};
if(require.main===module)install(path.resolve(process.argv[2]||'vendor/pokesurvivor'));
