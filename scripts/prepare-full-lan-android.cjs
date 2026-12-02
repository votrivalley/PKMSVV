'use strict';
/* Package a full game + LAN launcher without modifying game saves or keys. */
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),web=path.join(root,'mobile','www');
const idx=path.join(web,'index.html'),configFile=path.join(root,'capacitor.config.json');
for(const p of ['assets','css','js','manifest.webmanifest','LICENSE-NONCOMMERCIAL.md','NOTICE-PKMSVV.txt'])
 if(!fs.existsSync(path.join(web,p)))throw Error('Missing FULL game: '+p+' — run prepare:game then prepare:android');
let html=fs.readFileSync(idx,'utf8');
if(!html.includes('app.min.js')||!html.includes('</body>'))throw Error('Missing compiled full game HTML');
function bytes(dir){let n=0;for(const item of fs.readdirSync(dir,{withFileTypes:true})){
 const p=path.join(dir,item.name);if(item.isDirectory())n+=bytes(p);else if(item.isFile())n+=fs.statSync(p).size;
}return n;}
const size=bytes(path.join(web,'assets'));
if(size<15*1024*1024)throw Error('Incomplete FULL game assets: '+size);
const cfg=JSON.parse(fs.readFileSync(configFile,'utf8'));
if(cfg.appId!=='com.ronvotri.pkmsvv')throw Error('Unexpected original Android identity: '+cfg.appId);
cfg.appId='com.votrivalley.pkmsvv.fulllan';
cfg.appName='Pokemon Chuyen Sinh Full LAN';
// Persist the unchanged FULL LAN identity only after successful packaging.
// Android boots exactly the PC standalone LAN+AI engine at /index.html.
// This eliminates the second /ai/game/ document (source of frozen screens).
const game=path.join(root,'dist','lan','game');
const reuse=process.env.PKMSVV_ANDROID_REUSE_QA_SHA256;
if(reuse!==undefined){
 // Explicit report-only packaging path: never silently rebuild a different
 // engine after the combined QA compile. Fail closed on stale input.
 const actual=require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(game,'js/app.min.js'))).digest('hex');
 if(!/^[a-f0-9]{64}$/.test(reuse)||actual!==reuse||process.env.PKMSVV_RAID_LAN_QA!=='1'||
    process.env.PKMSVV_BIG_UPDATE_QA!=='1'||process.env.PKMSVV_STANDALONE_AI!=='1')
  throw Error('Android QA requires the exact complete prebuilt LAN engine');
 console.log('Android reuses exact integrated app SHA256: '+actual);
}else require('./compile-standalone-ai.cjs')();
for(const name of ['index.html','js/app.min.js','css/style.css'])
 if(!fs.statSync(path.join(game,name)).isFile())throw Error('Missing compiled LAN game '+name);
// The LAN compilation adds scene assets AFTER prepare:android has copied
// upstream assets. Re-sync the complete compiled asset set, not only JS/CSS:
// otherwise Android silently drops the 3-tree Berry WebP atlas.
// LAN also generates a separate images/ tree (Pippi portraits, research lab,
// station skins, menu icons). Copy from the exact final compiled game, not
// from the earlier upstream-only Android staging directory.
for(const dir of ['js','css','assets','images']){
 const source=path.join(game,dir),target=path.join(web,dir);
 if(!fs.existsSync(source))throw Error('Compiled LAN game missing '+dir);
 fs.rmSync(target,{force:true,recursive:true});
 fs.cpSync(source,target,{recursive:true});
}
for(const rel of ['images/pkmsvv-menu-icons.webp','images/pippi/Walk-Anim.png','images/pippi/portrait/Happy.png','images/coop-lab/room_base.png']){
 const asset=path.join(web,rel);
 if(!fs.existsSync(asset)||!fs.statSync(asset).isFile()||fs.statSync(asset).size===0)throw Error('Android compiled LAN image missing: '+rel);
}
const berryAtlas='assets/berry-trees/berry_trees_3x6.webp';
const atlas=path.join(web,berryAtlas);
if(!fs.existsSync(atlas)||fs.statSync(atlas).size<15000)
 throw Error('Android Berry Rescue trees not packaged: '+berryAtlas);
for(const art of ['chapter10-darkening.webp','chapter10-shadow-sky.webp']){
 const target=path.join(web,'assets','story',art);
 if(!fs.existsSync(target)||fs.statSync(target).size<15000)
  throw Error('Android Chapter 10 art missing: '+art);
}
let main=fs.readFileSync(path.join(game,'index.html'),'utf8');
if(!main.includes('</head>')||!main.includes('js/app.min.js'))
 throw Error('Incomplete compiled LAN game HTML');
// Android runs at /index.html, not /game/. Retain the static disabled
// capability marker, but resolve its URL relative to the APK root.
if(main.includes('pkmsvv-raid-local-capability.js')){
 const absolute='src="/game/js/ui/pkmsvv-raid-local-capability.js';
 if(main.split(absolute).length!==2)throw Error('Unexpected Raid capability script path in compiled LAN game');
 if(fs.readFileSync(path.join(web,'js/ui/pkmsvv-raid-local-capability.js'),'utf8')!=='window.PKMSVVRaidHostCapability=null;\n')
  throw Error('Android standalone must not advertise a Node Raid Host');
 main=main.replace(absolute,'src="js/ui/pkmsvv-raid-local-capability.js');
}
const mobileCSS=fs.readFileSync(path.join(root,'src/android/compact-landscape.css'),'utf8');
// Upstream CSP script-src 'self' blocks inline scripts, including boot flags.
fs.writeFileSync(path.join(web,'js/ui/pkmsvv-android-root-config.js'),
 "window.PKMSVV_ANDROID_LOCAL_LAN=true;window.PKMSVV_STANDALONE_AI_AVAILABLE=true;\n");
main=main.replace('</head>',
 '<meta name="pkmsvv-platform" content="android-pc-lan-shared">'+
 '<script src="js/ui/pkmsvv-android-root-config.js"></script>'+
 '<style id="pkmsvv-android-compact-style">'+mobileCSS+'</style></head>');
fs.writeFileSync(idx,main);
fs.copyFileSync(path.join(root,'src/android/full-lan-ui.js'),
 path.join(web,'js/ui/pkmsvv-full-lan-ui.js')); // bundled, NOT executed
if(!fs.readFileSync(path.join(web,'js/app.min.js'),'utf8').includes('PKMSVV_STANDALONE_AI'))
 throw Error('Android root missing AI gameplay bundle');
fs.writeFileSync(configFile,JSON.stringify(cfg,null,2)+'\n');
console.log('Android SAME LAN/AI PC game engine, one root document, local save preserved; '+
 (size/1048576).toFixed(1)+' MiB sprites.');
