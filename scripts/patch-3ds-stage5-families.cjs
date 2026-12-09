'use strict';
// Stage 5 shared-game source patch. After Stage4 support, BEFORE Web bundling.
// Do not merge/deploy without exact pinned base and device gameplay QA.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),game=path.join(root,'vendor','pokesurvivor');
function patch(rel,from,to){
 const p=path.join(game,rel),text=fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n');
 const n=text.split(from).length-1;
 if(n!==1)throw Error('3DS Stage5 source anchor drift: '+rel+' '+n+' '+from.slice(0,105));
 fs.writeFileSync(p,text.replace(from,to),'utf8');
}
for(const name of ['pkmsvv-3ds-stage5-moves','pkmsvv-3ds-combat-stage5'])
 fs.copyFileSync(path.join(root,'src',name+'.js'),path.join(game,'js','systems',name+'.js'));
const anchor='<script defer src="js/systems/pkmsvv-3ds-support-stage4.js"></script>';
patch('dev.html',anchor,anchor+
 '\n<script defer src="js/systems/pkmsvv-3ds-stage5-moves.js"></script>'+
 '\n<script defer src="js/systems/pkmsvv-3ds-combat-stage5.js"></script>');
// The old 103-skill engine multiplies only its old numeric upgrade keys.
// New native Leap upgrades RANGE (not absolute 1.3 px), while Earthquake
// stage2 upgrades KNOCK (not absolute 1.25). No mutation to original moves.
// Full original already supports knock/pull/stun/charge and native bounce.
// Add only missing range multiplier, never drop any existing modifier.
{
 const rel='js/data/moves.js';
 const s=fs.readFileSync(path.join(game,rel),'utf8').replace(/\r\n/g,'\n');
 const real="                'pull', 'knock', 'stun', 'charge'];";
 const mirror="const MULT = ['dmg', 'cd', 'speed', 'radius', 'dur', 'amount', 'arc', 'width', 'spread', 'life', 'size', 'rate'];";
 if(s.includes(real))patch(rel,real,
   "                'pull', 'knock', 'stun', 'charge', 'range'];");
 else if(s.includes(mirror))patch(rel,mirror,
   "const MULT = ['dmg', 'cd', 'speed', 'radius', 'dur', 'amount', 'arc', 'width', 'spread', 'life', 'size', 'rate', 'range', 'knock'];");
 else throw Error('Stage5 real/mirror native upgrade multiplier source drift');
}
// Ensure native physical Scissor, Blitz, Leap and Boom don't waste cooldown
// when no nearby target is present. Weather is autonomous, so no such gate.
// Insert native targeting without replacing the existing CDR/balance expression,
// which differs between official PKMSVV and the public QA mirror.
patch('js/systems/combat.js',
 "    if(m.kind==='rest' && !G.PKMSVV3DSStage4Support.needsRest(pl))",
 '    if(G.PKMSVV3DSStage5Combat.needsTarget(m) &&\n'+
 '      !(pl.target && G.U.dist(pl.x,pl.y,pl.target.x,pl.target.y)<=G.PKMSVV3DSStage5Combat.reach(m))) {\n'+
 '      m.t=0.05;return;\n'+
 '    }\n'+
 "    if(m.kind==='rest' && !G.PKMSVV3DSStage4Support.needsRest(pl))");
// Player PMD 8-direction animations and sounds for new five families.
patch('js/entities/player.js',
 "wave: 'Shoot', tremor: 'Attack' }[m.kind] || 'Attack';",
 "wave: 'Shoot', tremor: 'Attack', scissor: 'Attack', blitz: 'Attack', leap: 'Attack', boom: 'Attack', weather: 'Charge' }[m.kind] || 'Attack';");
patch('js/entities/player.js',
 "wave: 'projectile', tremor: 'nova' };",
 "wave: 'projectile', tremor: 'nova', scissor: 'melee', blitz: 'dash', leap: 'dash', boom: 'nova', weather: 'buff' };");

 // A weather move auto-casts faster than the weather expires. Refresh the
 // existing weather in-place semantically: keep the current fade intensity,
 // renew its original duration, but announce and play SFX only on transition.
 // Native natural weather, force(), and received wx events all use start().
patch('js/systems/weather.js',
 '    return Math.min(1, cur.t / 3, (cur.dur - cur.t) / 3);',
 '    return Math.max(0, Math.min(1, (cur.t + (cur.warmup || 0)) / 3, (cur.dur - cur.t) / 3));');
patch('js/systems/weather.js',
 '  function start(kind, dur) {\n    cur = { kind, t: 0, dur };',
 '  function start(kind, dur) {\n'+
 '    if (!Object.hasOwn(KINDS, kind) || !Number.isFinite(dur) || dur <= 0) return false;\n'+
 '    if (cur && cur.kind === kind && cur.t < cur.dur) {\n'+
 '      const warmup = 3 * level();\n'+
 '      cur = { kind, t: 0, dur, warmup };\n'+
 '      return false; // Same weather: refresh only, no popup or sound.\n'+
 '    }\n'+
 '    cur = { kind, t: 0, dur };');
patch('js/systems/weather.js',
 "    G.Audio.sfx('biome');\n  }",
 "    G.Audio.sfx('biome');\n    return true;\n  }");
patch('js/systems/weather.js',
 '    force(kind, dur) { start(kind, dur); },',
 '    force(kind, dur) { return start(kind, dur); },\n'+
 '    isActive(kind) { return !!cur && cur.kind === kind && cur.t < cur.dur; },');
// The first genuine transition already has its single weather notification
// sound. Do not add the generic buff cast sound on each automatic refresh.
// Other move audio, cast animation, cooldown and native combat remain intact.
patch('js/entities/player.js',
 "    if (m.kind !== 'trail') G.Audio.sfx('shot', { kind: SND[m.kind] || m.kind, type: m.type });",
 "    if (m.kind !== 'trail' && m.kind !== 'weather') G.Audio.sfx('shot', { kind: SND[m.kind] || m.kind, type: m.type });");

console.log('PKMSVV_3DS_STAGE5_SCISSOR_BLITZ_LEAP_BOOM_WEATHER_SOURCE_PATCH_PASS');
