'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const getHistory=()=>{
 const G={};vm.runInNewContext(read('src/pkmsvv-changelog-history.js'),{G});return G.CHANGELOG;
};
const localized=(pair,lang)=>pair[lang==='en'?1:0];
const vietnamese=/[ăâđêôơưĂÂĐÊÔƠƯ]/u;
// Raw pinned upstream already has index.html. That is NOT proof of preparation.
const vendorDir=path.join(root,'vendor','pokesurvivor');
const preparedMode=process.env.PKMSVV_TEST_PREPARED_30;
const prepared=preparedMode==='1'||(preparedMode!=='0'&&fs.existsSync(path.join(vendorDir,'js/data/pkmsvv-ui-en-coverage.js')));
test('What’s New retains distinct bilingual version entries in newest-first order',()=>{
 const items=getHistory();
 assert.equal(items.length,7,'retain all version entries');
 assert.deepEqual(Array.from(items,e=>e.title[0]),['💎 Pokémon Chuyển Sinh 4.2.4 — Mega vào trận','📱 Pokémon Chuyển Sinh 4.2 — Chơi dọc, xoay ngang','🌈 Pokémon Chuyển Sinh 4.1 — Thức Tỉnh Sức Mạnh','Pokémon Chuyển Sinh 4.0 · Tiếng chuông thứ tư','Update 3.2','Update 3.1','Pokémon Chuyển Sinh']);
 const baseline=items.at(-1);
 assert.equal(baseline.title[0],'Pokémon Chuyển Sinh');
 assert.equal(baseline.title[1],'Pokémon Chuyển Sinh');
 assert.equal(baseline.subtitle[0],'Có gì mới — 3.0 so với 2.0');
 assert.equal(baseline.subtitle[1],'What’s New — 3.0 vs 2.0');
 assert.match(baseline.new[0][0],/59 Pokémon.*1\.025 loài/);
 assert.ok(baseline.chg.some(pair=>pair[0].includes('10 chương')));
 const allVi=JSON.stringify(items.map(v=>[v.new,v.chg,v.fix].flat().map(x=>x?.[0])));
 for(const name of ['Kecleon','Mega','Champion','Fusion','Berry','Tranh Trứng','Tinh thông','Hóa thạch'.toLowerCase(),'Legendary Raid','57 hình thái','Pippi','73 kỹ năng']){
  assert.ok(allVi.includes(name),name+' missing from 2.0-to-3.0 delta');
 }
 assert.doesNotMatch(JSON.stringify(items),/\bv1\.\d+(?:\.\d+)?\b/,'no per-patch version headings');
 assert.doesNotMatch(JSON.stringify(items),/giáng sinh|noel|mùa đông|christmas|winter|abomasnow/i,'seasonal content belongs only to the event dialog');
});

