// Self-update from the public GitHub releases of this repository. The game looks for a newer release that
// carries a 3DS file; when the player agrees it downloads that file, checks the size and the SHA-256 GitHub
// publishes for it, and installs it as the game closes.
// The Web publishes betas as "pkmsvv-beta-<serial>-<sha>" (pre-releases) and stable ones as "vX.Y.Z".
// Only a release that carries a 3DS file (name with "3DS", ending .cia or .3dsx) counts for this console.
#pragma once
#include <cstddef>
#include <cstdint>

#include "core/pkmsvv_release.h"

namespace ps {

constexpr const char* kUpdateApi = "https://api.github.com/repos/votrivalley/PKMSVV/releases?per_page=10";
constexpr const char* kUpdatePage = "https://github.com/votrivalley/PKMSVV/releases";

// SHA-256 in pieces (the engine's own file hash is BLAKE2b; GitHub publishes SHA-256).
struct PkSha256 {
  uint32_t h[8];
  uint8_t block[64];
  uint32_t used = 0;
  uint64_t bytes = 0;
  PkSha256();
  void add(const void* data, std::size_t n);
  void done(uint8_t out[32]);
};

struct PkUpdateFile {
  bool ok = false;          // has a download address of this repository, a size and a SHA-256
  char url[320] = {};
  uint64_t size = 0;
  uint8_t sha256[32] = {};
};

struct PkUpdateInfo {
  bool newer = false;
  long serial = 0;
  char tag[64] = {};
  char url[160] = {};   // the release page (shown as a QR code)
  PkUpdateFile cia, x3dsx;
};

// CIA title version (16 bits) of a release: 1024 + (X-3)*8192 + Y*128 + Z, so a higher serial is a higher version and
// 3.0.0 to 9.63.127 fit. The hand builds are 1024. 0 when the serial does not fit. release_serial.py has the same rule.
unsigned pkmsvv_title_version(long serial);

// 3.0.0 build 23 = 3000023. "pkmsvv-beta-3000023-abc" and "v3.0.1" are understood; anything else is 0.
long pkmsvv_release_serial(const char* tag);
void pkmsvv_release_label(long serial, char* out, std::size_t cap);   // "3.0.0 (build 23)", from 4.0.0 on "4.2.3"
// Reads the GitHub "releases" answer. Returns false when it is not that kind of document.
bool pkmsvv_release_pick(const char* json, std::size_t len, long current, PkUpdateInfo& out);

}  // namespace ps
