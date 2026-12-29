'use strict';
/* Offline generator, not part of any build: writes data/mega-battle-data.json,
 * the original species base stats and the Mega form's own types for every
 * catalogued form that has real art. Source: PokeAPI (official values).
 * Usage: node scripts/gen-mega-battle-data.cjs */
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..');
const catalog=require('../data/mega-source-catalog.json');
const {extraForms}=require('./mega-extra-forms.cjs');
const API='https://pokeapi.co/api/v2/';
const NAME={attack:'atk',defense:'def','special-attack':'spa','special-defense':'spd',speed:'spe'};
async function json(url){for(let i=0;i<4;i++){try{const r=await fetch(url,{signal:AbortSignal.timeout(20000)});if(r.status===404)return null;if(r.ok)return await r.json();}catch(_){}await new Promise(r=>setTimeout(r,500*(i+1)));}throw Error('PokeAPI '+url);}
async function main(){
 const extra=new Set(extraForms({}).map(f=>f.key)),out={};
 const forms=catalog.forms.filter(f=>f.sprite.state==='sprite-ready'||extra.has(f.showdownKey));
 let next=0;
 await Promise.all(Array.from({length:4},async()=>{while(next<forms.length){
  const f=forms[next++];
  // PokeAPI variety names follow the hyphenated display name.
  const species=await json(API+'pokemon-species/'+f.dex+'/');
  const list=species.varieties.map(v=>v.pokemon.name),want=f.name.toLowerCase();
  const base=await json(species.varieties.find(v=>v.is_default).pokemon.url);
  const mega=list.includes(want)?await json(API+'pokemon/'+want+'/'):null;
  const stats=p=>Object.fromEntries(p.stats.filter(s=>NAME[s.stat.name]).map(s=>[NAME[s.stat.name],s.base_stat]));
  out[f.showdownKey]={base:stats(base),types:mega?mega.types.map(t=>t.type.name):null,baseTypes:base.types.map(t=>t.type.name),
   ...(mega&&JSON.stringify({...stats(mega)})!==JSON.stringify(Object.fromEntries(Object.values(NAME).map(k=>[k,f.megaStats[k]])))?{apiStats:stats(mega)}:{}),
   ...(mega?{}:{varieties:list})};
 }}));
 const sorted=Object.fromEntries(Object.keys(out).sort().map(k=>[k,out[k]]));
 fs.writeFileSync(path.join(root,'data','mega-battle-data.json'),JSON.stringify(sorted,null,1)+'\n');
 console.log(forms.length,'forms');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
