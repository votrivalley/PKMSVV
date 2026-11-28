'use strict';
// Fail closed on any missing/stale engine resource. No release, signing,
// upload or save modification: compare the final *built* LAN tree with
// Android's WebView payload. Windows LAN builder stages that same tree.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),lan=path.join(root,'dist/lan/game'),android=path.join(root,'mobile/www'),out=path.join(root,'dist/big-update-platform-qa');
fs.mkdirSync(out,{recursive:true});
const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const exceptions=new Set(['js/ui/pkmsvv-android-root-config.js','js/ui/pkmsvv-full-lan-ui.js']);
function inventory(base,dir){
 const found=new Map();
 function visit(sub){
  for(const e of fs.readdirSync(path.join(base,sub),{withFileTypes:true})){
   const rel=sub+'/'+e.name;
   if(e.isDirectory())visit(rel);
   else if(e.isFile()){const p=path.join(base,rel);found.set(rel,{size:fs.statSync(p).size,sha256:sha(p)});}
   else throw Error('Unexpected nonregular payload entry: '+rel);
  }
 }
 visit(dir);return found;
}
function refs(base){
 const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
 const list=[];
 for(const m of html.matchAll(/<(script|link)\b[^>]*\b(?:src|href)="([^"]+)"[^>]*>/gi)){
  const rel=m[2].split(/[?#]/)[0];
  if(!/^(js|css)\//.test(rel))continue;
  const p=path.join(base,rel);assert.ok(fs.existsSync(p)&&fs.statSync(p).isFile(),'Referenced resource missing: '+rel);
  list.push(rel);
 }
 return list.sort();
}
const report={revision:process.env.GITHUB_SHA||null,scope:'compiled LAN and Android WebView payload only; not an APK or Windows executable',trees:{},errors:[],required:[]};
for(const dir of ['js','css','assets','images']){
 const a=inventory(lan,dir),b=inventory(android,dir);
 assert.ok(a.size>0&&b.size>0,'Empty runtime directory '+dir);
 let matched=0,bytes=0;
 for(const [rel,data] of a){
  if(exceptions.has(rel))continue;
  const value=b.get(rel);
  if(!value||value.sha256!==data.sha256||value.size!==data.size)report.errors.push({rel,error:value?'bytes differ':'missing Android'});
  else{matched++;bytes+=data.size;}
 }
 for(const rel of b.keys())if(!a.has(rel)&&!exceptions.has(rel))report.errors.push({rel,error:'unexpected Android file'});
 report.trees[dir]={lanFiles:a.size,androidFiles:b.size,matched,matchedBytes:bytes};
}
const sharedRefs=refs(lan),androidRefs=refs(android).filter(rel=>!exceptions.has(rel));
if(JSON.stringify(sharedRefs)!==JSON.stringify(androidRefs))report.errors.push({error:'shared HTML script or stylesheet reference mismatch',sharedRefs,androidRefs});
const win=JSON.parse(fs.readFileSync(path.join(root,'lan-win.json'),'utf8'));
assert.ok(win.extraResources.some(e=>e.from==='dist/lan'&&e.to==='lan-site'&&e.filter.includes('**/*')),'Windows LAN package no longer stages whole game');
const config=JSON.parse(fs.readFileSync(path.join(root,'capacitor.config.json'),'utf8'));
assert.equal(config.appId,'com.votrivalley.pkmsvv.fulllan');assert.equal(config.server.androidScheme,'https');
const required=['js/app.min.js','js/ui/pkmsvv-big-update-qa.js','js/ui/pkmsvv-combat-balance-qa.js','js/ui/pkmsvv-combat-tactics-qa.js','js/ui/pkmsvv-eternamax-qa.js','js/ui/pkmsvv-special-power-qa.js','js/ui/pkmsvv-modal-navigation-qa.js','js/ui/pkmsvv-runtime-controls-qa.js','js/ui/pkmsvv-box-hub-ui.js','js/ui/pkmsvv-qa-runtime-config.js','images/pkmsvv-menu-icons.webp','images/pippi/Walk-Anim.png','images/pippi/portrait/Happy.png','images/coop-lab/room_base.png','images/coop-lab/decor/research_terminal.png','images/coop-lab/source-cutouts-qa/manifest.json','images/coop-lab/source-cutouts-qa/clean-backdrop.png'];
for(const rel of required){
 const a=path.join(lan,rel),b=path.join(android,rel);
 if(!fs.existsSync(a)||!fs.existsSync(b)){report.errors.push({rel,error:'required Big Update resource missing'});continue;}
 const hash=sha(a);if(hash!==sha(b)||!fs.statSync(a).size)report.errors.push({rel,error:'required resource mismatch'});
 report.required.push({rel,sha256:hash,bytes:fs.statSync(a).size});
 if(rel.startsWith('js/')&&!sharedRefs.includes(rel))report.errors.push({rel,error:'required module is not referenced by compiled HTML'});
}
const wrapper=fs.readFileSync(path.join(android,'js/ui/pkmsvv-android-root-config.js'),'utf8');
assert.match(wrapper,/PKMSVV_ANDROID_LOCAL_LAN=true/);assert.match(wrapper,/PKMSVV_STANDALONE_AI_AVAILABLE=true/);
assert.equal(fs.existsSync(path.join(android,'ai/game/index.html')),false,'duplicate Android game entry');
report.windowsStaging='dist/lan -> lan-site; packaging configuration verified only';
report.appId=config.appId;report.sharedRefCount=sharedRefs.length;report.ok=report.errors.length===0;
fs.writeFileSync(path.join(out,'payload-parity.json'),JSON.stringify(report,null,2));
assert.deepEqual(report.errors,[]);console.log('BIG_UPDATE_PLATFORM_PAYLOAD_PASS='+JSON.stringify({revision:report.revision,trees:report.trees,sharedRefCount:report.sharedRefCount,required:report.required.length,appId:report.appId}));
