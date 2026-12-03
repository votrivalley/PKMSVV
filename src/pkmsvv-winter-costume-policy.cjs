'use strict';
// Pure cosmetic eligibility. Derive permanent entitlements from existing
// validated receipts. No new coins, tickets, Pokémon, save keys or writes.
const catalog=require('../data/qa/winter-costumes-2026.json').skins;
const {receipts}=require('./pkmsvv-winter-calendar.js');
const byId=new Map(catalog.map(s=>[s.id,s]));
const own=(o,k)=>!!o&&Object.prototype.hasOwnProperty.call(o,k);
function unlocked(save,id,winterStatus='locked'){
 const s=byId.get(id);if(!s||!save||typeof save!=='object')return false;
 if(s.unlock.kind==='calendar-day'){
  const claims=receipts(save.pkmsvvWinterCalendar2026);
  return !!claims&&own(claims,s.unlock.day);
 }
 const proof=save.pkmsvvIncubator?.winter2026?.proof;
 return s.unlock.kind==='winter-mission'&&['pending','claimed'].includes(winterStatus)&&typeof proof==='string'&&/^[a-f0-9]{32}$/.test(proof);
}
function available(save,id,{dex,shiny=false,regional=false,winterStatus='locked',art}={}){
 const s=byId.get(id);
 return !!(s&&Number.isInteger(dex)&&dex===s.dex&&typeof shiny==='boolean'&&!regional&&
  unlocked(save,id,winterStatus)&&own(save.owned,dex)&&!!save.owned[dex]&&(!shiny||!!save.shiny?.[dex])&&
  art?.id===s.id&&art.dex===s.dex&&art.verified===true&&
  (shiny?art.shinyReady===true:art.normalReady===true));
}
module.exports={unlocked,available,catalog};
