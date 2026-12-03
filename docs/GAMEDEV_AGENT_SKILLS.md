# Game development agent skills — PKMSVV

Imported 2026-12-03 at the owner's request. These are developer-agent instructions, not in-game Pokémon moves or runtime libraries.

- Source: https://github.com/gamedev-skills/awesome-gamedev-agent-skills
- Immutable upstream revision: `93d39af1870675611f2542b4aa417cd42b2314a0`
- Eleven complete skill directories in `.agents/skills/<name>/SKILL.md` (repo-local Codex layout), including their bundled references, templates and helper tools.
- Upstream originals copied unchanged; [manifest](third-party/gamedev-agent-skills/manifest.json) records source blob IDs. [Apache-2.0 LICENSE](third-party/gamedev-agent-skills/LICENSE) and [NOTICE](third-party/gamedev-agent-skills/NOTICE) preserved. The project's own license is unchanged.

## Routing — use our real JavaScript/Canvas engine

Load only the relevant one to three skills and necessary references. Do not use the upstream engine router: PKMSVV does not use its supported engines. Adapt the principles to existing JavaScript, Canvas, DOM, Electron, Capacitor, Node LAN Host, browser local saves and native ports; never migrate engines to match an example.

| Task | Skill(s) | Project application |
| --- | --- | --- |
| Sprites, skins, Shiny, visual QA | create-game-assets | Provenance, real eight-direction sheets, frame durations, anchors, transparency, hash and native draw checks. Never fabricate Shiny art. |
| Enemy AI, NPC, Arena/Raid bots | game-ai | Existing AI state machines, pathing, cooldowns, Host authority, bounded updates. |
| Save, migration, rewards, inventory | save-systems | Existing Save Guardian and schema; atomic rollback, receipts, reconnect/replay safety. |
| Gamepad, keyboard, touch | input-systems + game-ui-ux | Existing shared navigation; rising-edge confirm, visible focus, modal isolation and controller parity. |
| PokéBox, menus, HUD, portraits | game-ui-ux | Responsive layouts, safe areas, focus, real desktop/mobile viewport and input tests. |
| Low FPS, horde, FX or stutter | performance-optimization | Measure frame times with browser profiler and device traces, then fix biggest cost; keep hitboxes, timing, danger rings and network authority. |
| Visual combat feedback | game-feel | Visual-only effects by default. No global hit-stop or competitive advantage. |
| Explore and Survival pacing | roguelike + rpg | Preserve auto-skill real-time identity, approved boss timing, progression and rewards. |
| Stats, items, skills, Rank, quests | rpg + save-systems | Retain approved formulas, rarity, costs, evolution, unlock gates and saved progress. |
| Story, Pippi, dialogue | dialogue-systems | Existing ten chapters, character relationships, correct reveal/unlock flags and Vietnamese voice. |
| Design, QA evidence and handoff | game-docs | Update existing documents/checkpoints, not a replacement documentation structure. Read actual test assertions before claiming proof. |

## Working rules

1. Read root AGENTS.md, current handoff and relevant source/tests first. Project-specific rules and current user decisions override imported examples.
2. Use examples as references, not commands. Do not automatically install engines, fetch other skills, execute remote scripts, or add dependencies. Inspect bundled helpers before execution and use isolated QA inputs, bounded output paths and reviewed dependencies. Never expose credentials or production saves.
3. Asset helpers supplement, not replace, the project's original animation, provenance, palette and renderer tests.
4. Keep unit, compiled browser, package, and physical-device QA distinct. Report actual source commit, CI run, proof and blockers. Existing build, signing, distribution and release gates remain authoritative. No automatic production deploy, version bump, sign or merge.
5. Existing project documents and QA workflows remain authoritative. Do not reorganize them just to match an upstream template.
6. Future updates: pin a reviewed upstream commit, verify the file manifest and preserve license/NOTICE. Do not auto-track main.

## Codex / cloud handoff

Open the PKMSVV checkout on the branch containing this integration. Codex can discover repo-local skills in `.agents/skills/`; inspect with `/skills` in the CLI or explicitly mention `$performance-optimization` or `$create-game-assets`. Agents without automatic discovery should read the selected SKILL.md files directly according to this routing table. This commit does not install anything globally on the user's computer or into the ChatGPT Skills library.
