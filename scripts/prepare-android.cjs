'use strict';
// Bundle only the already-patched game into a local Capacitor WebView.
const fs=require('node:fs'),path=require('node:path');
const project=path.join(__dirname,'..');
const source=path.join(project,'vendor','pokesurvivor');
const dest=path.join(project,'mobile','www');
if(!fs.existsSync(path.join(source,'index.html')))throw Error('Please run npm run prepare:game first');
fs.rmSync(dest,{recursive:true,force:true});
fs.mkdirSync(dest,{recursive:true});
for(const dir of ['assets','css','js']){
 const orig=path.join(source,dir);
 if(!fs.existsSync(orig))throw Error('Missing required game directory: '+dir);
 fs.cpSync(orig,path.join(dest,dir),{recursive:true,force:true});
}
for(const file of ['index.html','favicon.ico','manifest.webmanifest','version.json','LICENSE','LICENSE-NONCOMMERCIAL.md','CREDITS.md','NOTICE-PKMSVV.txt']){
 const from=path.join(source,file);
 if(fs.existsSync(from))fs.copyFileSync(from,path.join(dest,file));
}
const idx=path.join(dest,'index.html');
let html=fs.readFileSync(idx,'utf8');
if(!/<\/head>/i.test(html))throw Error('Missing </head> in game');
const csp='<meta http-equiv="Content-Security-Policy" content="connect-src \'self\' https://pkmsvv-web.pages.dev; object-src \'none\'; base-uri \'self\'">\n';
const css='<style>html,body{overscroll-behavior:none;touch-action:manipulation}</style>\n';
html=html.replace(/<html lang="[^"]*">/,'<html lang="vi">');
fs.copyFileSync(path.join(project,'src','pkmsvv-bundle-staleness.js'),path.join(dest,'js','pkmsvv-bundle-staleness.js'));
html=html.replace(/<\/head>/i,csp+css+'</head>');
html=/<\/body>/i.test(html)?html.replace(/<\/body>/i,'<script src="js/pkmsvv-bundle-staleness.js"></script>\n</body>'):html+'\n<script src="js/pkmsvv-bundle-staleness.js"></script>\n';
fs.writeFileSync(idx,html,'utf8');
const manifest=path.join(dest,'manifest.webmanifest');
if(fs.existsSync(manifest)){
 const data=JSON.parse(fs.readFileSync(manifest,'utf8'));
 data.name='Pokemon Chuyển sinh — Votri Valley';
 data.short_name='Chuyển sinh';
 data.lang='vi';
 data.orientation='landscape';
 data.display='fullscreen';
 fs.writeFileSync(manifest,JSON.stringify(data,null,2)+'\n','utf8');
}
console.log('PKMSVV: Offline Android runtime ready in mobile/www');
