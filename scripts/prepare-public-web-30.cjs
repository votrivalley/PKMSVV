'use strict';
// Promote the exact verified Beta game. Only the public wrapper/metadata
// and legacy service worker/rescue entry may differ.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {inventory}=require('./release-30-reproduction-report.cjs'),cfg=require('../config/update-channel.json');
const src='dist/lan',out='dist/public-web';
const e=JSON.parse(fs.readFileSync('dist/promotion/release-30-web-test-evidence.json','utf8'));
assert.equal(process.env.PKMSVV_PUBLIC_WEB_APPROVED,'1');assert.equal(e.commit,process.env.GITHUB_SHA);assert.equal(e.run,Number(process.env.GITHUB_RUN_ID));assert.equal(e.scope,'existing-beta-only');assert.deepEqual(inventory(src),e.tree);
assert.ok(!fs.existsSync(out));fs.cpSync(src,out,{recursive:true,errorOnExist:true,force:false});
const info=JSON.parse(fs.readFileSync(path.join(src,'build-info.json'),'utf8'));
assert.equal(info.qaCommit,e.commit);assert.equal(info.localSave,true);assert.equal(info.appSha256,e.appSha256);
Object.assign(info,{production:true,releaseType:'public-web',build:cfg.build,productionBranch:'pkmsvv-web',assetPermissionBasis:'maintainer-authorized-public-release; independent third-party permissions not verified'});delete info.previewBranch;
if(process.env.PKMSVV_WEB_FIRST==='1'&&process.env.PKMSVV_NATIVE_INSTALL_QA_PASSED!=='1'){
 info.limitations.push('Web priority release; Android install-over and native feed activation remain separate pending gates.');
}else info.limitations=info.limitations.map(x=>x==='Physical controller and Android install-over tests remain pending.'?'Android install-over tested in emulator; physical Android and controller confirmation pending.':x);
info.limitations.push('Network-loaded Web 3.0; previous offline PWA caching is not guaranteed.');
for(const f of ['build-info.json','game/build-info.json'])fs.writeFileSync(path.join(out,f),JSON.stringify(info,null,2)+'\n');
for(const f of ['asset-credits-big-update.txt','game/asset-credits-big-update.txt'])fs.appendFileSync(path.join(out,f),'\nPublic Web promotion authorized by project owner for this build. Original attribution and noncommercial notices retained. Third-party permissions not independently verified.\n');
assert.ok(!fs.existsSync(path.join(src,'sw.js')));
fs.writeFileSync(path.join(out,'sw.js'),"/* PKMSVV network pass-through: preserve existing storage, never force a reload. */\nself.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));\nself.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));\n");
fs.appendFileSync(path.join(out,'_headers'),'\n/sw.js\n  Cache-Control: no-store, max-age=0\n/build-info.json\n  Cache-Control: no-store, max-age=0\n/game/build-info.json\n  Cache-Control: no-store, max-age=0\n');
for(const f of ['save-rescue.html','save-rescue.js','save-guardian.js'])if(!fs.existsSync(path.join(out,f)))fs.copyFileSync(path.join('src/cloudflare',f),path.join(out,f));
const allowed=new Set(['build-info.json','game/build-info.json','asset-credits-big-update.txt','game/asset-credits-big-update.txt','sw.js','_headers','save-rescue.html','save-rescue.js','save-guardian.js']);
function walk(root,rel=''){return fs.readdirSync(path.join(root,rel),{withFileTypes:true}).flatMap(x=>{const p=path.posix.join(rel,x.name);return x.isDirectory()?walk(root,p):[p]});}
const original=new Set(walk(src)),promoted=new Set(walk(out)),sha=(r,p)=>crypto.createHash('sha256').update(fs.readFileSync(path.join(r,p))).digest('hex');
for(const p of original){assert.ok(promoted.has(p),'Missing '+p);if(!allowed.has(p))assert.equal(sha(src,p),sha(out,p),'Game bytes changed '+p);}
for(const p of promoted)if(!original.has(p))assert.ok(allowed.has(p),'Unexpected wrapper file '+p);
for(const p of ['game/js/app.min.js','game/index.html','ai/game/index.html','game/js/ui/pkmsvv-modal-navigation-qa.js','game/css/pkmsvv-recruitment-qa.css','game/CREDITS.md','game/LICENSE-NONCOMMERCIAL.md'])assert.equal(sha(src,p),sha(out,p));
fs.writeFileSync('dist/public-web-promotion-evidence.json',JSON.stringify({build:cfg.build,commit:e.commit,sourceRun:e.run,sourceTree:e.tree,publicTree:inventory(out),wrapperChanges:[...allowed]},null,2)+'\n');
console.log('PUBLIC_WEB_CANDIDATE_VERIFIED='+cfg.build);
