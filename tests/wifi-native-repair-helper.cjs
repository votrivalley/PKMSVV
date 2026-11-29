'use strict';
const assert=require('node:assert/strict');
// The two browser contexts keep their live native runtimes. Drive the actual
// reconnect overlay instead of inventing a fresh room or injecting a join.
async function replaceThroughUI(pages,peers){
 const [host,guest]=pages;
 const diagnostics=[];
 for(let i=0;i<pages.length;i++)pages[i].on('console',msg=>{if(['warning','error'].includes(msg.type())&&/Wi-Fi|resume|replay|journal/i.test(msg.text()))diagnostics.push({i,message:msg.text().slice(0,300)});});
 try{
 await Promise.all(pages.map(p=>p.evaluate(()=>{
  window.__beforeRepair={actor:G.Game.player,pc:window.__wifiPCs.at(-1),room:G.Social.room.id,uid:G.Social.uid,serial:G.Social.room.matchSerial,
   moves:G.Game.player.moves,slots:G.Game.player.slots};
 })));
 await Promise.all(pages.map(p=>p.evaluate(()=>window.__beforeRepair.pc.close())));
 await Promise.all(pages.map(p=>p.waitForFunction(()=>G.LanBus.resumeFrozen&&!!document.querySelector('[data-pkmsvv-resume]'),null,{timeout:12000})));
 const paused=await Promise.all(pages.map(p=>p.evaluate(()=>({t:G.Game.st.time,serial:G.Social.room.matchSerial,uid:G.Social.uid,room:G.Social.room.id,active:G.Coop.active}))));
 await new Promise(r=>setTimeout(r,550));
 const frozen=await Promise.all(pages.map(p=>p.evaluate(()=>({t:G.Game.st.time,serial:G.Social.room.matchSerial,uid:G.Social.uid,room:G.Social.room.id,active:G.Coop.active}))));
 assert.deepEqual(frozen,paused,'both native simulation clocks must stay frozen');
 for(const row of paused)assert.equal(row.active,true);
 // Clear the artificial loss fixture now that the genuine old PC is closed.
 await Promise.all(pages.map(p=>p.evaluate(()=>{window.__journalHold=false;})));
 const panel='[data-pkmsvv-resume]';
 const hp=host.locator(panel),gp=guest.locator(panel);
 await hp.locator('[data-pkmsvv-resume-action="offer"]').click({timeout:10000});
 await hp.locator('textarea[readonly]').waitFor({state:'visible',timeout:15000});
 const offer=await hp.locator('textarea[readonly]').inputValue();
 assert.match(offer,/^PKMRESUME1\./);
 await gp.locator('textarea:not([readonly])').fill(offer);
 await gp.locator('[data-pkmsvv-resume-action="answer"]').click({timeout:10000});
 await gp.locator('textarea[readonly]').waitFor({state:'visible',timeout:15000});
 const reply=await gp.locator('textarea[readonly]').inputValue();
 assert.match(reply,/^PKMRESUME1\./);
 await hp.locator('textarea:not([readonly])').fill(reply);
 await hp.locator('[data-pkmsvv-resume-action="accept"]').click({timeout:10000});
 await Promise.all(pages.map((p,i)=>p.waitForFunction(peer=>!G.LanBus.resumeFrozen&&G.Coop.active&&G.Net.mode(peer)==='direct'&&G.LanBus.resumeStatus(peer)?.generation===1&&!document.querySelector('[data-pkmsvv-resume]'),peers[i],{timeout:25000})));
 const report=await Promise.all(pages.map((p,i)=>p.evaluate(peer=>({
  uid:G.Social.uid,room:G.Social.room.id,serial:G.Social.room.matchSerial,active:G.Coop.active,
  sameActor:G.Game.player===window.__beforeRepair.actor,
  sameMoves:G.Game.player.moves===window.__beforeRepair.moves,sameSlots:G.Game.player.slots===window.__beforeRepair.slots,
  oldClosed:window.__beforeRepair.pc.connectionState==='closed',newPC:window.__wifiPCs.at(-1)!==window.__beforeRepair.pc,pcCount:window.__wifiPCs.length,
  status:G.LanBus.resumeStatus(peer),t:G.Game.st.time
 }),peers[i])));
 for(let i=0;i<2;i++){
  const row=report[i];assert.equal(row.uid,paused[i].uid);assert.equal(row.room,paused[i].room);assert.equal(row.serial,paused[i].serial);
  assert.equal(row.active,true);assert.equal(row.sameActor,true);assert.equal(row.sameMoves,true);assert.equal(row.sameSlots,true);
  assert.equal(row.oldClosed,true);assert.equal(row.newPC,true);assert.equal(row.pcCount,2);
  assert.equal(row.status.generation,1);assert.equal(row.status.failed,null);assert.equal(row.status.repair,null);
  assert.ok(row.t>=paused[i].t-1,'match time must not reset');
 }
 return {paused,report};
 }catch(e){
  const detail=await Promise.all(pages.map((p,i)=>p.evaluate(peer=>({
   state:G.Game?.state,active:G.Coop?.active,frozen:G.LanBus.resumeFrozen,mode:G.Net.mode(peer),status:G.LanBus.resumeStatus(peer),
   panel:!!document.querySelector('[data-pkmsvv-resume]'),
   message:document.querySelector('[data-pkmsvv-resume] [role=status]')?.textContent,
   buttons:[...document.querySelectorAll('[data-pkmsvv-resume] button')].map(b=>({action:b.dataset.pkmsvvResumeAction,text:b.textContent,disabled:b.disabled})),
   pc:window.__wifiPCs?.map(pc=>({connection:pc.connectionState,ice:pc.iceConnectionState}))
  }),peers[i]).catch(()=>null)));
  // No private signaling codes or SDP in diagnostic output.
  console.error('WIFI_NATIVE_REPAIR_FAILURE='+JSON.stringify({detail,diagnostics}));
  throw e;
 }
}
module.exports={replaceThroughUI};
