'use strict';
// Authoring only: assemble reviewed UI terminology over public machine drafts.
// Runtime/builds use the committed JSON packs; they never contact a translator.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const inventory=read('dist/locale-audit/inventory.json'),curated=read('src/locales/curated-ui.json'),regional=read('src/locales/regional-display-names.json');
const locales=['fr','it','pt-BR','zh-Hans','zh-Hant'],manifest={schema:1,status:'machine-drafted; core terminology curated; native linguistic review pending',source:'project display strings; existing pinned upstream; public Google Translate authoring drafts',count:inventory.pairs.length,languages:{}};
const slots=s=>(s.match(/\{(?:x|name)\}/g)||[]).sort().join('|');
for(const [i,lang] of locales.entries()){
 const draft=read('dist/locale-drafts/'+lang+'.json'),dict={};
 for(const row of inventory.pairs){let value=draft.strings[row.en];const core=curated.find(r=>r[0]===row.en);if(core)value=core[i+1];
  if(typeof value!=='string'||!value.trim())throw Error(lang+' empty '+row.en);
  // Match elapsed match clocks, never local wall-clock conversions.
  for(const clock of row.en.match(/\b\d{1,2}:\d{2}\b/g)||[]){const [m,s]=clock.split(':');value=value.replace(new RegExp('\\b'+(m==='4'?'16':m)+'h'+(s==='00'?'(?:00)?':s)+'\\b','g'),clock);if(s==='00')value=value.replace(new RegExp('\\b'+m+'h\\b','g'),clock);}
  if(row.en.startsWith('10/20/30-minute'))value=value.replace('20/10/30','10/20/30');
  if(row.en==='What’s New: 1.5.80')value=value.replace('80.1.5','1.5.80');
  if(lang.startsWith('zh')){value=value.replace(/神奇寶貝/g,'寶可夢').replace(/神奇宝贝/g,'宝可梦');if(/Nature Mint/i.test(row.en))value=value.replace(/天然薄荷|自然薄荷/g,'性格薄荷');if(/Ability/.test(row.en))value=value.replace(/能力膠囊|能力胶囊/g,lang==='zh-Hans'?'特性胶囊':'特性膠囊');}
  if(slots(row.en)!==slots(value))throw Error(lang+' changed placeholders: '+row.en);
  if((row.en.match(/<[^>]+>/g)||[]).join()!==(value.match(/<[^>]+>/g)||[]).join())throw Error(lang+' changed HTML: '+row.en);
  for(const url of row.en.match(/https?:\/\/[^\s<>"']+/g)||[])if(!value.includes(url))throw Error(lang+' changed URL '+row.en);
  dict[row.en]=value;for(const vi of row.vi)if(vi!==row.en&&slots(vi)===slots(row.en))dict[vi]=value;
 }
 // English display aliases for already translated native labels and species.
 for(const [es,en] of Object.entries(inventory.dictionaries.en||{})){const target=inventory.dictionaries[lang]?.[es];if(typeof en==='string'&&target&&!dict[en])dict[en]=target;}
 for(const row of curated)dict[row[0]]=row[i+1];
 for(const [name,row] of Object.entries(read('src/locales/nature-display-names.json').names))dict[name]=row[lang];
 for(const row of Object.values(regional.names))for(const key of [row.sourceEnglish,row.pokeapiEnglish])if(key)dict[key]=row[lang];
 // Native I18n.t trims lookup text and restores surrounding whitespace.
 // Register trimmed display aliases too; keep raw keys for exact templates.
 for(const [key,value] of Object.entries(dict))if(key.trim()&&key!==key.trim()&&!Object.hasOwn(dict,key.trim()))dict[key.trim()]=value.trim();
 const content=JSON.stringify(dict,null,2)+'\n';fs.writeFileSync(path.join(root,'src/locales',lang+'.json'),content);
 manifest.languages[lang]={entries:Object.keys(dict).length,sha256:crypto.createHash('sha256').update(content).digest('hex')};
}
fs.writeFileSync(path.join(root,'src/locales/manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify(manifest));
