'use strict';
// Shared generated Web, Windows, Android source. Keep original attribution,
// legal notice and boot-compatible APIs; remove payment targets and UI.
const fs=require('node:fs'),path=require('node:path');
function apply(game){
 const edit=(rel,transform)=>{
  const f=path.join(game,rel),before=fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n'),after=transform(before);
  if(before===after)throw Error('Donation removal anchor missing: '+rel);
  fs.writeFileSync(f,after,'utf8');
 };
 const once=(s,a,b='')=>{if(s.split(a).length!==2)throw Error('Donation anchor changed: '+a.slice(0,90));return s.replace(a,()=>b);};
 edit('dev.html',s=>{
  s=once(s,'<button id="btn-support" class="btn small gold hidden" title="Apoyar el proyecto"></button>');
  const start=s.indexOf('<!-- ====== Apoyar el proyecto (donaciones) ====== -->'),end=s.indexOf('<!-- ====== Ajustes ====== -->',start);
  if(start<0||end<0)throw Error('Original support section changed');
  s=s.slice(0,start)+s.slice(end);
  return once(s,'No tiene anuncios ni compras. Se puede apoyar con donaciones voluntarias, que se usan sólo para pagar los servidores y el dominio, y que no dan ninguna ventaja en el juego.','No tiene anuncios ni compras.');
 });
 edit('js/data/funding.js',()=> "/* Compatibility only; no funding targets in PKMSVV clients. */\nG.Funding=Object.freeze({url:'',kofi:'',sponsors:'',costs:[]});\n");
 edit('js/ui/support-ui.js',()=> "/* Compatibility for original boot and legacy callers. No UI. */\nG.SupportUI=Object.freeze({init(){},open(){},close(){}});\n");
 edit('js/ui/run-ui.js',s=>{
  const start=s.indexOf('  function askSupport(r) {'),end=s.indexOf('  function showOver(r, onBack) {',start);
  if(start<0||end<0)throw Error('Original result donation gate changed');
  const comment=s.lastIndexOf('  /**',start);
  s=s.slice(0,comment>=0?comment:start)+s.slice(end);
  const a=s.indexOf('      $'+'{askSupport(r) ?'),b=s.indexOf("    $('btn-again').onclick = onBack;",a);
  if(a<0||b<0)throw Error('Original result donation markup changed');
  return s.slice(0,a).trimEnd()+String.fromCharCode(96)+';\n'+s.slice(b);
 });
}
module.exports={apply};
