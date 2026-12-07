'use strict';
// Web edition only. Do not change the established Windows/Android/Switch build.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const game = path.join(root, 'vendor', 'pokesurvivor');
const dest = path.join(root, 'dist', 'web');
function replaceOnce(file, from, to) {
  let content = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  if (!content.includes(from) || content.split(from).length !== 2)
    throw new Error('Source anchor changed: ' + path.relative(root, file) + ': ' + from.slice(0, 65));
  fs.writeFileSync(file, content.replace(from, to), 'utf8');
}
function loadConfig() {
  // Explicit isolated Online Beta; never fall back to the legacy project.
  if (process.env.PKMSVV_ONLINE_BETA === '1') return require('./online-beta-config.cjs').validateOnlineBeta(process.env);
  const local = path.join(root, 'config', 'firebase.web.local.json');
  const raw = (process.env.PKMSVV_FIREBASE_CONFIG_JSON || '').trim() ||
    (fs.existsSync(local) ? fs.readFileSync(local, 'utf8') : '');
  if (!raw) {
    if (process.env.PKMSVV_WEB_PREVIEW === '1') return null;
    throw new Error('Missing own Firebase config. Set PKMSVV_FIREBASE_CONFIG_JSON or config/firebase.web.local.json; use PKMSVV_WEB_PREVIEW=1 for local-only preview.');
  }
  let parsed;
  try { parsed = JSON.parse(raw); } catch (e) { throw new Error('Firebase config must be valid JSON: ' + e.message); }
  // Reject placeholders and typos BEFORE packaging unusable online builds.
  // Never print actual apiKey in logs. Firebase Web API keys begin with AIza
  // followed by 35 base64url characters.
  if (!/^AIza[A-Za-z0-9_-]{35}$/.test(String(parsed.apiKey || ''))) {
    throw new Error('Sai Firebase apiKey: hãy copy đúng giá trị apiKey trong Firebase > Project settings > Your apps > Web app > Config. Không dùng chữ SAO_CHEP_TU_FIREBASE hoặc GIÁ_TRỊ_APIKEY_TRONG_FIREBASE.');
  }
  if (parsed.projectId !== 'pkmsvv-b84d2') {
    throw new Error('Sai Firebase projectId: chỉ sử dụng cấu hình Web App của dự án pkmsvv-b84d2.');
  }
  if (parsed.authDomain !== 'pkmsvv-b84d2.firebaseapp.com') {
    throw new Error('Sai authDomain: lấy lại toàn bộ Config từ Firebase Web App của pkmsvv-b84d2.');
  }
  if (!String(parsed.databaseURL || '').startsWith('https://pkmsvv-b84d2-default-rtdb.')) {
    throw new Error('Sai databaseURL: phải là Realtime Database của pkmsvv-b84d2.');
  }
  const allowed = ['apiKey', 'authDomain', 'projectId', 'appId', 'databaseURL', 'messagingSenderId', 'storageBucket'];
  for (const key of ['apiKey', 'authDomain', 'projectId', 'appId', 'databaseURL']) {
    if (typeof parsed[key] !== 'string' || !parsed[key].trim()) throw new Error('Firebase config missing ' + key);
  }
  if (!/^https:\/\/[a-z0-9.-]+\.firebasedatabase\.app\/?$/i.test(parsed.databaseURL) &&
      !/^https:\/\/[a-z0-9.-]+\.firebaseio\.com\/?$/i.test(parsed.databaseURL))
    throw new Error('databaseURL must be a Firebase Realtime Database HTTPS URL');
  if (/pokesurvivor-free|pokesurvivor-jpter/i.test(JSON.stringify(parsed)))
    throw new Error('Never connect Votri Valley to the original author Firebase project.');
  const allowedHosts = String(process.env.PKMSVV_ALLOWED_HOSTS || parsed.allowedHosts || '')
    .split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  for (const h of allowedHosts) if (!/^[a-z0-9.-]+$/.test(h) || h.startsWith('.') || h.endsWith('.'))
    throw new Error('Invalid allowed host: ' + h);
  const firebase = {};
  for (const key of allowed) if (typeof parsed[key] === 'string') firebase[key] = parsed[key];
  return { firebase, hosts: [...new Set(['localhost', '127.0.0.1', parsed.projectId.toLowerCase() + '.web.app', parsed.projectId.toLowerCase() + '.firebaseapp.com', ...allowedHosts])] };
}
// Hosted Web never receives the offline/native choice overlay.
process.env.PKMSVV_BUILD_TARGET='web';
const config = loadConfig();
if (!fs.existsSync(path.join(game, 'dev.html')))
  throw new Error('Fetch pinned JPTER78/pokesurvivor revision into vendor/pokesurvivor first.');
