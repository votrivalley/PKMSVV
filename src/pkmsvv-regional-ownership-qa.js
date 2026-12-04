/* Regional ownership ledger: isolated local QA, not a live capture endpoint.
 * Monotonic discovery/ownership only. No Rank copies, currency, trades or
 * national ownership are created. The game has not yet authorized encounters.
 */
(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root&&root.G)root.G.PKMSVVRegionalOwnershipQA=api.forGame(root.G);
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const FIELD='pkmsvvRegionalOwnershipQA',MAX=2048;
 const plain=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 const copy=x=>JSON.parse(JSON.stringify(x));
 const exact=(x,keys)=>plain(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
 const fail=msg=>{throw Error('Regional ownership: '+msg);};
 const identityKey=x=>x.baseDex+':'+x.formId+':'+(x.shiny?'s':'n');
 const sort=(a,b)=>a.receipt<b.receipt?-1:a.receipt>b.receipt?1:0;
 function entry(resolve,x){
  if(!exact(x,['receipt','baseDex','formId','shiny'])||typeof x.receipt!=='string'||
     !/^regional:[A-Za-z0-9_-]{1,64}:[1-9][0-9]{0,8}$/.test(x.receipt))
   fail('invalid capture receipt');
  resolve({baseDex:x.baseDex,formId:x.formId,shiny:x.shiny});
  return {receipt:x.receipt,baseDex:x.baseDex,formId:x.formId,shiny:x.shiny};
 }
 function read(resolve,ledger){
  if(ledger===undefined)return [];
  if(!exact(ledger,['schema','entries'])||ledger.schema!==1||!Array.isArray(ledger.entries)||ledger.entries.length>MAX)
   fail('unknown or oversized ledger; preserve original save');
  const seen=new Set(),out=[];
  for(const x of ledger.entries){
   const e=entry(resolve,x);
   if(seen.has(e.receipt))fail('duplicate receipt in stored ledger');
   seen.add(e.receipt);out.push(e);
  }
  return out.sort(sort);
 }
 function owned(resolve,ledger){
  const records=new Map();
  for(const e of read(resolve,ledger)){
   const f=records.get(e.formId)||{baseDex:e.baseDex,formId:e.formId,normal:false,shiny:false};
   f[e.shiny?'shiny':'normal']=true;records.set(e.formId,f);
  }
  return [...records.values()].sort((a,b)=>a.formId-b.formId);
 }
 function grant(resolve,ledger,event){
  const list=read(resolve,ledger),e=entry(resolve,event),prev=list.find(x=>x.receipt===e.receipt);
  if(prev){
   if(identityKey(prev)!==identityKey(e))fail('receipt identity conflict');
   return {ledger,changed:false,unlocked:false,replay:true};
  }
  if(list.length>=MAX)fail('receipt limit; export save before continuing');
  const unlocked=!list.some(x=>identityKey(x)===identityKey(e));
  return {ledger:{schema:1,entries:[...list,e].sort(sort)},changed:true,unlocked,replay:false};
 }
 function merge(resolve,a,b){
  if(a===undefined&&b===undefined)return undefined;
  const byId=new Map();
  for(const e of [...read(resolve,a),...read(resolve,b)]){
   const old=byId.get(e.receipt);
   if(old&&identityKey(old)!==identityKey(e))fail('conflicting capture receipt; keep both exports');
   byId.set(e.receipt,e);
  }
  if(byId.size>MAX)fail('merged receipt limit; keep both exports');
  return {schema:1,entries:[...byId.values()].sort(sort)};
 }
 function forGame(G){
  const resolve=i=>G.PKMSVVRegionalActorsQA.resolve(i);
  function mergeSave(draft,newer,older){
   const next=merge(resolve,newer?.[FIELD],older?.[FIELD]);
   if(next!==undefined)draft[FIELD]=next;
   return draft;
  }
  // Shared local receipt transaction; live QA encounter module supplies
  // a validated native defeat. Fixture alias is for the ledger's own tests.
  function persistLocalReceipt(event){
   const s=G.DB?.save;
   if(!s||G.DB.mode!=='local'||G.DB.guest||G.PKMSVV_REGIONAL_FORMS_QA?.previewOnly!==true)
    fail('isolated local profile required');
   const before=s[FIELD],had=Object.hasOwn(s,FIELD),result=grant(resolve,before,event);
   if(!result.changed)return result;
   if(JSON.stringify({...s,[FIELD]:result.ledger}).length>1400000)fail('save size limit');
   s[FIELD]=result.ledger;
   try{
    if(G.DB.commit(true)!==true)fail('local write failed');
    return result;
   }catch(err){
    if(had)s[FIELD]=before;else delete s[FIELD];
    throw err;
   }
  }
  return Object.freeze({FIELD,read:ledger=>read(resolve,ledger),owned:ledger=>owned(resolve,ledger),grant:(ledger,event)=>grant(resolve,ledger,event),
   merge:(a,b)=>merge(resolve,a,b),mergeSave,persistLocalReceipt,persistFixture:persistLocalReceipt});
 }
 return {FIELD,MAX,read,owned,grant,merge,forGame};
});
