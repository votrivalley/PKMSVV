'use strict';
// Applied after the native pause/forget patches and before Engine P0.
// One input sample, network flush and render per frame, including at 10 Hz.
module.exports=function apply(patch){
 const game='js/game.js',fx='js/entities/fx.js',sprites='js/core/sprites.js';
 patch(game,'    const baseDt = Math.min(1 / 30, real);',`    const baseDt = Math.max(0, Math.min(state === 'playing' && !document.hidden ? 0.1 : 1 / 30, real));`);
 patch(game,'    if (state === "playing" && battleSpeedK > 1) authorizedExtraTime += baseDt * (battleSpeedK - 1);',
  '    // Account for speed only on steps actually simulated.');
 patch(game,"    if (state === 'playing' && !G.PKMSVVForgetSkill?.blocksSolo?.()) update(dt);",`    if (state === 'playing' && !G.PKMSVVForgetSkill?.blocksSolo?.()) {
      // Split long frames without replaying button edges or queuing debt on resume.
      const steps = Math.max(1, Math.ceil(baseDt * 30));
      const stepDt = dt / steps;
      for (let i = 0; i < steps; i++) {
        if (i && (state !== 'playing' || G.PKMSVVForgetSkill?.blocksSolo?.())) break;
        if (battleSpeedK > 1) authorizedExtraTime += baseDt / steps * (battleSpeedK - 1);
        update(stepDt);
      }
    }`);
 // Stable in-place compaction avoids shifting an entire effect list for
 // every expired particle. Preserve drawing order and all original physics.
 for(const [list,key,last] of [['parts','p','p.vx *= k; p.vy *= k;'],['sprites','s','if (s.spin) s.angle += s.spin * dt;'],['texts','t','t.y += t.vy * dt; t.vy *= 0.94;']]){
  patch(fx,`    for (let i = ${list}.length - 1; i >= 0; i--) {
      const ${key} = ${list}[i];
      ${key}.t += dt;
      if (${key}.t >= ${key}.life) { ${list}.splice(i, 1); continue; }`,`    let ${list}Kept = 0;
    for (let i = 0; i < ${list}.length; i++) {
      const ${key} = ${list}[i];
      ${key}.t += dt;
      if (${key}.t >= ${key}.life) continue;
      ${list}[${list}Kept++] = ${key};`);
  patch(fx,'      '+last+'\n    }','      '+last+'\n    }\n    '+list+'.length = '+list+'Kept;');
 }
 // Keep the originals. White hit flashes are optional decoded copies.
 patch(sprites,'  const whites = new WeakMap();',`  let whites = new WeakMap(), flashCount = 0, flashBytes = 0, pressureUntil = 0;
  function dropFlash(img) {
    const copy = whites.get(img);
    if (copy) { flashBytes -= copy.width * copy.height * 4; whites.delete(img); flashCount--; }
  }
  function releaseFlashes() {
    whites = new WeakMap(); flashCount = flashBytes = 0; pressureUntil = Date.now() + 10000;
  }`);
 patch(sprites,"    c = document.createElement('canvas');\n    c.width = img.width; c.height = img.height;\n    const x = c.getContext('2d');",`    const bytes = img.width * img.height * 4;
    const limit = (G.Settings?.touch ? 8 : 24) * 1024 * 1024;
    if (Date.now() < pressureUntil || !bytes || bytes > limit) return img;
    if (flashBytes + bytes > limit || flashCount >= 96) {
      releaseFlashes();
      return img;
    }
    try {
      c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const x = c.getContext('2d');
      if (!x || x.isContextLost?.()) { releaseFlashes(); return img; }`);
 patch(sprites,'    whites.set(img, c);\n    return c;',`      whites.set(img, c); flashCount++; flashBytes += bytes;
      return c;
    } catch (_) { releaseFlashes(); return img; }`);
 patch(sprites,'return { PX, meta, hasShiny, hovers, white,','return { get graphicsPressure(){return pressureUntil>0 && Date.now()<pressureUntil;}, releaseFlashes, PX, meta, hasShiny, hovers, white,');
 patch(fx,'  const q = () => G.Settings.fx;', '  const q = () => G.Sprites.graphicsPressure ? 0 : G.Settings.fx;');
 const vfx='js/entities/vfx.js';
 patch(vfx,'  const cache = new Map();', '  let retrySpriteAt = 0;\n  const cache = new Map();');
 patch(vfx,'    const P = grid(S.w, S.h);','    if (retrySpriteAt && Date.now() < retrySpriteAt) return null;\n    const P = grid(S.w, S.h);');
 patch(vfx,"    const c = cv.getContext('2d');",`    let c;
    try { c = cv.getContext('2d'); } catch (_) { c = null; }
    if (!c || c.isContextLost?.()) { retrySpriteAt = Date.now()+1000; G.Sprites.releaseFlashes(); return null; }`);
 patch(vfx,'    ctx.drawImage(cv, -S.w * k / 2, -S.h * k / 2, S.w * k, S.h * k);',`    if (cv) ctx.drawImage(cv, -S.w * k / 2, -S.h * k / 2, S.w * k, S.h * k);
    else {
      // A visible projectile proxy is safer than a missing sprite.
      ctx.fillStyle = (PAL[pal] || PAL.normal)[2];
      ctx.fillRect(-S.w*k/4,-S.h*k/4,S.w*k/2,S.h*k/2);
    }`);
 // Keep terrain generation independent from transient GPU canvas pressure.
 patch('js/world/tiles.js',"    const c = cv.getContext('2d');",`    let c = cv.getContext('2d', {willReadFrequently: !!G.Sprites.graphicsPressure});
    if (!c || c.isContextLost?.()) {
      G.Sprites.releaseFlashes();
      const retry = document.createElement('canvas');
      retry.width = w; retry.height = h;
      c = retry.getContext('2d', {willReadFrequently:true});
    }`);
 patch('js/world/tiles.js','canvas() { c.putImageData(img, 0, 0); return cv; }','canvas() { c.putImageData(img, 0, 0); return c.canvas; }');
 patch('js/world/world.js','    const B = G.Tiles.BIOMES[biome];\n    const lava =',`    if (G.Sprites.graphicsPressure) return; // skip glints only, never ground tiles
    const B = G.Tiles.BIOMES[biome];
    const lava =`);
};
