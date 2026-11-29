/* Regional actor bridge, isolated QA only. Do not register forms in the national
 * Dex or call from live recruitment, player selection, Arena or network code.
 * The native actor dex is a visual key; regionalIdentity is the explicit pair
 * that a future ownership adapter must preserve. No persistence in this module.
 */
(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root&&root.G)root.G.PKMSVVRegionalActorsQA=api.forGame(root.G);
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 function resolve(catalog,identity){
  if(catalog?.previewOnly!==true||!Array.isArray(catalog.forms)||!identity||
     !Number.isSafeInteger(identity.baseDex)||identity.baseDex<1||identity.baseDex>1025||
     !Number.isSafeInteger(identity.formId)||typeof identity.shiny!=='boolean')
   throw Error('Invalid regional identity');
  const f=catalog.forms.find(x=>x.id===identity.formId);
  if(!f||f.baseDex!==identity.baseDex||f.mon?.dex!==f.id||f.mon?.baseDex!==f.baseDex||
     (identity.shiny&&f.shiny!==true))throw Error('Unavailable regional identity');
  return f;
 }
 function forGame(G){
  function checked(identity){
   const f=resolve(G.PKMSVV_REGIONAL_FORMS_QA,identity);
   if(!G.DEX_BY?.[f.baseDex]||G.DEX_BY[f.id]||!G.SPRITE_META?.[f.id]?.a?.Idle||
      (identity.shiny&&!G.Sprites.hasShiny(f.id)))throw Error('Regional actor unavailable or collision');
   return f;
  }
  function nativeMon(f){
   // Clone source metadata so actor mutation never affects the catalogue.
   return {...f.mon,types:f.mon.types.slice()};
  }
  function tag(actor,f,shiny){
   if(actor.dex!==f.id||actor.anim?.dex!==f.id||actor.shiny!==shiny)
    throw Error('Regional native actor identity mismatch');
   Object.defineProperty(actor,'regionalIdentity',{value:Object.freeze({baseDex:f.baseDex,formId:f.id,shiny}),enumerable:true});
   return actor;
  }
  function createPlayer(identity,perks={}){
   const f=checked(identity);
   return tag(new G.Player(nativeMon(f),perks,identity.shiny),f,identity.shiny);
  }
  function createEnemy(identity,def,x,y,sc){
   const f=checked(identity),mon=nativeMon(f);
   if(!def||def.dex!==undefined||def.behavior!=='chase'||![def.hp,def.spd,def.dmg,def.xp,x,y,sc?.hp,sc?.spd,sc?.dmg].every(Number.isFinite)||
      def.hp<=0||def.spd<0||def.dmg<=0||def.xp<0||sc.hp<=0||sc.spd<0||sc.dmg<=0)
    throw Error('Invalid isolated regional encounter');
   // Native constructor normally resolves species through national DEX_BY.
   // Set the detached enemy's exact form combat data before it enters any manager.
   // The caller supplies an isolated encounter template; no map spawn or loot rule.
   const e=new G.Enemy({...def,dex:f.id,name:mon.name},x,y,sc,false);
   e.mon=mon;e.name=mon.name;e.types=mon.types;e.atkType=mon.types[0];e.cat=G.Stats.sideOf(mon);
   if(identity.shiny)e.makeShiny();
   return tag(e,f,identity.shiny);
  }
  return Object.freeze({resolve:checked,createPlayer,createEnemy});
 }
 return {resolve,forGame};
});
