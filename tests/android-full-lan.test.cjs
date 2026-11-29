'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const web=path.join(root,'mobile','www');
test('FULL Android game included, rather than tiny LAN launcher',()=>{
 for(const p of ['index.html','assets','js','css','js/ui/pkmsvv-full-lan-ui.js','LICENSE-NONCOMMERCIAL.md'])
  assert.ok(fs.existsSync(path.join(web,p)),'Missing '+p);
 const html=fs.readFileSync(path.join(web,'index.html'),'utf8');
 assert.match(html,/app\.min\.js/);assert.match(html,/pkmsvv-android-root-config\.js/);
 assert.doesNotMatch(html,/Chơi LAN: nhập IP Host/);
});
test('New app installs alongside old APK; save stays out of bridge',()=>{
 const config=JSON.parse(read('capacitor.config.json'));
 assert.equal(config.appId,'com.votrivalley.pkmsvv.fulllan');
 assert.equal(config.server.androidScheme,'https');
 const src=read('src/android/full-lan-ui.js');
 assert.match(src,/PKMSVVLAN/);
 assert.doesNotMatch(src,/localStorage|indexedDB|PKMSVV_SAVE/);
});
test('native LAN plugin uses explicit private IPv4 and returnable Activity',()=>{
 const native=read('scripts/configure-android-full-lan.cjs');
 for(const token of ['validPrivateIP','usesCleartextTraffic','LANRoomActivity','BridgeActivity','shouldOverrideUrlLoading'])
  assert.ok(native.includes(token),'Expected '+token);
 assert.doesNotMatch(native,/Firebase|google-services/);
});
test('Android root is PC offline LAN/AI runtime; one live Co-op and menu',()=>{
 const html=fs.readFileSync(path.join(web,'index.html'),'utf8');
 const built=fs.readFileSync(path.join(web,'js/app.min.js'),'utf8');
 assert.match(html,/pkmsvv-android-root-config\.js/);
 assert.doesNotMatch(html,/<script>window\.PKMSVV_ANDROID_LOCAL_LAN/);
 const cfg=fs.readFileSync(path.join(web,'js/ui/pkmsvv-android-root-config.js'),'utf8');
 assert.match(cfg,/PKMSVV_ANDROID_LOCAL_LAN=true/);
 assert.match(html,/pkmsvv-android-compact-style/);
 assert.match(built,/PKMSVV_STANDALONE_AI/);
 assert.doesNotMatch(html,/<script[^>]+src="js\/ui\/pkmsvv-full-lan-ui\.js"/);
 assert.doesNotMatch(html,/<script[^>]+src="js\/ui\/pkmsvv-coop-unified\.js"/);
 assert.equal(fs.existsSync(path.join(web,'ai/game/index.html')),false);
 assert.match(read('src/shared/coop-unified.js'),/PKMSVV_ANDROID_LOCAL_LAN\?'\/index\.html'/);
 assert.match(read('src/android/compact-landscape.css'),/justify-content:flex-start!important/);
});
test('Legacy Android LAN adapter preserves the existing pixel icon and one Co-op row',()=>{
 const js=read('src/android/full-lan-ui.js');
 assert.match(js,/const existing=list\.querySelector\('\[data-go="multiplayer"\],\[data-go="online"\]'\)/);
 assert.match(js,/PKMSVVOpenAndroidLan=openNative/);
 assert.match(js,/duplicate\.remove\(\)/);
 // The old handshake emoji was intentionally replaced by the shared pixel
 // icon; do not demand that the obsolete visual is restored.
 assert.match(js,/window\.G\?\.Icons\?\.html\?\.\('online',28\)/);
 assert.match(js,/Retain the existing custom icon/);
 assert.doesNotMatch(js,/icon\.textContent\s*=\s*['"]🤝['"]/);
 assert.match(js,/window\.PKMSVVCoop\?\.open/);
 const built=fs.readFileSync(path.join(web,'js/ui/pkmsvv-full-lan-ui.js'),'utf8');
 assert.equal(built,js);
 const css=read('src/pkmsvv-pc-menu-clean-qa.css');
 assert.match(css,/pkmsvv-menu-icon-coop/);assert.match(css,/COOP_SINGLE_PIXEL_ICON_R3/);
 assert.ok(fs.existsSync(path.join(web,'images/pkmsvv-menu-icons.webp')));
});

test('Android landscape uses scoped compact mobile layout and native Wi-Fi discovery',()=>{
 const css=read('src/android/compact-landscape.css');
 assert.match(css,/max-height:700px/);
 assert.match(css,/overflow-y:auto!important/);
 assert.ok(css.replace(/\s+/g,'').includes('#scr-menu.pkmsvv-v15-menu.hidden{display:none!important;pointer-events:none!important}'),
  'Android hidden menu must not cover starter selection or consume taps');
 assert.match(read('scripts/prepare-full-lan-android.cjs'),/compact-landscape\.css/);
 const src=read('scripts/configure-android-full-lan.cjs');
 assert.match(src,/PKMSVV_DISCOVER_V1/);
 assert.match(src,/chooseNearby/);
 assert.match(src,/37820/);
 assert.match(src,/getString\(\\"role\\",\\"join\\"\)/);
 assert.match(src,/room_mode/);
 assert.match(src,/room_role/);
});


test('Android FULL LAN packs Berry three-tree atlas and two Chapter 10 illustrations from final engine',()=>{
 const assets=path.join(web,'assets');
 const atlas='berry-trees/berry_trees_3x6.webp';
 assert.ok(fs.existsSync(path.join(assets,atlas)),'Three Berry trees are missing from the APK web assets');
 assert.deepEqual(fs.readFileSync(path.join(assets,atlas)),
  fs.readFileSync(path.join(root,'src/berry-tree-assets',path.basename(atlas))),
  'APK Berry atlas must be the original approved sprite file');
 for(const name of ['chapter10-darkening.webp','chapter10-shadow-sky.webp']){
  const dest=path.join(assets,'story',name);
  assert.ok(fs.existsSync(dest),name+' missing in Android');
  assert.deepEqual(fs.readFileSync(dest),fs.readFileSync(path.join(root,'src/story-art',name)));
 }
 const build=read('scripts/prepare-full-lan-android.cjs');
 assert.match(build,/for\(const dir of \['js','css','assets','images'\]\)/);
});

test('Android FULL LAN preserves actual final research and Pippi image bytes',()=>{
 const game=path.join(root,'dist','lan','game');
 for(const rel of ['images/pkmsvv-menu-icons.webp','images/pippi/Walk-Anim.png','images/pippi/portrait/Happy.png','images/coop-lab/room_base.png','images/coop-lab/decor/research_terminal.png']){
  const source=path.join(game,rel),dest=path.join(web,rel);
  assert.ok(fs.existsSync(source)&&fs.existsSync(dest),'Missing final LAN/Android image '+rel);
  assert.deepEqual(fs.readFileSync(dest),fs.readFileSync(source),rel+' differs from final LAN game');
 }
});
