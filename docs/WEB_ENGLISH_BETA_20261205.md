# English cleanup and authorized Beta promotion

User requested on 2026-12-05: review English carefully, prevent mixed language
when switching back and forth, then deploy the Web so it can be played.
Scope is the existing `https://beta.pkmsvv-web.pages.dev/game/` preview.
No main merge, production-domain promotion, Android signing or PC packaging.

## Changes

- Canonical English regional names: Alolan, Galarian, Hisuian and Paldean;
  translated Rank branch labels and readable move-stat descriptions.
- Removed obsolete English claims that regional Rank is unsupported. Updated
  both changelog languages and build metadata to match the implemented features.
- Translated previously missed accessibility labels in PokéBox tabs, Host/Join
  fields and the shop's Training Reset Candy icon.
- English evolution conditions, locked-branch reasons, choice dialog and battle
  messages cover the same existing rules; no eligibility or costs changed.
- Forget-a-Move upgrade, card, picker, controller instructions and resulting
  toast choose their language at render time. Added missing English dictionary
  entries without registering English as Vietnamese fallback.
- Fixed the actual reverse-language leak: the native engine uses English as a
  fallback even during Vietnamese boot. The extra VI→EN dictionary must not be
  registered in that boot; otherwise a VI upgrade label becomes "Forget a Move".
  Both the VM regression and actual reverse-switch UI assertion cover this case.
- Added complete authored English for all 25 classic Pippi speech events before
  the cousin reveal. Previously those rows had no English value and fell back
  to Vietnamese or fragment translation. Expressions, event timing, support
  behavior and original VI lines are unchanged; all rows are tested.
- New English offline profiles default to Player. Restored accounts, chosen
  names, save IDs, normal/Shiny ownership, Rank ledgers and currency are retained.

## Language contract

Use Settings → Graphics → language (the native `G.I18n.set` path). It stores
`ps.lang` and reloads so the dictionaries, their closed-over source language,
and all UI renderers agree. Do not assign `G.I18n.lang` directly as a language
switch; doing so can mix the DOM dictionary with another renderer's language.
Game title, actual player names and language-picker endonyms are intentional
proper names, not untranslated UI fragments.

`tests/english-locale-browser.cjs` performs 144 screen/action checks in desktop
and touch contexts, English → Vietnamese → English through actual Settings
buttons/reloads. Covers all Settings tabs, news, regions, shop, recruitment,
missions, upgrades, Research Lab/Pippi, support, save tools, Co-op, regional
Rank/upgrades/move pools/Abilities, real evolution picker, in-run Forget-a-Move
picker and toast, and Raid AI lobby. It scans visible text plus accessible names,
placeholders and tooltips. Checks the same trainer name, coins and Rank after
switches, and binds the report to the actual engine's SHA256.
Money is compared immediately before/after each language reload, including
four recorded pairs. The real battle picker checks can earn legitimate run
rewards; those gains must not be mistaken for a language-related save mutation.

Local scoped units: 56 passed, 2 prepared-source-only cases await compiled CI.
Broad unit sweep: 1620 cases, 1465 passed, 135 failed, 20 skipped. Compare with
the existing baseline; this is not a claim that all repository tests are green.
Physical devices and a full story playthrough in both languages remain outside
this browser check.

## Promotion procedure

`.github/workflows/raid-regional-fix-qa.yml` retains all existing integrated QA
steps and adds the English gate. Only an explicitly authorized commit message
containing `[deploy-beta-en]` on this fix branch enables Beta publication.
The exact same tested payload is retained, verified and promoted without a
second rebuild. Source/script integrity and frozen art checks remain in force.

Previous live Beta: commit `9a9b6d7ee9bb566ce2720026265baf744c005e05`,
run `47258662052`, artifact `15804548905`, digest
`sha256:5bc8585eafe3497dafd89712c3cd40a8fe8951b4d9a8842bbf3a170da8e096d3`.
Verify that archive against current live bytes before upload. Retain a refreshed
rollback copy. After deployment, compare actual files and run the existing live
save/Raid/story/Wi-Fi regressions plus the bilingual desktop/touch gate. On a
failed promotion, restore and verify the exact previous Beta. Never remove a
test to make promotion pass. Consult the actual Actions run before claiming live.
