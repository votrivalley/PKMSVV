'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),first=require('../data/qa/december-moves-wave1.json'),second=require('../data/qa/december-moves-wave2.json'),third=require('../data/qa/december-moves-wave3.json'),fourth=require('../data/qa/december-moves-wave4.json');
assert.equal(first.profiles.length,15);assert.equal(second.profiles.length,45);assert.equal(third.profiles.length,20);assert.equal(first.baseline,third.baseline);assert.equal(first.source.bundleSha256,third.source.bundleSha256);
assert.equal(first.baseline,second.baseline);assert.equal(first.source.bundleSha256,second.source.bundleSha256);
assert.equal(fourth.profiles.length,25);assert.equal(first.baseline,fourth.baseline);assert.equal(first.source.bundleSha256,fourth.source.bundleSha256);
assert.equal(fourth.effectParityVerified,false);assert.ok(fourth.profiles.every(p=>Array.isArray(p.pendingEffectFields)&&p.pendingEffectFields.length>0&&p.pendingEffectFields.every(k=>Object.hasOwn(p.stats,k))));
const waves=[first,second,third,fourth];
const profiles={...first,waveCounts:waves.map(w=>w.profiles.length),profiles:waves.flatMap(w=>w.profiles)};
assert.equal(new Set(profiles.profiles.map(p=>p.id)).size,105);
const rel='js/systems/pkmsvv-december-moves-qa.js',anchor='<script defer src="js/systems/pkmsvv-3ds-combat-stage10.js"></script>';
function alphaProfiles(){
 const packs=[require('../data/v4/skill-wave1.json'),require('../data/v4/skill-wave2.json'),require('../data/v4/skill-wave3.json'),require('../data/v4/skill-wave4.json'),require('../data/v4/skill-wave5.json'),require('../data/v4/skill-wave6.json'),require('../data/v4/skill-wave7.json'),require('../data/v4/skill-wave8.json'),require('../data/v4/skill-wave9.json')];
 const existing=new Set([...require('../data/qa/december-skill-baseline.json').ids,...profiles.profiles.map(p=>p.id)]),added=[];
 const review=require('../data/v4/skill-review-20261215.json');
 for(const [i,v4] of packs.entries()){
  assert.equal(v4.schema,1);assert.equal(v4.alphaOnly,true);assert.equal(v4.baseline,281+added.length);assert.equal(v4.profiles.length,[16,12,12,12,11,7,7,5,2][i]);
  for(const p of v4.profiles){const ref=review.candidates.find(c=>c.id===p.id);assert.ok(ref?.literal&&ref.declared442&&!ref.ownerUnresolved,p.id);assert.ok(!existing.has(p.id),p.id);assert.ok(['physical','special'].includes(p.cat));assert.ok(p.stats.cd>0&&(p.support===true?['guard','rest','buff'].includes(p.kind)&&p.stats.dmg===0:p.stats.dmg>0));existing.add(p.id);added.push(p);}
 }
 return added;
}
function alphaEnabled(env=process.env){
 if(require('./v4-release.cjs')(env))return true;
 if(env.PKMSVV_V4_PREVIEW!=='1')return false;
 if(env.PKMSVV_LAN_BUILD!=='1'||env.PKMSVV_WEB_TEST_APPROVED==='1'||env.PKMSVV_PUBLIC_WEB_APPROVED==='1'||(env.GITHUB_REF&&env.GITHUB_REF!=='refs/heads/feature/v4-endgame-20261215'))throw Error('V4 skills require isolated LAN preview');
 return true;
}
// Metadata-only comparison, public bundle bfbcb2e302 (run 50419424911, job 155565713512).
// Keep the 3.x profile immutable. The V4 audit and installer share this revision.
function v4BaseProfiles(){
 return profiles.profiles.map(p=>p.id==='wildbolt-storm'?{
  ...p,stats:{...p.stats,count:5},vi:'Giáng năm tia điện xuống các mục tiêu.',en:'Rain five lightning strikes onto enemies.'
 }:p);
}
function render(v4=false){
 const extra=v4?alphaProfiles():[];
 const payload=v4?{...profiles,v4Preview:true,v4Count:extra.length,profiles:[...v4BaseProfiles(),...extra]}:profiles;
 const s=fs.readFileSync(path.join(ROOT,'src/pkmsvv-december-moves-qa.js'),'utf8'),marker='/*PKMSVV_DECEMBER_PROFILE_DATA*/null';
 assert.equal(s.split(marker).length,2);return s.replace(marker,()=>JSON.stringify(payload));
}
function patchCombatSource(input){
 let src=input.replace(/\r\n/g,'\n');
 const patch=(from,to)=>{assert.equal(src.split(from).length,2,'December combat source anchor drift '+from.slice(0,100));src=src.replace(from,()=>to);};
 patch("case 'melee':      melee(pl, m); break;","case 'melee':      melee(pl, m); if(!ghost)G.PKMSVVDecemberMovesQA?.spawnWake(pl,m); break;");
 patch('    const crit = isCrit(pl);','    const crit = isCrit(pl) || (!ghost && G.PKMSVVDecemberMovesQA?.bonusCrit(pl,m));');
 patch('(p.pkmsvv3dsNative && p.critUp>0 && Math.random()<p.critUp);','(p.pkmsvv3dsNative && p.critUp>0 && Math.random()<p.critUp) || (!ghost && p.pkmsvvDecemberWake && G.PKMSVVDecemberMovesQA?.bonusCrit(pl,p.src));');
 patch('const k = (p.mtype ? typeK(p.mtype, e) : 1) *','const k = (p.mtype ? typeK(p.mtype, e) : 1) * (G.PKMSVVDecemberMovesQA?.finisher(pl,p,e)??1) *');
 // Keep normal cooldown progression, but do not launch new attacks during
 // recovery. Already flying projectiles, placed fields and live orbits continue.
 // Engine P0 wraps run(pl,m) with runMoveVisual(pl, m). Match either
 // validated native header or that exact wrapper, not the old whitespace.
 const tickHeaders=[...src.matchAll(/^  function tickMove\(dt, pl, m, now\) \{/gm)];
 const runHeaders=[...src.matchAll(/^  function run\(pl,\s*m\)\s*\{/gm)];
 assert.equal(tickHeaders.length,1,'December tickMove header drift');
 assert.equal(runHeaders.length,1,'December run wrapper header drift');
 const start=tickHeaders[0].index,end=runHeaders[0].index;
 assert.ok(end>start,'December tickMove bounds drift');
 const piece=src.slice(start,end),anchor='    m.t -= dt;';
 assert.equal(piece.split(anchor).length,2,'December tickMove cooldown anchor drift');
 src=src.slice(0,start)+piece.replace(anchor,anchor+'\n    if(G.PKMSVVDecemberMovesQA?.recoveryRemaining(pl)>0)return;')+src.slice(end);
 patch('  function manualDash(pl, targetAngle) {','  function manualDash(pl, targetAngle) {\n    if(G.PKMSVVDecemberMovesQA?.recoveryRemaining(pl)>0)return false;');
 return src;
}
function patchAlphaCombatSource(input){
 const kinds='["projectile","dash","meteor","beam","nova","homing","cone","melee","boomerang","chain","bounce"]';
 const guard='if (G.PKMSVV3DSMoveFamilies.isNativeMove(m.id) && !'+kinds+'.includes(m.kind)) {';
 const next=guard.slice(0,-3)+' && !(m.def?.pkmsvvV4Alpha===true && ["aura","mine"].includes(m.kind))) {';
 assert.equal(input.split(guard).length,2,'V4 native aura/mine dispatch anchor drift');
 assert.equal((input.match(/case 'aura':\s+aura\(pl, m\); break;/g)||[]).length,1,'V4 original aura path missing');
 assert.equal((input.match(/case 'mine':\s+mines\(pl, m\); break;/g)||[]).length,1,'V4 original mine path missing');
 return input.replace(guard,()=>next);
}
function patchAlphaFinisherSource(input){
 const hit='    const crit = isCrit(pl) || (!ghost && G.PKMSVVDecemberMovesQA?.bonusCrit(pl,m));';
 assert.equal(input.split(hit).length,2,'V4 direct finisher anchor drift');
 return input.replace(hit,hit+'\n    if(!ghost)dmg*=G.PKMSVVDecemberMovesQA?.directFinisher(pl,m,e)??1;');
}
function patchAlphaHammerSource(input){
 const anchor='    if(G.PKMSVV3DSStage10Combat.needsTarget(m) &&';
 assert.equal(input.split(anchor).length,2,'V4 Hammer target gate drift');
 return input.replace(anchor,'    if(m.def?.pkmsvvV4Alpha===true&&m.kind==="hammer"&&!G.PKMSVVV4Hammer.canCast(pl,m)){m.t=.05;return;}\n    if(m.def?.pkmsvvV4Alpha===true&&["hitrun","dive"].includes(m.kind)&&!G.PKMSVVV4Movement.canCast(pl,m)){m.t=.05;return;}\n    if(m.def?.pkmsvvV4Support===true&&!G.PKMSVVV4Support.canCast(pl,m)){m.t=.1;return;}\n'+anchor);
}
function patchNative(game,v4=false){
 const file=path.join(game,'js/systems/combat.js');
 let src=patchCombatSource(fs.readFileSync(file,'utf8'));
 if(v4){
  src=patchAlphaHammerSource(patchAlphaFinisherSource(patchAlphaCombatSource(src)));
  const dash='  function manualDash(pl, targetAngle) {';
  assert.equal(src.split(dash).length,2,'V4 support dash gate drift');
  src=src.replace(dash,dash+'\n    if(G.PKMSVVV4Support?.resting(pl))return false;');
 }
 // Do not partially write the original source when any hook anchor fails.
 fs.writeFileSync(file,src,'utf8');
 console.log('DECEMBER_NATIVE_COMBAT_HOOKS_INSTALLED');
}
function install(game){
 const dev=path.join(game,'dev.html'),html=fs.readFileSync(dev,'utf8');
 assert.equal(html.split(anchor).length,2,'December install native anchor drift');assert.ok(!html.includes(rel),'December already installed');
 const v4=alphaEnabled();
 patchNative(game,v4);
 fs.writeFileSync(path.join(game,rel),render(v4),'utf8');
 const alphaScripts=[['src/v4/hammer-combat.js','js/systems/pkmsvv-v4-hammer.js'],['src/v4/terrain-combat.js','js/systems/pkmsvv-v4-terrain.js'],['src/v4/movement-combat.js','js/systems/pkmsvv-v4-movement.js'],['src/v4/support-combat.js','js/systems/pkmsvv-v4-support.js']];
 if(v4)for(const [source,target] of alphaScripts)fs.copyFileSync(path.join(ROOT,source),path.join(game,target));
 const tags=v4?alphaScripts.map(([,target])=>'\n<script defer src="'+target+'"></script>').join(''):'';
 fs.writeFileSync(dev,html.replace(anchor,anchor+'\n<script defer src="'+rel+'"></script>'+tags),'utf8');
 console.log('DECEMBER_WAVES_SOURCE_INSTALL='+(profiles.profiles.length+(v4?alphaProfiles().length:0))+' QA only');
}
module.exports={render,install,profiles,v4BaseProfiles,alphaProfiles,alphaEnabled,patchNative,patchCombatSource,patchAlphaCombatSource,patchAlphaFinisherSource,patchAlphaHammerSource};
if(require.main===module)install(path.resolve(process.argv[2]||'vendor/pokesurvivor'));
