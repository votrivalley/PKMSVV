'use strict';
// Owner-approved Web test only. No APK, EXE, save or production changes.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {inventory}=require('./release-30-reproduction-report.cjs');
const lock=require('../config/release-30-rc1.json');
const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const baseFlags=lock.flags,decemberFlag='PKMSVV_DECEMBER_MOVES_QA';
const commit=process.env.GITHUB_SHA,app=process.env.PKMSVV_FINAL_NATIVE_SHA;
const [mode,root,arg]=process.argv.slice(2);
let flags=baseFlags.slice();
const build54=()=>flags.includes(decemberFlag);
const skillCount=()=>build54()?365:176;
const APPROVED_STORY='game/assets/story/chapter5-trials.webp';
const OLD_STORY_BLOB='d2f52c27153d8a258b2dd78ce0f97c2fd7aec4e0';
const NEW_STORY_SHA='f4c157a74bde717ba5962224ba15baed48bdf3a91beb7b2736249f43919deddb';
function gitBlob(file){const data=fs.readFileSync(file);return crypto.createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex');}
function validate(){
 assert.match(commit,/^[a-f0-9]{40}$/);assert.match(app,/^[a-f0-9]{64}$/);
 assert.equal(sha(path.join(root,'game/js/app.min.js')),app,'actual QA-tested engine required');
 assert.equal(fs.readFileSync(path.join(root,'game/js/ui/pkmsvv-raid-local-capability.js'),'utf8'),'window.PKMSVVRaidHostCapability=null;\n');
 assert.match(fs.readFileSync(path.join(root,'ai/game/index.html'),'utf8'),/<base href="\/game\/">/);
 assert.ok(!fs.existsSync(path.join(root,'sw.js')));
 const runtime=fs.readFileSync(path.join(root,'game/js/ui/pkmsvv-qa-runtime-config.js'),'utf8');
 for(const flag of ['PKMSVV_RESEARCH_V3_QA','PKMSVV_RESEARCH_SKIN_QA','PKMSVV_RESEARCH_MACHINE_QA'])assert.ok(runtime.includes('window.'+flag+'=true;'),'Missing Research release flag '+flag);
 const lab=path.join(root,'game/images/coop-lab/research-v3'),manifest=JSON.parse(fs.readFileSync(path.join(lab,'manifest.json'),'utf8'));
 assert.equal(manifest.layers.length,6);assert.equal(manifest.background,'backdrop.png');
 for(const file of ['backdrop.png',...manifest.layers.map(l=>l.file),...['support','mega','berry','companion','fossil'].flatMap(id=>['skins/'+id+'-basic.png','skins/'+id+'-advanced.png']),'skins/companion-basic-floor.png','skins/companion-advanced-rim.png','skins/support-basic-wall.png'])assert.ok(fs.statSync(path.join(lab,file)).size>0,'Missing Research asset '+file);
 assert.ok(fs.statSync(path.join(root,'game/js/ui/pkmsvv-research-skin-economy-qa.js')).size>0);
 assert.equal(sha(path.join(root,APPROVED_STORY)),NEW_STORY_SHA,'owner-approved Chapter 5 image required');
 // RC1 is still the immutable asset baseline. The Raid UI and LAN client
 // were intentionally revised by the owner after RC1; verify their exact
 // current committed source bytes, never waive their integrity checks.
 const changedScripts=new Set(['game/js/ui/pkmsvv-legendary-raid-combat-qa.js','game/js/ui/pkmsvv-legendary-raid-qa.js','game/js/ui/pkmsvv-raid-lan-qa.js','game/js/ui/pkmsvv-raid-party-qa.js']);
 for(const [rel,expected] of Object.entries(lock.site.hashes)){
  if(['game/index.html','game/js/app.min.js','ai/game/index.html'].includes(rel))continue;
  const required=changedScripts.has(rel)?sha(path.join(__dirname,'../src',path.basename(rel))):expected;
  assert.equal(sha(path.join(root,rel)),required,'Unexpected site bytes: '+rel);
 }
 for(const name of ['pkmsvv-legendary-raid-rewards-qa.js','pkmsvv-legendary-raid-combat-qa.js','pkmsvv-box-hub-ui.js','pkmsvv-story.js','pkmsvv-pippi.js','pkmsvv-pippi-guide.js']){
  assert.equal(sha(path.join(root,'game/js/ui',name)),sha(path.join(__dirname,'../src',name)),'Current candidate script mismatch: '+name);
 }
 assert.equal(sha(path.join(root,'game/css/pkmsvv-legendary-raid-qa.css')),sha(path.join(__dirname,'../src/pkmsvv-legendary-raid-qa.css')),'Current Raid CSS mismatch');
 for(const rel of ['game/CREDITS.md','game/LICENSE-NONCOMMERCIAL.md','game/assets/pokemon/ROSTER-59-QA-CREDITS.txt','game/assets/pokemon/REGIONAL-PREVIEW-QA-CREDITS.txt'])assert.ok(fs.statSync(path.join(root,rel)).size>0,rel);
 assert.match(fs.readFileSync(path.join(root,'game/CREDITS.md'),'utf8'),/guardian-snorlax/);
 return inventory(root);
}
if(mode==='prepare'){
 assert.equal(process.env.PKMSVV_WEB_TEST_APPROVED,'1');
 assert.equal(require('../package.json').version,'4.1.0');
 if(process.env[decemberFlag]==='1'){
  flags.push(decemberFlag);
  const report=JSON.parse(fs.readFileSync('dist/v4-audit/v4-native-combat.json','utf8'));
  assert.equal(report.scope,'source-compiled V4 release, no overlay');
  assert.equal(report.registry.length,189);assert.equal(report.combat.length,184);
  assert.ok(report.combat.every(r=>r.damage>0&&r.casts>0));
  assert.equal(report.effects.length,24);assert.equal(report.status.length,36);
  const finish=JSON.parse(fs.readFileSync('dist/december-integrated-qa/finishing-native.json','utf8'));
  assert.deepEqual(finish.registry,{count:365,staged:189,dynamax:true});assert.deepEqual(finish.errors,[]);
  const pity=JSON.parse(fs.readFileSync('dist/december-integrated-qa/gacha-pending-pity.json','utf8'));
  assert.equal(pity.report.one.pity,225);assert.equal(pity.report.payout.rarities[0],5);
  const alpha=JSON.parse(fs.readFileSync('dist/dynamax-visual-qa/report.json','utf8'));
  assert.equal(alpha.length,2);assert.ok(alpha.every(r=>r.after.equipped.every(x=>x.alpha===1)&&r.after.active.every(x=>x.alpha===1)&&r.after.immune));
  const hash=fs.readFileSync('dist/december-integrated-qa/app-sha256.txt','utf8').trim().split(/\s+/)[0];
  assert.equal(hash,app,'December proof must use the exact final engine');
 }
 assert.ok(flags.every(f=>process.env[f]==='1'),'all selected flags required');
 const locale=JSON.parse(fs.readFileSync('dist/english-locale-qa/report.json','utf8'));
 assert.equal(locale.appSha256,app,'English QA must exercise this exact engine');
 assert.deepEqual(locale.errors,[]);assert.deepEqual(locale.languageSequence,['en','vi','en']);
 assert.equal(locale.saveReloads.length,4);for(const reload of locale.saveReloads)assert.deepEqual(reload.after,reload.before,'Language reload changed the save');
 assert.ok(locale.screens.length>=144&&locale.screens.every(x=>x.pass===true));
 for(const touch of [false,true])for(const lang of ['en','vi'])for(const screen of ['settings-graphics-language','regional-rank-upgrades-moves-abilities','actual-evolution-picker','actual-forget-move-picker','actual-forget-move-toast','raid-ai-lobby'])
  assert.ok(locale.screens.some(x=>x.touch===touch&&x.lang===lang&&x.screen===screen),'Missing bilingual UI proof: '+screen);
 validate();
 const info={version:'4.1.0',releaseType:'owner-approved-web-test',previewBranch:'beta',production:false,qaCommit:commit,appSha256:app,sourcePin:'11fe868c640b62ac37beacc222e056bc4d9ec892',skills:skillCount(),nationalSpecies:1025,legendaryRaidBosses:require('./raid-release-inventory.cjs').raidInventory().bosses,regionalForms:57,regionalShinyForms:55,gigantamaxForms:32,gigantamaxVariants:64,winterCostumes:7,winterShinyCostumes:3,assetPermissionBasis:'maintainer-confirmed-test-only',localSave:true,flags,limitations:['Static Web supports random Legendary Raids with a configurable AI party; human Raid needs a compatible local Node Host.','Regional forms support independent species profiles, Rank and personal upgrades in Solo Explore; Arena remains unsupported.','Christmas costumes visual-only in Solo Explore.','Physical controller and Android install-over tests remain pending.','French, Italian, Brazilian Portuguese and Chinese project prose is machine-drafted with curated terminology; native linguistic review remains pending.']};
 if(fs.existsSync(path.join(root,'game/coop2-directory.json'))){
  const endpoint=require('./coop2-production-config.cjs').canonical(JSON.parse(fs.readFileSync(path.join(root,'game/coop2-directory.json'),'utf8')).endpoint);
  assert.equal(endpoint,'wss://pkmsvv-coop2-directory.ronbuff08-0a9.workers.dev/pair');
  assert.ok(fs.readFileSync(path.join(root,'game/js/app.min.js'),'utf8').includes(endpoint));
  info.coop2={transport:'wifi-lan',roomLookup:'six-digit-wss',gameplayRelay:false,stun:false,turn:false};
  info.limitations[0]='Same-Wi-Fi/LAN Co-op and Legendary Raid use a six-digit directory with Internet needed at pairing time only; no Internet matchmaking or gameplay relay. Manual QR/IP fallback and offline AI remain. Physical mixed-device connectivity is not independently verified.';
 }
 if(build54()){
  info.tower={floors:50,order:['normal','hard','adversity'],unlock:'previous-summit-chest',cooldownHours:12};
  info.v4Skills={newMoves:84,registered:365,damageProfiles:184,supportProfiles:5};
  info.decemberSource={pinnedVersion:'84b097fab5',pinnedProfiles:105,newMoves:105,latestReconfirmed:92,latestUnresolved:13,newSkins:0,exactUpstreamEffectParity:false};
  info.limitations.push('105 new moves use reviewed December 11 numeric profiles and SVV effect/rank adaptations; 13 profiles could not be reverified in the later upstream snapshot. New costume catalogue is not imported.');
 }
 const notice=['Pokémon Chuyển Sinh — 4.1.0 Web Test, noncommercial fan project.','Web Beta test approved by maintainer; independent third-party distribution rights not independently verified.','Original PokéSurvivor code: JPTER78, PolyForm Noncommercial 1.0.0; see game/CREDITS.md and LICENSE-NONCOMMERCIAL.md.','59 nationals and 57 regional forms: pinned PokéSurvivor 3DS, Pokémon Edición Reloaded F3R and collaborators incl. Jhony_Ryu; see original ROSTER-59-QA-CREDITS.txt and REGIONAL-PREVIEW-QA-CREDITS.txt.','Gigantamax and Christmas costumes: pinned original Web sprites, original contributor notices retained in game/CREDITS.md; Christmas version 685936d8b4 and wiki Advent catalogue. Individual costume artists not independently established. No official endorsement.'].join('\n\n')+'\n';
 for(const f of ['build-info.json','game/build-info.json'])fs.writeFileSync(path.join(root,f),JSON.stringify(info,null,2)+'\n');
 for(const f of ['asset-credits-big-update.txt','game/asset-credits-big-update.txt'])fs.writeFileSync(path.join(root,f),notice);
 const evidence={schema:1,commit,run:Number(process.env.GITHUB_RUN_ID),version:'4.1.0',scope:'existing-beta-only',appSha256:app,flags,tree:validate(),production:false,englishLocale:{appSha256:locale.appSha256,screens:locale.screens.length,languageSequence:locale.languageSequence,desktop:true,touch:true,pass:true}};
 fs.writeFileSync('dist/release-30-web-test-evidence.json',JSON.stringify(evidence,null,2)+'\n');
 console.log('WEB_30_TEST_CANDIDATE='+JSON.stringify(evidence));
}else if(mode==='verify'){
 const e=JSON.parse(fs.readFileSync(arg,'utf8'));
 if(e.flags?.includes(decemberFlag))flags.push(decemberFlag);
 assert.equal(e.commit,commit);assert.equal(e.run,Number(process.env.GITHUB_RUN_ID));assert.equal(e.version,'4.1.0');assert.equal(e.scope,'existing-beta-only');assert.equal(e.production,false);assert.equal(e.appSha256,app);assert.deepEqual(e.flags,flags);assert.deepEqual(validate(),e.tree);
 assert.equal(e.englishLocale?.appSha256,app);assert.equal(e.englishLocale.pass,true);assert.ok(e.englishLocale.screens>=144);assert.deepEqual(e.englishLocale.languageSequence,['en','vi','en']);assert.equal(e.englishLocale.desktop,true);assert.equal(e.englishLocale.touch,true);
 const info=JSON.parse(fs.readFileSync(path.join(root,'build-info.json'),'utf8'));
 assert.equal(info.qaCommit,commit);assert.equal(info.appSha256,app);assert.equal(info.version,'4.1.0');assert.equal(info.production,false);assert.equal(info.previewBranch,'beta');assert.equal(info.releaseType,'owner-approved-web-test');assert.deepEqual(info.flags,flags);assert.equal(info.skills,skillCount());
 if(build54())assert.equal(info.decemberSource?.pinnedProfiles,105);
 assert.equal(sha(path.join(root,'build-info.json')),sha(path.join(root,'game/build-info.json')));
 console.log('WEB_30_TEST_ARTIFACT_VERIFIED='+JSON.stringify(e.tree));
}else if(mode==='art'){
 let retained=0;
 let approved=0;
 let miraidonReplaced=0;
 // The owner approved replacing the old five-action Miraidon sheets with
 // the pinned SpriteCollab Low Power Normal/Shiny set (Build50).
 // Only exact old and new immutable blob identities may differ.
 const legacy=require('../data/qa/roster-59-3ds-manifest.json').packs.find(p=>p.mon.dex===1008).assets;
 const gen9=require('../data/qa/raid-gen9-sprite-manifest.json');
 const prefix='game/assets/pokemon/1008/';
 const modern=new Map();
 for(const [variant,pack] of [['',gen9.normal],['s/',gen9.shiny]]){
  for(const action of require('../src/pkmsvv-legendary-raid-qa.js').ACTIONS){
   const rec=pack.files[action+'-Anim.png'],rel=variant+action+'.png';
   assert.ok(rec);
   const f=path.join(arg,prefix+rel);
   assert.equal(fs.statSync(f).size,rec.size,'new Miraidon size '+rel);
   assert.equal(gitBlob(f),rec.sha,'new Miraidon pinned bytes '+rel);
   modern.set(rel,rec);
  }
 }
 assert.equal(modern.size,14);
 const matches=(f,r)=>fs.existsSync(f)&&fs.statSync(f).isFile()&&fs.statSync(f).size===r.size&&gitBlob(f)===r.sha;
 const oldIsModern=[...modern].every(([rel,rec])=>matches(path.join(root,prefix+rel),rec));
 if(!oldIsModern){
  for(const [rel,rec] of Object.entries(legacy))
   assert.ok(matches(path.join(root,prefix+rel),rec),'old Miraidon pinned bytes '+rel);
  for(const rel of modern.keys())if(!Object.hasOwn(legacy,rel))
   assert.ok(!fs.existsSync(path.join(root,prefix+rel)),'unexpected old Miraidon extra action '+rel);
 }
 function walk(rel){for(const e of fs.readdirSync(path.join(root,rel),{withFileTypes:true})){
  const p=path.posix.join(rel,e.name);if(e.isDirectory()){walk(p);continue;}
  assert.ok(e.isFile());const before=path.join(root,p),after=path.join(arg,p);
  if(sha(before)===sha(after)){retained++;continue;}
  // Exact owner-approved replacement only; no blanket bypass of asset checks.
  const relativeSprite=p.startsWith(prefix)?p.slice(prefix.length):null;
  if(relativeSprite&&Object.hasOwn(legacy,relativeSprite)&&modern.has(relativeSprite)){miraidonReplaced++;continue;}
  assert.equal(p,APPROVED_STORY,'old art changed '+p);
  assert.equal(gitBlob(before),OLD_STORY_BLOB,'unexpected previous story art');
  assert.equal(sha(after),NEW_STORY_SHA,'unexpected replacement story art');
  approved++;
 }}

 for(const g of lock.artwork){assert.ok(fs.readdirSync(path.join(root,g.scope)).length);walk(g.scope);}
 assert.ok(approved<=1);assert.equal(sha(path.join(arg,APPROVED_STORY)),NEW_STORY_SHA);
 assert.equal(miraidonReplaced,oldIsModern?0:Object.keys(legacy).length,'expected exact approved Miraidon replacements');
 console.log('WEB_30_BETA_ART_RETAINED='+retained);console.log('WEB_30_APPROVED_ART_REPLACEMENTS='+approved);
 console.log('WEB_30_APPROVED_MIRAIDON_REPLACEMENTS='+miraidonReplaced+'; new pinned sheets='+modern.size);
}else throw Error('Expected prepare, verify or art');