execFileSync(process.execPath, [path.join(root, 'scripts', 'prepare-game.cjs')], { cwd: root, stdio: 'inherit' });
// Generate the same Sống Sót icon assets as Windows and Android (including the web PWA).
execFileSync(process.execPath, [path.join(root, 'scripts', 'generate-icons.cjs')], { cwd: root, stdio: 'inherit' });
execFileSync(process.execPath, [path.join(root, 'scripts', 'patch-web-multiplayer.cjs')], { cwd: root, stdio: 'inherit' });
execFileSync(process.execPath, [path.join(root, 'scripts', 'patch-web-rtc-stability.cjs')], { cwd: root, stdio: 'inherit' });
execFileSync(process.execPath, [path.join(root, 'scripts', 'patch-web-coop-reconnect.cjs')], { cwd: root, stdio: 'inherit' });
execFileSync(process.execPath, [path.join(root, 'scripts', 'patch-multiplayer-hub.cjs')], { cwd: root, stdio: 'inherit' });
execFileSync(process.execPath, [path.join(root, 'scripts', 'patch-retro-web.cjs')], { cwd: root, stdio: 'inherit' });
execFileSync(process.execPath, [path.join(root, 'scripts', 'patch-v15-egg-rush-web.cjs')], { cwd: root, stdio: 'inherit' });
execFileSync(process.execPath, [path.join(root, 'scripts', 'patch-arena-v1529.cjs')], { cwd: root, stdio: 'inherit' });
execFileSync(process.execPath, [path.join(root, 'scripts', 'patch-berry-coop.cjs')], { cwd: root, stdio: 'inherit' });
// Experimental native Fossil Expedition stays out of all normal production builds.
if(process.env.PKMSVV_FOSSIL_NATIVE_QA==='1')
 execFileSync(process.execPath,[path.join(root,'scripts','patch-fossil-expedition-native.cjs')],{cwd:root,stdio:'inherit'});
execFileSync(process.execPath, [path.join(root, 'scripts', 'patch-web-entry-ui.cjs')], { cwd: root, stdio: 'inherit' });
// Do not register missing /game/sw.js: both routes share /sw.js.
replaceOnce(path.join(game,'js','main.js'),"navigator.serviceWorker.register('sw.js')","navigator.serviceWorker.register('/sw.js',{scope:'/'})");
const notesFile=path.join(game,'js','data','changelog.js');
fs.appendFileSync(notesFile,'\n'+fs.readFileSync(path.join(root,'src','pkmsvv-changelog-v13-web.js'),'utf8'),'utf8');
// v1.5 stays first even after the Web-only history entries are added.
fs.appendFileSync(notesFile,"\nconst i15=G.CHANGELOG.findIndex(x=>(x.title||[])[0]?.includes('v1.5'));if(i15>0)G.CHANGELOG.unshift(G.CHANGELOG.splice(i15,1)[0]);\n",'utf8');
fs.appendFileSync(notesFile,'\n'+fs.readFileSync(path.join(root,'src','web','pkmsvv-voice-changelog.js'),'utf8'),'utf8');
// Web must show the same single bilingual What's New entry as Android and PC.
fs.appendFileSync(notesFile,'\n'+fs.readFileSync(path.join(root,'src','pkmsvv-changelog-history.js'),'utf8'),'utf8');
const uiNewsPath=path.join(game,'js','ui','news-ui.js');
let uiNews=fs.readFileSync(uiNewsPath,'utf8');
if(!uiNews.includes('Có gì mới')||!uiNews.includes("What's New"))throw Error('Web localized news label missing');
fs.writeFileSync(uiNewsPath,uiNews,'utf8');


