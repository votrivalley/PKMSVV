'use strict';
/* Adds the art of scripts/mega-extra-forms.cjs to the compiled game: real sheets
 * from the pinned 3DS source, checked for size and eight directions, with credits
 * beside every form. Metadata only: no stones, species, story or save writes. */
const fs=require('node:fs'),path=require('node:path');
const {inspectPng,fetchBytes}=require('./audit-mega-3ds-source.cjs');
const {extraForms,inventory}=require('./mega-extra-forms.cjs');
const catalog=require('../data/mega-source-catalog.json');
const ACTIONS=['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint'];
const root=path.resolve(__dirname,'..'),game=path.join(root,'vendor','pokesurvivor');
const META=path.join(game,'js','data','pkmsvv-mega-sprite-meta.js');
const SOURCE='https://github.com/'+inventory.source+'/tree/'+inventory.revision;
function credits(f){
 const origin=f.source==='web-reloaded'?
  'Sprites: PokéSurvivor Web (JPTER78) and Pokémon Edición Reloaded (F3R and contributors, including Jhony_Ryu).\n'+
  'Used with permission reported by the PKMSVV project owner, noncommercial fan game.\n':
  'PMDCollab/SpriteCollab '+f.spritecollabPath+' — CC BY-NC 4.0, noncommercial, attribution required.\n'+
  'Contributors: '+f.credit.join(', ')+'\n';
 return f.name+'\n'+origin+'Packaged from: '+SOURCE+'/assets-src/pokemon/'+f.upstreamId+'\nCredit list: '+SOURCE+'/CREDITS.md\n';
}
async function sheets(f,variant){
 const meta={},files={};
 for(const k of ACTIONS){
  const s=f.variants[variant][k],bytes=await fetchBytes(s.sheet),check=inspectPng(bytes,s.meta);
  if(!check.ok)throw Error('Invalid Mega sheet '+s.sheet);
  const {f:alias,...m}=s.meta;meta[k]=m;files[k]=bytes;
 }
 return {meta,files};
}
async function main(){
 const forms=extraForms();
 if(!forms.length){console.log('Extra Mega forms: not part of this build.');return;}
 if(!fs.existsSync(META))throw Error('Mega sprite metadata missing');
 const original=fs.readFileSync(META,'utf8');
 if(original.includes('PKMSVV_MEGA_EXTRA='))throw Error('Extra Mega forms installed twice');
 const built=[];let next=0;
 await Promise.all(Array.from({length:6},async()=>{while(next<forms.length){
  const f=forms[next++],siblings=catalog.forms.filter(x=>x.dex===f.dex).map(x=>x.name).sort();
  if(f.visualId!==10000+f.dex+10000*siblings.indexOf(f.name))throw Error('Visual ID drift '+f.key);
  const folder=path.join(game,'assets','pokemon',String(f.visualId));
  // Android compiles the same tree a second time; only this script's own earlier output may be refreshed.
  const mine=path.join(folder,'CREDITS-MEGA.txt');
  if(fs.existsSync(folder)&&!(fs.existsSync(mine)&&fs.readFileSync(mine,'utf8')===credits(f)))throw Error('Visual ID collision '+f.visualId);
  const normal=await sheets(f,'normal'),shiny=f.variants.shiny?await sheets(f,'shiny'):null;
  fs.mkdirSync(path.join(folder,...(shiny?['s']:[])),{recursive:true});
  for(const k of ACTIONS){
   fs.writeFileSync(path.join(folder,k+'.png'),normal.files[k]);
   if(shiny)fs.writeFileSync(path.join(folder,'s',k+'.png'),shiny.files[k]);
  }
  fs.writeFileSync(path.join(folder,'CREDITS-MEGA.txt'),credits(f),'utf8');
  built.push({key:f.key,name:f.name,dex:f.dex,spriteId:f.visualId,source:f.source,shiny:!!shiny,
   meta:{s:f.shadow||2,a:normal.meta,...(shiny?{sh:true,sa:shiny.meta}:{})}});
 }}));
 built.sort((a,b)=>a.spriteId-b.spriteId);
 let code='\n/* Mega forms added from the 3DS edition; credits in each sprite folder. */\n';
 for(const f of built)code+='G.SPRITE_META['+f.spriteId+']='+JSON.stringify(f.meta)+';\n';
 code+='G.PKMSVV_MEGA_EXTRA='+JSON.stringify(built.map(({meta,...f})=>f))+';\n';
 fs.appendFileSync(META,code,'utf8');
 console.log('Extra Mega forms: '+built.length+' normal, '+built.filter(f=>f.shiny).length+' Shiny.');
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={credits};
