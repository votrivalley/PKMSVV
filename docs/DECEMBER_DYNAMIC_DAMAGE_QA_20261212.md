# December dynamic damage QA, 12 December 2026

Eight additional moves now use native per-move attack snapshots:
- Eruption: 1 + 0.5 * current HP fraction, up to 1.5x.
- Reversal: 1 + (2.5 - 1) * missing HP fraction, up to 2.5x.
- Assurance, Drill Peck, Steel Roller: +25% per consecutive cast, up to four increments.
- Ice Ball: +35% per consecutive cast, up to four increments.
- Rage Fist (Annihilape only): +25% per consecutive cast, up to six increments.
- Aqua Jet: every third cast in a chain is doubled.

These are SVV trial interpretations of the exact archived source numeric fields, not confirmed identical runtime mechanics. The chain gap is a local design decision: three effective cooldowns, minimum two seconds, measured using game simulation time; independent per real move instance and actor. Other skills do not reset a chain. HP sampled at cast start; no permanent ATK or move definition mutation. Native damage path retains category/type, abilities, items, fusion, crit, Dynamax and other normal modifiers. Excluded modes keep ordinary damage, and no save state is written.

Native regression uses the exact B53 compiled site with the generated QA module, all 105 damage casts, nine recoil moves, and eight new dynamics measured by actual enemy HP loss, including chain cap/reset and delayed meteor snapshot. Test status must be read from CI. Upstream secondary-effect parity and full B54 release gates remain open. Dynamax visual CI 48927040539 passed native desktop and portrait on prior checkpoint 67e3fe8; not a new physical-device release.