const loginPath=path.join(game,'js','ui','login.js');
let login=fs.readFileSync(loginPath,'utf8').replace(/\r\n/g,'\n');
const noteStart=login.indexOf('  const NOTES = [');
const noteEnd=login.indexOf('  /** → true si se ha enseñado alguno. */',noteStart);
if(noteStart<0||noteEnd<0)throw Error('Notice localization source changed');
login=login.slice(0,noteStart)+String.raw`
  const NOTES = [
    { key: 'pkmsvv.web.cloud-save.vi.v2', when: cloud,
      title: ['Quan trọng: Hãy lưu tiến trình', 'Important: Save Your Progress'],
      body: ['<p>Tiến trình của bạn được giữ trên thiết bị ngay khi chơi. Để đồng bộ lên Google Cloud, hãy nhấn nút <b>Lưu</b> ở góc trên bên phải.</p><p>Hãy kiểm tra trạng thái <b>Đã lưu trên đám mây</b> trước khi đóng game hoặc chuyển sang máy khác. Nếu mất mạng, dữ liệu chưa đồng bộ sẽ chỉ nằm trên thiết bị hiện tại.</p>',
             '<p>Your progress is kept on this device as you play. Use the <b>Save</b> button at the top right to sync to Google Cloud.</p><p>Check that the game says <b>Saved to cloud</b> before closing it or switching devices. Unsynced changes remain on this device if the connection drops.</p>'] }
  ];
`+login.slice(noteEnd);
const noticeBlock="      // Otros idiomas: el aviso entero va traducido en su diccionario (por trozos sale raro); si falta, en inglés.\n      const other = G.I18n.lang !== 'es' && !en, body = $('savenote-body');\n      if (other) body.setAttribute('translate', 'no');\n      body.innerHTML = !other ? n.body[en] : G.I18n.has(n.body[0]) ? G.T(n.body[0]) : n.body[1];\n      $('savenote-ok').textContent = en ? 'Got it' : 'Entendido';";
if(!login.includes(noticeBlock))throw Error('notice body anchor');
login=login.replace(noticeBlock,
 "      const body = $('savenote-body');\n      body.setAttribute('translate','no');\n      body.innerHTML = n.body[en];\n      $('savenote-ok').textContent = en ? 'Understood' : 'Đã hiểu';");
fs.writeFileSync(loginPath,login,'utf8');

