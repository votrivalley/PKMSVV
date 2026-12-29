'use strict';

/**
 * Patch a clean, pinned upstream checkout. Exact-match anchors fail closed.
 * Added Pokemon evolution uses independently catalogued offline PokeAPI rules.
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const project = path.join(__dirname, '..');
const game = path.join(project, 'vendor', 'pokesurvivor');
const cfg = JSON.parse(fs.readFileSync(path.join(project, 'config', 'gameplay.json'), 'utf8'));

if (!fs.existsSync(path.join(game, 'dev.html')) || !fs.existsSync(path.join(game, 'LICENSE-NONCOMMERCIAL.md'))) {
  throw new Error('Chưa có mã nguồn gốc tại vendor/pokesurvivor. Hãy clone upstream theo README.');
}
function num(value, min, max, label, integer = false) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
    throw new Error('Cấu hình không hợp lệ: ' + label + ' (phải trong khoảng ' + min + '–' + max + ')');
  }
  return value;
}
const hp = num(cfg.player.hpMultiplier, .5, 3, 'player.hpMultiplier');
const atk = num(cfg.player.damageMultiplier, .5, 4, 'player.damageMultiplier');
const speed = num(cfg.player.speedMultiplier, .5, 2, 'player.speedMultiplier');
const cap = num(cfg.enemies.maxAlive, 16, 300, 'enemies.maxAlive', true);
const density = num(cfg.enemies.density, .05, 1, 'enemies.density');
const enemyDmg = num(cfg.enemies.damageMultiplier, .2, 5, 'enemies.damageMultiplier');
const xp = num(cfg.enemies.xpMultiplier, .2, 12, 'enemies.xpMultiplier');
const coins = num(cfg.progression.startingCoins, 0, 100000, 'progression.startingCoins', true);
const wild = num(cfg.shiny.wildDenominator, 1, 20000, 'shiny.wildDenominator', true);
const gachaPercent = num(cfg.shiny.gachaPercent ?? 100 / cfg.shiny.gachaDenominator, 0.01, 100, 'shiny.gachaPercent');

function patch(rel, before, after) {
  const file = path.join(game, rel);
  const original = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const parts = original.split(before);
  if (parts.length !== 2) throw new Error('Không tìm thấy chính xác một vị trí cần chỉnh trong ' + rel + ': ' + before);
  fs.writeFileSync(file, parts.join(after), 'utf8');
}
// Native Pause owns Escape before any legacy back listener; insert at the
// original input module's first keydown registration.
patch('js/core/input.js', "  addEventListener('keydown', e => {", "  // First capture listener, before legacy menu/back listeners. A pause\n  // Escape belongs to Resume, regardless of the focused button, and must\n  // never leak to a generic Back, Quit or the simulation's next-frame tap.\n  let pkmsvvPauseBackHeld = false;\n  addEventListener('keydown', e => {\n    if (e.key !== 'Escape' && e.code !== 'Escape') return;\n    if (e.altKey || e.ctrlKey || e.metaKey) return;\n    if (pkmsvvPauseBackHeld) {\n      e.preventDefault(); e.stopImmediatePropagation(); return;\n    }\n    const root = document.getElementById('scr-pause');\n    const nav = G.PKMSVVModalNavQA;\n    const resume = document.getElementById('btn-resume');\n    if (!root || root.classList.contains('hidden') || root.hidden ||\n        !resume || resume.disabled || G.SettingsUI?.isOpen ||\n        (G.Game?.state !== 'paused' && !(G.Game?.state === 'playing' && G.Coop?.active))) return;\n    // A real child/foreground dialog (Settings, Resonance, confirm, etc.)\n    // keeps its own Back action. Never resume underneath one.\n    const top = nav?.active?.();\n    if (top && top !== root) return;\n    e.preventDefault(); e.stopImmediatePropagation();\n    pkmsvvPauseBackHeld = true;\n    down.delete('escape'); pressed.delete('escape');\n    if (!e.repeat) resume.click();\n  }, true);\n  addEventListener('keyup', e => {\n    if (!pkmsvvPauseBackHeld || (e.key !== 'Escape' && e.code !== 'Escape')) return;\n    pkmsvvPauseBackHeld = false;\n    down.delete('escape'); pressed.delete('escape');\n    e.preventDefault(); e.stopImmediatePropagation();\n  }, true);\n  addEventListener('blur', () => { pkmsvvPauseBackHeld = false; });\n"+"  addEventListener('keydown', e => {");
// Owner-approved local/AI battle speed uses the real simulation clock,
// never debugSpeed. All existing debug/tamper detection remains active.
patch('js/game.js','  let frameDt = 0, speedK = 1;',
 '  let frameDt = 0, speedK = 1, battleSpeedK = 1, authorizedExtraTime = 0;');
patch('js/game.js','    runReal = performance.now(); tampered = false;',
 '    runReal = performance.now(); tampered = false; battleSpeedK = 1; authorizedExtraTime = 0;');
patch('js/game.js','    if (time > (performance.now() - runReal) / 1000 + 10) return false;',
 '    if (time > (performance.now() - runReal) / 1000 + authorizedExtraTime + 10) return false;');
patch('js/game.js','    const dt = Math.min(1 / 30, real) * speedK;',
 '    if (battleSpeedK !== 1 && G.PKMSVVRuntimeControlsQA?.canSpeed?.() !== true && G.PKMSVVRuntimeControlsQA?.speedOwnerSafe?.() !== true) battleSpeedK = 1;\n'+
 '    const baseDt = Math.min(1 / 30, real);\n'+
 '    const dt = baseDt * speedK * battleSpeedK;\n'+
 '    if (state === "playing" && battleSpeedK > 1) authorizedExtraTime += baseDt * (battleSpeedK - 1);');
patch('js/game.js','    debugSpeed(k) { if (k > 1) tampered = true; speedK = k; },',
 '    debugSpeed(k) { if (k > 1) tampered = true; speedK = k; },\n'+
 '    battleSpeed(k) { if (k !== 1 && ((k !== 1.5 && k !== 2) || (G.PKMSVVRuntimeControlsQA?.canSpeed?.() !== true && G.PKMSVVRuntimeControlsQA?.speedOwnerSafe?.() !== true))) return false; battleSpeedK = k; return true; },\n'+
 '    get battleSpeedMultiplier() { return battleSpeedK; },\n'+
 '    get battleSpeedExtraTime() { return authorizedExtraTime; },');
patch('js/entities/player.js', 'this.atkMul = perks.atkMul || 1;', 'this.atkMul = (perks.atkMul || 1) * ' + atk + ';');
patch('js/entities/player.js', 'this.spdMul = perks.spdMul || 1;', 'this.spdMul = (perks.spdMul || 1) * ' + speed + ';');
patch('js/entities/player.js', 'this.maxHp = mon.hp + (perks.hp || 0);', 'this.maxHp = Math.round((mon.hp + (perks.hp || 0)) * ' + hp + ');');
patch('js/systems/spawner.js', 'const CAP = 64, ELITE_FROM = 0.85;', 'const CAP = ' + cap + ', ELITE_FROM = 0.90;');
patch('js/systems/spawner.js', 'const DENSITY = 0.24, DMG_K = 2.4, XP_K = 5.6;', 'const DENSITY = ' + density + ', DMG_K = ' + enemyDmg + ', XP_K = ' + xp + ';');
patch('js/systems/spawner.js', 'const SHINY_RATE = 1 / 4096;', 'const SHINY_RATE = 1 / ' + wild + ';');

// PKMSVV v1.2 accessibility retune: no sudden difficulty cliff at 03:00.
// First three minutes remain 2/3 of the normal enemy rate. Gently restore
// from 03:00 to 10:00, including waves and event bursts. Later play is intact.
patch('js/systems/spawner.js',
  '  function rate(t) {\n    return (1.6 + t * 0.028 + Math.pow(t / 60, 1.6) * 0.5) * DENSITY;\n  }',
  '  const openingSpawnFactor = t => t <= 180 ? 2 / 3 : t >= 600 ? 1 : 2 / 3 + (t - 180) / 1260;\n' +
  '  function rate(t) {\n    return (1.6 + t * 0.028 + Math.pow(t / 60, 1.6) * 0.5) * DENSITY * openingSpawnFactor(t);\n  }');
patch('js/systems/spawner.js',
  'Math.round((14 + Math.floor(t / 22)) * G.Coop.scaleRate(players.length) * 0.4)',
  'Math.round((14 + Math.floor(t / 22)) * G.Coop.scaleRate(players.length) * 0.4 * openingSpawnFactor(t))');
patch('js/systems/spawner.js',
  'for (let i = 0; i < n && G.EnemyMgr.count < CAP + 10; i++) spawnOne(target, t, base + G.U.rand(-0.6, 0.6));',
  'for (let i = 0, amount = Math.round(n * openingSpawnFactor(t)); i < amount && G.EnemyMgr.count < CAP + 10; i++) spawnOne(target, t, base + G.U.rand(-0.6, 0.6));');

// Reduce excessively high mob HP (previously x3.3->x5 on top of run scaling).
// Enemy tiers, XP rewards, boss spawn schedule and meta upgrades are preserved.
patch('js/systems/spawner.js',
  '  const hpK = t => 3.3 + Math.min(1.7, t / 210);',
  '  const hpK = t => 1.65 + Math.min(1.55, Math.max(0, t) / 360);');
patch('js/systems/spawner.js',
  'const SUPPORT_MAX = 3, SUPPORT =',
  'const SUPPORT_MAX = 2, SUPPORT =');
patch('js/systems/spawner.js',
  'e.maxHp = e.hp = Math.round(e.maxHp * 1.6); e.dmg *= 1.25; e.xp = Math.round(e.xp * 1.6);',
  'const p = Math.min(1, Math.max(0, t / 600)); e.maxHp = e.hp = Math.round(e.maxHp * (1.2 + 0.4 * p)); e.dmg *= 1.1 + 0.15 * p; e.xp = Math.round(e.xp * (1.2 + 0.4 * p));');
patch('js/systems/spawner.js',
  'G.Coop.scaleHp(players.length) * (players.length > 1 ? 1.4 : 1)), true);',
  'G.Coop.scaleHp(players.length) * (players.length > 1 ? 1.4 : 1) * (t < 600 ? 0.8 + 0.2 * Math.max(0, t) / 600 : 1)), true);');
patch('js/systems/spawner.js',
  '    if (rollShiny(b.dex)) e.makeShiny();',
  '    if (t < 600) e.dmg *= 0.8 + 0.2 * Math.max(0, t) / 600;\n    if (rollShiny(b.dex)) e.makeShiny();');

patch('js/systems/gacha.js', 'const SHINY_RATE = 1 / 100;', 'const SHINY_RATE = ' + gachaPercent + ' / 100;');
patch('js/core/db.js', 'const START_COINS = 500;', 'const START_COINS = ' + coins + ';');
// All learned attacks now tick together, each keeping its independent cooldown.
patch('js/systems/combat.js',
  'for (const m of pl.activeGroup()) tickMove(dt, pl, m, now);',
  'for (const m of pl.moves) tickMove(dt, pl, m, now);');
patch('js/entities/player.js', 'this.maxMoves = 4;         // huecos',
  'this.maxMoves = 6;         // PKMSVV: all six skills automatically fire');
patch('js/game.js',
  "    for (let i = 0; i < 4; i++) {\n" +
  "      if (G.Input.tap('digit' + (i + 1)) || G.Input.tap('numpad' + (i + 1))) pl.setActive(i);\n" +
  "    }\n" +
  "    if (G.Input.tap('keyq')) pl.cycle(-1);\n" +
  "    if (G.Input.tap('keye') || G.Input.tap('tab')) pl.cycle(1);",
  '    // PKMSVV: all learned abilities autocast, with no manual switching.');
patch('js/ui/hud.js', 'const on = i === pl.active;', 'const on = Boolean(m);');
patch('js/ui/hud.js',
  "if (m) G.Touch.addButton(x, y, S, S, () => { if (G.Game.state === 'playing' && pl.active !== i) { pl.setActive(i); G.Audio.sfx('click'); } }, GAP / 2 + 3);",
  '// PKMSVV: all ability icons are passive cooldown indicators.');
patch('js/ui/hud.js', 'ctx.fillText(String(i + 1), x + 3, y + 10);',
  "ctx.fillText('AUTO', x + 3, y + 10);");
patch('js/ui/hud.js', '      if (on) {\n        ctx.font = F(700, 10);',
  '      if (on && i === 0) {\n        ctx.font = F(700, 10);');
require('./patch-rift-roster.cjs').install(game,project);
// Legendary resonance rewards multi-autocast builds: independent CDR,
// up to 8 learned moves, and +8% damage per rift for the first three wins.
patch('js/systems/rift.js',
  "      pl.bonds++;\n      G.FX.dmgText(pl.x, pl.y - pl.bodyH - 10, '¡Vínculo!', '#ff8ad8', true);",
  "      const reward = G.PKMSVVBalance.rewardRift(pl);\n" +
  "      G.FX.dmgText(pl.x, pl.y - pl.bodyH - 10, (G.I18n && G.I18n.lang === 'vi' ? 'Cộng hưởng huyền thoại ' : 'Legendary Resonance ') + reward.stacks + '/3', '#ff8ad8', true);");
// Six independently auto-casting moves must not drain six Life Orb fees
// in the same second. One 1% max-HP cost every 2 seconds of game time.
patch('js/entities/player.js',
  "    if (this.hasItem('lifeorb') && m.kind !== 'orbit' && m.kind !== 'trail' && !this.remote) {\n" +
  "      this.hp = Math.max(1, this.hp - Math.max(1, this.maxHp * 0.01));\n" +
  "    }",
  "    if (this.hasItem('lifeorb') && m.kind !== 'orbit' && m.kind !== 'trail' && m.kind !== 'buff' && !this.remote) {\n" +
  "      const now = G.Game.st.time;\n" +
  "      if (now >= (this._pkmsvvLifeOrbNext || 0)) {\n" +
  "        this.hp = Math.max(1, this.hp - Math.max(1, this.maxHp * 0.01));\n" +
  "        this._pkmsvvLifeOrbNext = now + 2;\n" +
  "      }\n" +
  "    }");

// Choice Band's old no-switch penalty no longer applies; rebalance.
patch('js/data/items.js',
  "desc: '+40% de daño, pero no puedes cambiar de movimiento.',\n" +
  "      on: p => { p.atkMul *= 1.4; }, off: p => { p.atkMul /= 1.4; }",
  "desc: '+25% sát thương, -15% tốc độ di chuyển.',\n" +
  "      on: p => { p.atkMul *= 1.25; p.spdMul *= 0.85; },\n" +
  "      off: p => { p.atkMul /= 1.25; p.spdMul /= 0.85; }");

// Keep the Life Orb tooltip truthful in Spanish and both supported languages.
patch('js/data/items.js',
  "desc: '+30% de daño, pero cada ataque te quita un poco de vida.'",
  "desc: '+30% de daño; pierde hasta un 1% de PS cada 2 s cuando ataca.'");

// Optional licensed audio tracks; the Capture Flag slot is ready for a future mode.
const musicNames = ['village','forest','cave','volcano','boss','rift','judgment','eggrush','capture_flag'];
const musicFiles = {};
const outMusic = path.join(game, 'assets', 'music-custom');
for (const name of musicNames) {
  for (const ext of ['.mp3', '.ogg', '.wav']) {
    const src = path.join(project, 'custom-music', name + ext);
    if (!fs.existsSync(src)) continue;
    fs.mkdirSync(outMusic, { recursive: true });
    fs.copyFileSync(src, path.join(outMusic, name + ext));
    musicFiles[name] = name + ext;
    console.log('PKMSVV custom music bundled: '+name+' -> '+name+ext);
    break;
  }
}
patch('js/core/audio.js',
  "let settings = { music: 0.55, sfx: 0.7, muted: false };",
  "let settings = { music: 0.55, sfx: 0.7, muted: false };\n" +
  "  const PKMSVV_CUSTOM_MUSIC = " + JSON.stringify(musicFiles) + ";\n" +
  "  let customAudio = null;");
patch('js/core/audio.js',
  "    if (wanted && !current) startSong(wanted);",
  "    if (wanted && !current && !customAudio) {\n" +
  "      if (PKMSVV_CUSTOM_MUSIC[wanted]) startCustomMusic(wanted);\n" +
  "      else startSong(wanted);\n" +
  "    }");
patch('js/core/audio.js',
  "  function applyVolumes() {\n    if (!ctx) return;",
  "  function applyVolumes() {\n" +
  "    if (customAudio) customAudio.volume = settings.muted ? 0 : Math.min(1, settings.music * 0.7);\n" +
  "    if (!ctx) return;");
patch('js/core/audio.js',
  "  /** Cambia de tema (con fundido). null = silencio. */\n  function music(name) {",
  "  function stopCustomMusic() {\n" +
  "    if (!customAudio) return;\n" +
  "    customAudio.pause(); customAudio.removeAttribute('src'); customAudio.load();\n" +
  "    customAudio = null;\n" +
  "  }\n" +
  "  function startCustomMusic(name) {\n" +
  "    const el = new Audio('assets/music-custom/' + PKMSVV_CUSTOM_MUSIC[name]);\n" +
  "    el.loop = true; el.preload = 'auto'; el.pkmsvvName = name;\n" +
  "    el.volume = settings.muted ? 0 : Math.min(1, settings.music * 0.7);\n" +
  "    customAudio = el;\n" +
  "    el.addEventListener('error', () => {\n" +
  "      if (customAudio === el) { console.warn('PKMSVV: custom music missing or unsupported:', el.src); stopCustomMusic(); if (wanted === name) startSong(name); }\n" +
  "    }, { once: true });\n" +
  "    el.play().catch((err) => {\n" +
  "      if (customAudio !== el || (err && (err.name === 'NotAllowedError' || err.name === 'AbortError'))) return;\n" +
  "      console.warn('PKMSVV: custom music playback error:', err);\n" +
  "    });\n" +
  "  }\n" +
  "  /** Cambia de tema (con fundido). null = silencio. */\n  function music(name) {");
