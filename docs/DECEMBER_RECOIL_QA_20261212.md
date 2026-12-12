# December QA — recoil behavior, 12 December 2026

Nine staged moves now have an explicit SVV self-HP cost on the native successful cast path. Their archived source fields are preserved:
- brave-bird: 3% max HP per cast
- double-edge: 3% max HP per cast
- wild-charge: 3% max HP per cast
- close-combat: 2.5% max HP per cast
- head-smash: 5% max HP per cast
- headlong-rush: 3% max HP per cast
- steel-beam: 8% max HP per cast
- supercell-slam: 2% max HP per cast
- wave-crash: 3% max HP per cast

Local design decision: nonlethal self-cost, minimum one HP except when already at the one-HP floor; paid at cast/charge start, not per target, and not subject to damage mitigation, revive or Pippi enemy-hit reactions. This follows the existing SVV Life Orb/Explosion convention. The exact latest upstream recoil timing/formula was not independently verified; do not claim exact parity. Bilingual move descriptions now state this SVV rule. Restrict to the real local player in eligible Solo combat; old IDs, saved data, guest actors and restricted modes are not modified. Unit and native fixed-step browser tests verify each authored rate, actual cast count and loss, isolation and nonlethal floor.

The historical wave-4 pendingEffectFields remain a source-parity review gate, not a claim that every field is currently unimplemented. Eruption/Reversal HP scaling, ramp/combo, new status and projectile behavior remain to review; do not silently treat numeric equality as effect parity. No full candidate packaging or public release.
