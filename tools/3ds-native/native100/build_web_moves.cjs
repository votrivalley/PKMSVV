// Prints the live Web numbers of the 103 moves both versions share (after pkmsvv-skill-balance.js) as JSON:
//   node build_web_moves.cjs <game/js>  ->  {"ember": {"cd": 1.05, "dmg": 18}, ...}
const fs = require('fs'), vm = require('vm');
const c = {console, Math, Object, Number, Error, Map, Set, Array, String};
c.G = c.globalThis = c.window = c; vm.createContext(c);
for (const f of ['data/moves.js', 'data/pkmsvv-skill-balance.js']) vm.runInContext(fs.readFileSync(process.argv[2] + '/' + f, 'utf8'), c, {filename: f});
const out = {};
for (const [id, m] of Object.entries(c.G.Moves.BY_ID)) {
  const r = out[id] = {cd: m.cd};
  for (const k of ['dmg', 'amount', 'stacks']) if (m[k] != null) r[k] = m[k];
}
console.log(JSON.stringify(out));
