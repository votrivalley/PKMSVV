'use strict';
// Patch only the pinned clean/previously prepared native source. Every anchor
// must be unique. No save migration, no public release switch.
const fs=require('node:fs'),path=require('node:path');
function apply(root){
 function patch(rel,before,after){
  const file=path.join(root,rel),s=fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');
  if(s.split(before).length!==2)throw Error('Engine P0 anchor drift: '+rel+' '+before.slice(0,100));
  fs.writeFileSync(file,s.replace(before,after));
 }
 const oldEvict=[
 '  function evict(now) {',
 '    const old = [...sheets].filter(([, s]) => now - s.at > IDLE_MS).sort((a, b) => a[1].at - b[1].at);',
 '    const drop = old.slice(0, Math.max(sheets.size - Math.floor(MAX_SHEETS * 0.75), 0));',
 '    for (const [k, s] of drop) {',
 '      sheets.delete(k);',
 '      s.img.onload = s.img.onerror = null;',
 "      s.img.src = '';                 // suelta la imagen decodificada",
 '    }',
 '  }'].join('\n');
 const newEvict=[
 "  const LIVE_BYTES=256*1024*1024,LIVE_CHECK_MS=5000,LIVE_IDLE_MS=10000;",
 "  let evicted=0,lastTrim=null,lastPressure=null,lastPressureCheck=0;",
 "  function sheetBytes(s){",
 "    const w=whites.get(s.img);",
 "    return (s.ready?(s.img.naturalWidth||s.img.width||0)*(s.img.naturalHeight||s.img.height||0)*4:0)+(w?w.width*w.height*4:0);",
 "  }",
 "  function cacheStats(){",
 "    let ready=0,pending=0,failed=0,estimatedDecodedBytes=0;",
 "    for(const s of sheets.values()){",
 "      if(s.ready)ready++;else if(s.failed)failed++;else pending++;",
 "      estimatedDecodedBytes+=sheetBytes(s);",
 "    }",
 "    return {sheets:sheets.size,ready,pending,failed,estimatedDecodedBytes,evicted,lastTrim:lastTrim&&{...lastTrim},lastPressure:lastPressure&&{...lastPressure}};",
 "  }",
 "  function actorKeep(actors){",
 "    const keep=new Set();",
 "    for(const a of actors){for(const id of [a?.dex,a?.anim?.dex])if(Number.isInteger(id))keep.add(id);}",
 "    return keep;",
 "  }",
 "  function pruneIdle(now,target,keep,minAge=IDLE_MS,byteTarget=Infinity){",
 "    const old=[...sheets].filter(([k,s])=>(s.ready||s.failed)&&now-s.at>=minAge&&!keep.has(Number(k.split(\"/\")[0]))).sort((a,b)=>a[1].at-b[1].at);",
 "    let dropped=0,bytes=Number.isFinite(byteTarget)?cacheStats().estimatedDecodedBytes:0;",
 "    for(const [k,s] of old){",
 "      if(sheets.size<=target&&bytes<=byteTarget)break;",
 "      if(Number.isFinite(byteTarget))bytes-=sheetBytes(s);",
 "      // Release cache ownership only; do not invalidate independent Image handles.",
 "      sheets.delete(k);dropFlash(s.img);dropped++;evicted++;",
 "    }",
 "    return dropped;",
 "  }",
 "  function evict(now){pruneIdle(now,Math.floor(MAX_SHEETS*.75),new Set());}",
 "  // Soft byte budget: retain current actor species, pending loads and recently",
 "  // drawn sheets even if this means exceeding the target. Not a VRAM limit.",
 "  function trimPressure(actors=[],budget=LIVE_BYTES){",
 "    const before=cacheStats();",
 "    if(before.estimatedDecodedBytes>budget)releaseFlashes();",
 "    const dropped=before.estimatedDecodedBytes>budget?pruneIdle(Date.now(),Infinity,actorKeep(actors),LIVE_IDLE_MS,Math.floor(budget*.875)):0;",
 "    const after=cacheStats();",
 "    lastPressure={budget,before:before.estimatedDecodedBytes,after:after.estimatedDecodedBytes,dropped};",
 "    return {...lastPressure};",
 "  }",
 "  function maybeTrimPressure(now){",
 "    if(G.Game?.state!==\"playing\"||G.Rift?.inArena||now-lastPressureCheck<LIVE_CHECK_MS)return;",
 "    lastPressureCheck=now;",
 "    if(cacheStats().estimatedDecodedBytes<=LIVE_BYTES)return;",
 "    trimPressure([...(G.Game.everyone?.()||[]),...(G.EnemyMgr?.all?.()||[])]);",
 "  }",
 '  function trimScene(reason,actors=[]){',
 '    const keep=actorKeep(actors);',
 '    const before=cacheStats(),now=Date.now(),idleDropped=pruneIdle(now,0,keep);',
 '    // At menu exit, all combat actors have been released. Evict additional',
 '    // settled LRU entries above the existing soft budget; leave pending',
 '    // loads and active menu species untouched. Never invalidate Image.src.',
 '    const pressureDropped=reason==="menu"?pruneIdle(now,MAX_SHEETS,keep,0):0;',
 '    const unavoidable=[...sheets].filter(([k,s])=>(!s.ready&&!s.failed)||keep.has(Number(k.split("/")[0]))).length;',
 '    const after=cacheStats();',
 '    lastTrim={reason,dropped:idleDropped+pressureDropped,pressureDropped,before:before.sheets,after:after.sheets,keptSpecies:keep.size,budget:MAX_SHEETS,unavoidable};',
 '    return {...lastTrim};',
 '  }'].join('\n');
 patch('js/core/sprites.js',oldEvict,newEvict);
 // Check on cache hits too, since a long plateau may have no new requests.
 patch('js/core/sprites.js','      s.at = now;\n','      s.at = now;\n      maybeTrimPressure(now);\n');
 patch('js/core/sprites.js','    sheets.set(k, s);\n    return s;','    sheets.set(k, s);\n    maybeTrimPressure(now);\n    return s;');
 patch('js/core/sprites.js','drawShadow, Animator, ANIMS, get sheetCount()','drawShadow, Animator, ANIMS, cacheStats, trimScene, trimPressure, get sheetCount()');
 // Trim only after real scene transitions, never during the simulation loop.
 patch('js/game.js','    G.Audio.music(G.BIOME_MUSIC[0]);',
  "    G.Sprites.trimScene('run-start',G.Game.everyone());\n    G.Audio.music(G.BIOME_MUSIC[0]);");
 patch('js/game.js','      wanderers = CAST.map(dex => spawn(dex, true));\n    }\n\n    return { init, render, restore };',
  "      G.Hazards.clear(); G.Rift.reset(); G.Weather.clear(); G.EnemyMgr.clearStashP0();\n      wanderers = CAST.map(dex => spawn(dex, true));\n      G.Sprites.trimScene('menu',wanderers);\n    }\n\n    return { init, render, restore };");
 patch('js/systems/rift.js','    if (pl.bonds > 0) G.Game.offerBond();',
  "    G.Sprites.trimScene('rift-exit',[...G.Game.everyone(),...G.EnemyMgr.all()]);\n    if (pl.bonds > 0) G.Game.offerBond();");
 // Backdrop.restore is already the actual exit to menu and clears live
 // combat objects. Clear the abandoned Rift's parked actors there too,
 // without changing toUI's exact anchor consumed by later Web patches.
 patch('js/entities/enemy.js','    let stashed = null;',
  '    let stashed = null;\n    function clearStashP0(){stashed=null;}');
 // Expose the narrow reset independently of clear(), which may be used
 // inside live Rift transitions. Avoid erasing the active parked map.
 {
  const file=path.join(root,'js/entities/enemy.js');
  const source=fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');
  const candidate=source.match(/return\s*\{\s*clear,\s*all,/g);
  if(candidate?.length!==1)throw Error('EnemyMgr return anchor drift');
  fs.writeFileSync(file,source.replace(candidate[0],candidate[0]+' clearStashP0,'));
 }
 // In a guest fight only, bound visual-clock lead to the latest confirmed
 // host time. Host simulation, result countdown and older sessions unchanged.
 patch('js/systems/rift.js','    arena.t += dt;',
  '    arena.t = G.PKMSVVCoopRiftResync?.advanceClock?.(arena,dt) ?? (arena.t+dt);');
 // Bounded generated VFX canvas cache. Existing shape/palette code unchanged.
 patch('js/entities/vfx.js','  const cache = new Map();','  const cache = new Map(), CACHE_CAP=256;\n  let cacheEvicted=0;');
 patch('js/entities/vfx.js','    if (cv) return cv;','    if (cv) { cache.delete(k); cache.set(k,cv); return cv; }');
 patch('js/entities/vfx.js','    cache.set(k, cv);\n    return cv;',
  '    cache.set(k, cv);\n    if(cache.size>CACHE_CAP){cache.delete(cache.keys().next().value);cacheEvicted++;}\n    return cv;');
 patch('js/entities/vfx.js','return { PAL, SHAPES, draw, sprite, forMove, forType, isDir, spins, frames };',
  'return { PAL, SHAPES, draw, sprite, forMove, forType, isDir, spins, frames, cacheStats(){return {entries:cache.size,cap:CACHE_CAP,evicted:cacheEvicted,estimatedDecodedBytes:[...cache.values()].reduce((n,c)=>n+c.width*c.height*4,0)};} };');
 // Projectile body only: the separate hostile ground warning loop remains untouched.
 patch('js/entities/projectile.js','        angle, alpha: a, scale: p.r >= 8 ? 1.5 : 1,',
  '        angle, alpha: a * G.PKMSVVEngineP0.projectileAlpha(p), scale: p.r >= 8 ? 1.5 : 1,');
 patch('js/entities/projectile.js','ctx.globalAlpha=Math.min(1,(p.life-p.t)*4);',
  'ctx.globalAlpha=Math.min(1,(p.life-p.t)*4)*G.PKMSVVEngineP0.projectileAlpha(p);');
 // Ownership travels with cosmetic records, not the shared canvas or
 // hitbox. The explicit run wrapper covers native and ported move casts.
 patch('js/systems/combat.js','  function run(pl, m) {',
  '  function run(pl,m){return G.PKMSVVEngineP0.withOwner(pl,()=>runMoveVisual(pl,m));}\n  function runMoveVisual(pl, m) {');
 patch('js/entities/fx.js','parts.push({ x, y, vx:',
  'parts.push({ pkmsvvVisualRole:G.PKMSVVEngineP0.activeRole, x, y, vx:');
 patch('js/entities/fx.js','sprites.push({ shape, pal, x, y, vx:',
  'sprites.push({ pkmsvvVisualRole:G.PKMSVVEngineP0.activeRole, shape, pal, x, y, vx:');
 patch('js/entities/fx.js','slashes.push({ x, y, angle, radius, arc, pal,',
  'slashes.push({ pkmsvvVisualRole:G.PKMSVVEngineP0.activeRole, x, y, angle, radius, arc, pal,');
 patch('js/entities/fx.js','beams.push({ x, y, angle, len, width, pal:',
  'beams.push({ pkmsvvVisualRole:G.PKMSVVEngineP0.activeRole, x, y, angle, len, width, pal:');
 patch('js/entities/fx.js','    ctx.rotate(a);\n    ctx.globalAlpha = step(k);',
  '    ctx.rotate(a);\n    ctx.globalAlpha = step(k)*G.PKMSVVEngineP0.visualAlpha(b.pkmsvvVisualRole);');
 patch('js/entities/fx.js','    const n = Math.max(8, Math.ceil(r * half * 2 / PX));\n    ctx.globalAlpha = step(k);',
  '    const n = Math.max(8, Math.ceil(r * half * 2 / PX));\n    ctx.globalAlpha = step(k)*G.PKMSVVEngineP0.visualAlpha(s.pkmsvvVisualRole);');
 patch('js/entities/fx.js','      ctx.globalAlpha = step(1 - p.t / p.life);',
  '      ctx.globalAlpha = step(1 - p.t / p.life)*G.PKMSVVEngineP0.visualAlpha(p.pkmsvvVisualRole);');
 patch('js/entities/fx.js','angle: s.angle, scale: s.scale, alpha: s.fade ? step(k) : 1,',
  'angle: s.angle, scale: s.scale, alpha: (s.fade ? step(k) : 1)*G.PKMSVVEngineP0.visualAlpha(s.pkmsvvVisualRole),');
 patch('js/entities/projectile.js','G.FX.trail(p.vis.trail, p.vis.pal, p.x, p.y - G.LIFT, p.vx, p.vy);',
  'G.PKMSVVEngineP0.withProjectile(p,()=>G.FX.trail(p.vis.trail, p.vis.pal, p.x, p.y - G.LIFT, p.vx, p.vy));');
 // Native friendly field artwork only. Port fields handle their own draw
 // paths and remain unchanged until each family has a verified owner hook.
 {
  const file=path.join(root,'js/systems/combat.js');
  const source=fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');
  const start=source.indexOf('  function drawGroundFields(ctx) {');
  const end=source.indexOf('  function drawAirFields(ctx) {',start);
  if(start<0||end<0)throw Error('Native ground fields anchor');
  let part=source.slice(start,end),n=0;
  part=part.replace(/ctx\.globalAlpha = ([^;\n]+);/g,(_,a)=>{n++;return 'ctx.globalAlpha = ('+a+')*G.PKMSVVEngineP0.fieldAlpha(f);';});
  if(n!==11)throw Error('Native field alpha count drift '+n);
  fs.writeFileSync(file,source.slice(0,start)+part+source.slice(end));
 }
 patch('js/systems/combat.js','{ scale: 1.5, angle: Math.atan2(170, -40), frame: Math.floor(now * 12) });',
  '{ scale: 1.5, alpha:G.PKMSVVEngineP0.fieldAlpha(f), angle: Math.atan2(170, -40), frame: Math.floor(now * 12) });');
 patch('js/systems/combat.js','{ scale: 1.5, alpha: fade, frame: Math.floor(now * 8) });',
  '{ scale: 1.5, alpha: fade*G.PKMSVVEngineP0.fieldAlpha(f), frame: Math.floor(now * 8) });');
 // A Fusion ring is explicitly identified as allied attack decoration.
 // No shared FX.ring wrapper: the boss telegraph path stays opaque.
 patch('js/ui/pkmsvv-bond-fusion.js','function ringColor(color){',
  'function ringColor(color,p){');
 patch('js/ui/pkmsvv-bond-fusion.js','const alpha=G.PKMSVVHordePerformance?.allyAlpha?.(1)??1;',
  'const alpha=(G.PKMSVVHordePerformance?.allyAlpha?.(1)??1)*G.PKMSVVEngineP0.visualAlpha(G.PKMSVVEngineP0.ownerRole(p));');
 patch('js/ui/pkmsvv-bond-fusion.js','ringColor(r.color),.45,4);G.FX?.burst?.(e.x,e.y,r.color,8,100);',
  'ringColor(r.color,p),.45,4);G.PKMSVVEngineP0.withOwner(p,()=>G.FX?.burst?.(e.x,e.y,r.color,8,100));');
 // Player-owned 3DS fields are drawn through independent adapters that
 // assign their own absolute globalAlpha. Scope each identified decoration
 // individually; keep Substitute silhouettes and shared warning rings intact.
 const portDecorations={
  'pkmsvv-3ds-combat-families.js':['0.22','0.82','0.36','0.87','0.55','fade*0.32','fade*0.7','fade*0.16'],
  'pkmsvv-3ds-combat-stage3.js':['k','.22'],
  'pkmsvv-3ds-combat-stage5.js':['.32'],
  'pkmsvv-3ds-charge-stage8.js':['.2+.55*progress'],
  'pkmsvv-3ds-combat-stage10.js':['alpha','.85']
 };
 for(const [file,values] of Object.entries(portDecorations)){
  const rel='js/systems/'+file;
  for(const v of values)patch(rel,'ctx.globalAlpha='+v+';','ctx.globalAlpha=('+v+')*G.PKMSVVEngineP0.fieldAlpha(f);');
 }
 // Delayed port field ticks (including charge's real beam callback) emit
 // native particles after the initial cast scope has ended. Propagate the
 // explicitly friendly field's owner only for this synchronous update.
 // The scope never modifies gameplay callbacks, warning rings or damage text.
 patch('js/systems/combat.js','const finished=G.PKMSVV3DSCombatFX.update(f,dt,{',
  'const finished=G.PKMSVVEngineP0.withOwner(f.owner,()=>G.PKMSVV3DSCombatFX.update(f,dt,{');
 patch('js/systems/combat.js','beam:(owner,m)=>beam(owner,m)\n        });',
  'beam:(owner,m)=>beam(owner,m)\n        }));');
 // Native Hazards are hostile attack notices, including network-replayed
 // hazards and Judgment. Only post-warning detonation particles/beams inherit
 // enemy opacity; draw(), impact rings, collision, damage and audio unchanged.
 patch('js/systems/hazards.js','        detonate(h);',
  "        G.PKMSVVEngineP0.withRole('enemy',()=>detonate(h));");
 // Preserve a species' real learnset during a temporary Mega type change.
 // Damage fit notes and weighting still use live transformed stats.
 patch('js/systems/levelup.js','G.Moves.poolFor(pl.mon).filter(id =>',
  'G.Moves.poolFor(G.PKMSVVEngineP0.learnsetMon(pl)).filter(id =>');
 // Mega weather now lives in the actual controller as an optional pilot hook.
 // No gameplay movement flags while a real opacity range owns a key.
 patch('js/core/input.js','    const c = code(e);\n    if (!down.has(c)) pressed.add(c);',
  "    const c = code(e);\n    if(e.target?.matches?.('input[data-p0-opacity-role]')&&['arrowleft','arrowright','arrowup','arrowdown','home','end','pageup','pagedown','tab'].includes(c))return;\n    if (!down.has(c)) pressed.add(c);");
 // The native graphics tab rebuilds on navigation; mount only there, after wire.
 patch('js/ui/settings-ui.js','    wire(box);','    wire(box);\n    if(tab==="gfx")G.PKMSVVEngineP0.mount(box);');
 const runtime=path.join(__dirname,'../src/pkmsvv-engine-p0.js');
 fs.copyFileSync(runtime,path.join(root,'js/core/pkmsvv-engine-p0.js'));
 patch('dev.html','<script defer src="js/core/settings.js"></script>',
  '<script defer src="js/core/settings.js"></script>\n<script defer src="js/core/pkmsvv-engine-p0.js"></script>');
}
if(require.main===module)apply(process.argv[2]||path.join(__dirname,'../vendor/pokesurvivor'));
module.exports={apply};
