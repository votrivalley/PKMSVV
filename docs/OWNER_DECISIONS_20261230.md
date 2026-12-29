# Owner decisions, 30 December 2026 (next update, not published yet)

1. **Explore difficulty.** Kanto drops to 70% of what 4.2.3 has and the relief fades out evenly until Sky, which keeps full strength.
   `regionFactor` in `src/pkmsvv-quick-region.js` starts at `.49` instead of `.70`. Wild Pokemon, mini-bosses and both timed bosses
   compared with 4.2.3, Kanto to Sky: 70, 73, 76, 79, 82, 85, 89, 92, 96, 100%. The 3DS uses the same number
   (`native100/pkmsvv_explore.h`).
2. **Christmas event removed.** `scripts/patch-season-event.cjs` writes `G.PKMSVV_WINTER_RETIRED=true`, so no date brings back the
   calendar, snow, Snow King, mission, seasonal lines or the Christmas lab room. Saves are not touched: gift receipts, costumes and badge
   stay, and a mission egg earned but not claimed can still be claimed in the incubator.
   The release workflow is unchanged (its `PKMSVV_DECEMBER_EVENT_QA` and `PKMSVV_WINTER_COSTUME_QA` flags keep owned costumes working).
   Tests of the old event code reopen it with `window.__pkmsvvWinterReplayQA=true`; `tests/winter-retired-browser.cjs` checks the
   state players get.
