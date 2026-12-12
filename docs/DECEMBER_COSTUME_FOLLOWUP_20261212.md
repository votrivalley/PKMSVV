# December 11 costume follow-up — QA inventory, no asset import

Public upstream news 2026-12-11: nine Christmas shop costumes (Gardevoir, Gothitelle, Jirachi, Mewtwo, Psyduck, Tinkaton, Xerneas, Xurkitree, Snorlax), 29 starters with Santa hats, and Party Psyduck as a subscriber reward. This is announcement evidence, not a verified unique new-skin count or sprite manifest. Do not assume all 39 are absent in PKMSVV. Existing approved winter skins and unlocks remain unchanged; user did not request duplicating the event.

Reference: https://pokesurvivor.com/en/news/ . The historical public wiki blob 5127cf7bf5c994bebf932d73c0e053144fed1eb4 (upstream 685936d8b4) has 53 explicit owner/slug/Idle preview references, seven already in our winter manifest. The other 46 are historical candidates only, not a claim that every one is new or usable. Multiple costumes of one dex require distinct visual IDs; do not reuse the single 700000+dex winter rule for new variants.

New static audit discovers candidate costume dictionaries via matching literal owner/slug pairs and row shape. It never resolves opaque keys or executes upstream. No sprite is downloaded/imported, no unlock or reward rules changed. Current literal owner/skin inventory, exact action and palette metadata, pixel/animation review, per-skin credit/distribution basis and native QA are still needed before new art can be enabled.
