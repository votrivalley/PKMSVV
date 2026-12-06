# Native 3DS pipeline — Alpha09.9

## Inputs and boundary

This is a playable native C++/libctru/citro2d continuation of Alpha09.8,
not a browser wrapper and not a full port of Web 3.0. Start the harness at
`ff8bb1a954583159d66dc9eed197cadfbe9334ec`; native engine v1.0.0 is pinned to
`7468ec9ba88c374a9b51230c6c8ae481e3bb0ce2`. Web data reference is immutable
`9a9b6d7ee9bb566ce2720026265baf744c005e05`. Do not silently replace pins.

`tools/3ds-native/export_web_pack.py` reads the literal region definitions
and reviewed formulas in `src/pkmsvv-quick-region.js`. It does not execute
JavaScript. Output is schema-versioned JSON and a compact constexpr C++
header in `data/3ds-native/`. The exporter rejects unsupported formula,
mascot, boundary or probability drift; `--check` must match committed output.
`sourceSha256` hashes decoded UTF-8 with LF line endings (`sourceHashEncoding`)
so Windows CRLF checkout and Linux raw-source fetch have identical provenance.
Content changes still alter the hash; dedicated cross-platform tests cover both.

The header contains ten data rows, but only six existing native regions are
integrated. `enemies.cpp` consumes generated mascot, boss clock, HP, damage
and legendary chance in actual Explore boss definitions/scaling. Native
runtime probes and ASan host tests verify spawned bosses and kill gates.
An exported Alola/Galar/Paldea/Votri Valley row does not enable those regions.
No full roster, sprite pack or new save serializer is imported by this pack.

## Reproduction

1. Fetch exact pinned native v1.0.0 into a fresh tree. Download official
   matching homebrew CIA, SHA256
   `b1f24b348660e0f32a7395157b89046051eead87215535d428f9045bc4b75199`.
   `extract_romfs.py` extracts only its unencrypted homebrew resources.
2. `python tools/3ds-native/prepare_native.py native-3ds --alpha 098`
   reproduces the 22 Alpha09.8 patches. Rebuild and retain that baseline.
3. Check the export against the pinned Web source and run
   `python tools/3ds-native/test_port_pack.py`. On a fresh baseline apply
   `port_slice099_pipeline.py`, then `git apply upstream-quick-1.0.2.patch`.
   Alternatively `prepare_native.py --alpha 099` performs both deltas on a
   fresh original engine. Never apply twice or reset a user's tree/saves.
4. Build with devkitARM/libctru/citro2d. Local verified container digest:
   `devkitpro/devkitarm@sha256:116afba8df8453961de2936ffab20dd441edf4d682856c1ec8b0e53d7ed0bbf5`
   (GCC 16.1.0). Font generation needs Python/Pillow/fonttools/DejaVu.
   Normalize shell scripts to LF before Linux execution.
5. Package the SAME ELF/RomFS with makerom 0.19.0 and bannertool 1.2.0.
   Native Title ID `000400000F5B1400`, product `CTR-H-PK01`, save root
   `sdmc:/3ds/pkmsvv-kanto01/` are preserved. CIA version is 0.9.9.
6. Run native host sanitizers and actual emulator scenarios as in
   `.github/workflows/build-3ds-pipeline099.yml`. Preserve all inherited QA.
   CI output hashes may differ by toolchain; reports bind to their own artifact.

## Alpha10 delta

`port_slice100_alola.py` applies `alpha100.patch` and the files in
`tools/3ds-native/native100/` on top of Alpha09.9. See `3DS_ALPHA100.md`.
The header table above is unchanged; seven rows are now integrated.

## Research and reuse

- [PocketPort Anything](https://github.com/Alexispher/pocketport-anything),
  MIT, `9a7d588a2574683ca33f9c4717d472193916f986`: staged source reuse,
  toolchain validation, dual-screen route and evidence/hardware boundaries.
- [GameDev skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills),
  Apache-2.0, `523eb36dee00ab9c4c1d7a5eff1406e49ea5bc10`: selected save,
  input, performance and UI guidance.
- [Low-level skills](https://github.com/mohitmishra786/low-level-dev-skills),
  MIT, `18f29518a47fda070e6ec1268cb577692fae9a10`: memory-safe C/C++ review.
- Existing upstream native core, libctru platform and citro2d renderer reused.
  Native upstream PolyForm Noncommercial and contributor credits remain;
  sprite licensing is separate. No third-party bulk scripts or skills installed
  globally, no credentials/firmware copied, no private asset pack committed.

The local CIA/3DSX is an experimental QA package, not a public stable release.
See parity, upstream, performance and handoff documents beside this file.
