'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),game=path.join(root,'vendor/pokesurvivor');
const {extraForms,enabled}=require('../scripts/mega-extra-forms.cjs');
const battle=JSON.parse(fs.readFileSync(path.join(root,'data/mega-battle-data.json'),'utf8'));
const ACTIONS=['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint'];
test('Extra Mega art is one fixed list and never mixes with the older private preview',()=>{
 assert.equal(extraForms({}).length,52);
 assert.equal(enabled({PKMSVV_MEGA_SPRITE_PACK:'1'}),true);
 assert.equal(enabled({}),false);
 assert.equal(enabled({PKMSVV_MEGA_SPRITE_PACK:'1',PKMSVV_MEGA_RECOVERY_PREVIEW_QA:'1'}),false);
});
test('Every form offered for battle has its own complete sheets, real stats and Mega types',()=>{
 const G={};
 vm.runInNewContext(fs.readFileSync(path.join(game,'js/data/pkmsvv-mega-catalog.js'),'utf8'),{G});
 const context={G,window:{G}};
 for(const f of ['sprites-meta.js','pkmsvv-mega-sprite-meta.js'])vm.runInNewContext(fs.readFileSync(path.join(game,'js/data',f),'utf8'),context);
 const ready=G.PKMSVV_MEGA_CATALOG.filter(f=>f.artReady);
 assert.equal(ready.length,88);
 assert.equal(new Set(ready.map(f=>f.spriteId)).size,88,'no form borrows the sprite of another');
 for(const f of ready){
  assert.notEqual(f.spriteId,f.dex,f.key+' must not show its base Pokemon');
  const m=G.SPRITE_META[f.spriteId];
  assert.ok(m&&ACTIONS.every(a=>m.a[a]?.r>=8&&m.a[a].n>0),f.key+' action set');
  if(m.sh)assert.ok(ACTIONS.every(a=>m.sa?.[a]?.r>=8),f.key+' shiny action set');
  const b=battle.forms?.[f.key]||battle[f.key];
  assert.ok(b,f.key+' battle data');
  assert.ok(f.types?.length>=1&&f.types.length<=2&&f.base&&Object.values(f.base).every(v=>v>0),f.key+' types/base');
 }
});
