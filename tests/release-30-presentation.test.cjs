'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),lock=require('../config/release-30-frozen.json'),pin=require('../config/android-signing-identity.json'),sign=require('../scripts/verify-android-signing.cjs');
function news(file){const G={};vm.runInNewContext(read(file),{G});return JSON.parse(JSON.stringify(G.CHANGELOG));}
test('4.2.4 candidate version and immutable signing identity; previous QA lock is not release authority',()=>{
 const pkg=require('../package.json');
 assert.equal(pkg.version,'4.2.4');assert.equal(sign.versionCode(pkg.version),4002004);
 assert.ok(sign.versionCode(pkg.version)>lock.android.qaVersionCode);
 assert.equal(pin.applicationId,lock.android.appId);assert.equal(pin.certificateSha256,lock.android.certificateSha256);assert.equal(pin.keyAlias,'pkmsvv');
 assert.equal(lock.qaOnly,true);assert.equal(lock.approvedForDistribution,false);
 assert.equal(require('../lan-win.json').appId,'com.votrivalley.pkmsvv.lan');
 assert.match(read('scripts/patch-v15-menu-qa.cjs'),/const VERSION = '4\.2';/);
 assert.doesNotMatch(read('scripts/patch-v15-menu-qa.cjs'),/const VERSION = '1\.5\.93/);
});
test('bilingual 3.0 baseline remains intact alongside newer version history',()=>{
 const items=news('src/pkmsvv-changelog-history.js');assert.equal(items.length,7);
 assert.deepEqual(items.map(e=>e.title[0]),['💎 Pokémon Chuyển Sinh 4.2.4 — Mega vào trận','📱 Pokémon Chuyển Sinh 4.2 — Chơi dọc, xoay ngang','🌈 Pokémon Chuyển Sinh 4.1 — Thức Tỉnh Sức Mạnh','Pokémon Chuyển Sinh 4.0 · Tiếng chuông thứ tư','Update 3.2','Update 3.1','Pokémon Chuyển Sinh']);
 const n=items.at(-1),vi=[...n.new,...n.chg,...n.fix].map(p=>p[0]).join('\n'),en=[...n.new,...n.chg,...n.fix].map(p=>p[1]).join('\n');
 for(const v of ['59 Pokémon','57 hình thái','73 kỹ năng','176','Pikachu','Pippi','10 chương','1.025','PokéBox','Dynamax','Gigantamax','Terastal','Z-Move','Mewtwo','Rayquaza','19 Pokémon Baby','3 ô ấp','Khám phá Solo','Node Raid Host','Tinh thông','hóa thạch','Jirachi','Save Guardian'])assert.ok(vi.includes(v),v);
 for(const v of ['59 additional Pokémon','57 regional forms','73 moves','176','Pikachu','Pippi','ten-chapter','1,025','Dynamax','Gigantamax','Terastal','Z-Moves','19 Baby Pokémon','Solo Explore','do not provide a Node Raid Host','Jirachi','Save Guardian'])assert.ok(en.includes(v),v);
 for(const key of ['new','chg','fix'])for(const pair of n[key]){assert.equal(pair.length,2);assert.ok(pair.every(x=>typeof x==='string'&&x.trim()));assert.doesNotMatch(pair[1],/[ăâđêôơưĂÂĐÊÔƠƯ]/u);}
 assert.ok(n.credit.every(x=>x.includes('JPTER78')&&x.includes('Votri Valley')));
 assert.doesNotMatch(vi+'\n'+en,/Ủng hộ|creator support|donation|paypal/i);
 assert.doesNotMatch(vi+'\n'+en,/giáng sinh|noel|mùa đông|christmas|winter|abomasnow|pokémon costumes/i);
 for(const item of items)for(const key of ['new','chg','fix'])for(const pair of item[key])assert.ok(pair.every(s=>s.length<=155),'keep release bullets concise');
 const v31=JSON.stringify(items.at(-2));assert.match(v31,/GIACMONGSHINY906125/);assert.match(v31,/281 Skill/);assert.match(v31,/9\.999 điểm Co-op/);assert.match(v31,/27 Raid Boss/);
 assert.match(JSON.stringify(items.at(-3)),/chỉ dùng kết nối Wi-Fi\/LAN trực tiếp/);
 assert.match(JSON.stringify(items.at(-3)),/Dynamax/);
});
test('compiled presentation uses the real generated content fingerprint, not the semantic release version', {skip:process.env.PKMSVV_TEST_PREPARED_30!=='1'},()=>{
 const base='vendor/pokesurvivor/';
 assert.deepEqual(news(base+'js/data/changelog.js'),news('src/pkmsvv-changelog-history.js'));
 assert.match(read(base+'js/ui/settings-ui.js'),/const VERSION = '4\.2';/);
 const site='dist/lan/game/',v=JSON.parse(read(site+'version.json'));
 assert.match(v.v,/^[a-f0-9]{10}$/);assert.notEqual(v.v,'4.2.4');
 const html=read(site+'index.html'),ai=read('dist/lan/ai/game/index.html');
 assert.ok(html.includes('app.min.js?v='+v.v));assert.ok(ai.includes('app.min.js?v='+v.v));
 // The prepared vendor build's content fingerprint includes its CSS.
 const expected=crypto.createHash('sha1').update(fs.readFileSync(path.join(root,base+'js/app.min.js'))).update(fs.readFileSync(path.join(root,base+'css/style.css'))).digest('hex').slice(0,10);
 assert.equal(JSON.parse(read(base+'version.json')).v,expected);
 assert.equal(v.v,expected);
});
