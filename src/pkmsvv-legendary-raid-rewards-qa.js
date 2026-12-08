/* Pure, bounded Raid reward protocol. QA planning only: never writes G.DB,
 * invokes native grants, consumes currency or trusts a remote result packet.
 * Each successful hunt appends a unique receipt until that species is won.
 * No repeat normal/Shiny awards, no arbitrary unbounded run log. */
(function(){
 'use strict';
 const DEXES=Object.freeze([150,384,144,145,146,249,250,382,383,483,484,487]),RATE=.05,GUARANTEE=15,KEY='pkmsvvLegendaryRaidV1',EXPANSION_KEY='pkmsvvLegendaryRaidExpansionV1';
 const LEGACY_DEXES=Object.freeze([150,384]);
 const object=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o||{},k);
 const copy=o=>JSON.parse(JSON.stringify(o));
 const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
 const bad=()=>{throw Error('Invalid or conflicting Legendary Raid receipts');};
 // All history is bounded by 1 Normal + 15 Shiny clear receipts per pilot
 // species. Failed and abandoned matches never consume a receipt slot.
 function validate(raw){
  if(raw===undefined)return {};
  if(!object(raw))bad();
  const seen=new Set();
  for(const [dex,row] of Object.entries(raw)){
   if(!DEXES.map(String).includes(dex)||!object(row)||Object.keys(row).length!==2||
      !(row.normal===null||validId(row.normal))||!Array.isArray(row.hunts)||row.hunts.length>GUARANTEE||
      (row.normal&&seen.has(row.normal)))bad();
   if(row.normal)seen.add(row.normal);
   for(let i=0;i<row.hunts.length;i++){
    const h=row.hunts[i];
    if(!object(h)||Object.keys(h).length!==2||!validId(h.id)||seen.has(h.id)||typeof h.won!=='boolean'||
      (h.won&&i!==row.hunts.length-1)||(i===GUARANTEE-1&&!h.won))bad();
    seen.add(h.id);
   }
  }
  return raw;
 }
 function validateProfile(save){
  const legacy=validate(save?.[KEY]),expanded=validate(save?.[EXPANSION_KEY]);
  if(Object.keys(legacy).some(d=>!LEGACY_DEXES.includes(Number(d)))||
     Object.keys(expanded).some(d=>LEGACY_DEXES.includes(Number(d))))bad();
  // A combined validation also rejects reused receipt IDs across fields.
  const log=validate({...legacy,...expanded});
  if(Object.keys(log).length&&save?.pkmsvvChapter10Done!==true)bad();
  for(const [d,row] of Object.entries(log)){
   if((row.normal||row.hunts.length)&&!save?.owned?.[d])bad();
   if(row.hunts.some(h=>h.won)&&!save?.shiny?.[d])bad();
  }
  return log;
 }
 // Keep the exact two-species legacy wire format. Rollback builds can
 // still read and write that field; expanded receipts remain separate.
 function writeLedger(save,log){
  validate(log);
  const legacy={},expanded={};
  for(const [d,row] of Object.entries(log))(LEGACY_DEXES.includes(Number(d))?legacy:expanded)[d]=row;
  if(Object.keys(legacy).length||own(save,KEY))save[KEY]=copy(legacy);
  if(Object.keys(expanded).length||own(save,EXPANSION_KEY))save[EXPANSION_KEY]=copy(expanded);
  return validateProfile(save);
 }
 function history(save,dex){
  const row=validateProfile(save)[dex];
  return row||{normal:null,hunts:[]};
 }
 function progress(save,dex){
  if(!DEXES.includes(dex))return null;
  const row=history(save,dex),collected=!!save?.shiny?.[dex]||row.hunts.some(h=>h.won);
  return {clears:row.hunts.length,guarantee:GUARANTEE,rate:RATE,collected,nextGuaranteed:!collected&&row.hunts.length===GUARANTEE-1};
 }
 function contains(log,id){
  return Object.values(log).some(row=>row.normal===id||row.hunts.some(h=>h.id===id));
 }
 // settlement inputs must be supplied by the actual trusted local battle
 // owner in a later integration. This function alone is NOT proof of victory.
 // Returns a new draft and grant intent. Original save is never mutated.
 function planClear(save,{dex,variant,reason,receipt,roll,encounter=false}={}){
  if(save?.pkmsvvChapter10Done!==true||!DEXES.includes(dex)||!['normal','shiny'].includes(variant)||reason!=='win'||!validId(receipt))return null;
  const log=validateProfile(save);
  if(contains(log,receipt))return null;
  const prev=history(save,dex);
  if(prev.normal&&!save.owned?.[dex]||prev.hunts.some(h=>h.won)&&!save.shiny?.[dex])bad();
  if(encounter===true){
   // Actual encounter rewards: no second Shiny draw. Preserve every
   // existing receipt and cap unsuccessful hunts at fourteen.
   if(save.shiny?.[dex]||prev.hunts.some(h=>h.won))return null;
   const next=copy(log),row=next[dex]||(next[dex]={normal:null,hunts:[]});
   let grant=null,guaranteed=false;
   if(!save.owned?.[dex]){row.normal=receipt;grant={dex,shiny:false,from:'legendary-raid'};}
   else if(variant==='shiny'){
    if(row.hunts.length>=GUARANTEE)return null;
    guaranteed=row.hunts.length===GUARANTEE-1;
    row.hunts.push({id:receipt,won:true});grant={dex,shiny:true,from:'legendary-raid'};
   }else{
    if(row.hunts.length>=GUARANTEE-1)return null;
    row.hunts.push({id:receipt,won:false});
   }
   validate(next);return {ledger:next,grant,clears:row.hunts.length,guaranteed};
  }
  if(encounter!==false)return null;
  if(variant==='normal'&&(save.owned?.[dex]||prev.normal))return null;
  if(variant==='shiny'&&(!save.owned?.[dex]||save.shiny?.[dex]||prev.hunts.some(h=>h.won)||prev.hunts.length>=GUARANTEE||
     !Number.isFinite(roll)||roll<0||roll>=1))return null;
  const next=copy(log),row=next[dex]||(next[dex]={normal:null,hunts:[]});
  let grant=null;
  if(variant==='normal'){row.normal=receipt;grant={dex,shiny:false,from:'legendary-raid'};}
  else{
   const won=row.hunts.length+1>=GUARANTEE||roll<RATE;
   row.hunts.push({id:receipt,won});
   if(won)grant={dex,shiny:true,from:'legendary-raid'};
  }
  validate(next);
  return {ledger:next,grant,clears:row.hunts.length,guaranteed:variant==='shiny'&&row.hunts.length===GUARANTEE};
 }
 // Histories must be compatible prefixes. Never add two device counters
 // or select the more favorable random result from divergent receipts.
 function retains(newer,older){
  const a=validate(newer),b=validate(older);
  for(const [d,old] of Object.entries(b)){
   const row=a[d];if(!row||old.normal!==null&&row.normal!==old.normal||row.hunts.length<old.hunts.length)return false;
   if(old.hunts.some((h,i)=>row.hunts[i].id!==h.id||row.hunts[i].won!==h.won))return false;
  }
  return true;
 }
 // Convert an already validated award plan into native collection rows and
 // receipt in a single existing Shop.transaction. No extra currency or
 // direct DB.commit; rollback and Guardian are owned by that transaction.

 function coinRows(s){
  const raw=s?.pkmsvvRaidCoinReceipts;
  if(raw===undefined)return {};
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length>4096||
     Object.entries(raw).some(([k,v])=>!(/^[a-f0-9]{32}$/).test(k)||![200,300].includes(v)))return null;
  return raw;
 }
 function coinRetains(newer,older){
  const a=coinRows(newer),b=coinRows(older);
  return !!a&&!!b&&Object.entries(b).every(([k,v])=>a[k]===v);
 }

 function coinPlan(s,q,plan){
  if(q?.coinReward!==true||s?.pkmsvvChapter10Done!==true||q.reason!=='win'||!DEXES.includes(q.dex)||
     !['normal','shiny'].includes(q.variant)||!validId(q.receipt))return 0;
  const ledger=coinRows(s);if(!ledger)bad();
  if(own(ledger,q.receipt)||contains(validateProfile(s),q.receipt))return 0;
  if(!plan&&(q.encounter!==true||!s.owned?.[q.dex]))return 0;
  const amount=q.variant==='shiny'?300:200,w=s.pkmsvvCoopLab;
  if(Object.keys(ledger).length>=4096||w!==undefined&&!object(w))bad();
  const balance=w?.coopCoins??0;
  if(!Number.isSafeInteger(balance)||balance<0||!Number.isSafeInteger(balance+amount))bad();
  return amount;
 }
 function settle(save,request,db,shop){
  if(!db||db.save!==save||db.guest||db.mode!=='local'||typeof shop?.transaction!=='function')return null;
  try{
   const plan=planClear(save,request),coins=coinPlan(save,request,plan),prior=coinRows(save);
   if(request.coinReward===true&&!prior)bad();
   if(!plan&&!coins||request.coinReward===true&&own(prior,request.receipt))return {ok:true,award:null,clears:progress(save,request.dex)?.clears||0,unchanged:true};
   return shop.transaction('legendary-raid-clear',draft=>{
    if(draft!==save||db.save!==save)return null;
    const current=planClear(draft,request),amount=coinPlan(draft,request,current);
    if(!current&&!amount||request.coinReward===true&&own(coinRows(draft),request.receipt))return null;
    if(current?.grant){
     const {dex,shiny,from}=current.grant;
     if(shiny){if(db.grantShiny(dex,from)!==true)return null;}
     else{if(draft.owned?.[dex])return null;db.grant(dex,from);}
     if(!draft.owned?.[dex]||(shiny&&!draft.shiny?.[dex]))return null;
    }
    if(current)writeLedger(draft,current.ledger);
    if(amount){draft.pkmsvvRaidCoinReceipts={...coinRows(draft),[request.receipt]:amount};draft.pkmsvvCoopLab={...(draft.pkmsvvCoopLab||{}),coopCoins:(draft.pkmsvvCoopLab?.coopCoins??0)+amount};}
    // One actual rewarded boss KO, in the same receipt transaction.
    const eggProgress=amount&&typeof G!=='undefined'&&Array.isArray(request.eggSlots)?(G.PKMSVVBigUpdateQA?.creditMatchEggProgress?.(draft,request.eggSlots,1)||0):0;
    return {ok:true,award:current?.grant??null,clears:current?.clears??progress(draft,request.dex)?.clears??0,guaranteed:current?.guaranteed??false,unchanged:!current,...(amount?{coopCoins:amount}:{}),...(eggProgress?{eggProgress}:{})};
   },save);
  }catch(_){return null;}
 }
 function pityDexes(save){
  validateProfile(save);
  return DEXES.filter(d=>!!save?.owned?.[d]&&progress(save,d).nextGuaranteed).sort((a,b)=>a-b);
 }
 const api=Object.freeze({DEXES,LEGACY_DEXES,RATE,GUARANTEE,KEY,EXPANSION_KEY,validate,validateProfile,writeLedger,progress,pityDexes,planClear,retains,coinRetains,settle});
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(typeof G!=='undefined')G.PKMSVVLegendaryRaidRewardsQA=api;
})();
