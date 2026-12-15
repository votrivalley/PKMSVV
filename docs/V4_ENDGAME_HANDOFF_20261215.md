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
