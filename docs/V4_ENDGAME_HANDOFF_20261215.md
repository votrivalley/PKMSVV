# Pokémon Chuyển Sinh 4.0 — Kỷ Nguyên Chuyển Sinh
Owner approved 2026-12-15. Isolated development branch: `feature/v4-endgame-20261215`.
Exact starting baseline: Build 3000058, commit `6b9b15a07ce4e4031be7c2096d45a559787e8a16`.
Do not merge to main, modify the 3DS port, publish APK/Windows packages, change native signer/app ID/update feed, or deploy to existing public/Beta Web routes. A separate test preview must be proven isolated before use.

## Alpha 1 — foundation (in progress)
- Existing 176 + 105 moves = 281 distinct IDs. Audit exact IDs against the current public 442-row guide; treat inferred names/IDs as candidates, not imported move definitions. Preserve all existing move IDs, five-level balance, evolution, auto/manual skill semantics, Fusion, saves and controller behavior.
- TM: capture actual `G.TM_MOVES` runtime IDs, compare catalog/learnability per Pokémon. 247 is an upstream figure, not a verified SVV count. No TM additions, prices or purchase changes until validation.
- Prestige rules prototype: per Pokémon instance, 100 levels, three tasks each, +0.2% additive bonus per level (max +20%). Proposed gates: Chapter 10 complete and Rank 5; no reset of existing upgrades, Nature, Ability, TM or Rank. No live stat wiring. Prototype task counts and rotation subject to owner balance QA. PvP neutral. Authoritative simulation adapter, persistence, merge, protected duplicate conversion and Save Guardian integration required before enabling.
- Tower: planned 50 floors, variable objectives, checkpoint each 10 floors, preserve run skills and Pippi/Support; Solo first. Need a deterministic session model and terminal reward receipts; no story/Rayquaza changes.
- New code remains unregistered in the production game until integration and QA. No claim of a playable 4.0 build.

## Subsequent integration gates
1. Exact skill/TM IDs and source provenance; behavior QA for each new family, no wholesale upstream code or asset import. Check trademark/art permissions separately.
2. Prestige real PokéBox instance lifecycle, old save migration/merge/rollback, no fabricated task progress or double rewards, PvP isolation.
3. Tower real combat, checkpoints, rewards, skill progression, AI and controller; enforce endgame gate. Co-op Wi-Fi later.
4. UI localization; performance on Web/Windows/Android, RG Cube layouts; restore/regression/CI. Separate test URL only, public release requires owner approval.

First foundation files: `src/v4/prestige-core.cjs`, `scripts/v4-catalog-delta.cjs`, `tests/v4-foundation.test.cjs`.

## Alpha 1.1 — 2026-12-16
Read actual foundation run 49559992658. Rules PASS; source-audit job failed because complete verified definitions unavailable and 29 of the 105 installed profiles did not pass current strict source matching (76 strict matches). The stable public guide yields 278 exact name-ID matches, 164 review candidates, 3 local aliases/IDs (ember, giga-drain, leaf-storm). Record factual candidate inventory in data/v4/skill-review-20261215.json; 107 have public-page and declared-array literal leads with resolved owner field, NOT implementation approval. No additions or changes to 281 baseline moves. Existing strict source audit stays fail-closed. New opt-in V4 runtime QA compiles only isolated LAN preview, exports exact native TM registry and 1,025-species learnability matrix, mounts a read-only individual Prestige panel in PokéBox after existing power control (no Save writes, no live stats, no reward claim). Actual browser report must distinguish legacy from migrated saves; validate genuine full UI before enabling progression. No native packages, public deploy, update feed, 3DS or main changes. Tower still pending real combat integration.

## Alpha 1.2 — skill wave 1
Alpha 1.1 exact run 49604473003 PASS unit and compiled browser; runtime 281 moves, 58 TM IDs, 1,025 species, 10,025 compatibility pairs, zero unknown IDs. Actual PokéBox Normal level 7 vs Shiny level 0 preview and three task rows read-only verified. Strict source audit remains incomplete. Add 16 V4-only reviewed numerical candidate profiles using the existing SVV native move families and established dynamic cast/recoil handlers. Target 297 registered moves; 5 ranks each, signature species locks, Solo only. No exact upstream effect parity claim or TM learnset invention. Existing 281 definitions and default build path remain unchanged. Keep TM additions gated on actual learnset evidence. Next: native combat per new move family, TM source verification, Prestige persistence/authoritative progression and Tower combat. No release or deployment.

## Alpha 1.3 — Wave 2 and native combat gate
Exact Alpha 1.2 run 49605388256 passed unit and compiled browser: 297 registered moves, 16 Alpha IDs, 80 rank instances, 58 TM IDs and 10,025 learnability pairs across 1,025 species, no unknown IDs. Add 12 additional Alpha-only source-reviewed numeric profiles (native stun, drain, burn, poison, slow, ramp and recoil families). Expected 309 moves, 28 Alpha additions. Preserve the original 281 outside the V4 flag. Extend native battle QA to all 105 December + 28 Alpha moves, actual casts, damage, dynamic multipliers, recoil and status effects. New test must pass before claiming combat certification; no upstream effect parity claim. The TM set is unchanged pending evidence of actual species learnsets. No public deployment, feed, native packages or 3DS changes.
