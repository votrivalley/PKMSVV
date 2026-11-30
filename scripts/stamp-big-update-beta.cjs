'use strict';
// Maintainer explicitly confirmed permission for the three additional asset
// groups on 2026-11-30. This records that representation, not independent
// verification of each contributor's legal rights. Retain original credits.
const fs=require('node:fs'),path=require('node:path');
const must=(ok,msg)=>{if(!ok)throw Error(msg);};
must(process.env.PKMSVV_FULL_BETA_AUTHORIZED==='1','Explicit full release approval missing');
for(const name of ['PKMSVV_ROSTER_59_QA','PKMSVV_REGIONAL_FORMS_QA','PKMSVV_WEB_GMAX_QA','PKMSVV_BIG_UPDATE_QA'])
 must(process.env[name]==='1','Missing full release build flag '+name);
const root=path.resolve('dist/lan'),game=path.join(root,'game'),sha=process.env.GITHUB_SHA;
must(/^[a-f0-9]{40}$/.test(sha||''),'Release commit not pinned');
const files=['index.html','game/index.html','ai/game/index.html','game/js/app.min.js','game/js/ui/pkmsvv-box-hub-ui.js','game/js/ui/pkmsvv-quick-region.js','game/js/ui/pkmsvv-qa-runtime-config.js'];
for(const f of files)must(fs.statSync(path.join(root,f)).size,'Missing native Beta file '+f);
const app=fs.readFileSync(path.join(game,'js/app.min.js'),'utf8');
for(const marker of ['PKMSVV3DSStage10Combat','PKMSVVSpecialPowerQA','PKMSVVBigUpdateQA','PKMSVVRegionalProgressionQA','PKMSVVWebGmaxWavesQA','PKMSVV_WEB_GMAX_QA'])
 must(app.includes(marker),'Full integration missing '+marker);
const sprites=path.join(game,'assets/pokemon');
const national=require('../data/qa/roster-59-3ds-manifest.json'),regional=require('../data/qa/regional-forms-3ds-manifest.json');
const owners=require('../src/pkmsvv-web-gmax-waves-qa.js').catalog;
must(national.packs.length===59&&regional.packs.length===57&&Object.keys(owners).length===32,'Wrong source counts');
function sheet(id,shiny,action){
 const f=path.join(sprites,String(id),shiny?'s':'',action+'.png');
 must(fs.existsSync(f)&&fs.statSync(f).size>32,'Missing decoded candidate sheet '+f);
}
for(const p of national.packs){sheet(p.mon.dex,false,'Idle');sheet(p.mon.dex,true,'Idle');}
for(const p of regional.packs){sheet(p.id,false,'Idle');if(p.sprite.sh)sheet(p.id,true,'Idle');}
for(const id of Object.keys(owners).map(Number))for(const shiny of [false,true])for(const action of ['Idle','Walk','Faint'])sheet(150000+id,shiny,action);
for(const f of ['ROSTER-59-QA-CREDITS.txt','REGIONAL-PREVIEW-QA-CREDITS.txt'])must(fs.existsSync(path.join(sprites,f)),'Required attribution absent '+f);
const reportFile='dist/pokesurvivor-web-gmax-audit/report.json';
must(fs.existsSync(reportFile),'Pinned Web source audit missing');const report=JSON.parse(fs.readFileSync(reportFile,'utf8'));
must(report.bundle.sha256==='547e78fdb5db2299a4a82253351f40f5cf7cbc121f50e699ade368a845e7b384','Web bundle identity changed');
const info={version:'2.5.5-Big-Update-Full-Beta',skills:176,nationalSpecies:1025,regionalForms:57,regionalShinyForms:55,gigantamaxForms:32,gigantamaxVariants:64,releaseType:'experimental-gameplay-qa-only',previewBranch:'beta',qaCommit:sha,sourcePin:'11fe868c640b62ac37beacc222e056bc4d9ec892',production:false,localSave:true,assetPermissionBasis:'maintainer-confirmed',gmaxSourceIdentityConfirmed:report.structure.uniqueFullMapping===true,unverifiedImports:false,heldBack:[],limitations:['Regional evolution in-run only, 17 routes; no permanent evolved target grant or regional Rank','Regional Shiny Meowth Galar and Darumaka Galar unavailable','G-Max damage/status parameters provisional, Gold Rush has no extra currency payout','30 G-Max forms use existing actual Idle/Walk/Faint fallback for missing source attack/hurt/shoot/charge sheets']};
const notice=[
 'Pokémon Chuyển Sinh — Full Big Update Beta (noncommercial fan project)',
 'Distribution permission for these groups confirmed by project maintainer, 2026-11-30; no independent rights verification implied.',
 '59 national and 57 regional sprite packs: '+national.source+' @ '+national.pin+'. See assets/pokemon/ROSTER-59-QA-CREDITS.txt and REGIONAL-PREVIEW-QA-CREDITS.txt for original author credits and notices.',
 'Original Web G-Max source: https://pokesurvivor.com/ (bundle c85b135cc1). Source credits attribute G-Max sprites to Pokémon Edición Reloaded (F3R and collaborators, including Jhony_Ryu), and Venusaur/Butterfree to SrYena. See original site legal notice and credits.',
 'PokéSurvivor original code: JPTER78, PolyForm Noncommercial 1.0.0. Required notices retained; no claim of endorsement or ownership of third-party artwork.',
 'G-Max source ID correlation: 150000 + national Dex; exact original resolver confirmation: '+info.gmaxSourceIdentityConfirmed,
 'No new animation files fabricated; actual asset fallbacks identified in native metadata.'
].join('\n\n')+'\n';
fs.writeFileSync(path.join(root,'asset-credits-big-update.txt'),notice);
fs.writeFileSync(path.join(game,'asset-credits-big-update.txt'),notice);
for(const f of ['build-info.json','game/build-info.json'])fs.writeFileSync(path.join(root,f),JSON.stringify(info,null,2)+'\n');
let count=0;function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())walk(p);else{count++;must(fs.statSync(p).size<=25*1024*1024,'Cloudflare asset exceeds size cap '+p);}}}
walk(root);must(count<=20000,'Cloudflare Pages free file count exceeds 20,000: '+count);console.log('FULL_BETA_RELEASE_SCOPE='+JSON.stringify({...info,files:count}));
