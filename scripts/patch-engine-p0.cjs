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
 '  let evicted=0,lastTrim=null;',
 '  function cacheStats(){',
 '    let ready=0,pending=0,failed=0,estimatedDecodedBytes=0;',
 '    for(const s of sheets.values()){',
 '      if(s.ready){ready++;estimatedDecodedBytes+=(s.img.naturalWidth||s.img.width||0)*(s.img.naturalHeight||s.img.height||0)*4;}',
 '      else if(s.failed)failed++;else pending++;',
 '      const w=whites.get(s.img);if(w)estimatedDecodedBytes+=w.width*w.height*4;',
 '    }',
 '    return {sheets:sheets.size,ready,pending,failed,estimatedDecodedBytes,evicted,lastTrim:lastTrim&&{...lastTrim}};',
 '  }',
 '  function pruneIdle(now,target,keep){',
 '    const old=[...sheets].filter(([k,s])=>(s.ready||s.failed)&&now-s.at>IDLE_MS&&!keep.has(Number(k.split("/")[0]))).sort((a,b)=>a[1].at-b[1].at);',
 '    let dropped=0;',
 '    for(const [k,s] of old.slice(0,Math.max(0,sheets.size-target))){',
 '      // Do not blank an Image that an independent menu/preview still holds.',
 '      // Remove our own references; browser decides when decoded storage is reclaimed.',
 '      sheets.delete(k);whites.delete(s.img);dropped++;evicted++;',
 '    }',
 '    return dropped;',
 '  }',
 '  function evict(now){pruneIdle(now,Math.floor(MAX_SHEETS*.75),new Set());}',
 '  function trimScene(reason,actors=[]){',
 '    const keep=new Set();',
 '    for(const a of actors){for(const id of [a?.dex,a?.anim?.dex])if(Number.isInteger(id))keep.add(id);}',
 '    const before=cacheStats(),dropped=pruneIdle(Date.now(),0,keep),after=cacheStats();',
 '    lastTrim={reason,dropped,before:before.sheets,after:after.sheets,keptSpecies:keep.size};',
 '    return {...lastTrim};',
 '  }'].join('\n');
 patch('js/core/sprites.js',oldEvict,newEvict);
 patch('js/core/sprites.js','drawShadow, Animator, ANIMS, get sheetCount()','drawShadow, Animator, ANIMS, cacheStats, trimScene, get sheetCount()');
 // Trim only after real scene transitions, never during the simulation loop.
 patch('js/game.js','    G.Audio.music(G.BIOME_MUSIC[0]);',
  "    G.Sprites.trimScene('run-start',G.Game.everyone());\n    G.Audio.music(G.BIOME_MUSIC[0]);");
 patch('js/game.js','      wanderers = CAST.map(dex => spawn(dex, true));\n    }\n\n    return { init, render, restore };',
  "      wanderers = CAST.map(dex => spawn(dex, true));\n      G.Sprites.trimScene('menu',wanderers);\n    }\n\n    return { init, render, restore };");
 patch('js/systems/rift.js','    if (pl.bonds > 0) G.Game.offerBond();',
  "    G.Sprites.trimScene('rift-exit',[...G.Game.everyone(),...G.EnemyMgr.all()]);\n    if (pl.bonds > 0) G.Game.offerBond();");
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
 // The native graphics tab rebuilds on navigation; mount only there, after wire.
 patch('js/ui/settings-ui.js','    wire(box);','    wire(box);\n    if(tab==="gfx")G.PKMSVVEngineP0.mount(box);');
 const runtime=path.join(__dirname,'../src/pkmsvv-engine-p0.js');
 fs.copyFileSync(runtime,path.join(root,'js/core/pkmsvv-engine-p0.js'));
 patch('dev.html','<script defer src="js/core/settings.js"></script>',
  '<script defer src="js/core/settings.js"></script>\n<script defer src="js/core/pkmsvv-engine-p0.js"></script>');
}
if(require.main===module)apply(process.argv[2]||path.join(__dirname,'../vendor/pokesurvivor'));
module.exports={apply};
