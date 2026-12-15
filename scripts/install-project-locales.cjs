'use strict';
// Install committed, offline dictionaries in upstream's per-language chunks.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {localizePairHelpers}=require('./localize-pair-helpers.cjs');
const {localizeDisplayCode}=require('./localize-display-code.cjs');
const root=path.resolve(__dirname,'..');
// Trim obsolete donation clause without introducing new glyphs.
function withoutDonationNews(dict,lang){
 const old=["Rà PokéBox, Cửa hàng Kecleon, hướng dẫn Việt–Anh, cảm ứng và tay cầm; thêm mục Ủng hộ.","Polished PokéBox, Kecleon Shop, bilingual guides, touch and controller controls; added creator support."];
 const fresh=["Rà PokéBox, Cửa hàng Kecleon, hướng dẫn Việt–Anh, cảm ứng và tay cầm.","Polished PokéBox, Kecleon Shop, bilingual guides, touch and controller controls."];
 const value=dict[old[1]];
 if(typeof value!=='string'||dict[old[0]]!==value||!/[;；]/u.test(value))throw Error('Missing legacy news pair '+lang);
 const trimmed=value.split(/[;；]/u)[0].trimEnd()+(lang.startsWith('zh')?'。':'.');
 if(fresh.some(k=>Object.hasOwn(dict,k)))throw Error('News alias already exists '+lang);
 const result={...dict};for(const k of old)delete result[k];for(const k of fresh)result[k]=trimmed;
 return result;
}
// Room-code labels were not part of the older frozen locale packs. Keep the
// base pack fingerprints and existing CJK font proof intact; add display-only
// aliases and reject any new Han glyph that is outside the proven pack.
const coop2RoomUI=require('../src/locales/coop2-room-ui.json');
function withCoop2RoomUI(dict,lang){
 const i=coop2RoomUI.languages.indexOf(lang);
 if(i<0)throw Error('Unsupported Co-op locale '+lang);
 const result={...dict},han=lang.startsWith('zh')?new Set([...Object.values(dict).join('')].filter(c=>/\p{Script=Han}/u.test(c))):null;
 for(const row of coop2RoomUI.rows){
  const key=row[0],value=row[i+1];
  if(row.length!==coop2RoomUI.languages.length+1||typeof value!=='string'||!value.trim())throw Error('Invalid Co-op locale '+lang+' '+key);
  if(han)for(const ch of value)if(/\p{Script=Han}/u.test(ch)&&!han.has(ch))throw Error('Missing CJK proof '+lang+' '+ch);
  if(!Object.hasOwn(result,key))result[key]=value;
  if(!Object.hasOwn(result,key.trim()))result[key.trim()]=value.trim();
 }
 return result;
}
function install(game){
 const manifest=require('../src/locales/manifest.json'),names={'fr':'fr','it':'it','pt-BR':'pt','zh-Hans':'zh-cn','zh-Hant':'zh-hant'};
 for(const [lang,file] of Object.entries(names)){
  const bytes=fs.readFileSync(path.join(root,'src/locales',lang+'.json'));
  if(crypto.createHash('sha256').update(bytes).digest('hex')!==manifest.languages[lang].sha256)throw Error('Locale fingerprint mismatch '+lang);
  const target=path.join(game,'js/data/lang-'+file+'.js'),source=fs.readFileSync(target,'utf8'),marker='/* PKMSVV PROJECT LOCALE */';
  fs.writeFileSync(target,source.split(marker)[0]+marker+'\nG.I18n.add('+JSON.stringify(withCoop2RoomUI(withoutDonationNews(JSON.parse(bytes),lang),lang))+','+JSON.stringify(lang)+');\n');
 }
 let changed=0;
 function scan(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const f=path.join(dir,e.name);if(e.isDirectory())scan(f);else if(e.name.endsWith('.js')&&!f.includes(path.sep+'data'+path.sep)&&!f.includes(path.sep+'lang'+path.sep)&&e.name!=='app.min.js'){const pairs=localizePairHelpers(fs.readFileSync(f,'utf8')),next=localizeDisplayCode(pairs.source);if(next.count||pairs.count){fs.writeFileSync(f,next.source);changed+=next.count;}}}}
 scan(path.join(game,'js'));
 const fontMeta=require('../assets/fonts/pkmsvv-cjk-provenance.json');
 for(const f of fontMeta.fonts){const lang=f.lang==='sc'?'zh-Hans':'zh-Hant';if(f.projectPackSha256!==manifest.languages[lang].sha256||f.missingCJK.length)throw Error('Stale CJK glyph proof '+lang);const bytes=fs.readFileSync(path.join(root,'assets/fonts',f.subsetFile));if(crypto.createHash('sha256').update(bytes).digest('hex')!==f.subsetSha256)throw Error('CJK font fingerprint mismatch '+lang);}
 const folder=path.join(game,'assets/fonts');fs.mkdirSync(folder,{recursive:true});
 for(const name of ['pkmsvv-cjk-sc.woff2','pkmsvv-cjk-tc.woff2','NOTO-CJK-OFL.txt','pkmsvv-cjk-provenance.json'])fs.copyFileSync(path.join(root,'assets/fonts',name),path.join(folder,name));
 const revision=crypto.createHash('sha256').update(JSON.stringify({languages:manifest.languages,fonts:fontMeta.fonts.map(f=>f.subsetSha256),newsDonationTrim:1,coop2RoomUI})).digest('hex');
 const core=path.join(game,'js/core/pkmsvv-project-locales.js'),revisionMarker='/* PKMSVV LOCALE REVISION */';
 fs.writeFileSync(core,fs.readFileSync(core,'utf8').split(revisionMarker)[0]+revisionMarker+'\nG.PKMSVVLocaleRevision='+JSON.stringify(revision)+';\n');
 const fontHash=code=>fontMeta.fonts.find(f=>f.lang===code).subsetSha256.slice(0,16);
 const css=path.join(game,'css/pkmsvv-project-locales.css');
 fs.writeFileSync(css,`@font-face{font-family:'PKMSVV CJK SC';src:url('../assets/fonts/pkmsvv-cjk-sc.woff2?v=${fontHash('sc')}') format('woff2');font-display:swap} @font-face{font-family:'PKMSVV CJK TC';src:url('../assets/fonts/pkmsvv-cjk-tc.woff2?v=${fontHash('tc')}') format('woff2');font-display:swap} html[lang='zh-Hans'] body,html[lang='zh-Hans'] button,html[lang='zh-Hans'] input,html[lang='zh-Hans'] select,html[lang='zh-Hans'] textarea{font-family:'PKMSVV CJK SC',sans-serif!important} html[lang='zh-Hant'] body,html[lang='zh-Hant'] button,html[lang='zh-Hant'] input,html[lang='zh-Hant'] select,html[lang='zh-Hant'] textarea{font-family:'PKMSVV CJK TC',sans-serif!important}\n`);
 fs.writeFileSync(path.join(game,'js/core/pkmsvv-vi-font.js'),`/* Offline UTF-8 Canvas fonts. IDs and saves are unchanged. */
(()=>{const P=CanvasRenderingContext2D.prototype,d=Object.getOwnPropertyDescriptor(P,'font');if(!d?.set||!d?.get)return;Object.defineProperty(P,'font',{configurable:true,enumerable:d.enumerable,get(){return d.get.call(this)},set(v){let s=typeof v==='string'?v.replace(/\\bPixelify\\b/g,'"Segoe UI"'):v;const lang=window.PS_LOCALES?.lang,f=lang==='zh-Hans'?'PKMSVV CJK SC':lang==='zh-Hant'?'PKMSVV CJK TC':null;if(f&&typeof s==='string'&&!s.includes(f))s=s.replace(/(px\\s+)/,'$1"'+f+'",');return d.set.call(this,s)}})})();\n`);
 const credits=path.join(game,'CREDITS.md'),credit='PKMSVV offline CJK font subsets';
 if(!fs.readFileSync(credits,'utf8').includes(credit))fs.appendFileSync(credits,'\n\n## '+credit+'\nNoto Sans CJK by the Noto project contributors, SIL Open Font License 1.1.\nSubset families renamed PKMSVV CJK SC / TC. Source URLs, SHA-256 and subset hashes: assets/fonts/pkmsvv-cjk-provenance.json; license: assets/fonts/NOTO-CJK-OFL.txt.\n');
 const dev=path.join(game,'dev.html');let html=fs.readFileSync(dev,'utf8');if(!html.includes('css/pkmsvv-project-locales.css'))html=html.replace('</head>','<link rel="stylesheet" href="css/pkmsvv-project-locales.css">\n</head>');fs.writeFileSync(dev,html);
 console.log('PROJECT_LOCALES_INSTALLED='+JSON.stringify({languages:Object.keys(names),inlineDisplayExpressions:changed,status:manifest.status}));
}
module.exports={install,withoutDonationNews,withCoop2RoomUI};if(require.main===module)install(path.resolve(process.argv[2]||path.join(root,'vendor/pokesurvivor')));
