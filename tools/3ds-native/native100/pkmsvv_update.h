// Update notice, like the PC build (desktop/update-check.cjs): look at the public GitHub releases and tell the
// player when a newer one exists. Nothing is downloaded or installed by the game.
// The Web publishes betas as "pkmsvv-beta-<serial>-<sha>" (pre-releases) and stable ones as "vX.Y.Z".
// Only a release that carries a 3DS file (name with "3DS", ending .cia or .3dsx) counts for this console.
#pragma once
#include <cstddef>

#include "core/pkmsvv_release.h"

namespace ps {

constexpr const char* kUpdateApi = "https://api.github.com/repos/votrivalley/PKMSVV/releases?per_page=10";
constexpr const char* kUpdatePage = "https://github.com/votrivalley/PKMSVV/releases";

struct UpdateInfo {
  bool newer = false;
  long serial = 0;
  char tag[64] = {};
  char url[160] = {};   // the release page (shown as a QR code)
};

// 3.0.0 build 23 = 3000023. "pkmsvv-beta-3000023-abc" and "v3.0.1" are understood; anything else is 0.
long pkmsvv_release_serial(const char* tag);
void pkmsvv_release_label(long serial, char* out, std::size_t cap);   // "3.0.0 (build 23)"
// Reads the GitHub "releases" answer. Returns false when it is not that kind of document.
bool pkmsvv_release_pick(const char* json, std::size_t len, long current, UpdateInfo& out);

}  // namespace ps
