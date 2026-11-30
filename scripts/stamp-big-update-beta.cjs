'use strict';
// Release only the existing core scope. Do not promote ephemeral source
// sprite imports merely because the local render/combat fixtures passed.
const fs=require('node:fs'),path=require('node:path');
for(const name of ['PKMSVV_ROSTER_59_QA','PKMSVV_REGIONAL_FORMS_QA','PKMSVV_WEB_GMAX_QA'])
 if(process.env[name]==='1')throw Error('Unapproved source sprite import: '+name);
const root=path.resolve('dist/lan'),game=path.join(root,'game');
const sha=process.env.GITHUB_SHA;
if(!/^[a-f0-9]{40}$/.test(sha||''))throw Error('Release commit not pinned');
const files=['index.html','game/index.html','ai/game/index.html','game/js/app.min.js','game/js/ui/pkmsvv-box-hub-ui.js','game/js/ui/pkmsvv-quick-region.js','game/js/ui/pkmsvv-qa-runtime-config.js'];
for(const f of files)if(!fs.statSync(path.join(root,f)).size)throw Error('Missing native Beta file '+f);
const app=fs.readFileSync(path.join(game,'js/app.min.js'),'utf8');
if(!app.includes('PKMSVV3DSStage10Combat')||!app.includes('PKMSVVSpecialPowerQA')||!app.includes('PKMSVVBigUpdateQA'))throw Error('Core integration missing');
if(app.includes('PKMSVVRegionalProgressionQA=api.forGame')||app.includes('PKMSVVWebGmaxWavesQA=api.forGame'))throw Error('Unapproved isolated regional/G-Max module');
const spriteRoot=path.join(game,'assets/pokemon');
for(const entry of fs.readdirSync(spriteRoot))if(/^\d+$/.test(entry)&&((+entry>=150001&&+entry<=151025)||+entry>=500000))throw Error('Unapproved sprite '+entry);
const info={version:'2.5.5-Big-Update-Core-Beta',skills:176,releaseType:'experimental-gameplay-qa-only',previewBranch:'beta',qaCommit:sha,sourcePin:'11fe868c640b62ac37beacc222e056bc4d9ec892',production:false,localSave:true,unverifiedImports:false,heldBack:['59 new national source packs','57 regional source packs','32 Web G-Max source packs'],note:'Existing Beta core update; source artwork remains isolated pending provenance/permission. Max Soup remains locked without approved form art.'};
for(const f of ['build-info.json','game/build-info.json'])fs.writeFileSync(path.join(root,f),JSON.stringify(info,null,2)+'\n');
function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())walk(p);else if(fs.statSync(p).size>25*1024*1024)throw Error('Cloudflare asset exceeds size cap '+p);}}
walk(root);console.log('CORE_BETA_RELEASE_SCOPE='+JSON.stringify(info));