patch('js/core/audio.js',
  "    stopCurrent();\n    if (name) startSong(name);",
  "    stopCurrent(); stopCustomMusic();\n" +
  "    if (name) { if (PKMSVV_CUSTOM_MUSIC[name]) startCustomMusic(name); else startSong(name); }");
patch('js/core/audio.js',
  "get track() { return current && current.name; }",
  "get track() { return customAudio ? customAudio.pkmsvvName : current && current.name; }");
// Only replace BGM for a supported mode when the corresponding OGG has been
// supplied. Otherwise preserve the original biome/boss/rift/judgment themes.
// Cướp Cờ is a future mode: current online modes are co-op, royale, eggrush.
{
 const original="    G.Audio.music(G.Judgment.active ? G.Judgment.music : G.Rift.inArena ? 'rift' : G.EnemyMgr.bossAlive() ? 'boss' : G.BIOME_MUSIC[biome % G.BIOME_MUSIC.length]);";
 const priority=[];
 if(musicFiles.capture_flag)priority.push("(G.Coop.active && ['ctf','captureflag','capture_flag'].includes(G.Social?.room?.mode)) ? 'capture_flag' : ");
 if(musicFiles.eggrush)priority.push("G.EggRush?.active ? 'eggrush' : ");
 if(priority.length)patch('js/game.js',original,original.replace('G.Audio.music(', 'G.Audio.music('+priority.join('')));
}



// Help new runs find a damaging second/third move before the first boss.
// Readying a golden evolution still takes priority over the early guarantee.
patch('js/systems/levelup.js',
  "    if (evo >= 0) { const c = pool.splice(evo, 1)[0]; used.add(c.key); picked.push(c); }",
  "    if (evo >= 0) { const c = pool.splice(evo, 1)[0]; used.add(c.key); picked.push(c); }\n" +
  "    if (pl.level <= 6 && pl.moves.filter(m => m.kind !== 'buff').length < 3 && picked.length < n) {\n" +
  "      const early = pool.findIndex(c => c.type === 'new' && G.Moves.BY_ID[c.key.slice(4)] && G.Moves.BY_ID[c.key.slice(4)].kind !== 'buff');\n" +
  "      if (early >= 0) { const card = pool.splice(early, 1)[0]; used.add(card.key); picked.push(card); }\n" +
  "    }");

// Rebalance all 103 simultaneous attacks AFTER source moves define G.Moves,
// before any run starts.  Buff duration/cooldown is upgraded explicitly.
const combatBalance = fs.readFileSync(path.join(project, 'src', 'pkmsvv-skill-balance.js'), 'utf8');
fs.writeFileSync(path.join(game, 'js','data','pkmsvv-skill-balance.js'), combatBalance, 'utf8');
patch('dev.html', '<script defer src="js/data/moves.js"></script>',
  '<script defer src="js/data/moves.js"></script>\n<script defer src="js/data/pkmsvv-skill-balance.js"></script>');
patch('js/systems/combat.js',
  "    if (m.kind === 'orbit') { orbit(pl, m, dt, now); return; }",
  "    if (m.kind === 'buff' && m.lvl >= m.def.maxLvl) {\n" +
  "      G.PKMSVVBalance.refreshBuff(pl, m);\n" +
  "      return;\n" +
  "    }\n" +
  "    if (m.kind === 'orbit') { orbit(pl, m, dt, now); return; }");
patch('js/systems/combat.js',
  'm.t = Math.max(0.05, m.cd * pl.cdMul);',
  'm.t = G.PKMSVVBalance.effectiveCooldown(pl, m);');
patch('js/entities/player.js',
  'b.n = Math.min(maxStacks, b.n + 1);',
  'b.n = 1; // PKMSVV: refreshed effect, never accumulated by auto-casting');
patch('js/systems/levelup.js',
  'apply: () => G.Moves.levelUp(m)',
  "apply: p => { G.Moves.levelUp(m); if (m.kind === 'buff') G.PKMSVVBalance.refreshBuff(p, m); }");
patch('js/ui/hud.js',
  "const cdOf = m => m.kind === 'orbit' ? 0 : G.U.clamp(m.t / (m.cd * pl.cdMul), 0, 1);",
  "const cdOf = m => m.kind === 'orbit' || (m.kind === 'buff' && m.lvl >= m.def.maxLvl) ? 0 :\n" +
  "      G.U.clamp(m.t / G.PKMSVVBalance.effectiveCooldown(pl, m), 0, 1);");
patch('js/ui/hud.js',
  "ctx.fillText('AUTO', x + 3, y + 10);",
  "if (m.kind === 'buff') ctx.fillText(m.lvl >= m.def.maxLvl ? 'MAX' : 'BUFF', x + 3, y + 10);\n" +
  "      else ctx.fillText('AUTO', x + 3, y + 10);\n" +
  "      if (m.kind === 'buff' && m.lvl < m.def.maxLvl) {\n" +
  "        const active = pl.buffs[m.stat] && pl.buffs[m.stat].n > 0;\n" +
  "        const seconds = active ? pl.buffs[m.stat].t : m.t;\n" +
  "        ctx.font = F(700, 8); ctx.textAlign = 'center';\n" +
  "        ctx.fillStyle = active ? '#a9ffbc' : '#ffce8a';\n" +
  "        ctx.fillText((active ? 'ON ' : 'OFF ') + Math.ceil(Math.max(0, seconds)) + 's', x + S / 2, y + S - 15);\n" +
  "      }");

// v0.6: active dash skills (never move the player without a deliberate press).
// Xbox X / PC F / mobile dedicated button. Other 99 skills stay fully automatic.
patch('js/systems/combat.js',
  "    if (m.kind === 'orbit') { orbit(pl, m, dt, now); return; }",
  "    if (G.PKMSVVDash.isActive(m)) { m.t = Math.max(0, (m.t || 0) - dt); return; }\n" +
  "    if (m.kind === 'orbit') { orbit(pl, m, dt, now); return; }");
patch("js/systems/combat.js",
  "  return { tick, resolve, ghostCast, ghostOrbit, updateFields, drawGroundFields, drawAirFields, clearFields,",
  "  function manualDash(pl, targetAngle) {\n    if (!pl || pl.dead || G.Game.state !== 'playing') return false;\n    const pick = G.PKMSVVDash.preview(pl,m=>G.PKMSVVDash.canTarget(pl,m,!Number.isFinite(targetAngle)));\n    if (!pick || !pick.ready) return false;\n    G.PKMSVVDash.consume(pl,pick);\n    const m=pick.move;\n    m.t = G.PKMSVVBalance.effectiveCooldown(pl,m);\n    pl.cast(m);\n    if (G.Coop.active) G.Coop.cast(pl,m);\n    m.castAt = performance.now();\n    run(pl,m);\n    return true;\n  }\n  return { tick, manualDash, resolve, ghostCast, ghostOrbit, updateFields, drawGroundFields, drawAirFields, clearFields,");
const dashQueueSrc=fs.readFileSync(path.join(project,'src','pkmsvv-dash-queue.js'),'utf8');
fs.writeFileSync(path.join(game,'js','systems','pkmsvv-dash-queue.js'),dashQueueSrc,'utf8');
patch("dev.html",
  "<script defer src=\"js/systems/combat.js\"></script>",
  "<script defer src=\"js/systems/pkmsvv-dash-queue.js\"></script>\n<script defer src=\"js/systems/combat.js\"></script>");
patch('js/game.js',
  "    if (state !== 'playing' || !pl) return;\n    // PKMSVV: all learned abilities autocast, with no manual switching.",
  "    if (state !== 'playing' || !pl) return;\n" +
  "    if (G.Input.tap(G.PKMSVVDash.inputKey()) || G.Input.tap('pkmsvv-active-skill')) G.Combat.manualDash(pl);\n" +
  "    // PKMSVV: all learned abilities autocast, with no manual switching.");
patch('js/game.js','recogidas: pl.coins','recogidas: pl.coins + (pl.personalLevelCoins || 0)');
patch('js/core/gamepad.js',"    if (el.matches('input, select, textarea')) { el.focus(); return; }",
 "    if(el.id==='pkmsvv-settings-autopick'){el.click();return;}\n    if (el.matches('input, select, textarea')) { el.focus(); return; }");
patch('js/core/gamepad.js',
  "  return {\n    poll, rumble,",
  "  return {\n    poll, rumble,\n    focusFirst() { const opts = candidates(); if (opts.length) setFocus(firstOf(opts)); },");
patch('js/core/gamepad.js',
  "      if (hit(BT.LB) || hit(BT.LT)) G.Input.virtual('keyq');\n" +
  "      if (hit(BT.RB) || hit(BT.RT)) G.Input.virtual('keye');",
  "      // PKMSVV: X activates a learned dash. LB/RB no longer cycle attacks.\n" +
  "      if (hit(BT.X)) G.Input.virtual('keyf');");
patch("js/ui/hud.js",
  "    // ---------- vínculo guardado (aún no hay dos movimientos sueltos) ----------",
  "    // PKMSVV manual skill: preview uses the SAME queue as the F/X activation.\n    const manual = G.PKMSVVDash.preview(pl,m=>G.PKMSVVDash.canTarget(pl,m));\n    if (manual) {\n      const x = w - 90 - sa.right, y = h - 174 - sa.bottom, size = 64;\n      const m = manual.move, ready = manual.ready;\n      roundRect(ctx, x, y, size, size, 14);\n      ctx.fillStyle = ready ? '#1b6590' : 'rgba(13,29,54,.87)'; ctx.fill();\n      ctx.lineWidth = 2; ctx.strokeStyle = ready ? '#53e1ff' : '#59718f'; ctx.stroke();\n      G.Icons.draw(ctx, 'move:' + m.id, x + 14, y + 7, 36);\n      ctx.textAlign = 'center'; ctx.fillStyle = '#fff';\n      ctx.font = F(700, 10);\n      const moveName=G.T(m.name, 'move');\n      ctx.fillText(moveName.length > 12 ? moveName.slice(0, 11) + '…' : moveName,x + size / 2,y - 7);\n      ctx.font = F(800, 10);\n      ctx.fillText(ready ? 'F / X' : manual.remaining>0?manual.remaining.toFixed(1)+'s':G.T('Sin objetivo'),x+size/2,y+57);\n      if (manual.total > 1) {\n        ctx.font=F(700, 10);ctx.fillStyle='#a8eefe';\n        ctx.fillText((manual.index+1)+'/'+manual.total,x+size/2,y+size+13);\n      }\n      if(touch) G.Touch.addButton(x,y,size,size,()=>G.Combat.manualDash(pl),4);\n    }\n    // ---------- vínculo guardado (aún no hay dos movimientos sueltos) ----------");
patch("js/ui/hud.js",
  "      if (m.kind === 'buff') ctx.fillText(m.lvl >= m.def.maxLvl ? 'MAX' : 'BUFF', x + 3, y + 10);",
  "      if (G.PKMSVVDash.isActive(m)) { ctx.font = F(800, 7); ctx.fillText(G.T('Activa'), x + 3, y + 10); }\n      else if (m.kind === 'buff') ctx.fillText(m.lvl >= m.def.maxLvl ? 'MAX' : 'BUFF', x + 3, y + 10);");
patch("js/ui/hud.js",
  "ctx.strokeStyle = fused ? BOND : m && m.evolved ? '#ffd23f' : on ? col : 'rgba(140,170,210,.22)';",
  "ctx.strokeStyle = m && G.PKMSVVDash.isActive(m) ? '#53e1ff' : fused ? BOND : m && m.evolved ? '#ffd23f' : on ? col : 'rgba(140,170,210,.22)';");
patch("js/systems/levelup.js",
  "tag: G.U.TYPE_NAME[d.type] + (d.cat ? ' · ' + G.Stats.NAME[d.cat] : ''),",
  "tag: G.U.TYPE_NAME[d.type] + ' · ' + (G.PKMSVVDash.isActive(d) ? G.T('Habilidad activa') + ' (F/X)' : d.kind === 'buff' ? G.T('Potenciador automático') : G.T('Habilidad automática')) + (d.cat ? ' · ' + G.Stats.NAME[d.cat] : ''),");
patch("js/ui/run-ui.js",
  "const cat = m.cat ? `<span class=\"tag-chip\" style=\"background:${col}\">${G.Stats.NAME[m.cat]}</span>` : '<span class=\"sub\">Mejora</span>';",
  "const cat = `<span class=\"tag-chip\" style=\"background:${G.PKMSVVDash.isActive(m) ? '#168bc0' : col}\">${G.T(G.PKMSVVDash.isActive(m) ? 'Habilidad activa' : m.kind === 'buff' ? 'Potenciador automático' : 'Habilidad automática')}</span>`;");
patch('js/ui/settings-ui.js',
  "        + toggle('gamepad', 'Usar mando', 'Moverte, cambiar de ataque y manejar los menús con el mando.')",
  "        + toggle('gamepad', 'Usar mando', 'Moverte, activar habilidades especiales y manejar los menús con el mando.')");
patch('js/ui/settings-ui.js',
  '             <div><span class="padkey">LB</span> / <span class="padkey">RB</span></div><span>ataque anterior / siguiente</span>',
  '             <div><span class="padkey">X (Xbox) / □ (PlayStation)</span></div><span>activar movimiento especial (si lo has aprendido)</span>');
patch('js/ui/settings-ui.js',
  'Toca un ataque de abajo para cambiarlo y el botón de arriba a la derecha para pausar.',
  'Todos los ataques se lanzan automáticamente; el botón especial aparece si aprendes una embestida. Pulsa el botón de arriba a la derecha para pausar.');
patch('js/ui/settings-ui.js',
  '             <div><kbd>1</kbd>–<kbd>4</kbd> o clic en el icono</div><span>elegir ataque</span>\n' +
  '             <div><kbd>Q</kbd> / <kbd>E</kbd></div><span>ataque anterior / siguiente</span>',
  '             <div><kbd>F</kbd></div><span>activar movimiento especial (si lo has aprendido)</span>');
// The owner approved these v1.1 release notes in both languages.
patch('js/data/changelog.js', 'G.CHANGELOG = [', 'G.CHANGELOG = [');
fs.copyFileSync(path.join(project, 'src', 'pkmsvv-changelog-v11.js'),
  path.join(game, 'js', 'data', 'changelog.js'));
// Prepend the additive v1.2 entry. The full owner-approved v1.1 source is intact.
fs.appendFileSync(path.join(game,'js','data','changelog.js'),
  '\n' + fs.readFileSync(path.join(project,'src','pkmsvv-changelog-v12.js'),'utf8'),'utf8');
fs.appendFileSync(path.join(game,'js','data','changelog.js'),
  '\n' + fs.readFileSync(path.join(project,'src','pkmsvv-changelog-v121.js'),'utf8'),'utf8');