const oldHtml = fs.readFileSync(path.join(game, 'index.html'), 'utf8');
const customStyle = oldHtml.match(/<style>\s*body,button,input,select\{font-family:[\s\S]*?<\/style>/);
if (!customStyle) throw new Error('Unable to retain PKMSVV branding from offline build');
let css = customStyle[0].replace(
  /#scr-menu \[data-go="friends"\], #scr-menu \[data-go="rank"\], #btn-google, #btn-logout, #set-tabs \[data-t="acc"\], #btn-support \{ display: none !important; \}\s*/, '');
css = css.replace('</style>', '#btn-support{display:none!important}\n</style>');
const dbFile = path.join(game, 'js', 'core', 'db.js');
let db = fs.readFileSync(dbFile, 'utf8').replace(/\r\n/g, '\n');
const hostMarker = "const HOSTS = ['pokesurvivor.com', 'www.pokesurvivor.com', 'jpter78.github.io', 'localhost', '127.0.0.1'];";
if (!db.includes(hostMarker)) throw new Error('Firebase host allowlist anchor changed');
db = db.replace(hostMarker, 'const HOSTS = ' + JSON.stringify(config ? config.hosts : ['localhost', '127.0.0.1']) + ';');
// Show a useful error instead of the raw Firebase code when Google login fails.
const loginErrors = "      'auth/email-already-in-use':";
if (!db.includes(loginErrors)) throw new Error('authError mapping changed upstream');
db = db.replace(loginErrors,
  "      'auth/api-key-not-valid': 'Lỗi khóa Firebase của trang web. Quản trị viên cần sửa apiKey trong GitHub Actions Secret rồi build/triển khai lại.',\n" +
  "      'auth/invalid-api-key': 'Khóa Firebase không hợp lệ. Hãy kiểm tra cấu hình Web App.',\n" +
  "      'auth/email-already-in-use':".replaceAll('\n', '\n'));
const cloudMarker = '  async function initCloud() {\n    const cfg = G.FIREBASE_CONFIG;';
if (!db.includes(cloudMarker)) throw new Error('initCloud anchor changed');
db = db.replace(cloudMarker,
  "  async function initCloud() {\n" +
  "    try { if (localStorage.getItem('pkmsvv.web.saveMode') === 'local') { localReason = 'user'; return false; } } catch (e) { /* private storage */ }\n" +
  '    const cfg = G.FIREBASE_CONFIG;');
fs.writeFileSync(dbFile, db);
execFileSync(process.execPath, [path.join(root, 'scripts', 'patch-web-cloud-safe.cjs')], { cwd: root, stdio: 'inherit' });
execFileSync(process.execPath, [path.join(root, 'scripts', 'patch-web-cloud-multidevice.cjs')], { cwd: root, stdio: 'inherit' });
execFileSync(process.execPath, [path.join(root, 'scripts', 'patch-web-exclusive-session.cjs')], { cwd: root, stdio: 'inherit' });
execFileSync(process.execPath, [path.join(root, 'scripts', 'patch-web-online-counter.cjs')], { cwd: root, stdio: 'inherit' });
execFileSync(process.execPath, [path.join(root, 'scripts', 'patch-web-coop-repair.cjs')], { cwd: root, stdio: 'inherit' });
// The PWA is static hosting, NOT the removed Firebase online client.
// Rewrite the actual multiplayer entrypoint BEFORE minifying app.min.js.
// This is essential: stopping click events alone misses gamepad/menu dispatch.
if(process.env.PKMSVV_LOCAL_PWA==='1'){
 const mpFile=path.join(game,'js/ui/pkmsvv-multiplayer-ui.js');
 let mp=fs.readFileSync(mpFile,'utf8').replace(/\r\n/g,'\n');
 const start=mp.indexOf(' function open(){');
 const end=mp.indexOf(' return {init,open,rooms,quick,join,create};',start);
 if(start<0||end<0||!mp.slice(start,end).includes('G.SocialUI.withNick('))
  throw Error('PWA Co-op source-level Online guard anchor drift');
 mp=mp.slice(0,start)+[
  ' function open(){',
  "  if(typeof window.PKMSVVOpenLanDialog==='function')return window.PKMSVVOpenLanDialog();",
  "  window.dispatchEvent(new Event('pkmsvv-open-lan'));",
  ' }',
  ''
 ].join('\n')+mp.slice(end);
 fs.writeFileSync(mpFile,mp,'utf8');
}
 if(process.env.PKMSVV_LOCAL_PWA==='1'){
  // Actual HTML navigation: no data-go means MenuUI.init cannot bind the
  // retired Online/Firebase callback. Works even when JS crashes or is cached.
  const dev=path.join(game,'dev.html');
  let page=fs.readFileSync(dev,'utf8');
  const button=/<button class="menu-item" data-go="multiplayer">[\s\S]*?<\/button>/g;
  const found=page.match(button)||[];
  if(found.length!==1)throw Error('Expected exactly one Online Co-op menu entry: '+found.length);
  page=page.replace(button,
   '<a class="menu-item pkmsvv-coop-lan-link" id="pkmsvv-coop-lan-entry"'+
   ' href="/lan-connect.html"><span class="mi-ico" aria-hidden="true"></span>'+
   '<span class="pkmsvv-menu-copy"><span class="pkmsvv-menu-label">Co-op</span><small>Chơi cùng Wi-Fi / LAN</small></span></a>');
  fs.writeFileSync(dev,page,'utf8');
 }
// Voice is Web-only and strictly limited to cooperative rooms (2–4 players).

// Offline PWA and LAN/standalone-AI use the same no-reload update policy.
// The upstream updater compares version.json with app.min.js and can repeatedly
// reload the /ai/game/ build because its <base href="/game/"> points at the
// different /game/version.json. LAN/AI also must never interrupt a room or run.
// Only use newly deployed assets on the next normal launch; preserve local saves.
if(process.env.PKMSVV_LOCAL_PWA==='1'||process.env.PKMSVV_LAN_BUILD==='1'){
 const updaterFile=path.join(game,'js','core','updater.js');
 const upstream=fs.readFileSync(updaterFile,'utf8');
 if(!upstream.includes('G.Updater = (() => {')||
    !upstream.includes("fetch('version.json?t='")||
    !upstream.includes('function countdown()'))
  throw Error('Upstream update module changed: review safe offline update policy');
 fs.writeFileSync(updaterFile,[
  '/* PKMSVV offline PWA: no automatic reloads, preserve local save. */',
  'G.Updater=(()=>{',
  ' const tag=document.querySelector(\'script[src*="app.min.js?v="]\');',
  ' const version=tag?(tag.getAttribute("src").match(/v=([0-9a-f]+)/)||[])[1]:null;',
  ' return {policy:"manual-on-next-open", init(){}, async check(){return false;},',
  '  get pending(){return false;},get version(){return version;}};',
  '})();',''
 ].join('\n'),'utf8');
}
execFileSync(process.execPath, [path.join(root, 'scripts', 'patch-web-voice.cjs')], { cwd: root, stdio: 'inherit' });
const flow = path.join(game, 'js', 'game.js');
replaceOnce(flow, 'setTimeout(() => this.afterLogin(), 0);',
  "setTimeout(() => { " +
  "  let wantsCloud = false; " +
  "  try { wantsCloud = localStorage.getItem('pkmsvv.web.saveMode') === 'cloud'; } catch (e) {} " +
  "  if (wantsCloud && G.DB.mode !== 'cloud') { " +
  "    alert('Không thể kết nối Firebase Online. Game chưa lưu lên đám mây; hãy quay về màn hình chọn chế độ hoặc báo lỗi cho quản trị viên.'); " +
  "    window.location.replace('../'); return; " +
  "  } " +
  "  if (restored || G.DB.mode === 'local') this.afterLogin(); else this.tapToStart(() => this.toLogin()); " +
  "}, 0);");
replaceOnce(flow, 'toLogin() { this.afterLogin(); },',
  "toLogin() { G.Audio.music('village'); G.LoginUI.open(); },");
fs.writeFileSync(path.join(game, 'js', 'core', 'firebase-config.js'),
  '/* Own Firebase project only; never upstream credentials. */\nG.FIREBASE_CONFIG = ' +
  JSON.stringify(config ? config.firebase : null) + ';\n');
// Standalone LAN target replaces Firebase room signalling with a same-Wi-Fi hub.
if(process.env.PKMSVV_LAN_BUILD==='1')execFileSync(process.execPath,[path.join(root,'scripts','patch-lan.cjs')],{cwd:root,stdio:'inherit'});
require('./install-project-locales.cjs').install(game);
execFileSync(process.execPath, [path.join(game, 'tools', 'build.js'), '--sin-seo', '--expose'], { cwd: game, stdio: 'inherit' });
let html = fs.readFileSync(path.join(game, 'index.html'), 'utf8');
if (!html.includes('</head>')) throw new Error('Missing HTML head in web build');
html = html.replace(/<title>[^<]*<\/title>/, '<title>Pokemon Chuyển sinh — Votri Valley Web</title>');
html = html.replace('</head>', '<meta name="robots" content="noindex,nofollow">\n' + css + '\n</head>');
// An installed Web shortcut must always open the mode-selector landing page,
// even if installed while browsing the /game/ subfolder.
html = html.replace('href="manifest.webmanifest"','href="../manifest.webmanifest"');
html = html.replace('Web oficial: pokesurvivor.com · si alguien te pide pagar, no somos nosotros',
  'Bản web thử nghiệm Votri Valley · không chính thức · phi thương mại');
fs.writeFileSync(path.join(game, 'index.html'), html);
fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(path.join(dest, 'game'), { recursive: true });
for (const dir of ['assets', 'css', 'js'])
  fs.cpSync(path.join(game, dir), path.join(dest, 'game', dir), { recursive: true });
// The repaired atlas is generated by prepare-game under vendor/images,
// not under the three original directories copied above. Stage the exact
// repaired bytes explicitly so both standalone Web and LAN can reuse them.
const repairedPippiAtlas=path.join(game,'images','pippi','skill-icons.png');
const webPippiAtlas=path.join(dest,'game','images','pippi','skill-icons.png');
fs.mkdirSync(path.dirname(webPippiAtlas),{recursive:true});
fs.copyFileSync(repairedPippiAtlas,webPippiAtlas);
for (const file of ['index.html', 'favicon.ico', 'manifest.webmanifest', 'version.json',
                    'LICENSE', 'LICENSE-NONCOMMERCIAL.md', 'CREDITS.md', 'NOTICE-PKMSVV.txt']) {
  const source = path.join(game, file);
  if (fs.existsSync(source)) fs.copyFileSync(source, path.join(dest, 'game', file));
}
let landing = fs.readFileSync(path.join(root, 'src', 'web', 'index.html'), 'utf8');
landing = landing.replace('data-cloud-enabled="false"', 'data-cloud-enabled="' + (!!config) + '"');
fs.writeFileSync(path.join(dest, 'index.html'), landing, 'utf8');
fs.copyFileSync(path.join(root, 'src', 'web', 'entry.js'), path.join(dest, 'entry.js'));
const manifest=JSON.parse(fs.readFileSync(path.join(game,'manifest.webmanifest'),'utf8'));
manifest.id='/';
manifest.start_url='/?source=pwa';
manifest.scope='/';
manifest.display='standalone'; // Android home-screen launch; login remains optional.
manifest.orientation='any'; // Let the entry screen open in portrait too.
manifest.icons=(manifest.icons||[]).map(icon=>({...icon,src:'/game/'+icon.src.replace(/^\.?\//,'')}));
fs.writeFileSync(path.join(dest,'manifest.webmanifest'),JSON.stringify(manifest,null,2)+'\n');
// Previous installs from /game/ also get the fixed absolute launch URL.
fs.writeFileSync(path.join(dest,'game','manifest.webmanifest'),JSON.stringify(manifest,null,2)+'\n');
for(const icon of manifest.icons){
 if(!fs.existsSync(path.join(dest,icon.src.replace(/^\//,''))))throw Error('Missing install icon: '+icon.src);
}
fs.copyFileSync(path.join(root,'src','web','sw.js'),path.join(dest,'sw.js'));
console.log('PKMSVV WEB READY: dist/web (Google/co-op ' + (config ? 'configured' : 'DISABLED: preview') + ')');
