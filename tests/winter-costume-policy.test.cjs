'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {unlocked,available,catalog}=require('../src/pkmsvv-winter-costume-policy.cjs');
const proof='0123456789abcdef0123456789abcdef';
test('six calendar skins derive permanent entitlements without writing save or depending on clock',()=>{
 assert.equal(catalog.filter(s=>s.advent).length,6);
 for(const s of catalog.filter(s=>s.advent)){const save={pkmsvvWinterCalendar2026:{[s.unlock.day]:proof}};const before=JSON.stringify(save);assert.equal(unlocked(save,s.id),true);assert.equal(JSON.stringify(save),before);assert.equal(unlocked({},s.id),false);}
});
test('malformed or duplicate receipts reject all affected skins',()=>{
 assert.equal(unlocked({pkmsvvWinterCalendar2026:{4:proof,8:proof}},'gorro-piplup'),false);
 assert.equal(unlocked({pkmsvvWinterCalendar2026:{4:'bad'}},'gorro-piplup'),false);
});
test('Snorlax requires native validated winter mission status and receipt',()=>{
 const save={pkmsvvIncubator:{winter2026:{proof,egg:null}}};
 assert.equal(unlocked(save,'guardian-snorlax'),false);
 assert.equal(unlocked({},'guardian-snorlax','pending'),false);
 assert.equal(unlocked(save,'guardian-snorlax','pending'),true);
 assert.equal(unlocked(save,'guardian-snorlax','claimed'),true);
});
test('only correct owned base species and genuinely verified palette, no regional substitution',()=>{
 const save={pkmsvvWinterCalendar2026:{4:proof},owned:{393:{at:1}},shiny:{393:true}};
 const art={id:'gorro-piplup',dex:393,verified:true,normalReady:true,shinyReady:false},arg={dex:393,art};
 assert.equal(available(save,'gorro-piplup',arg),true);
 assert.equal(available(save,'gorro-piplup',{...arg,dex:25}),false);
 assert.equal(available(save,'gorro-piplup',{...arg,regional:true}),false);
 assert.equal(available(save,'gorro-piplup',{...arg,shiny:true}),false);
 assert.equal(available(save,'gorro-piplup',{...arg,shiny:true,art:{...art,shinyReady:true}}),true);
 assert.equal(available(save,'gorro-piplup',{dex:393}),false);
 assert.equal(available({...save,owned:{}},'gorro-piplup',arg),false);
 assert.equal(available({...save,shiny:{}},'gorro-piplup',{...arg,shiny:true,art:{...art,shinyReady:true}}),false);
});
