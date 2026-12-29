'use strict';
/* Mega forms whose art is not in the pinned SpriteCollab pack but ships with the
 * project's own Nintendo 3DS edition: 46 from the Web/Reloaded set, 5 from newer
 * SpriteCollab, and Lucario Z (recolour of the credited Mega Lucario sheets).
 * The project owner confirmed on 2026-12-30 that they may be used publicly;
 * every folder keeps its contributor credits. One list for art and catalog. */
const inventory=require('../data/mega-upstream-3ds-candidates.json');
const SOURCES=new Set(['spritecollab','web-reloaded','derived-rejected']);
// The older isolated preview build installs the same folders itself.
const enabled=(env=process.env)=>env.PKMSVV_MEGA_SPRITE_PACK==='1'&&env.PKMSVV_MEGA_RECOVERY_PREVIEW_QA!=='1';
function extraForms(env){
 if(env===undefined&&!enabled())return [];
 return inventory.forms.filter(f=>f.previous!=='sprite-ready'&&SOURCES.has(f.source)&&
  f.variants?.normal&&Object.values(f.variants).every(v=>Object.values(v).every(x=>x.present)));
}
module.exports={enabled,extraForms,inventory};
