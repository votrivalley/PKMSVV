# Raid AI lobby and independent regional species

Branch: `fix/raid-ai-lobby-20261204`, based on Web reference
`9a9b6d7ee9bb566ce2720026265baf744c005e05`. This branch is source/QA only;
no live Web deployment, Android signer change, PC/APK release or main merge.

## User decisions and implementation

- Local AI Legendary Raid now opens a lobby. Choose 1–3 distinct native
  national Pokémon, add/remove slots and explicitly Start. No boss or battle
  is rolled before Start. Uses real Player actors and existing Raid combat,
  rescue, settlement and personal reward policies.
- Treat 57 regional forms as separate PKMSVV species. The checked-in immutable
  identity map assigns PKMSVV numbers 1026–1082. These are custom numbers,
  not official National Dex numbers. Existing virtual form IDs, source sprite
  IDs, base National Dex references and ownership receipts are unchanged.
- Group Alola in Gen 7, Galar/Hisui in Gen 8 and Paldea in Gen 9. Separate
  PokéBox and Pokédex cards, search, ownership, favorites and six-slot team.
- Independent Rank 0–5 costs 1/2/3/4/5 real normal copies of the exact form,
  retaining one protected base. Shiny and other species are never materials.
  Normal duplicate encounter captures now produce real new receipts. No
  historical duplicates are invented. Existing Rank stats and branch traits
  run through actual Player initialization; competitive/LAN scaling stays
  on its existing policy.
- All 14 ordinary personal upgrade definitions/prices apply through a separate
  form ledger. Starting move and ban preferences use its legal native pool.
  Purchase and save failures roll back atomically. Save Guardian protects
  Rank receipt history and purchased levels. Merge rejects conflicting Rank
  histories and preserves coherent move preferences, including cleared values.

## Verification and reproducibility

`node --test tests/regional-rank-upgrades.test.cjs
tests/save-guardian-regression.test.cjs tests/regional-forms-qa.test.cjs`
passes 20 tests. `tests/raid-regional-menu-browser.cjs` exercises actual browser
menu, selected Pikachu/Eevee actors, Rank 1–5, purchase, reload, actual Solo
Alola actor stats (Rank 5/branch offense/CD .95), independent Pokédex #1031,
ordinary-rank isolation and Shiny retention. Local engine check used Edge
with disposable saves and the existing compiled Web reference with changed
modules replaced in place. It is not a fresh source build or physical APK QA.

`.github/workflows/raid-regional-fix-qa.yml` compiles from source and retains
all native test steps from the integrated Web QA job, adding the new checks.
No publish or package jobs. CI must be read before claiming the source build
passes; failures must be investigated, not skipped.

Broad final unit audit: base 1611 tests,
1456 passed / 135 failed / 20 skipped; candidate 1618 tests, 1463 passed /
same 135 failed / 20 skipped, no newly failing test names. Some require
prepared bundles/platform artifacts or assert old source structure. This
does not mean the whole game passed. Final scoped tests are separately green.

Additional scoped regression: 38 tests passed for regional actors, ownership,
selection, natural encounters, evolution, Rank, Raid party and skill controller
rules. The real browser gate also catches the legacy reverse-Tab conflict;
the shared modal navigation now owns both forward and reverse traversal.
Selected AI sprite verification no longer lets a stale request clear a newer
selection's readiness. Changing one selector retains its own keyboard focus.
Equal-Rank save merges retain a committed permanent branch; divergent branch
choices fail closed instead of permitting a free branch reset.

## Remaining scope / audit findings

- No physical Windows controller, Android gamepad or hardware Wi-Fi test yet.
  Shared modal navigation is reused; this is not device certification.
- AI picker currently offers sprite-backed national species, not regional
  forms. No rebalance of other modes, player cap or boss rewards.
- Regional nature/ability/TM item editing is not ported by this change.
- Two of the 57 regional forms have no verified Shiny art (Galar Meowth and
  Darumaka); retain fail-closed behavior, never counterfeit sprites.
- Full long-run/all-game QA remains outstanding. Do not describe this as a
  complete audit of every feature or automatically deploy the branch.
- Native 3DS Alpha09.9 is a separate branch and artifact. Web changes above
  are not implicitly included in native C++.
