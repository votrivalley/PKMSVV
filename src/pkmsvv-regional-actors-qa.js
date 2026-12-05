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
  const regionalEnemies=new WeakSet(),regionalPlayers=new WeakMap();
  function checked(identity){
   const f=resolve(G.PKMSVV_REGIONAL_FORMS_QA,identity);
   if(!G.DEX_BY?.[f.baseDex]||G.DEX_BY[f.id]||!G.SPRITE_META?.[f.id]?.a?.Idle||
      (identity.shiny&&!G.Sprites.hasShiny(f.id)))throw Error('Regional actor unavailable or collision');
   return f;
  }
  function name(f){
   const base=G.DEX_BY?.[f.baseDex]?.name;
   const lang=G.I18n?.lang||'vi',n=Array.isArray(base)?base[lang==='vi'?0:1]:base;
   const en=lang!=='vi';
   if(en){
    const region={alola:'Alolan',galar:'Galarian',hisui:'Hisuian',paldea:'Paldean'}[f.region];
    const breed=f.slug.includes('aqua-breed')?' (Aqua Breed)':f.slug.includes('blaze-breed')?' (Blaze Breed)':f.slug.includes('combat-breed')?' (Combat Breed)':'';
    const english=region+' '+(n||f.mon.name)+breed;
    return lang==='en'?english:(G.I18n?.t?.(english)||english);
   }
   return (n||f.mon.name)+' '+f.region.charAt(0).toUpperCase()+f.region.slice(1)+
    (f.slug.includes('aqua-breed')?(en?' (Aqua)':' (Thủy)'):f.slug.includes('blaze-breed')?(en?' (Blaze)':' (Hỏa)'):f.slug.includes('combat-breed')?(en?' (Combat)':' (Chiến đấu)'):'');
  }
  function defaultAbility(f){const id=f?.abilities?.[0];return typeof id==='string'&&G.ABIL?.[id]?id:'';}
  function nativeMon(f){
   // Clone source metadata so actor mutation never affects the catalogue.
   return {...f.mon,name:G.I18n?.lang&&G.I18n.lang!=='vi'?name(f):f.mon.name,gen:({alola:7,galar:8,hisui:8,paldea:9})[f.region],types:f.mon.types.slice()};
  }
  function tag(actor,f,shiny,player=false){
   if(actor.dex!==f.id||actor.anim?.dex!==f.id||actor.shiny!==shiny||actor.anim?.shiny!==shiny)
    throw Error('Regional native actor identity mismatch '+JSON.stringify({form:f.id,expectedShiny:shiny,dex:actor.dex,animDex:actor.anim?.dex,shiny:actor.shiny,animShiny:actor.anim?.shiny}));
   const i=Object.freeze({baseDex:f.baseDex,formId:f.id,shiny});
   if(player){
    regionalPlayers.set(actor,i);
    Object.defineProperty(actor,'regionalIdentity',{get:()=>regionalPlayers.get(actor),enumerable:true});
   }else Object.defineProperty(actor,'regionalIdentity',{value:i,enumerable:true});
   return actor;
  }
  function createPlayer(identity,perks={}){
   const f=checked(identity);
   const p=tag(new G.Player(G.PKMSVVRegionalProgressionQA?.rankMon?.(nativeMon(f),f.id)||nativeMon(f),perks,identity.shiny),f,identity.shiny,true);
   const ability=defaultAbility(f);if(ability)p.setAbility?.(ability);
   return p;
  }
  function createEnemy(identity,def,x,y,sc){
   const f=checked(identity),mon=nativeMon(f);
   if(!def||def.dex!==undefined||def.behavior!=='chase'||![def.hp,def.spd,def.dmg,def.xp,x,y,sc?.hp,sc?.spd,sc?.dmg].every(Number.isFinite)||
      def.hp<=0||def.spd<0||def.dmg<=0||def.xp<0||sc.hp<=0||sc.spd<0||sc.dmg<=0)
    throw Error('Invalid isolated regional encounter');
   // The QA constructor is a closure over the original native Enemy class.
   // Pass the exact regional mon once, rather than constructing a different
   // national enemy or replacing an already-created actor.
   if(typeof G.PKMSVVCreateRegionalEnemyQA!=='function')throw Error('Native regional Enemy constructor unavailable');
   const e=G.PKMSVVCreateRegionalEnemyQA(identity,def,x,y,sc,mon);
   if(e.dead||e.remote||e.boss||e.maxHp!==Math.round(def.hp*sc.hp)||e.shiny!==false)
    throw Error('Native regional encounter initial state '+JSON.stringify({form:f.id,dex:e.dex,hp:e.maxHp,shiny:e.shiny,boss:e.boss}));
   if(identity.shiny)e.makeShiny();
   const result=tag(e,f,identity.shiny);regionalEnemies.add(result);return result;
  }
  // Only called by the native evolution path after its validated exact
  // target has been installed. Reject forged actors and mismatched stats.
  function finishEvolution(p,rule,target){
   const before=regionalPlayers.get(p);
   if(!before||!G.PKMSVVRegionalProgressionQA?.RULES.includes(rule)||before.formId!==rule.from||target?.id!==rule.to)
    throw Error('Invalid regional evolution identity transition');
   const f=checked({baseDex:target.baseDex,formId:target.id,shiny:before.shiny});
   if(p.dex!==f.id||p.mon?.dex!==f.id||p.anim?.dex!==f.id||p.shiny!==before.shiny||p.anim?.shiny!==before.shiny)
    throw Error('Regional evolution visual identity mismatch');
   regionalPlayers.set(p,Object.freeze({baseDex:f.baseDex,formId:f.id,shiny:before.shiny}));
   p.setAbility?.(defaultAbility(f));
   return true;
  }
  return Object.freeze({resolve:checked,name,defaultAbility,createPlayer,createEnemy,isEnemy:e=>!!e&&regionalEnemies.has(e),isPlayer:p=>!!p&&regionalPlayers.has(p),finishEvolution});
 }
 return {resolve,forGame};
});
