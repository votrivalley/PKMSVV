'use strict';
// Offline catalog draft generation only. Sends PUBLIC UI text, never saves,
// source code, credentials or player data. No network code is shipped in-game.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),inventory=require('../dist/locale-audit/inventory.json');
const languages={'fr':'fr','it':'it','pt-BR':'pt','zh-Hans':'zh-CN','zh-Hant':'zh-TW'};
const out=path.join(root,'dist/locale-drafts');fs.mkdirSync(out,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const placeholders=s=>(s.match(/\{[^{}]+\}/g)||[]).sort();
function glossary(lang){const base={};for(const [es,en] of Object.entries(inventory.dictionaries.en||{})){const v=inventory.dictionaries[lang]?.[es];if(v&&['Shiny','Mega Evolution','Dynamax','Gigantamax','Terastallization','Z-Power','Max Soup','HP'].includes(en))base[en]=v;}return {...base,'Votri Valley':'Votri Valley','Pokémon Chuyển Sinh':'Pokémon Chuyển Sinh','PokéCoins':'PokéCoins','Rank':({fr:'Rang',it:'Rango','pt-BR':'Rank','zh-Hans':'阶位','zh-Hant':'階位'})[lang]};}
function protect(text,lang){const restore=[];const token=value=>{const key='ZXQ'+String(restore.length).padStart(5,'0')+'QXZ';restore.push([key,value]);return key;};
 let s=text.replace(/\{[^{}]+\}|<[^>]+>|`[^`]+`|https?:\/\/[^\s<>]+/g,token);
 for(const [word,value] of Object.entries(glossary(lang)).sort((a,b)=>b[0].length-a[0].length)){const re=new RegExp('(?<![A-Za-z])'+word.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![A-Za-z])','g');s=s.replace(re,()=>token(value));}
 return {source:s,restore(value){for(const [key,text] of restore){if(!value.includes(key))throw Error('Missing protected token');value=value.replaceAll(key,text);}if(/ZXQ\d+QXZ/.test(value))throw Error('Unrestored token');return value;}};
}
async function translate(items,lang){const protectedItems=items.map(x=>protect(x.en,lang));const q=protectedItems.map((x,i)=>'[PKMSVV'+String(i).padStart(4,'0')+'] '+x.source).join('\n');
 const u=new URL('https://translate.googleapis.com/translate_a/single');u.search=new URLSearchParams({client:'gtx',sl:'en',tl:languages[lang],dt:'t',q});
 let response;for(let attempt=0;attempt<4;attempt++){response=await fetch(u,{signal:AbortSignal.timeout(30000)});if(response.ok)break;if(![429,500,502,503].includes(response.status))throw Error('Translation HTTP '+response.status);await sleep(1000*(attempt+1));}
 if(!response?.ok)throw Error('Translation HTTP '+response?.status);const data=await response.json(),translated=data[0].map(x=>x[0]||'').join(''),matches=[...translated.matchAll(/\[PKMSVV(\d{4})\]/g)];
 if(matches.length!==items.length||matches.some((m,i)=>Number(m[1])!==i))throw Error('Catalog markers changed');
 return items.map((item,i)=>{const m=matches[i],end=matches[i+1]?.index??translated.length;let value=protectedItems[i].restore(translated.slice(m.index+m[0].length,end).trim());value=(item.en.match(/^\s*/)?.[0]||'')+value+(item.en.match(/\s*$/)?.[0]||'');if(!value.trim())throw Error('Empty translation');if(JSON.stringify(placeholders(value))!==JSON.stringify(placeholders(item.en)))throw Error('Placeholder mismatch');return value;});
}
async function run(lang){const file=path.join(out,lang+'.json'),stored=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{lang,status:'machine-draft',strings:{},origins:{}};
 const bridge=new Map();for(const [es,en] of Object.entries(inventory.dictionaries.en||{}))if(inventory.dictionaries[lang]?.[es])bridge.set(en,inventory.dictionaries[lang][es]);
 for(const p of inventory.pairs)if(bridge.has(p.en)){stored.strings[p.en]=bridge.get(p.en);stored.origins[p.en]='pinned-upstream';}
 const index=Object.keys(languages).indexOf(lang);for(const row of require('../src/locales/curated-ui.json')){stored.strings[row[0]]=row[index+1];stored.origins[row[0]]='curated-core';}
 const pending=inventory.pairs.filter(p=>!stored.strings[p.en]?.trim()),batches=[];let batch=[],size=0;
 for(const p of pending){if(batch.length&&(size+p.en.length>2200||batch.length>=18)){batches.push(batch);batch=[];size=0;}batch.push(p);size+=p.en.length;}if(batch.length)batches.push(batch);
 const save=()=>fs.writeFileSync(file,JSON.stringify(stored,null,2)+'\n');save();console.log(lang+' pending='+pending.length+' batches='+batches.length);
 const limit=Number(process.env.PKMSVV_DRAFT_BATCH_LIMIT)||batches.length;
 for(const [i,items] of batches.slice(0,limit).entries()){
  let values;try{values=await translate(items,lang);}catch(error){if(items.length===1)throw error;values=[];for(const item of items)values.push((await translate([item],lang))[0]);}
  items.forEach((p,j)=>{stored.strings[p.en]=values[j];stored.origins[p.en]='machine-draft';});save();if(i%10===0||i===batches.length-1)console.log(lang+' batch '+(i+1)+'/'+batches.length+' strings='+Object.keys(stored.strings).length);await sleep(180);
 }
 return {lang,strings:Object.keys(stored.strings).length,total:inventory.pairs.length};
}
(async()=>{const results=await Promise.allSettled(Object.keys(languages).map(run));let failed=false;for(const r of results){if(r.status==='fulfilled')console.log(JSON.stringify(r.value));else{failed=true;console.error(r.reason.message);}}if(failed)process.exitCode=1;})().catch(e=>{console.error(e.message);process.exitCode=1;});