test('Every player-visible release note is a pair with correctly separated VI and English',()=>{
 const notes=getHistory();
 for(const entry of notes){
  for(const key of ['title','subtitle','credit']){
   if(!entry[key])continue;
   assert.equal(entry[key].length,2,key);
   assert.ok(entry[key].every(v=>typeof v==='string'&&v.trim()),key);
   assert.doesNotMatch(entry[key][1],vietnamese,'Vietnamese in English '+key);
  }
  for(const section of ['new','chg','fix']){
   for(const [i,pair] of (entry[section]||[]).entries()){
    assert.equal(pair.length,2,section+' '+i);
    assert.ok(pair.every(s=>typeof s==='string'&&s.trim()));
    assert.doesNotMatch(pair[1],vietnamese,'Vietnamese leaked to English '+section+' '+i);
   }
  }
 }
 assert.equal(localized(notes.at(-1).subtitle,'vi').startsWith('Có gì mới'),true);
 assert.equal(localized(notes.at(-1).subtitle,'en').startsWith('What’s New'),true);
});
test('Extra translations register in English ONLY; never overwrite Vietnamese strings',()=>{
 const calls=[];
 vm.runInNewContext(read('src/pkmsvv-ui-en-coverage.js'),{
  G:{I18n:{lang:'en',add:(dict,lang)=>calls.push({dict,lang})}}
 });
 assert.equal(calls.length,1);
 assert.equal(calls[0].lang,'en');
 const viCalls=[];
 vm.runInNewContext(read('src/pkmsvv-ui-en-coverage.js'),{G:{I18n:{lang:'vi',add:(dict,lang)=>viCalls.push({dict,lang})}}});
 assert.deepEqual(viCalls,[],'English fallback must never receive VI keys during Vietnamese boot');
 const d=calls[0].dict;
 assert.ok(Object.keys(d).length>=135);
 assert.equal(d['Giải Cứu Berry'],'Berry Rescue');
 assert.equal(d['Chọn chế độ'],'Choose mode');
 assert.equal(d['Nhẹ Nhàng'],'Gentle');
 assert.equal(d['Hành Trình Vương Miện'],'Crown Journey');
 assert.equal(d['💻 PC · POKÉMON CHUYỂN SINH'],'💻 PC · POKÉMON CHUYỂN SINH');
 const render=(key,lang)=>lang==='en'?(d[key]||key):key;
 for(const k of ['Giải Cứu Berry','Sống Sót','Đang tải trò chơi…','Nhẹ Nhàng']){
  assert.equal(render(k,'vi'),k,'VI accent or copy changed: '+k);
  assert.notEqual(render(k,'en'),k,'missing English key '+k);
 }
 assert.equal(render('Pokémon Chuyển Sinh','en'),'Pokémon Chuyển Sinh','English keeps original title');
});
test('Co-op, Arena and menu choose paired text at render time; no forced Vietnamese rewrite',()=>{
 const coop=read('src/shared/coop-unified.js'),
  champion=read('src/pkmsvv-champion-arena.js'),menu=read('scripts/patch-v15-menu-qa.cjs');
 assert.match(coop,/PKMSVVLocale\?\.text\?\.\(vi,en\)/);
 assert.match(coop,/englishModes/);
 assert.match(coop,/L\(title,englishModes\[id\]/);
 assert.match(coop,/L\(description,englishModes\[id\]/);
 assert.match(champion,/tr\('Chọn Solo hoặc Champion','Choose Solo or Champion'\)/);
 assert.match(menu,/title\.textContent='Pokémon Chuyển Sinh'/);
 assert.match(menu,/english\?'I woke up as a Pokémon':'Tỉnh giấc tôi thấy mình hóa Pokémon'/);
 assert.match(menu,/newsJs\.replaceAll\('Có gì mới: 1\.4','Có gì mới'\)/);
});
test('English-specific dictionary and consolidated changelog reach all three build paths',()=>{
 const prepare=read('scripts/prepare-game.cjs'),web=read('scripts/prepare-web.cjs');
 for(const filename of ['pkmsvv-ui-en-coverage.js','pkmsvv-changelog-history.js']){
  assert.ok(prepare.includes(filename),'missing shared asset '+filename);
 }
 assert.ok(web.includes('pkmsvv-changelog-history.js'),'Web needs the same public history');
 assert.match(prepare,/lang-vi\.js/);
 assert.match(prepare,/G\.I18n\.lang === 'vi' \? pair\[0\] : pair\[1\]/);
});
test('Prepared source actually contains the shared dictionary and consolidated changelog',{skip:!prepared},()=>{
 assert.ok(fs.existsSync(path.join(vendorDir,'index.html')),'Prepared index missing');
 const html=read('vendor/pokesurvivor/dev.html'),
       news=read('vendor/pokesurvivor/js/data/changelog.js');
 assert.match(html,/js\/data\/pkmsvv-ui-en-coverage\.js/);
 assert.ok(news.includes("bilingual What's New history, newest first"));
 let G={};
 vm.runInNewContext(news,{G});
 assert.equal(G.CHANGELOG.at(-1).title[0],'Pokémon Chuyển Sinh');
 assert.equal(G.CHANGELOG.length,7);
});
test('The rendered What’s New dialog never translates an English entry through Vietnamese or vice versa',{skip:!prepared},()=>{
 const vendor=path.join(root,'vendor','pokesurvivor/js/ui/news-ui.js');
 const newsJs=fs.readFileSync(vendor,'utf8');
 assert.match(newsJs,/G\.I18n\.lang === 'vi' \? pair\[0\] : pair\[1\]/);
 for(const lang of ['vi','en']){
  const controls={};
  const element=id=>controls[id] ||= {id,innerHTML:'',scrollTop:0,classList:{toggle(){},add(){},remove(){}},onclick:null};
  const G={CHANGELOG:getHistory(),I18n:{lang,locale:lang==='vi'?'vi-VN':'en-GB'},
   UI:{$:element},Icons:{html:()=>''},T:()=>{throw Error('Bilingual release text must not be translated again');}};
  vm.runInNewContext(newsJs,{G,Date,localStorage:{getItem(){return null},setItem(){}}});
  G.NewsUI.init();G.NewsUI.open();
  const html=controls['news-body'].innerHTML;
  assert.equal((html.match(/class="news-day"/g)||[]).length,7);
  assert.match(html,/Pokémon Chuyển Sinh 4\.0/);
  assert.ok(html.includes(lang==='vi'?'1. Bạn đồng hành mới':'1. New companion'));
  assert.match(html,/Update 3\.1/);
  assert.match(html,/GIACMONGSHINY906125/);
  assert.ok(html.indexOf('Update 3.2')<html.indexOf('Update 3.1'));
  if(lang==='vi'){
   assert.match(html,/59 Pokémon.*1\.025 loài/);
   assert.match(html,/Cửa hàng Kecleon/);
   assert.doesNotMatch(html,/Giáng sinh|Noel|mùa đông|Christmas|Winter|Abomasnow|3\.0 vs 2\.0/i);
  }else{
   assert.match(html,/59 additional Pokémon.*1,025 species/);
   assert.match(html,/Kecleon Shop/);
   assert.doesNotMatch(html,/Giáng sinh|Noel|mùa đông|Christmas|Winter|Abomasnow/i);
   assert.doesNotMatch(html,vietnamese);
  }
 }
});

test('Wi-Fi invitation, QR pairing and close buttons are fully bilingual without touching VI',()=>{
 const source=read('src/lan/wifi-ui.js');
 assert.match(source,/PKMSVVLocale\?\.text\?\.\(vi,en\)/);
 for(const [vi,en] of [
  ['Đóng','Close'],
  ['1. Tạo lời mời cho một bạn','1. Create an invitation for one friend'],
  ['2. Tạo phản hồi gửi lại Host','2. Create reply for Host'],
  ['3. Vào phòng','3. Join Room'],
  ['Không ghép nối được','Pairing failed'],
  ['Đang ghép nối với Host…','Pairing with Host…']
 ]){
  assert.ok(source.includes("L('"+vi+"','"+en+"')"),
   'Missing explicitly localized Wi-Fi action '+vi);
 }
 const qa=read('tests/coop-platform-browser.cjs');
 assert.match(qa,/\.pkmsvv-wifi-panel > button/);
 assert.doesNotMatch(qa,/filter\(\{hasText:'Đóng'\}\)/);
});

test('LAN PC guide and Web Preview/backup retain original Vietnamese while supplying English',()=>{
 const lan=read('src/lan/lan-compact-ui.js'),web=read('src/shared/local-shell.js');
 for(const source of [lan,web])assert.match(source,/PKMSVVLocale\?\.text\?\.\(vi,en\)/);
 assert.match(lan,/L\('ⓘ Hướng dẫn kết nối Co-op LAN','ⓘ Co-op LAN connection guide'\)/);
 assert.match(lan,/LAN không cần Google\/Firebase/);
 assert.match(lan,/LAN does not require Google or Firebase/);
 assert.match(web,/Preview website has a DIFFERENT save/);
 assert.match(web,/save của nó KHÔNG chung/);
 assert.match(web,/L\('Đóng','Close'\)/);
});