fs.appendFileSync(path.join(game,'js','data','changelog.js'),
  '\n' + fs.readFileSync(path.join(project,'src','pkmsvv-changelog-v14.js'),'utf8'),'utf8');
// Latest 1.5 features: Chapter 3 egg companions and Web Egg Rush.
fs.appendFileSync(path.join(game,'js','data','changelog.js'),
  '\n' + fs.readFileSync(path.join(project,'src','pkmsvv-changelog-v15.js'),'utf8'),'utf8');
// Replace the public in-game feed with complete bilingual version milestones.
fs.appendFileSync(path.join(game,'js','data','changelog.js'),
  '\n'+fs.readFileSync(path.join(project,'src','pkmsvv-changelog-history.js'),'utf8'),'utf8');
// Upstream news renderer assumes its first language is Spanish. PKMSVV release
// entries are explicitly [Vietnamese, English]; choose the correct text instead
// of feeding approved release notes through automatic fragment translation.
patch('js/ui/news-ui.js',
  "    const text = pair => G.I18n.lang === 'es' ? pair[0]\n" +
  "      : G.I18n.lang === 'en' || !G.I18n.has(pair[0]) ? pair[1] : G.T(pair[0]);",
  "    const text = pair => G.I18n.lang === 'vi' ? pair[0] : pair[1];");
// v1.2 title credit and changelog button are bilingual, not i18n fragments.
patch('js/ui/news-ui.js', "    b.innerHTML = G.Icons.html('book', 18) + ' <span>Novedades</span><i class=\"dot\"></i>';",
  "    b.innerHTML = G.Icons.html('book', 18) + ' <span translate=\"no\">' + (G.I18n.lang === 'vi' ? 'Có gì mới: 1.4' : \"What's New: 1.4\") + '</span><i class=\"dot\"></i>';\n    const splash = typeof document === 'undefined' ? null : document.querySelector('#scr-menu .splash');\n    if (splash) splash.textContent = G.I18n.lang === 'vi' ? 'Việt hóa và Mod điều chỉnh bởi Votri Valley' : 'Localized and modded by Votri Valley';");
// Same-date releases still show the unread indicator after an earlier version.
patch('js/ui/news-ui.js', "  const latest = () => (G.CHANGELOG[0] || {}).d || '';",
  "  const latest = () => { const v = G.CHANGELOG[0] || {}; return (v.d || '') + '|' + ((v.title || [])[1] || ''); };");
patch('js/ui/news-ui.js',
  "    const PARTS = [['new', ['Nuevo', 'New']], ['chg', ['Cambios', 'Changes']], ['fix', ['Arreglos', 'Fixes']]];",
  "    const PARTS = [['new', ['TÍNH NĂNG MỚI', 'NEW FEATURES']], ['chg', ['THAY ĐỔI GAMEPLAY', 'GAMEPLAY CHANGES']], ['fix', ['CẢI TIẾN & SỬA LỖI', 'IMPROVEMENTS & FIXES']]];");
patch('js/ui/news-ui.js',
  "`<div class=\"news-day\" translate=\"no\"><h3>${esc(v.title ? text(v.title) : '')}<small>${fmt(v.d)}</small></h3>` +",
  "`<div class=\"news-day\" translate=\"no\"><h3>${esc(v.title ? text(v.title) : '')}<small>${fmt(v.d)}</small></h3>` +" +
  "\n      (v.subtitle ? `<p class=\"pkmsvv-news-subtitle\">${esc(text(v.subtitle))}</p>` : '') +");
patch('js/ui/news-ui.js',
  "        `<div class=\"news-part\"><span class=\"news-tag ${k}\">${text(lbl)}</span><ul>${v[k].map(t => `<li>${esc(text(t))}</li>`).join('')}</ul></div>`).join('') +\n      '</div>').join('');",
  "        `<div class=\"news-part\"><span class=\"news-tag ${k}\">${esc(text(v.labels?.[k] || lbl))}</span><ul>${v[k].map(t => `<li>${esc(text(t))}</li>`).join('')}</ul></div>`).join('') +\n      (v.credit ? `<p class=\"pkmsvv-news-credit\">${esc(text(v.credit))}</p>` : '') +\n      '</div>').join('');");


// Loginless PC profile: keep a currently restored local save; if none exists,
// generate a dedicated offline profile (NOT a guest, so G.DB.commit works).
// Existing ps.accounts and ps.save.* are never replaced or deleted.
patch('js/core/db.js', "if (mode === 'local') { setSync('local'); return restoreLocal(); }",
  "if (mode === 'local') {\n" +
  "        setSync('local');\n" +
  "        if (restoreLocal()) return true;\n" +
  "        const k = 'pkmsvv_offline';\n" +
  "        const accounts = read(K_ACC) || {};\n" +
  "        const english = localStorage.getItem('ps.lang') === 'en';\n" +
  "        if (!accounts[k]) accounts[k] = { name: english ? 'Player' : 'Người chơi', created: Date.now(), localOnly: true };\n" +
  "        if (!write(K_ACC, accounts)) throw new Error(english ? 'Could not create an offline profile: storage is unavailable.' : 'Không thể tạo hồ sơ offline: bộ nhớ không ghi được');\n" +
  "        beginLocal(k, accounts[k].name);\n" +
  "        if (!commit()) throw new Error(english ? 'Could not save the offline profile.' : 'Không thể lưu hồ sơ offline');\n" +
  "        return true;\n" +
  "      }");

// Never route back to the login form after initialization.
patch('js/game.js',
  'setTimeout(() => this.tapToStart(() => { if (restored) this.afterLogin(); else this.toLogin(); }), 0);',
  'setTimeout(() => this.afterLogin(), 0);');
patch('js/game.js',
  "toLogin() { G.Audio.music('village'); G.LoginUI.open(); },",
  "toLogin() { this.afterLogin(); },");


// Evolution: data are versioned with PKMSVV rather than fetched during play.
const evolution = JSON.parse(fs.readFileSync(path.join(project, 'data', 'evolution-rules.json'), 'utf8'));
if (!Array.isArray(evolution.rules) || evolution.rules.length < 400) throw new Error('Thiếu dữ liệu tiến hóa Pokédex');
fs.writeFileSync(path.join(game, 'js', 'data', 'pkmsvv-evolution-data.js'),
  '/* Offline PokeAPI evolutionary routes for PKMSVV */\nG.PKMSVV_EVOLUTION_DATA = ' + JSON.stringify(evolution) + ';\n', 'utf8');
const evoSource = fs.readFileSync(path.join(project, 'src', 'pkmsvv-evolution.js'), 'utf8');
if (!evoSource.includes('__PKMSVV_HP_FACTOR__')) throw new Error('Sai placeholder HP của evolution engine');
fs.writeFileSync(path.join(game, 'js', 'systems', 'pkmsvv-evolution.js'),
  evoSource.replace('__PKMSVV_HP_FACTOR__', String(hp)), 'utf8');

// Track attacks and damage without overwriting any of the upstream hooks.
patch('js/entities/player.js', '  cast(m) {\n', '  cast(m) {\n    G.PKMSVVEvo.onCast(this, m);\n');
patch('js/entities/player.js', '    this.hp -= d;\n', '    this.hp -= d;\n    G.PKMSVVEvo.onHurt(this, d);\n');
patch('js/game.js', '    pl = new G.Player(mon, perks, !!save.partnerShiny && G.DB.ownsShiny(mon.dex));',
  '    pl = new G.Player(mon, perks, !!save.partnerShiny && G.DB.ownsShiny(mon.dex));\n    G.PKMSVVEvo.reset(pl);');
patch('js/game.js', '    G.Weather.update(dt, time, pl);\n    G.FX.update(dt);',
  '    G.Weather.update(dt, time, pl);\n    if (!coop) G.PKMSVVEvo.tick(pl, time);\n    G.FX.update(dt);');
patch('js/game.js', '    if (!coop || G.Coop.isHost) maybeLevelUp();',
  '    if (!coop && pendingLevels === 0 && !G.Judgment.active && G.PKMSVVEvo.tryOpen(pl, time, () => { state = "playing"; })) state = "choice";\n    if (!coop || G.Coop.isHost) maybeLevelUp();');

// Noncommercial derivative attribution; keep original JPTER78 and SpriteCollab credits.
const pkmsvvCredit = 'Việt hóa và Mod điều chỉnh bởi Votri Valley';
patch('dev.html',
  '      <div class="t1">PokéSurvivor<span class="splash">Folagor, Sekiam, PokeAlex: ¿un hueco?</span></div>\n' +
  '      <div class="t2">Mundo Misterioso</div>',
  '      <div class="t1" translate="no">Pokémon Chuyển Sinh<span class="splash" translate="no">' + pkmsvvCredit + '</span></div>\n' +
  '      <div class="t2">Mundo Misterioso</div>');
patch('dev.html',
  '    <p class="boot-ld">Cargando…</p>',
  '    <p class="pkmsvv-boot-credit" translate="no" lang="vi">' + pkmsvvCredit + '</p>\n' +
  '    <p class="boot-ld" lang="vi">Đang tải trò chơi…</p>');

// Show Vietnamese text before boot.js initializes, including standalone AI mode.
patch('dev.html',
  '    <p>Juego de supervivencia con Pokémon, gratis en el navegador y en el móvil.</p>',
  '    <p lang="vi">Game sinh tồn Pokémon — chơi ngay trên trình duyệt, không cần đăng nhập.</p>');
// Boot text must not overwrite the newly inserted attribution paragraph.
patch('js/boot.js',
  '  var copy = {',
  "  var copy = {\n    vi: ['Game sinh tồn Pokémon — chơi ngay trên trình duyệt, không cần đăng nhập.', 'Đang tải trò chơi…'],");
patch('js/boot.js',
  "  }[window.PS_LOCALES && window.PS_LOCALES.lang];\n  if (!copy) return;\n  var p = document.querySelectorAll('#boot p');\n  p[0].textContent = copy[0]; p[1].textContent = copy[1];",
  "  }[window.PS_LOCALES && window.PS_LOCALES.lang === 'en' ? 'en' : 'vi'];\n  if (!copy) return;\n  var description = document.querySelector('#boot .boot-in > p:not(.pkmsvv-boot-credit):not(.boot-ld)');\n  var progress = document.querySelector('#boot .boot-ld');\n  if (description) description.textContent = copy[0];\n  if (progress) progress.textContent = copy[1];");

// The sign-out button is part of the original UI, but this build has one
// passwordless persistent local profile. Keep the element so upstream init
// bindings remain valid while hiding the obsolete affordance.
patch('dev.html', '<button id="btn-logout" class="btn small ghost">Salir</button>',
  '<button id="btn-logout" class="btn small ghost hidden" aria-hidden="true" tabindex="-1">Salir</button>');

// Insert before source game.js, after all dependencies are loaded.
// Translate the original Spanish strings before JS minification. The game's
// own i18n engine updates DOM, HUD canvas, dynamically created buttons and
// popups without altering the original combat/UI logic.
// One display-only locale entry point is available before any addon UI.
fs.copyFileSync(path.join(project,'src','pkmsvv-project-locales.js'),path.join(game,'js','core','pkmsvv-project-locales.js'));
patch('dev.html','<script defer src="js/core/i18n.js"></script>',
 '<script defer src="js/core/i18n.js"></script>\n<script defer src="js/core/pkmsvv-project-locales.js"></script>');
