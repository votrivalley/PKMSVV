/* Shared, display-only localization for PKMSVV extensions.
 * VI/EN retain their established wording. Other languages use the selected
 * native dictionary, including the project's verified placeholder patterns.
 * Does not read or write player saves, IDs, rewards or controller bindings. */
(function(){
 'use strict';
 const missing=new Set(),i18n=G.I18n;
 function text(vi,en){
  if(i18n.lang==='vi')return vi;
  if(i18n.lang==='en')return en;
  if(typeof en!=='string'||vi===en)return en;
  const translated=i18n.t(en);
  if(!i18n.has(en)&&translated===en)missing.add(en);
  // Missing content has one explicit fallback (English), never Vietnamese.
  return translated;
 }
 G.PKMSVVLocale=Object.freeze({text,get missing(){return [...missing].filter(s=>!i18n.has(s)&&i18n.t(s)===s);},get lang(){return i18n.lang;}});
})();
