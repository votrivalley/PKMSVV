'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),manifest=require('../src/locales/manifest.json');
const langs=['fr','it','pt-BR','zh-Hans','zh-Hant'];
test('Committed offline packs have exact fingerprints, no empty strings, and safe placeholders',()=>{
 for(const l of langs){const raw=read('src/locales/'+l+'.json'),d=JSON.parse(raw);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),manifest.languages[l].sha256);assert.equal(Object.keys(d).length,manifest.languages[l].entries);assert.ok(Object.keys(d).length>7000);
  for(const [s,t] of Object.entries(d)){assert.equal(typeof t,'string');assert.ok(t.trim(),l+': '+s);const slots=x=>(x.match(/\{(?:x|name)\}/g)||[]).sort();assert.deepEqual(slots(t),slots(s),l+': '+s);}
  assert.ok(!d['What’s New: 1.5.80'].includes('80.1.5'),'version order preserved');
 }
});
test('VI/EN wording and five selected dictionaries use one display-only API',()=>{
 for(const l of ['vi','en',...langs]){const dict=langs.includes(l)?require('../src/locales/'+l+'.json'):{},G={I18n:{lang:l,t:s=>dict[s]||s,has:s=>s in dict}};vm.runInNewContext(read('src/pkmsvv-project-locales.js'),{G});const before=JSON.stringify(G);
  const result=G.PKMSVVLocale.text('Cài đặt','Settings');assert.equal(result,l==='vi'?'Cài đặt':l==='en'?'Settings':dict.Settings);assert.equal(G.PKMSVVLocale.text('Pikachu','Pikachu'),'Pikachu');assert.equal(G.PKMSVVLocale.text('Chưa dịch','unknown QA sentence'),l==='vi'?'Chưa dịch':'unknown QA sentence');assert.equal('DB' in G,false);assert.equal('save' in G,false);assert.ok(before);
 }
});
test('Every regional display alias uses primary-source species names without changing IDs',()=>{
 const r=require('../src/locales/regional-display-names.json');assert.deepEqual(r.unmatchedSlugs,[]);assert.equal(Object.keys(r.names).length,57);
 for(const l of langs){const d=require('../src/locales/'+l+'.json');for(const row of Object.values(r.names))assert.equal(d[row.sourceEnglish],row[l]);}
});
test('Donation routing is Vietnamese bank only, PayPal for every other choice',()=>{
 const S=require('../src/pkmsvv-support-settings.js');assert.equal(S.PAYPAL,'https://www.paypal.com/paypalme/ronvotri');assert.equal(S.ACCOUNT.number,'0161000887445');for(const l of ['en',...langs]){assert.ok(S.INTERNATIONAL[l]);assert.ok(S.locale(l).open);}
 const desktop=read('desktop/lan-main.cjs');assert.ok(desktop.includes("url==='https://www.paypal.com/paypalme/ronvotri'"));assert.ok(desktop.includes("return {action:'deny'}"));
});
test('Inline display transformation preserves data and is idempotent',()=>{
 const {localizeDisplayCode}=require('../scripts/localize-display-code.cjs');const s="const title=G.I18n.lang==='en'?'Settings':'Cài đặt';const id=G.I18n.lang==='en'?'move_en':'move_vi';const qty=G.I18n.lang==='en'?2:3;";const r=localizeDisplayCode(s);assert.equal(r.count,1);assert.equal(localizeDisplayCode(r.source).source,r.source);
 for(const l of ['vi','en','fr']){const G={I18n:{lang:l},PKMSVVLocale:{text:(vi,en)=>l==='vi'?vi:l==='en'?en:'Paramètres'}};const value=vm.runInNewContext(r.source+'[title,id,qty]',{G});assert.deepEqual(Array.from(value),[l==='vi'?'Cài đặt':l==='en'?'Settings':'Paramètres',l==='en'?'move_en':'move_vi',l==='en'?2:3]);}
});

test('Offline CJK subsets match committed packs, glyph proof and licensed font bytes',()=>{
 const meta=require('../assets/fonts/pkmsvv-cjk-provenance.json');assert.equal(meta.fonts.length,2);for(const f of meta.fonts){const lang=f.lang==='sc'?'zh-Hans':'zh-Hant';assert.equal(f.projectPackSha256,manifest.languages[lang].sha256);assert.deepEqual(f.missingCJK,[]);const bytes=fs.readFileSync(path.join(root,'assets/fonts',f.subsetFile));assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),f.subsetSha256);assert.equal(bytes.length,f.subsetBytes);assert.ok(f.family.startsWith('PKMSVV CJK'));}assert.match(read('assets/fonts/NOTO-CJK-OFL.txt'),/SIL OPEN FONT LICENSE/);
});

test('Menu Normal/Shiny reuses native click semantics and restores display language',()=>{
 const menu=read('src/pkmsvv-pc-menu-clean-qa.js'),patch=read('scripts/patch-v14-title-readability.cjs'),css=read('src/pkmsvv-retro-theme.css');assert.ok(menu.includes("event.target?.closest?.('#menu-shiny button')"));assert.ok(menu.includes('syncHome();'));assert.ok(patch.includes('const nName=L(NATURE_VI[n.id]||n.n[1],n.n[1]);'));assert.ok(patch.includes("details.setAttribute('translate','no')"));assert.match(css,/pkmsvv-panel-enter/);assert.match(css,/\.scr\.dim\{animation:none/);
});

test('New collection and fossil QoL labels are present in every offline language pack',()=>{
 const keys=["Recently acquired","Favorites first","Fossil region","All regions","Show","Materials ready","Missing materials","Owned / restored","Fossil collection progress","Can restore: ","Showing: ","No matching fossils.","Break rocks in {name} (Solo Explore)."];
 for(const lang of langs){const dict=require('../src/locales/'+lang+'.json');for(const key of keys){assert.ok(dict[key],lang+' missing '+key);}}
});