const vietnamese = require(path.join(project, 'src', 'vi-translations.cjs'));
const enSource = fs.readFileSync(path.join(game, 'js', 'data', 'lang-en.js'), 'utf8');
const dictionary = {};
const vm = require('node:vm');
vm.runInNewContext(enSource, { G: { I18n: { add(d) { Object.assign(dictionary, d); } } } }, { timeout: 3000 });
if (Object.keys(dictionary).length < 1200) throw new Error('Từ điển nguồn không đầy đủ');
const viDict = Object.fromEntries(Object.entries(dictionary).map(([es, en]) => [es, vietnamese.translate(en)]));
// Keep familiar official English move names even with Vietnamese UI.
// The Vietnamese community reference distinguishes English move names from
// Vietnamese explanations. Do not translate whole names through fragment rules.
const upstreamMoves = fs.readFileSync(path.join(game,'js','data','moves.js'),'utf8');
const spanishMoveNames = new Set(
  [...upstreamMoves.matchAll(/\bname:\s*'([^']+)'/g)].map(m=>m[1])
);
const evoStart = upstreamMoves.indexOf('const EVO = {'), evoEnd = upstreamMoves.indexOf('const EVO_MODS',evoStart);
if(evoStart<0||evoEnd<0) throw new Error('Upstream move evolutions changed.');
for(const m of upstreamMoves.slice(evoStart,evoEnd).matchAll(/:\s*\['([^']+)'/g))spanishMoveNames.add(m[1]);
for(const [es,en] of Object.entries(dictionary)) {
  if(spanishMoveNames.has(es))viDict[es]=en;
}
// Prevent partial Vietnamese conversion of skill-name text inside dynamically
// constructed UI. Add a dedicated move context for original Spanish names.
const moveMap = Object.fromEntries([...spanishMoveNames].filter(k=>dictionary[k]).map(k=>[k,dictionary[k]]));
if(Object.keys(moveMap).length < 90) throw new Error('Missing source English skill names: '+Object.keys(moveMap).length);
fs.writeFileSync(path.join(game,'js','data','pkmsvv-move-names.js'),
  'G.I18n.add('+JSON.stringify(moveMap)+',"vi","move");\n','utf8');



fs.writeFileSync(path.join(game, 'js', 'data', 'lang-vi.js'),
  '/* PKMSVV: Vietnamese dictionary (built from pinned original) */\nG.I18n.add(' + JSON.stringify(viDict) + ', "vi");\n', 'utf8');
const equal = Object.entries(dictionary).filter(([es,en]) => viDict[es] === en && /[A-Za-z]{4}/.test(en));
console.log('[VI] '+ Object.keys(viDict).length +' mục, còn '+equal.length+' mục trùng bản tiếng Anh cần QA.');

// Do not request a missing js/lang/vi.js: vi translations are packaged inline.
patch('js/core/locales.js', "['es', 'Español', 'es-ES'], ['en', 'English', 'en-GB'],",
  "['vi', 'Tiếng Việt', 'vi-VN'], ['en', 'English', 'en-GB'],");
patch('js/core/locales.js',
  "const lang = normalize(saved) || (/\\/en(\\/|$)/.test(location.pathname) ? 'en' : null)",
  "const lang = normalize(saved) || 'vi'");
patch('js/core/locales.js',
  "if (lang !== 'es' && lang !== 'en') {",
  "if (lang !== 'es' && lang !== 'en' && lang !== 'vi') {");
// Browser pixel-font has no guaranteed Vietnamese glyph coverage. Use a
// native UTF-8 capable Windows font for canvas HUD, menus and battle texts.
fs.writeFileSync(path.join(game, 'js', 'core', 'pkmsvv-vi-font.js'),
  "/* PKMSVV Vietnamese accent-safe canvas font */\n" +
  "(() => { const P = CanvasRenderingContext2D.prototype;\n" +
  "  const fd = Object.getOwnPropertyDescriptor(P, 'font');\n" +
  "  if (!fd || !fd.set || !fd.get) return;\n" +
  "  Object.defineProperty(P, 'font', { configurable: true, enumerable: fd.enumerable,\n" +
  "    get() { return fd.get.call(this); },\n" +
  "    set(v) { const value = typeof v === 'string' ? v.replace(/\\bPixelify\\b/g, '\"Segoe UI\"') : v;\n" +
  "      return fd.set.call(this, value); } });\n" +
  "})();\n", 'utf8');
patch('dev.html', '<script defer src="js/core/i18n.js"></script>',
  '<script defer src="js/core/i18n.js"></script>\n<script defer src="js/core/pkmsvv-vi-font.js"></script>');

// Include Vietnamese after English fallback, before game systems execute.
patch('dev.html', '<script defer src="js/data/lang-en.js"></script>',
  '<script defer src="js/data/lang-en.js"></script>\n<script defer src="js/data/lang-vi.js"></script>');
patch('dev.html',
  '<script defer src="js/data/lang-vi.js"></script>',
  '<script defer src="js/data/lang-vi.js"></script>\n<script defer src="js/data/pkmsvv-move-names.js"></script>');

// Newly added gamepad hints are bilingual as well. Keep upstream Spanish
// source keys for i18n's text-node scanning, without introducing mixed UI.
const freshLabels = [
  ['+30% de daño; pierde hasta un 1% de PS cada 2 s cuando ataca.',
   '+30% damage; lose up to 1% max HP once every 2 seconds while attacking.',
   '+30% sát thương; tối đa mất 1% HP mỗi 2 giây khi tấn công.'],
  ['Habilidad activa','Active skill','Kỹ năng chủ động'],
  ['Habilidad automática','Automatic skill','Kỹ năng tự động'],
  ['Potenciador automático','Automatic buff','Buff tự động'],
  ['Activa','MANUAL','CHỦ ĐỘNG'],
  ['Sin objetivo','No target','Không có mục tiêu'],
  ['Moverte, activar habilidades especiales y manejar los menús con el mando.',
   'Move, activate special skills and navigate menus with the controller.',
   'Di chuyển, kích hoạt kỹ năng chủ động và điều khiển menu bằng tay cầm.'],
  ['activar movimiento especial (si lo has aprendido)',
   'use special skill (if learned)',
   'kích hoạt kỹ năng chủ động (nếu đã học)'],
  ['Todos los ataques se lanzan automáticamente; el botón especial aparece si aprendes una embestida. Pulsa el botón de arriba a la derecha para pausar.',
   'All moves attack automatically. The special button appears when you learn a dash. Tap the upper-right button to pause.',
   'Mọi chiêu thức tự tấn công. Nút kỹ năng đặc biệt xuất hiện khi bạn học chiêu lao tới. Nhấn nút góc trên phải để tạm dừng.']
];
const extraEn = Object.fromEntries(freshLabels.map(([es,en])=>[es,en]));
const extraVi = Object.fromEntries(freshLabels.map(([es,en,vi])=>[es,vi]));
fs.writeFileSync(path.join(game,'js','data','pkmsvv-ux-languages.js'),
  'G.I18n.add('+JSON.stringify(extraEn)+',"en");\n' +
  'G.I18n.add('+JSON.stringify(extraVi)+',"vi");\n', 'utf8');
patch('dev.html',
  '<script defer src="js/data/pkmsvv-move-names.js"></script>',
  '<script defer src="js/data/pkmsvv-move-names.js"></script>\n<script defer src="js/data/pkmsvv-ux-languages.js"></script>');


patch('dev.html', '<script defer src="js/data/pokedex.js"></script>',
  '<script defer src="js/data/pokedex.js"></script>\n<script defer src="js/data/pkmsvv-evolution-data.js"></script>');
patch('dev.html', '<script defer src="js/game.js"></script>',
  '<script defer src="js/systems/pkmsvv-evolution.js"></script>\n<script defer src="js/game.js"></script>');

fs.writeFileSync(path.join(game, 'js/core/firebase-config.js'),
  '/* PKMSVV: forced local saves, Firebase deliberately disabled. */\nG.FIREBASE_CONFIG = null;\n', 'utf8');

// Persistent account-wide powerups are installed on the pinned source before compilation.
execFileSync(process.execPath,[path.join(project,'scripts','patch-global-upgrades.cjs')],{cwd:project,stdio:'inherit'});
// v0.9.6: flying water traversal and two actual move-scaling global upgrades.
execFileSync(process.execPath,[path.join(project,'scripts','patch-power015.cjs')],{cwd:project,stdio:'inherit'});
// Gacha ALL GEN, Pokédex milestones, daily/weekly Pokemon missions and manual backup.
execFileSync(process.execPath,[path.join(project,'scripts','patch-collection.cjs')],{cwd:project,stdio:'inherit'});
// P0 Save Guardian 2.0: one idempotent local backup/transaction journal on PC, Android and Web.
execFileSync(process.execPath,[path.join(project,'scripts','patch-save-guardian-v2.cjs')],{cwd:project,stdio:'inherit'});
// v0.9.1: Switch/Android/PC controller navigation and one-press play from Pokedex.
execFileSync(process.execPath,[path.join(project,'scripts','patch-controller.cjs')],{cwd:project,stdio:'inherit'});
// v0.9.2: restore WebAudio music after focus/sleep and gamepad-only input.
execFileSync(process.execPath,[path.join(project,'scripts','patch-music.cjs')],{cwd:project,stdio:'inherit'});
patch('js/core/gamepad.js','    prev = now;', '    prev = now; if(G.PKMSVVRuntimeControlsQA?.padPanel?.(hit,p)){vec=[0,0];aimVec=[0,0];return;}');
// Pause village OGG and synthesized BGM when backgrounded; restore on return.
execFileSync(process.execPath,[path.join(project,'scripts','patch-background-audio.cjs')],{cwd:project,stdio:'inherit'});
// v0.9.4: move Pokémon partner action, expose quick Save, repair fullscreen.
execFileSync(process.execPath,[path.join(project,'scripts','patch-ui094.cjs')],{cwd:project,stdio:'inherit'});
// v1.1.2: Safe mobile topbar geometry and separate tappable action row.
execFileSync(process.execPath,[path.join(project,'scripts','patch-mobile-header.cjs')],{cwd:project,stdio:'inherit'});
/* v0.9.5: English coverage for ALL added Votri Valley gameplay features.
   Use the original I18n engine rather than a second mutation observer. */
fs.copyFileSync(path.join(project,'src','pkmsvv-extended-en.js'),
  path.join(game,'js','data','pkmsvv-extended-en.js'));
patch('dev.html',
  '<script defer src="js/data/pkmsvv-ux-languages.js"></script>',
  '<script defer src="js/data/pkmsvv-ux-languages.js"></script>\n<script defer src="js/data/pkmsvv-extended-en.js"></script>');
 // SVV English-only dictionary extends the original I18n observer. It NEVER
 // registers replacements in 'vi', preserving all Vietnamese copy and accents.
 fs.copyFileSync(path.join(project,'src','pkmsvv-ui-en-coverage.js'),
   path.join(game,'js','data','pkmsvv-ui-en-coverage.js'));
 patch('dev.html',
  '<script defer src="js/data/pkmsvv-extended-en.js"></script>',
  '<script defer src="js/data/pkmsvv-extended-en.js"></script>\n<script defer src="js/data/pkmsvv-ui-en-coverage.js"></script>');

// Minimal styling for the approved What's New subtitle and attribution;
 // content remains sourced from the bilingual release note data.
fs.appendFileSync(path.join(game,'css','style.css'),
  '\n.pkmsvv-news-subtitle{margin:8px 0 14px;color:#e2eaf7;line-height:1.55;font-size:14px}\n' +
  '.pkmsvv-news-credit{font-size:12px;color:#cad7ef;line-height:1.5;border-top:1px solid #50658d;padding-top:12px;margin-top:15px}\n',
  'utf8');
// Visible product branding only. Preserve author credit, package identifiers and save location.
const brandHtmlPath = path.join(game, 'dev.html');
let brandHtml = fs.readFileSync(brandHtmlPath, 'utf8');
if (!brandHtml.includes('<div class="t1">PokéSurvivor</div>') ||
    !brandHtml.includes('<h1>PokéSurvivor</h1>')) throw new Error('Upstream brand UI changed');
brandHtml = brandHtml.replace('<div class="t1">PokéSurvivor</div>',
  '<div class="t1" translate="no">Pokémon Chuyển Sinh</div>');
brandHtml = brandHtml.replace(/<h1>PokéSurvivor<\/h1>/g,
  '<h1 translate="no">Pokémon Chuyển Sinh</h1>');
fs.writeFileSync(brandHtmlPath, brandHtml, 'utf8');

// Integrate October 21 upstream Kecleon gameplay into the PINNED Votri Valley base.
// Approved v1.1 What's New remains unchanged pending owner review of new release notes.
execFileSync(process.execPath,[path.join(project,'scripts','patch-kecleon.cjs')],{cwd:project,stdio:'inherit'});
// Mobile button placement and midgame pressure shared by native and Web clients.
execFileSync(process.execPath,[path.join(project,'scripts','patch-layout-midgame.cjs')],{cwd:project,stdio:'inherit'});
// Rebindable keyboard controls and a two-line title on every platform.
execFileSync(process.execPath,[path.join(project,'scripts','patch-keybind-title.cjs')],{cwd:project,stdio:'inherit'});
execFileSync(process.execPath,[path.join(project,'scripts','patch-double-items.cjs')],{cwd:project,stdio:'inherit'});
// Unified high-contrast retro UI shared by Web, Windows and Android.
execFileSync(process.execPath,[path.join(project,'scripts','patch-retro-ui.cjs')],{cwd:project,stdio:'inherit'});
execFileSync(process.execPath,[path.join(project,'scripts','patch-skill-track.cjs')],{cwd:project,stdio:'inherit'});
// First-release chapter zero and replayable character introduction.
execFileSync(process.execPath,[path.join(project,'scripts','patch-story.cjs')],{cwd:project,stdio:'inherit'});
// Keep nature/buff UI patch last, after all native and Web menu patches.
execFileSync(process.execPath,[path.join(project,'scripts','patch-nature-buff.cjs')],{cwd:project,stdio:'inherit'});
execFileSync(process.execPath,[path.join(project,'scripts','patch-dex-buff-layer.cjs')],{cwd:project,stdio:'inherit'});
// v1.4: milestone battles, Arceus scoring, Mystery Dungeon Orbs, regional Charms and ×100 Gacha.
execFileSync(process.execPath,[path.join(project,'scripts','patch-v14-gameplay.cjs')],{cwd:project,stdio:'inherit'});
execFileSync(process.execPath,[path.join(project,'scripts','patch-v14-gamepad-orbs.cjs')],{cwd:project,stdio:'inherit'});
// Final v1.4 revision: intuitive FIFO Orb, chapter storyline and readable title.
execFileSync(process.execPath,[path.join(project,'scripts','patch-v14-orb-fifo.cjs')],{cwd:project,stdio:'inherit'});
// The pinned upstream enemy.js lacks sleep; install the effect before bundling.
execFileSync(process.execPath,[path.join(project,'scripts','patch-v14-orb-effects.cjs')],{cwd:project,stdio:'inherit'});
execFileSync(process.execPath,[path.join(project,'scripts','patch-v14-orb-visuals.cjs')],{cwd:project,stdio:'inherit'});
execFileSync(process.execPath,[path.join(project,'scripts','patch-v14-story-chapters.cjs')],{cwd:project,stdio:'inherit'});
execFileSync(process.execPath,[path.join(project,'scripts','patch-v14-title-readability.cjs')],{cwd:project,stdio:'inherit'});
// Staged mission attention: ready missions rise to top until claimed; subtle new mission glow.
execFileSync(process.execPath,[path.join(project,'scripts','patch-v14-mission-attention.cjs')],{cwd:project,stdio:'inherit'});
execFileSync(process.execPath,[path.join(project,'scripts','patch-v14-orb-achievements.cjs')],{cwd:project,stdio:'inherit'});
// v1.5: Chapter 3 follows the six Mystery Orb types and adds a separate egg quest.
execFileSync(process.execPath,[path.join(project,'scripts','patch-v15-story.cjs')],{cwd:project,stdio:'inherit'});
execFileSync(process.execPath,[path.join(project,'scripts','patch-v15-eggs.cjs')],{cwd:project,stdio:'inherit'});
// Updated 5★ Gacha odds & hard pity: shared by Web, PC and Android.
execFileSync(process.execPath,[path.join(project,'scripts','patch-gacha-legend-100.cjs')],{cwd:project,stdio:'inherit'});
// v1.5: region-only missing-collection priority within each existing star tier.
execFileSync(process.execPath,[path.join(project,'scripts','patch-v15-gacha-completion.cjs')],{cwd:project,stdio:'inherit'});
// Directional movement-based active dash balance shared across Web, Android and PC.
execFileSync(process.execPath,[path.join(project,'scripts','patch-directional-dashes.cjs')],{cwd:project,stdio:'inherit'});
execFileSync(process.execPath,[path.join(project,'scripts','patch-v14-controller-scroll.cjs')],{cwd:project,stdio:'inherit'});
// Apply final terrain-speed integration after the Nature/Ability speed override.
execFileSync(process.execPath,[path.join(project,'scripts','patch-hover-ability.cjs')],{cwd:project,stdio:'inherit'});
// Remove obsolete Pokémon-specific shortcut picker and saved slot forcing.
execFileSync(process.execPath,[path.join(project,'scripts','patch-remove-move-shortcuts.cjs')],{cwd:project,stdio:'inherit'});
// Allow one-tap fullscreen RESTORE while playing, including mobile WebView recovery.
execFileSync(process.execPath,[path.join(project,'scripts','patch-match-fullscreen.cjs')],{cwd:project,stdio:'inherit'});
// Offline Windows/Android and optional local Web get a save-isolation line.
execFileSync(process.execPath,[path.join(project,'scripts','patch-v15-offline-save-notice.cjs')],{cwd:project,stdio:'inherit'});
// Final menu QA after retro v1.4 branding, unified layout and offline notice.
execFileSync(process.execPath,[path.join(project,'scripts','patch-v15-menu-qa.cjs')],{cwd:project,stdio:'inherit'});
// Chapter 0–3 completion grants exactly one purple Gacha ×10 ticket per chapter.
execFileSync(process.execPath,[path.join(project,'scripts','patch-chapter-purple-rewards.cjs')],{cwd:project,stdio:'inherit'});
// Restore native fullscreen from Pause / Graphics on Windows only; web/mobile ignore the native bridge.
execFileSync(process.execPath,[path.join(project,'scripts','patch-v155-pc-fullscreen.cjs')],{cwd:project,stdio:'inherit'});
// Competitive Royale and Egg Rush personal skill choices must NEVER stop the entire room.
execFileSync(process.execPath,[path.join(project,'scripts','patch-competitive-levelup.cjs')],{cwd:project,stdio:'inherit'});
// Mega Lucario proof-of-concept: local sprite, reversible battle form, no Gacha grants.
execFileSync(process.execPath,[path.join(project,'scripts','patch-mega-lucario.cjs')],{cwd:project,stdio:'inherit'});
// Phase 1: light mint/yellow retro menu and a real Mega entry beside Support.
execFileSync(process.execPath,[path.join(project,'scripts','patch-ui-phase1-mega.cjs')],{cwd:project,stdio:'inherit'});
// Art of the remaining drawn Mega forms, before the catalog marks them ready.
execFileSync(process.execPath,[path.join(project,'scripts','build-mega-extra-forms.cjs')],{cwd:project,stdio:'inherit'});
// Phase 2: read-only 96-form Mega encyclopedia, paginated silhouettes and real stone gates.
execFileSync(process.execPath,[path.join(project,'scripts','patch-ui-phase2-mega.cjs')],{cwd:project,stdio:'inherit'});
// Noncommercial, read-only recovery preview, isolated QA only. Never marks artReady.
if(process.env.PKMSVV_MEGA_RECOVERY_PREVIEW_QA==='1')
 execFileSync(process.execPath,[path.join(project,'scripts','build-mega-recovery-preview.cjs'),'--install-qa'],{cwd:project,stdio:'inherit'});
// Phase 3: Champion Mega Stone draws and validated solo Mega transitions.
execFileSync(process.execPath,[path.join(project,'scripts','patch-ui-phase3-mega.cjs')],{cwd:project,stdio:'inherit'});
// Optional four-direction Mega prototype for manual Windows PC QA ONLY.
// Normal PC/Web/Android builds never read or package third-party private art.
if(process.env.PKMSVV_MEGA_4DIR_PC_QA==='1')
 execFileSync(process.execPath,[path.join(project,'scripts','patch-mega-4dir-pc-qa.cjs')],{cwd:project,stdio:'inherit'});
// Solo Crown Arena: 16-entry bracket, Champion duel, chapter-6 gate and real rewards.
execFileSync(process.execPath,[path.join(project,'scripts','patch-champion-arena.cjs')],{cwd:project,stdio:'inherit'});
// Native Host/Join PvP: real connected players (no fake AI rival).
execFileSync(process.execPath,[path.join(project,'scripts','patch-arena-pvp.cjs')],{cwd:project,stdio:'inherit'});
// Berry: persistent standalone gameplay item system; after Chapter 7/Champion hooks.
execFileSync(process.execPath,[path.join(project,'scripts','patch-berry.cjs')],{cwd:project,stdio:'inherit'});
// Personal level-up once-per-Pokémon skill forgetting (NOT permanent upgrades).
execFileSync(process.execPath,[path.join(project,'scripts','patch-skill-forget.cjs')],{cwd:project,stdio:'inherit'});
// C: item comparison/skip, D: curated 2-move Fusion solo PvE, E: UTC visual season.
for(const patchName of ['patch-held-item-ui.cjs','patch-bond-fusion.cjs','patch-season-event.cjs'])
 execFileSync(process.execPath,[path.join(project,'scripts',patchName)],{cwd:project,stdio:'inherit'});
// PKMSVV 3DS-to-Web skill/passive port: shared uncompiled source for Web, Android and PC.
// Keep this isolated QA branch out of production until compiled/mobile QA passes.
execFileSync(process.execPath,[path.join(project,'scripts','patch-3ds-skill-effects-passives.cjs')],{cwd:project,stdio:'inherit'});
// Stage 2: native-style 3DS attack families with actual hit/pull/area logic.
execFileSync(process.execPath,[path.join(project,'scripts','patch-3ds-move-families.cjs')],{cwd:project,stdio:'inherit'});
// Stage 4: native 3DS support with damage-category shields, Rest and real decoy aggro.
execFileSync(process.execPath,[path.join(project,'scripts','patch-3ds-support-families.cjs')],{cwd:project,stdio:'inherit'});
// Stage 5: native 3DS Scissor/Blitz/Leap/Explosion/Weather complete mechanics.
execFileSync(process.execPath,[path.join(project,'scripts','patch-3ds-stage5-families.cjs')],{cwd:project,stdio:'inherit'});
// Opt-in integrated Beta QA: keep ALL 2.5.5 gameplay/UI source, then append the
// remaining native 3DS skill families BEFORE the original game is compiled.
// The legacy full-176 standalone QA builds still install stages6–10 separately.
// This flag is ONLY set in the native Beta QA workflow, never on live Beta.
if (process.env.PKMSVV_BETA_176_SKILLS_QA === '1') {
  for(const stage of [
    'patch-3ds-stage6-projectiles.cjs',
    'patch-3ds-stage7-dash-meteor.cjs',
    'patch-3ds-stage8-beam-nova-charge.cjs',
    'patch-3ds-stage9-homing-cone-melee.cjs',
    'patch-3ds-stage10-final-moves.cjs'
  ])
    execFileSync(process.execPath,[path.join(project,'scripts',stage)],{cwd:project,stdio:'inherit'});
  execFileSync(process.execPath,[path.join(project,'scripts','patch-native-passive-pressure.cjs')],{cwd:project,stdio:'inherit'});
  console.log('PKMSVV_BETA_NATIVE_73_EFFECTS_APPLIED_TO_CURRENT_2_5_5_ENGINE');
}
// Final UI pass: compact Pokédex sort, Support native scrolling and accent-safe title.
execFileSync(process.execPath,[path.join(project,'scripts','patch-dex-support-mobile-ui.cjs')],{cwd:project,stdio:'inherit'});
// Only Switch/Brewser: tolerate absent DOMContentLoaded and a stalled pixel-font Promise.
if (process.env.PKMSVV_SWITCH_BOOT === '1') {
  patch('js/main.js',
    "    // Espera a la fuente pixel para que la UI no salte al cargarla.\n    const ready = document.fonts && document.fonts.load ? document.fonts.load('16px Pixelify') : Promise.resolve();\n    ready.catch(() => {}).then(() => G.Flow.boot());",
    "    // Switch/Brewser: never block game boot on a pixel font.\n"+
    "    if (window.PKMSVV_SWITCH_HEALTH_STAGE) window.PKMSVV_SWITCH_HEALTH_STAGE('Đang mở menu...');\n"+
    "    let fonts; try { fonts = document.fonts && typeof document.fonts.load === 'function' ? Promise.resolve(document.fonts.load('16px Pixelify')) : Promise.resolve(); } catch (_) { fonts = Promise.resolve(); }\n"+
    "    Promise.race([fonts.catch(() => {}), new Promise(resolve => setTimeout(resolve, 1200))]).then(() => G.Flow.boot()).catch(error => { const el=document.querySelector('#boot .boot-ld'); if(el) el.textContent='Lỗi mở game: '+String(error && error.message || error).slice(0,160); console.error('[PKMSVV Switch boot]',error); });");
  patch('js/main.js',
    "  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', boot);\n  else boot();",
    "  let started=false; function bootOnce(){ if(started)return; started=true; boot(); }\n"+
    "  if (window.PKMSVV_SWITCH_HEALTH_STAGE) window.PKMSVV_SWITCH_HEALTH_STAGE('JavaScript game đã chạy');\n"+
    "  if (document.readyState === 'loading') { addEventListener('DOMContentLoaded',bootOnce); setTimeout(bootOnce,500); } else bootOnce();");
}

// Port of PokéSurvivor3DS power_after_hit: use existing direct and projectile
// damage bookkeeping sites; ghost attacks and inactive powers do nothing.
patch('js/systems/combat.js',
 '    pl.dmgDealt += dmg;\n    m.dealt =',
 '    if(!ghost){G.PKMSVVSpecialPowerQA?.afterHit?.(pl,e,dmg,m.type);G.PKMSVVFusionPilot?.afterHit?.(pl,e,m,dmg);}\n    pl.dmgDealt += dmg;\n    m.dealt =');
patch('js/systems/combat.js',
 '        pl.dmgDealt += p.dmg * k;\n        if (p.src)',
 '        G.PKMSVVSpecialPowerQA?.afterHit?.(pl,e,p.dmg*k,p.mtype,p.owner??pl);\n        G.PKMSVVFusionPilot?.afterHit?.(pl,e,p.src,p.dmg*k,p.owner??pl);\n        pl.dmgDealt += p.dmg * k;\n        if (p.src)');

// Stage 4 Terastal: apply before native hurt and damage bookkeeping, retaining
// type effectiveness, crit, ability, boss and ghost handling.
patch('js/systems/combat.js',
 '    e.hurt(dmg,',
 '    if(!ghost)dmg *= (G.PKMSVVSpecialPowerQA?.damageMultiplier?.(pl,m.type)??1);\n    e.hurt(dmg,');
patch('js/systems/combat.js',
 '        const k = (p.mtype ? typeK(p.mtype, e) : 1) *',
 '        const k = (p.mtype ? typeK(p.mtype, e) : 1) * (G.PKMSVVSpecialPowerQA?.projectileMultiplier?.(pl,p)??G.PKMSVVSpecialPowerQA?.damageMultiplier?.(pl,p.mtype,p.owner??pl)??1) *');
// Native in-flight projectile pilot. Stamp exactly where native ATK is
// snapshotted, not when a delayed turret shot is emitted; leave live orbs
// alone (their damage is already refreshed each tick).
if(process.env.PKMSVV_BIG_UPDATE_QA==='1'){
 const file=path.join(game,'js','systems','combat.js');
 let source=fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');
 const anchor='dmg: m.dmg * pl.atkFor(m), r: m.size, life:';
 const count=source.split(anchor).length-1;
 if(count!==4)throw Error('Native direct projectile snapshot anchor drift: '+count);
 source=source.replaceAll(anchor,'dmg: m.dmg * pl.atkFor(m), pkmsvvPowerLaunchFactor: G.PKMSVVSpecialPowerQA?.projectileLaunchFactor?.(pl,ghost), r: m.size, life:');
 fs.writeFileSync(file,source,'utf8');
 patch('js/systems/combat.js',
  'shotT: 0.3, dmg: m.dmg * pl.atkFor(m) });',
  'shotT: 0.3, dmg: m.dmg * pl.atkFor(m), pkmsvvPowerLaunchFactor:G.PKMSVVSpecialPowerQA?.projectileLaunchFactor?.(pl,ghost) });');
 patch('js/systems/combat.js',
  'dmg: f.dmg, r: m.size || 6, life: 1.4,',
  'dmg: f.dmg, pkmsvvPowerLaunchFactor:f.pkmsvvPowerLaunchFactor, r: m.size || 6, life: 1.4,');
}

// 3DS SH_ZROLL visual adapter: keep native projectile movement and collision.
// Only draw a separate Z glyph for this tagged QA projectile.
patch('js/entities/projectile.js',
 '      const v = p.vis || G.VFX.forType(\'normal\');',
 '      if(p.pkmsvvZRoll){ctx.save();ctx.translate(p.x,p.y-L);ctx.rotate(p.t*5);ctx.globalAlpha=Math.min(1,(p.life-p.t)*4);ctx.font="900 32px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.lineWidth=4;ctx.strokeStyle="#ffe6a1";ctx.strokeText("Z",0,0);ctx.fillStyle=p.color;ctx.fillText("Z",0,0);ctx.restore();continue;}\n      const v = p.vis || G.VFX.forType(\'normal\');');
// Pippi companion is packaged into the offline executable after all gameplay
// patches. No remote sprites or assets are fetched at runtime.
{
 const jsName='pkmsvv-pippi.js',cssName='pkmsvv-pippi.css';
 const pippiDir=path.join(game,'js','ui');
 fs.mkdirSync(pippiDir,{recursive:true});
 fs.copyFileSync(path.join(project,'src',jsName),path.join(pippiDir,jsName));
 for(const name of ['pkmsvv-fossil-system.js','pkmsvv-pippi-guide.js'])
  fs.copyFileSync(path.join(project,'src',name),path.join(pippiDir,name));
 // PC and local staged Web reuse the same authored menu icon WebP and DOM cleanup.
 const menuName='pkmsvv-pc-menu-clean-qa.js';
 fs.copyFileSync(path.join(project,'src',menuName),path.join(pippiDir,menuName));
 // PC and staged Web must load the same PC hub controller as Android QA.
 fs.copyFileSync(path.join(project,'src','pkmsvv-wiki.js'),path.join(pippiDir,'pkmsvv-wiki-qa.js'));
 fs.mkdirSync(path.join(game,'images'),{recursive:true});
 fs.copyFileSync(path.join(project,'src','pkmsvv-menu-icons.webp'),path.join(game,'images','pkmsvv-menu-icons.webp'));
 fs.copyFileSync(path.join(project,'assets','research-lab-menu-icon.png'),path.join(game,'images','pkmsvv-research-lab-icon.png'));
 fs.copyFileSync(path.join(project,'assets','research-station-icons.png'),path.join(game,'images','pkmsvv-research-station-icons.png'));
 fs.cpSync(path.join(project,'assets','fossil-items'),path.join(game,'assets','fossil-items'),{recursive:true});
 fs.appendFileSync(path.join(game,'CREDITS.md'),'\n\nFossil and Berry item sprites: existing game item images hosted by PokeAPI/sprites, unchanged pinned copies; see assets/fossil-items/provenance.json and assets/berry/provenance.json for source commit and hashes. Pokémon assets belong to Nintendo, Creatures and GAME FREAK; noncommercial fan-game test only.\n');
 fs.appendFileSync(path.join(game,'css','style.css'),'\n'+fs.readFileSync(path.join(project,'src','pkmsvv-pc-menu-clean-qa.css'),'utf8'));

 // PC and staged Web should use the exact same OFFLINE PMD animation and
 // portrait assets as Android, instead of silently falling back to SVG art.
 const pmdSource=path.join(project,'assets','pippi-pmd');
 if(fs.existsSync(pmdSource)){
  const pmdOutput=path.join(game,'images','pippi');
  fs.mkdirSync(path.dirname(pmdOutput),{recursive:true});
  fs.cpSync(pmdSource,pmdOutput,{recursive:true});
 }
 // Build the corrected icon atlas from the pinned original, without touching its bytes.
 execFileSync(process.execPath,[path.join(project,'scripts/repair-pippi-skill-icons.cjs'),path.join(project,'assets','pippi-skill-icons.png'),path.join(game,'images','pippi','skill-icons.png')],{cwd:project,stdio:'inherit'});
 const labFrom=path.join(project,'assets/coop-lab'),labTo=path.join(game,'images/coop-lab');
 if(!fs.existsSync(path.join(labFrom,'room_base.png')))throw Error('Fossil Lab pixel background missing');
 fs.cpSync(labFrom,labTo,{recursive:true});
 fs.appendFileSync(path.join(game,'css','style.css'),'\n'+fs.readFileSync(path.join(project,'src',cssName),'utf8'));
 fs.appendFileSync(path.join(game,'css','style.css'),'\n'+fs.readFileSync(path.join(project,'src/pkmsvv-pippi-guide.css'),'utf8'));
 const devFile=path.join(game,'dev.html');
 const source=fs.readFileSync(devFile,'utf8');
 if(!source.includes('</body>')||source.includes('js/ui/pkmsvv-pippi.js'))
  throw Error('Pippi: unexpected source bootstrap state');
 fs.writeFileSync(devFile,source.replace('</body>',
  '<script defer src="js/ui/pkmsvv-wiki-qa.js"></script>\n'+
  '<script defer src="js/ui/pkmsvv-pc-menu-clean-qa.js"></script>\n'+
  '<script defer src="js/ui/pkmsvv-pippi.js"></script>\n'+
  '<script defer src="js/ui/pkmsvv-pippi-guide.js"></script>\n'+
  '<script defer src="js/ui/pkmsvv-fossil-system.js"></script>\n</body>'));
}
// P0: guard synchronous persistence on the active profile, including a stale
// local tab. No account/key/schema migration. Cloud still uses its own session
// and merge protocol; local cache failure must be reported rather than hidden.
patch('js/core/db.js','  let storageOk = true;',
 '  let storageOk = true;\n  let pkmsvvLocalRaw, pkmsvvRetryTimer=0, pkmsvvRetryCount=0, pkmsvvRetrySave=null;');
patch('js/core/db.js','    save = fold(loadLocal(k, name));',
 '    try { pkmsvvLocalRaw = localStorage.getItem(K_SAVE + k); } catch (_) { pkmsvvLocalRaw = undefined; }\n    save = fold(loadLocal(k, name));');
patch('js/core/db.js','    write(K_SAVE + k, save);\n    return { ok: true, isNew: true };',
 '    if (!commit(true)) return { ok:false, error:"Cannot persist new profile" };\n    return { ok: true, isNew: true };');
patch('js/core/db.js',
 [
 '  function commit(urgent = false) {',
 '    if (guest || !key || !save) return false;',
 '    save.updated = Date.now();',
 '    fold(save);',
 "    if (mode === 'local') return write(K_SAVE + key, save);",
 '    write(K_CLOUD + uid, save);',
 '    pending = true;',
 "    setSync('pending');                // se sube al pulsar Guardar",
 '    return true;',
 '  }'
 ].join('\n'),
 [
 '  function cancelRunRetry() {',
 '    clearTimeout(pkmsvvRetryTimer); pkmsvvRetryTimer=0; pkmsvvRetryCount=0; pkmsvvRetrySave=null;',
 '  }',
 '  function scheduleRunRetry() {',
 '    if (pkmsvvRetrySave !== save) { cancelRunRetry(); pkmsvvRetrySave=save; }',
 '    if (pkmsvvRetryTimer || pkmsvvRetryCount>=3) return;',
 '    const profile=save, profileKey=key, profileMode=mode;',
 '    pkmsvvRetryTimer=setTimeout(()=>{',
 '      pkmsvvRetryTimer=0;',
 '      if (save!==profile || key!==profileKey || mode!==profileMode || guest) { cancelRunRetry(); return; }',
 '      pkmsvvRetryCount++;',
 '      if (G.DB.commit("retry-run")===true) {',
 '        G.UI?.toast?.(G.I18n?.lang==="vi"?"Đã lưu lại tiến trình trên máy.":"Progress saved locally after retry.",3500);',
 '        if(mode==="cloud") saveNow().catch(()=>{});',
 '      }',
 '    },[1500,4000,10000][pkmsvvRetryCount]);',
 '  }',
 '  function commit(urgent = false) {',
 '    if (guest || !key || !save) return false;',
 '    const warn = () => {',
 '      if (urgent === "run" || urgent === "retry-run") scheduleRunRetry();',
 '      if (urgent === "run") G.UI?.toast?.(G.I18n?.lang==="vi"?"Chưa lưu được kết quả trận. Đừng thoát game; hãy xuất bản sao save hoặc thử lưu lại.":"Run not saved. Keep the game open; export a backup or retry saving.",6500);',
 '      return false;',
 '    };',
 '    const oldUpdated = save.updated, oldLed = save.led;',
 '    const hadUpdated=Object.hasOwn(save,"updated"), hadLed=Object.hasOwn(save,"led");',
 '    try {',
 '      if (mode === "local" && (pkmsvvLocalRaw === undefined || localStorage.getItem(K_SAVE + key) !== pkmsvvLocalRaw)) {',
 '        G.UI?.toast?.(G.I18n?.lang==="vi"?"Save đã thay đổi ở cửa sổ khác. Xuất bản sao trước khi tải lại, không ghi đè save mới.":"Save changed in another window. Export a backup before reloading; newer save not overwritten.",6500);',
 '        cancelRunRetry(); return false;',
 '      }',
 '      save.updated = Date.now(); fold(save);',
 '      if (mode === "local") {',
 '        const raw=JSON.stringify(save);',
 '        if (!write(K_SAVE + key, save)) throw Error("local write failed");',
 '        pkmsvvLocalRaw=raw; cancelRunRetry(); return true;',
 '      }',
 '      if (!write(K_CLOUD + uid, save)) throw Error("cloud cache write failed");',
 '      pending = true; setSync("pending"); cancelRunRetry(); return true;',
 '    } catch (_) {',
 '      if(hadUpdated)save.updated=oldUpdated;else delete save.updated;',
 '      if(hadLed)save.led=oldLed;else delete save.led;',
 '      return warn();',
 '    }',
 '  }'
 ].join('\n'));

// Big Update QA: call progression at the actual native player construction and
// result boundary; the late-loaded module is only present in the isolated QA.
if(process.env.PKMSVV_ROSTER_59_QA==='1'&&process.env.PKMSVV_BIG_UPDATE_QA!=='1')throw Error('Roster 59 assets are isolated QA only; no production packaging');
if(process.env.PKMSVV_REGIONAL_FORMS_QA==='1'&&(process.env.PKMSVV_BIG_UPDATE_QA!=='1'||process.env.PKMSVV_ROSTER_59_QA!=='1'))throw Error('Regional preview requires the isolated full national roster QA');
if(process.env.PKMSVV_BIG_UPDATE_QA==='1'){
 if(process.env.PKMSVV_ROSTER_59_QA==='1')
  execFileSync(process.execPath,[path.join(project,'scripts','import-roster-59-qa.cjs')],{cwd:project,stdio:'inherit'});
 if(process.env.PKMSVV_LEGENDARY_RAID_QA==='1'){
  if(process.env.PKMSVV_ROSTER_59_QA!=='1')throw Error('Gen 9 Raid art requires national roster');
  execFileSync(process.execPath,[path.join(project,'scripts','install-raid-gen9-sprites.cjs')],{cwd:project,stdio:'inherit'});
 }
 if(process.env.PKMSVV_REGIONAL_FORMS_QA==='1'){
  execFileSync(process.execPath,[path.join(project,'scripts','import-regional-forms-qa.cjs')],{cwd:project,stdio:'inherit'});
  // Native QA-specific construction: regional identity is resolved before
  // allocation and never enters national DEX_BY or the normal spawn pool.
  patch('js/entities/enemy.js','constructor(def, x, y, sc, boss = false) {',
   'constructor(def, x, y, sc, boss = false, regionalMon = null) {');
  patch('js/entities/enemy.js','this.name = (G.DEX_BY[def.dex] && G.DEX_BY[def.dex].name) || def.name;',
   'this.name = regionalMon?.name || (G.DEX_BY[def.dex] && G.DEX_BY[def.dex].name) || def.name;');
  patch('js/entities/enemy.js','const types = (G.DEX_BY[def.dex] && G.DEX_BY[def.dex].types) || [];',
   'const types = regionalMon?.types || (G.DEX_BY[def.dex] && G.DEX_BY[def.dex].types) || [];');
  patch('js/entities/enemy.js','this.mon = G.DEX_BY[def.dex] || null;',
   'this.mon = regionalMon || G.DEX_BY[def.dex] || null;');
  patch('js/entities/enemy.js','  G.Enemy = Enemy;',
   '  G.Enemy = Enemy;\n'+
   '  G.PKMSVVCreateRegionalEnemyQA=function(identity,def,x,y,sc,mon){\n'+
   '    const f=G.PKMSVVRegionalActorsQA.resolve(identity);\n'+
   '    if(!mon||JSON.stringify(mon)!==JSON.stringify(f.mon)||G.DEX_BY[f.id])throw Error("Invalid native regional mon");\n'+
   '    const exact={...f.mon,types:f.mon.types.slice()};\n'+
   '    return new Enemy({...def,dex:f.id,name:exact.name},x,y,sc,false,exact);\n'+
   '  };');
  fs.copyFileSync(path.join(project,'src','pkmsvv-regional-actors-qa.js'),path.join(game,'js','systems','pkmsvv-regional-actors-qa.js'));
  fs.copyFileSync(path.join(project,'src','pkmsvv-regional-ownership-qa.js'),path.join(game,'js','systems','pkmsvv-regional-ownership-qa.js'));
  fs.copyFileSync(path.join(project,'src','pkmsvv-regional-encounters-qa.js'),path.join(game,'js','systems','pkmsvv-regional-encounters-qa.js'));
  fs.copyFileSync(path.join(project,'src','pkmsvv-regional-selection-qa.js'),path.join(game,'js','systems','pkmsvv-regional-selection-qa.js'));
  fs.copyFileSync(path.join(project,'src','pkmsvv-regional-progression-qa.js'),path.join(game,'js','systems','pkmsvv-regional-progression-qa.js'));
  patch('dev.html','<script defer src="js/data/sprites-meta.js"></script>',
   '<script defer src="js/data/sprites-meta.js"></script>\n<script defer src="js/systems/pkmsvv-regional-actors-qa.js"></script>\n<script defer src="js/systems/pkmsvv-regional-ownership-qa.js"></script>\n<script defer src="js/systems/pkmsvv-regional-encounters-qa.js"></script>\n<script defer src="js/systems/pkmsvv-regional-selection-qa.js"></script>\n<script defer src="js/systems/pkmsvv-regional-progression-qa.js"></script>');
  // The real native normal spawn loop reserves one slot for the isolated
  // local encounter when due; use the same ring placement and live cap.
  patch('js/systems/spawner.js','    const bossFight = G.EnemyMgr.bossAlive();',
   '    const bossFight = G.EnemyMgr.bossAlive();\n'+
   '    if(!bossFight&&G.EnemyMgr.count<CAP&&players.length===1){\n'+
   '      const p=anchor();\n'+
   '      G.PKMSVVRegionalEncountersQA?.maybeSpawn(t,p,dex=>freePoint(p,Math.random()*6.2832,G.Sprites.hovers(dex)),CAP);\n'+
   '    }');
  // Native death transition only, ahead of generic loot/Shiny grants. The
  // encounter module validates real HP, identity, manager and run context.
  patch('js/entities/enemy.js','      if (this.boss && !this.judge) {',
   '      if(G.PKMSVVRegionalEncountersQA?.onDeath(this))return;\n      if (this.boss && !this.judge) {');
 }
 execFileSync(process.execPath,[path.join(project,'scripts','build-eternamax-qa.cjs')],{cwd:project,stdio:'inherit'});
 // Signature+ requires the exact verified 176-move registry, and remains
 // isolated from the normal release and networked native-move exclusions.
 if(process.env.PKMSVV_BETA_176_SKILLS_QA==='1'){
  fs.copyFileSync(path.join(project,'src','pkmsvv-signature-plus-qa.js'),path.join(game,'js','systems','pkmsvv-signature-plus-qa.js'));
  patch('dev.html','<script defer src="js/systems/pkmsvv-3ds-stage10-final-moves.js"></script>',
   '<script defer src="js/systems/pkmsvv-3ds-stage10-final-moves.js"></script>\n<script defer src="js/systems/pkmsvv-signature-plus-qa.js"></script>');
  patch('js/systems/levelup.js','          G.Moves.evolve(m);','          if(!G.Moves.evolve(m))return;');
  fs.copyFileSync(path.join(project,'src','pkmsvv-homing-qa.js'),path.join(game,'js','systems','pkmsvv-homing-qa.js'));
  patch('dev.html','<script defer src="js/systems/pkmsvv-signature-plus-qa.js"></script>',
   '<script defer src="js/systems/pkmsvv-signature-plus-qa.js"></script>\n<script defer src="js/systems/pkmsvv-homing-qa.js"></script>');
  patch('js/entities/projectile.js','      if (p.homing > 0 && p.friendly) {',
   '      if (p.homing > 0 && p.friendly && !G.PKMSVVHomingQA?.steer(p,dt,enemies,player)) {');
 }
 // Ranged elites keep native shot timing and aim, adding only legal footwork.
 patch('js/entities/enemy.js',
  '        this.shotCd -= dt;\n        if (this.shotCd <= 0 && dist < range) {',
  '        const footwork=G.PKMSVVCombatTacticsQA?.rangedFootwork(this,pl,spd,range,dist);\n        if(footwork){vx=footwork[0];vy=footwork[1];animBase="Walk";}\n        this.shotCd -= dt;\n        if (this.shotCd <= 0 && dist < range) {');
 // Arena Solo and Champion retain the native boss cast and damage pipeline.
 // Only non-casting movement may sidestep a real incoming player projectile.
 patch('js/entities/enemy.js',
  '        [vx, vy, animBase] = this.bossMove(dt, pl, dist, dx, dy, spd);',
  '        [vx, vy, animBase] = this.bossMove(dt, pl, dist, dx, dy, spd);\n        const spacing=G.PKMSVVCombatTacticsQA?.arenaSpacing(this,pl,spd,vx,vy);\n        if(spacing){vx=spacing[0];vy=spacing[1];}\n        const arenaFootwork=G.PKMSVVCombatTacticsQA?.arenaFootwork(this,pl,spd,vx,vy,dt);\n        if(arenaFootwork){vx=arenaFootwork[0];vy=arenaFootwork[1];animBase="Walk";}');
 // Native attack selection and recovery, scoped to tagged offline Arena rivals.
 patch('js/entities/enemy.js',
  '      if (ai.cast) return this.bossCast(dt, pl);',
  '      G.PKMSVVCombatTacticsQA?.arenaSkillClock(this,pl,dt);\n      if (ai.cast) return this.bossCast(dt, pl);\n      G.PKMSVVCombatTacticsQA?.arenaPlan(this,pl,dt);');
 // Arena-only enemy skill kits: choose once, then use native cast lifecycle.
 patch('js/entities/enemy.js',
  '      if (ai.cd <= 0) {\n        let id = null;',
  '      if (ai.cd <= 0) {\n        if(G.PKMSVVCombatTacticsQA?.arenaSkillStart(this,pl,dist)){if(ai.cast)return [0,0,"Idle"];return [vx,vy,"Walk"];}\n        let id = null;');
 patch('js/entities/enemy.js',
  '    bossCast(dt, pl) {\n      const ai = this.ai, c = ai.cast;',
  '    bossCast(dt, pl) {\n      const custom=G.PKMSVVCombatTacticsQA?.arenaSkillCast(this,pl,dt);if(custom)return custom;\n      const ai = this.ai, c = ai.cast;');
 // Earlier integration stages patch the update signature/body prefix.
 // Anchor to the unique native status-decay line before stun/sleep handling.
 patch('js/entities/enemy.js',
  '      if (this.rd > 0) this.rd *= Math.exp(-dt / RD_TAU);',
  '      G.PKMSVVCombatTacticsQA?.arenaSkillInterrupt(this,pl);\n      G.PKMSVVCombatTacticsQA?.arenaPowerTick(this,pl,dt);\n      if (this.rd > 0) this.rd *= Math.exp(-dt / RD_TAU);');
 // No contact strike/knockback from a paused Champion team during the Mega cinematic.
 patch('js/systems/combat.js',
  '      if (e.arceus || e.touchCd > 0 || e.behavior === \'thief\' || e.stunT > 0 || e.sleepT > 0 || (e.net && e.net.st & 16)) continue;',
  '      if (G.PKMSVVCombatTacticsQA?.arenaContactPaused(e) || e.arceus || e.touchCd > 0 || e.behavior === \'thief\' || e.stunT > 0 || e.sleepT > 0 || (e.net && e.net.st & 16)) continue;');
 // Only Arena-tagged telegraphs can be cancelled by death/CC/transition.
 // Do not reset player invulnerability for these single-hit new attacks.
 patch('js/systems/hazards.js',
  '      const h = list[i];\n      h.t += dt;',
  '      const h = list[i];\n      if(h.pkmsvvArenaOwner&&!h.hit&&!G.PKMSVVCombatTacticsQA?.arenaHazardActive(h,G.Game?.player)){list.splice(i,1);continue;}\n      h.t += dt;');
 patch('js/systems/hazards.js',
  '          pl.invuln = 0;\n          pl.hurt(',
  '          if(!h.pkmsvvArenaOwner)pl.invuln = 0;\n          const arenaHpBefore=pl.hp;\n          pl.hurt(');
 patch('js/systems/hazards.js',
  '          pl.hurt(h.pct ? Math.max(h.dmg, pl.maxHp * h.pct) : h.dmg, h.type, !!h.pure, h.cat);',
  '          pl.hurt(h.pct ? Math.max(h.dmg, pl.maxHp * h.pct) : h.dmg, h.type, !!h.pure, h.cat);\n          if(h.pkmsvvArenaSupport)G.PKMSVVCombatTacticsQA?.arenaSupportHit(h,pl,arenaHpBefore);');
 patch('js/entities/enemy.js',
  '      // --- integración ---\n      const ox = this.x, oy = this.y;',
  '      const supportSteer=G.PKMSVVCombatTacticsQA?.supportSteer(this,pl,spd,dt);\n      if(supportSteer){vx=supportSteer[0];vy=supportSteer[1];animBase="Walk";}\n      // --- integración ---\n      const ox = this.x, oy = this.y;');
 patch('js/entities/enemy.js',
  '      if (ai.fury && Math.random() < 0.35) ai.cd = 0.3;',
  '      if (ai.fury && Math.random() < 0.35) ai.cd = 0.3;\n      ai.cd=G.PKMSVVCombatTacticsQA?.arenaRecovery(this,ai.cd)??ai.cd;');
 // Add actual movement/Rest/FPS status before the existing active buff row.
 // Retain its native anchor and downstream Co-op HUD layout logic.
 patch('js/ui/hud.js','    let bx = px;\n    ctx.textAlign = \'left\';',
  '    let bx = px;\n    bx=G.PKMSVVCombatTacticsQA?.drawStatus(ctx,bx,py+34,w,pl)??bx;\n    ctx.textAlign = \'left\';');
 // Legacy vortex shares the same host-authoritative displacement policy
 // as the native 3DS fields. Leave excluded modes and original damage alone.
 patch('js/systems/combat.js',
  '        const k = Math.min(d, f.pull * dt * (e.boss || e.judge ? 0.25 : 1));\n        e.x += dx / d * k; e.y += dy / d * k;',
  '        const balance=G.PKMSVVCombatBalanceQA;\n        const k = Math.min(d, f.pull * dt * (balance?.dragScale(e,"vortex") ?? (e.boss || e.judge ? 0.25 : 1)));\n        if(balance?.tier(e))balance.drag(e,dx/d*k,dy/d*k);else { e.x += dx / d * k; e.y += dy / d * k; }');
 // Blank TM is an opt-in QA item; normal release builds retain their catalogue.
 patch('js/data/shop.js',"  const ORDER = ['mint', 'cap', 'caph', 'pippiReset'];",
  "  ITEMS.blankTm={name:'TM Trống',icon:'book',price:500,desc:'Erase one learned TM without refund.'};\n  const ORDER = ['mint', 'cap', 'caph', 'pippiReset','blankTm'];");
 patch('js/systems/mons.js','    s.ptm[dex] = taught(dex).concat([id]);',
  '    s.ptm[dex] = taught(dex).concat([id]);\n    G.PKMSVVProgressionMerge?.recordTM(s,{dex:Number(dex),move:id,instance:null,legacy:true,action:"teach"});');
 fs.copyFileSync(path.join(project,'src','pkmsvv-wisdom-qa.js'),path.join(game,'js','systems','pkmsvv-wisdom-qa.js'));
 patch('dev.html','<script defer src="js/systems/levelup.js"></script>',
  '<script defer src="js/systems/pkmsvv-wisdom-qa.js"></script>\n<script defer src="js/systems/levelup.js"></script>');
 patch('js/systems/levelup.js','    return out;\n  }\n\n  /** Devuelve 3 cartas distintas, elegidas por peso. */',
  '    const wisdom=G.PKMSVVWisdomQA?.card(pl);if(wisdom)out.push(wisdom);\n    return out;\n  }\n\n  /** Devuelve 3 cartas distintas, elegidas por peso. */');
 fs.copyFileSync(path.join(project,'src','pkmsvv-progression-merge.js'),path.join(game,'js','core','pkmsvv-progression-merge.js'));
 patch('dev.html','<script defer src="js/core/db.js"></script>',
  '<script defer src="js/core/pkmsvv-progression-merge.js"></script>\n<script defer src="js/core/db.js"></script>');
 patch('js/core/db.js','    r.created = Math.min(a.created || Date.now(), b.created || Date.now());',
  '    G.PKMSVVProgressionMerge.apply(r,newer,older);\n'+(process.env.PKMSVV_REGIONAL_FORMS_QA==='1'?'    G.PKMSVVRegionalOwnershipQA.mergeSave(r,newer,older);\n    G.PKMSVVRegionalProgressionQA.mergeSave(r,newer,older);\n':'')+'    r.created = Math.min(a.created || Date.now(), b.created || Date.now());');
 // In the native lobby, wait for the LAN/Wi-Fi lock acknowledgement before
 // broadcasting a new normal-Co-op start. Keep other game modes unchanged.
 patch('js/ui/social-ui.js','    function start() {\n      const room = G.Social.room;',
  '    let pkmsvvStartPending=false;\n    async function start() {\n      const room = G.Social.room;');
 patch('js/ui/social-ui.js','      G.Social.setOpen(false);\n      G.Net.broadcast(cfg);\n      G.Flow.startCoop(cfg);',
  [
   '      if(G.LanBus&&G.PKMSVVBigUpdateQA&&["coop","eggrush","royale","berry","berryeasy","fossil_lab"].includes(room.mode)){',
   '        if(pkmsvvStartPending||room.open!==true)return;',
   '        pkmsvvStartPending=true;',
   '        try{',
   '          await G.Social.setOpen(false);',
   '          const startAt=Date.now();',
   '          while(G.Social.room?.id===room.id&&G.Social.room.open!==false&&Date.now()-startAt<3000)',
   '            await new Promise(resolve=>setTimeout(resolve,50));',
   '          const locked=G.Social.room;',
   '          const ids=members=>members.map(m=>m.uid).sort().join("|");',
   '          if(locked?.id!==room.id||locked.open!==false||locked.host!==room.host||',
   '             !Number.isSafeInteger(locked.matchSerial)||locked.matchSerial<1||ids(locked.members)!==ids(cfg.members))',
   '            throw Error("Room lock or roster changed");',
   '          G.Net.broadcast(cfg);G.Flow.startCoop(cfg);',
   '        }catch(err){',
   '          if(G.Social.room?.id===room.id&&G.Social.room?.isHost)await G.Social.setOpen(true);',
   '          G.UI?.toast?.(G.I18n?.lang==="vi"?"Chưa khóa được phòng. Hãy thử lại.":"Room could not be locked. Retry.",3500);',
   '        }finally{pkmsvvStartPending=false;}',
   '        return;',
   '      }',
   '      G.Social.setOpen(false);',
   '      G.Net.broadcast(cfg);',
   '      G.Flow.startCoop(cfg);'
  ].join('\n'));
 // Scope normal Co-op progression to the native locked room and real Host.
 // The competitive level-up patch already extends f.lu above; retain its condition.
 fs.copyFileSync(path.join(project,'src','lan','rift-resync.js'),path.join(game,'js','net','pkmsvv-rift-resync.js'));
 patch('dev.html','<script defer src="js/net/coop.js"></script>',
  '<script defer src="js/net/pkmsvv-rift-resync.js"></script>\n<script defer src="js/net/coop.js"></script>');
 patch('js/net/coop.js','    members = cfg.members;',
  '    members = cfg.members;\n    G.PKMSVVCoopRiftResync?.begin(cfg,me,host);\n    G.PKMSVVBigUpdateQA?.beginCoop(G.DB.save,pl,cfg,me,host);');
 patch('js/net/coop.js','  function end() {\n    active = false; host = false; local = null;',
  '  function end() {\n    active = false; host = false; local = null;\n    G.PKMSVVCoopRiftResync?.end();');
 patch('js/net/coop.js','    if (waiting.size || (pkmsvvCompetitive() && levelSeq)) f.lu = [levelSeq, levelNow];\n    return f;',
  '    if (waiting.size || (pkmsvvCompetitive() && levelSeq)) f.lu = [levelSeq, levelNow];\n    return G.PKMSVVCoopRiftResync?.stamp(f)??f;');
 patch('js/net/coop.js','  function onHostFrame(msg) {\n    lastHostAt = performance.now();',
  '  function onHostFrame(msg) {\n    if(G.PKMSVVCoopRiftResync?.accept(msg)===false)return;\n    lastHostAt = performance.now();');
 patch('js/systems/rift.js',"      case 'arena': begin(ev[1]); break;",
  "      case 'arena': if(G.PKMSVVCoopRiftResync?.allowArenaEvent(ev[1])!==false)begin(ev[1]); break;");
 patch('js/net/coop.js','  function tick(dt) {\n    if (!active) return;',
  '  function tick(dt) {\n    if (!active) return;\n    if(host)G.PKMSVVBigUpdateQA?.observeCoopHost(local,api.team());');
 patch('js/net/coop.js','    const ja = G.Judgment.netState();',
  '    const progressTag=G.PKMSVVBigUpdateQA?.coopFrameTag(local);\n    if(progressTag)f.pkmsvvProgressRun=progressTag;\n    const ja = G.Judgment.netState();');
 patch('js/net/coop.js','    for (const ev of msg.ev || []) applyHostEvent(ev);',
  '    G.PKMSVVBigUpdateQA?.observeCoopFrame(local,msg,hostUid);\n    for (const ev of msg.ev || []) {applyHostEvent(ev);if(!active)return;}\n    G.PKMSVVCoopRiftResync?.apply(msg);');
 patch('js/net/coop.js',"      case 'ov': { const cb = api.over; const d = ev[1]; end(); cb(d); break; }",
  "      case 'ov': { const cb = api.over; const d = ev[1]; G.PKMSVVBigUpdateQA?.acceptCoopTerminal(local,d,hostUid); end(); cb(d); break; }");
 patch('js/net/coop.js',"    emit(['ov', data]);",
  "    emit(['ov', G.PKMSVVBigUpdateQA?.finalizeCoopHost(local,data) || data]);");
 patch('js/net/coop.js',"      emit(['ov', Object.assign(api.summary ? api.summary() : {}, { why: 'host' })]);",
  "      const data=Object.assign(api.summary ? api.summary() : {}, { why: 'host' });\n      emit(['ov', G.PKMSVVBigUpdateQA?.finalizeCoopHost(local,data) || data]);");
 // Weekly bonus and existing mission rewards share one real save commit.
 // Queue achievement notices until success, and re-render failed claims
 // because the rollback may replace the previous mission object reference.
 patch('js/systems/progress.js','  let achT = 0, toastQ = [], toastT = 0;',
  '  let achT = 0, toastQ = [], toastT = 0, claimNotices=null;');
 patch('js/systems/progress.js',
  [
   '    if (!s || m.claimed || !done(m)) return false;',
   '    m.claimed = true;',
   '    grant(G.MissionDefs.BY[m.id].reward);',
   '    s.stats.missionsDone = (s.stats.missionsDone || 0) + 1;',
   "    event('missionDone', { daily: !weekly });",
   '    G.DB.commit(true);',
   '    return true;'
  ].join('\n'),
  [
   '    if (!s || !m || m.claimed || !done(m) || claimNotices) return false;',
   '    const change=()=>{',
   '      m.claimed=true; grant(G.MissionDefs.BY[m.id].reward);',
   '      s.stats.missionsDone=(s.stats.missionsDone||0)+1;',
   "      event('missionDone',{daily:!weekly});",
   '    };',
   '    if(!G.PKMSVVBigUpdateQA){change();return G.DB.commit(true)!==false;}',
   '    claimNotices=[];let result=null,notices;',
   '    try{result=G.PKMSVVBigUpdateQA.claimMission(s,m,weekly,change);}',
   '    finally{notices=claimNotices;claimNotices=null;}',
   '    G.UI?.refreshCoins?.();',
   '    if(!result){G.UI?.toast?.(G.I18n?.lang==="vi"?"Không lưu được thưởng nhiệm vụ. Hãy thử lại.":"Could not save mission reward. Retry.",3500);return false;}',
   '    for(const row of notices)notify(...row);',
   '    if(result.egg)G.UI?.toast?.(G.I18n?.lang==="vi"?"Nhận trứng thu phục! Ghé máy ấp ở phòng nghiên cứu.":"Recruitment egg earned! Visit the research lab.",4000);',
   '    return true;'
  ].join('\n'));
 patch('js/systems/progress.js','  function notify(title, sub, ach) {',
  '  function notify(title, sub, ach) {\n    if(claimNotices){claimNotices.push([title,sub,ach]);return;}');
 patch('js/ui/goals-ui.js',"btn.onclick = () => { if (G.Progress.claim(m, weekly)) { G.Audio.sfx('buy'); G.UI.toast('¡Premio recogido!'); render(); } };",
  "btn.onclick = () => { if(btn.disabled||!btn.isConnected)return;btn.disabled=true;if (G.Progress.claim(m, weekly)) { G.Audio.sfx('buy'); G.UI.toast('¡Premio recogido!'); } render(); };");
 patch('js/ui/goals-ui.js',"          const btn = document.createElement('button');\n          if (m.claimed)",
  "          if(weekly&&!m.claimed&&G.PKMSVVBigUpdateQA){const note=document.createElement('small');note.className='sub';note.textContent=G.I18n?.lang==='vi'?'🥚 Thêm trứng Baby nếu máy ấp còn chỗ và có Pokémon phù hợp.':'🥚 Bonus Baby egg if an eligible Pokémon and free slot are available.';el.append(note);}\n          const btn = document.createElement('button');\n          if (m.claimed)");
 // Capture the authentic Rift boss actor, including when EnemyMgr has already
 // removed its corpse. Missing actors alone must never award a recruitment egg.
 patch('js/systems/rift.js','    arena.bossId = e.id;',
  '    arena.bossId = e.id;\n    G.PKMSVVBigUpdateQA?.registerRift(G.Game.player,arena,e);');
 patch('js/systems/rift.js',"    arena.phase = 'won'; arena.endT = 5;",
  "    arena.phase = 'won'; arena.endT = 5;\n    G.PKMSVVBigUpdateQA?.markRiftWin(G.Game.player,arena);");
 // Restrict the native ordinary wild/boss cast and lost-Pokémon rescue pool,
 // without deleting species from the real Dex, support catalogue or Berry bosses.
 patch('js/data/enemies.js','G.DEX.filter(p => p.rarity < 5 &&','G.DEX.filter(p => !G.PKMSVVBigUpdateQA?.isEggOnly?.(p.dex) && p.rarity < 5 &&');
 patch('js/data/enemies.js','const ok = p => !p.leg && G.SPRITE_META[p.dex]','const ok = p => !G.PKMSVVBigUpdateQA?.isEggOnly?.(p.dex) && !p.leg && G.SPRITE_META[p.dex]');
 patch('js/systems/events.js','G.DEX.filter(p => p.rarity <= 3 && !p.leg','G.DEX.filter(p => !G.PKMSVVBigUpdateQA?.isEggOnly?.(p.dex) && p.rarity <= 3 && !p.leg');
 patch('js/game.js','    G.PKMSVVEvo.reset(pl);',
  '    G.PKMSVVEvo.reset(pl);\n    G.PKMSVVBigUpdateQA?.begin(save,pl,coop);');
 patch('js/game.js','    G.PKMSVVCollect.onRunEnd(save,pl.dex,time);',
  '    G.PKMSVVCollect.onRunEnd(save,pl.dex,time);\n    const pkmsvvCoopProgress=G.PKMSVVBigUpdateQA?.settle(save,pl,time,coop);');
}
if(process.env.PKMSVV_REGIONAL_FORMS_QA==='1'){
 // Select the exact owned form at the real native startRun, preserving the
 // canonical partner and using global upgrades only for the trial. Do not
 // import another species' bindings, bans, personal upgrades or Rank.
 patch('js/game.js','    const perks = G.GlobalPower.combine(G.Upgrades.perks(G.DB.upgradesOf(mon.dex)),G.GlobalPower.effectiveLevels(save));',
  '    const regionalRaid=G.PKMSVVLegendaryRaidCombatQA?.regionalLoadout();\n'+
  '    const regionalTrial=regionalRaid||G.PKMSVVRegionalSelectionQA.take(save,coop);\n'+
  '    const perks = regionalRaid?{}:G.GlobalPower.combine(G.Upgrades.perks(regionalTrial?{}:G.DB.upgradesOf(mon.dex)),G.GlobalPower.effectiveLevels(save));');
 patch('js/game.js','    pl = new G.Player(mon, perks, !!save.partnerShiny && G.DB.ownsShiny(mon.dex));',
  '    pl = regionalTrial?G.PKMSVVRegionalSelectionQA.create(regionalTrial,perks):new G.Player(mon, perks, !!save.partnerShiny && G.DB.ownsShiny(mon.dex));');
 patch('js/game.js','    pl.addMove(G.startMoveOf(mon.dex));',
  '    if(regionalTrial)pl.bind={};\n    pl.addMove(regionalTrial?G.Moves.startFor(pl.mon):G.startMoveOf(mon.dex));');
 patch('js/game.js','    pl.setAbility(G.Mons.abilityOf(mon.dex).id);',
  '    if(!regionalTrial)pl.setAbility(G.Mons.abilityOf(mon.dex).id);');
 patch('js/game.js','G.Moves.poolFor(mon).filter(id =>',
  'G.Moves.poolFor(pl.mon).filter(id =>');
 patch('js/game.js','G.Sprites.preload([mon.dex], 8000, pl.shiny);','G.Sprites.preload([pl.dex], 8000, pl.shiny);');
 patch('js/game.js','    save.pused[pl.dex] = (+save.pused[pl.dex] || 0) + 1;',
  '    if(!pl.regionalIdentity)save.pused[pl.dex] = (+save.pused[pl.dex] || 0) + 1;');
 patch('js/game.js','    G.PKMSVVCollect.onRunEnd(save,pl.dex,time);',
  '    if(!pl.regionalIdentity)G.PKMSVVCollect.onRunEnd(save,pl.dex,time);');
 patch('js/game.js','    G.PKMSVVBigUpdateQA?.begin(save,pl,coop);',
  '    G.PKMSVVBigUpdateQA?.begin(save,pl,coop);\n    G.PKMSVVRegionalProgressionQA.begin(save,pl,coop);');
 patch('js/game.js','    const pkmsvvCoopProgress=G.PKMSVVBigUpdateQA?.settle(save,pl,time,coop);',
  '    const pkmsvvCoopProgress=G.PKMSVVBigUpdateQA?.settle(save,pl,time,coop);\n    G.PKMSVVRegionalProgressionQA.settle(save,pl,time,coop);');
 patch('js/game.js','    const ok = clean();','    const ok = !pl.regionalIdentity && clean();');
 // The earlier global-upgrade pass rewrites the native slot setup.
 // Reset before the confirmed starter/second-move anchors instead of
 // trying to patch an already-removed upstream pbind/pban expression.
 patch('js/game.js','    for (let i = 1; i < Math.min(2,perks.startMoves); i++) {',
  '    if(regionalTrial)pl.banned=new Set();\n    for (let i = 1; i < Math.min(2,perks.startMoves); i++) {');
}
// G-Max original Web art is strictly ephemeral and isolated. The importer
// validates the pinned public version, exact owner/visual IDs, every hash,
// decoded row and fallback before modifying the native sprite registry.
if(process.env.PKMSVV_WEB_GMAX_QA==='1'){
 if(process.env.PKMSVV_BIG_UPDATE_QA!=='1'||process.env.PKMSVV_BETA_176_SKILLS_QA!=='1')
  throw Error('G-Max Web art requires isolated Big Update QA');
 execFileSync(process.execPath,[path.join(project,'scripts','import-web-gmax-qa.cjs')],{cwd:project,stdio:'inherit'});
 fs.copyFileSync(path.join(project,'src','pkmsvv-web-gmax-waves-qa.js'),path.join(game,'js','systems','pkmsvv-web-gmax-waves-qa.js'));
 patch('dev.html','<script defer src="js/data/sprites-meta.js"></script>',
  '<script defer src="js/data/sprites-meta.js"></script>\n<script defer src="js/systems/pkmsvv-web-gmax-waves-qa.js"></script>');
 patch('js/entities/player.js','this.dmgReduce + this.buffs.def.n * this.buffs.def.amount',
  'this.dmgReduce + this.buffs.def.n * this.buffs.def.amount + (G.PKMSVVWebGmaxWavesQA?.shield(this)||0)');
 patch('js/core/sprites.js',"    if (has(m, anim, shiny)) return anim;",
  "    if (has(m, anim, shiny)) return anim;\n"+
  "    const fallback=m.pkmsvvGmaxAliases?.[shiny?'shiny':'normal']?.[anim];\n"+
  "    if(fallback&&has(m,fallback,shiny))return fallback;");
}
// Windows and Android remain strictly offline-first: do NOT inject the external
// browser Online mode switch. The existing native save identity remains unchanged.
// Invoke the installed minifier directly: npx.cmd + shell splits Windows paths
// containing spaces (for example Documents/ChatGPT/PKM SVV).
patch('tools/build.js',
 "execFileSync(npx, ['--yes', 'terser@5', tmp, '--compress', 'passes=1', '--mangle', '--comments', 'false', '--ecma', '2020', '-o', outJs],\n  { stdio: 'inherit', shell });",
 "execFileSync(process.execPath, [require.resolve('terser/bin/terser'), tmp, '--compress', 'passes=1', '--mangle', '--comments', 'false', '--ecma', '2020', '-o', outJs],\n  { stdio: 'inherit' });");
require('./patch-frame-performance.cjs')(patch);
// Load once after FX exists. The native Graphics selector owns this mode.
fs.copyFileSync(path.join(project,'src/pkmsvv-horde-performance.js'),path.join(game,'js/entities/pkmsvv-horde-performance.js'));
patch('dev.html','<script defer src="js/entities/fx.js"></script>',
 '<script defer src="js/entities/fx.js"></script>\n<script defer src="js/entities/pkmsvv-horde-performance.js"></script>');
patch('js/game.js',"    if (state === 'playing') G.Settings.sample(real);",
 "    if (state === 'playing') G.Settings.sample(real);\n    G.PKMSVVHordePerformance.sampleFrame(ts);");
// December resource/graphics pilot remains isolated until matching native QA.
if(process.env.PKMSVV_ENGINE_P0_QA==='1')
 execFileSync(process.execPath,[path.join(project,'scripts','patch-engine-p0.cjs'),game],{cwd:project,stdio:'inherit'});
// Isolated postgame combat practice must not enter normal survival settlement
// even from the native pause button's closure-local quitRun().
if(process.env.PKMSVV_LEGENDARY_RAID_QA==='1'){
 if(process.env.PKMSVV_BIG_UPDATE_QA!=='1'||process.env.PKMSVV_LAN_BUILD!=='1')
  throw Error('Raid combat practice is restricted to isolated LAN QA');
 patch('js/game.js','  function endRun(dead = true) {',
  "  function endRun(dead = true) {\n    if(G.PKMSVVLegendaryRaidCombatQA?.interceptEnd?.(dead))return;");
 if(process.env.PKMSVV_RAID_LAN_QA==='1'){
  patch('js/game.js','    const mon = G.Mons.monFor(save.partner);',
   '    const raidPick=G.PKMSVVLegendaryRaidCombatQA?.lobbyLoadout();\n    const mon = G.Mons.monFor(raidPick&&!raidPick.formId?raidPick.dex:save.partner,raidPick?.raidKit?G.NATURE_BY[raidPick.raidKit.nature]:null);');
  // Same bounded rank packet for both Host and guest. No local account
  // lookup for a remote actor; regional form policy remains unchanged.
  if(process.env.PKMSVV_REGIONAL_FORMS_QA==='1'){
   patch('js/game.js','    const perks = regionalRaid?{}:G.GlobalPower.combine(G.Upgrades.perks(regionalTrial?{}:G.DB.upgradesOf(mon.dex)),G.GlobalPower.effectiveLevels(save));',
    '    const perks = raidPick?G.PKMSVVRaidPartyQA.nativePerks(raidPick):regionalRaid?{}:G.GlobalPower.combine(G.Upgrades.perks(regionalTrial?{}:G.DB.upgradesOf(mon.dex)),G.GlobalPower.effectiveLevels(save));');
   patch('js/game.js','    if(!regionalTrial)pl.setAbility(G.Mons.abilityOf(mon.dex).id);',
    '    if(!regionalTrial)pl.setAbility(raidPick?.raidKit?.ability??G.Mons.abilityOf(mon.dex).id);');
   patch('js/game.js','    pl.addMove(regionalTrial?G.Moves.startFor(pl.mon):G.startMoveOf(mon.dex));',
    '    if(raidPick)pl.bind={};\n    pl.addMove(regionalTrial?G.Moves.startFor(pl.mon):(raidPick?.raidKit?.move||G.startMoveOf(mon.dex)));');
  }else{
   patch('js/game.js','    const perks = G.GlobalPower.combine(G.Upgrades.perks(G.DB.upgradesOf(mon.dex)),G.GlobalPower.effectiveLevels(save));',
    '    const perks = raidPick?G.PKMSVVRaidPartyQA.nativePerks(raidPick):G.GlobalPower.combine(G.Upgrades.perks(G.DB.upgradesOf(mon.dex)),G.GlobalPower.effectiveLevels(save));');
   patch('js/game.js','    pl.setAbility(G.Mons.abilityOf(mon.dex).id);',
    '    pl.setAbility(raidPick?.raidKit?.ability??G.Mons.abilityOf(mon.dex).id);');
   patch('js/game.js','    pl.addMove(G.startMoveOf(mon.dex));',
    '    if(raidPick)pl.bind={};\n    pl.addMove(raidPick?.raidKit?.move||G.startMoveOf(mon.dex));');
  }
  patch('js/game.js','    for (let i = 1; i < Math.min(2,perks.startMoves); i++) {',
   '    if(raidPick&&!raidPick.formId)G.PKMSVVRaidPartyQA.addOpening(pl,perks);\n    else for (let i = 1; i < Math.min(2,perks.startMoves); i++) {');
  patch('js/game.js','new G.Player(mon, perks, !!save.partnerShiny && G.DB.ownsShiny(mon.dex))',
   'new G.Player(mon, perks, raidPick ? raidPick.shiny : !!save.partnerShiny && G.DB.ownsShiny(mon.dex))');
 }
}
// User-approved December Pokémon costumes, isolated integrated QA only.
if(process.env.PKMSVV_WINTER_COSTUME_QA==='1'){
 execFileSync(process.execPath,[path.join(project,'scripts','import-winter-costumes-qa.cjs')],{cwd:project,stdio:'inherit'});
 patch('js/game.js','    G.PKMSVVBigUpdateQA?.begin(save,pl,coop);',
  '    G.PKMSVVBigUpdateQA?.begin(save,pl,coop);\n    G.PKMSVVWinterCostumeQA?.begin(save,pl,coop);');
 patch('js/entities/player.js',"    this.anim.draw(ctx, this.x, this.y, { flash: this.flash > 0, softFlash: true, alpha, color: '#ffcb3d' });",
  "    if(!G.PKMSVVWinterCostumeQA?.draw(this,ctx,this.x,this.y,{flash:this.flash>0,softFlash:true,alpha,color:'#ffcb3d'})) this.anim.draw(ctx, this.x, this.y, { flash: this.flash > 0, softFlash: true, alpha, color: '#ffcb3d' });");
}
// Owner 2026-12-07: remove creator support from every client, not just hide it.
require('./remove-client-donations.cjs').apply(game);
patch('dev.html','<button class="gen-tab" data-t="acc">Cuenta</button>','');
// Offline builds have no login/account tab. Preserve all existing local data
// and route legacy callers to About instead of the former account pane.
patch('js/ui/settings-ui.js','    if (t) tab = t;',
 '    if (t) tab = (t===\'acc\'||t===\'donate\')?\'about\':t;\n    if(tab===\'acc\'||tab===\'donate\')tab=\'about\';');
// A native device-local checkbox, accessible from menu and pause Settings.
// The speech gate is in Pippi, never the combat/support or story engine.
patch('js/core/settings.js','aimManual: false','aimManual: false, pkmsvvMutePippiExplore: false');
patch('js/ui/settings-ui.js',
 "      G.UI.soundControls($('set-sound'));",
 "      G.UI.soundControls($('set-sound'));\n"+
 "      const pippiEn=G.I18n.lang==='en';\n"+
 "      const pippiRow=document.createElement('label');pippiRow.className='set-row';pippiRow.setAttribute('translate','no');\n"+
 "      const pippiText=document.createElement('span');pippiText.className='grow';\n"+
 "      const pippiTitle=document.createElement('b');pippiTitle.textContent=pippiEn?'Mute Pippi in Explore':'Tắt chat Pippi khi Khám phá';\n"+
 "      const pippiDesc=document.createElement('small');pippiDesc.textContent=pippiEn?'Hide spontaneous dialogue. Story, tutorials and support skills stay active.':'Ẩn lời thoại ngẫu nhiên. Cốt truyện, hướng dẫn và kỹ năng hỗ trợ vẫn hoạt động.';\n"+
 "      pippiText.append(pippiTitle,pippiDesc);\n"+
 "      const pippiToggle=document.createElement('input');pippiToggle.type='checkbox';pippiToggle.id='set-pippi-explore-mute';pippiToggle.checked=G.Settings.get('pkmsvvMutePippiExplore')===true;\n"+
 "      pippiToggle.style.cssText='width:24px;height:24px;flex:0 0 24px;accent-color:#d9ae46;';pippiToggle.setAttribute('aria-label',pippiTitle.textContent);\n"+
 "      pippiToggle.onchange=()=>G.Settings.set('pkmsvvMutePippiExplore',pippiToggle.checked);pippiRow.append(pippiText,pippiToggle);box.append(pippiRow);");
// Validate real, already-patched move sources in their actual dev.html order.
// Do not wait for every unrelated browser test to time out on a boot failure.
if(process.env.PKMSVV_BIG_UPDATE_QA==='1'&&process.env.PKMSVV_BETA_176_SKILLS_QA==='1')
 execFileSync(process.execPath,[path.join(project,'scripts','audit-signature-registry.cjs'),game],{cwd:project,stdio:'inherit'});
// Normal/Shiny must run ALL existing display/localization wrappers, not
// the private native open() which writes raw-language strings again.
patch('js/ui/menu.js',
 "        G.Audio.sfx('confirm');\n        open();\n      };\n    });\n\n    const owned =",
 "        G.Audio.sfx('confirm');\n        G.MenuUI.open();\n      };\n    });\n\n    const owned =");
// Explicit isolated December skill expansion; public build flags never enable it yet.
if(process.env.PKMSVV_DECEMBER_MOVES_QA==='1'){
 if(process.env.PKMSVV_BETA_176_SKILLS_QA!=='1')throw Error('December moves require full native 176 baseline');
 require('./install-december-moves-qa.cjs').install(game);
}
// Presentation-only Dynamax opacity correction. Load after native Player
// and Animator, without modifying the invulnerability or damage clock.
fs.copyFileSync(path.join(project,'src','pkmsvv-dynamax-visual.js'),path.join(game,'js','ui','pkmsvv-dynamax-visual.js'));
patch('dev.html','<script defer src="js/ui/pkmsvv-mega-phase3.js"></script>',
 '<script defer src="js/ui/pkmsvv-mega-phase3.js"></script>\n<script defer src="js/ui/pkmsvv-dynamax-visual.js"></script>');
require('./install-project-locales.cjs').install(game);
execFileSync(process.execPath, [path.join(game, 'tools', 'build.js'), '--sin-seo', '--expose'], { cwd: game, stdio: 'inherit' });

const indexPath = path.join(game, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');
if (!html.includes('</head>')) throw new Error('index.html không có thẻ head');
html = html.replace(/<title>[^<]*<\/title>/, '<title>Pokémon Chuyển Sinh — Votri Valley</title>');
html = html.replace('</head>', '<style>\n' +
  'body,button,input,select{font-family:"Segoe UI",Tahoma,Arial,sans-serif!important;}\n' +
  '.menu-left .logo .t1 .splash{max-width:13em;overflow-wrap:normal;white-space:normal;}\n' +
  '.pkmsvv-attribution{font-family:"Segoe UI",Tahoma,sans-serif;color:#ffe3a0;font-size:clamp(11px,1.25vw,14px);line-height:1.45;margin:8px auto 0;text-align:center;max-width:min(420px,90vw);text-shadow:0 1px 3px #111c37;}\n' +
  '.pkmsvv-boot-credit{font-family:"Segoe UI",Tahoma,sans-serif;color:#ffe3a0;font-size:14px;margin:12px auto 0;text-align:center;}\n' +
  '#scr-menu [data-go="friends"], #scr-menu [data-go="rank"], #btn-google, #btn-logout, #set-tabs [data-t="acc"], #btn-support { display: none !important; }\n' +
  '.pkmsvv-evo{position:fixed;inset:0;z-index:9999;background:rgba(5,9,24,.88);display:flex;align-items:center;justify-content:center;padding:16px;overflow-y:auto}\n' +
  '.pkmsvv-evo-panel{background:#172645;border:2px solid #f5d16a;border-radius:14px;padding:20px;width:min(570px,96vw);max-height:90vh;overflow-y:auto;box-shadow:0 18px 70px #000}\n' +
  '.pkmsvv-evo-panel h2{color:#ffde72;text-align:center;margin:0 0 12px;font-size:25px}\n' +
  '.pkmsvv-evo-panel p{color:#d8e8fc;margin:8px 0 14px;line-height:1.45}\n' +
  '.pkmsvv-evo-option,.pkmsvv-evo-skip{display:block;width:100%;padding:12px;border-radius:8px;font-family:inherit;font-size:16px;cursor:pointer;margin:8px 0;text-align:left}\n' +
  '.pkmsvv-evo-option{background:#304c7c;color:#fff;border:1px solid #8ebcfb}.pkmsvv-evo-option:hover{background:#42669e}\n' +
  '.pkmsvv-evo-skip{background:#151f35;color:#c3cede;border:1px solid #536b90;text-align:center}\n' +
  '.pkmsvv-evo-panel{overscroll-behavior:contain;scrollbar-width:thin;}\n' +
  '.pkmsvv-evo-option:disabled{opacity:.47;cursor:not-allowed;background:#182846;color:#a6bad4;border-color:#415577;box-shadow:none;}\n' +
  '.pkmsvv-evo-option{line-height:1.5;white-space:normal;overflow-wrap:anywhere;}\n' +
  '.pkmsvv-evo-transform{display:flex;align-items:flex-start;gap:10px;padding:11px;margin:7px 0 12px;background:#10253c;border:1px solid #6384a9;border-radius:9px;font-size:13px;line-height:1.5;color:#e8efff;}\n' +
  '.pkmsvv-evo-transform input{flex:none;width:21px;height:21px;accent-color:#ffdb66;margin:0;}\n' +
  '@media(max-width:600px){.pkmsvv-evo-panel{padding:14px}.pkmsvv-evo-panel h2{font-size:21px}.pkmsvv-evo-option{font-size:14px;padding:10px}.pkmsvv-evo-transform{font-size:12px}}\n' +
  '</style>\n</head>');
html = html.replace('Web oficial: pokesurvivor.com · si alguien te pide pagar, no somos nosotros',
  'PKMSVV: edición offline no oficial · solo uso personal sin fines comerciales');
fs.writeFileSync(indexPath, html, 'utf8');
// PWA manifest follows the installed application display name on all platforms.
const manifestPath=path.join(game,'manifest.webmanifest');
if(fs.existsSync(manifestPath)){
  const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8'));
  manifest.name='Pokémon Chuyển Sinh — Votri Valley';
  manifest.short_name='Chuyển Sinh';
  manifest.lang='vi';
  fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n','utf8');
}

const notice = fs.readFileSync(path.join(project, 'NOTICE.md'), 'utf8');
fs.writeFileSync(path.join(game, 'NOTICE-PKMSVV.txt'), notice, 'utf8');
console.log('PKMSVV READY: local source, offline cloud disabled, evolution rules (' + evolution.rules.length + ') and tuning applied.');

// Shared result/HUD presentation for PC, Android and Web.
require('./patch-square-hud.cjs').apply(game);
