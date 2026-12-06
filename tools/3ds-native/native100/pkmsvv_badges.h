// Native-only Region Badge ledger (not the Web/Android Save Guardian).
// File names and marker bytes are the ones Alpha04..Alpha09 already wrote.
#pragma once

namespace ps {

constexpr int kPKMSVVNativeRegions = 10;  // Kanto..Tháp Thiên Không are playable

// Region N opens with the badge of region N-1; Kanto is always open. The last
// region (Tháp Thiên Không) needs all nine earlier badges.
constexpr bool pkmsvv_region_open(int region, const bool (&badge)[kPKMSVVNativeRegions]) {
  if (region < 0 || region >= kPKMSVVNativeRegions) return false;
  if (region == 0) return true;
  if (region < kPKMSVVNativeRegions - 1) return badge[region - 1];
  for (int i = 0; i < kPKMSVVNativeRegions - 1; ++i) if (!badge[i]) return false;
  return true;
}

// Same contract as std::rename. Replacing an existing file is not assumed to work:
// the engine's own save code never relies on it. Host tests inject a refusing
// rename. Real-hardware behaviour is unconfirmed (Azahar on Linux allows it).
using PKMSVVRename = int (*)(const char* from, const char* to);

// True when the primary or the backup copy holds the exact marker.
bool pkmsvv_badge_load(const char* dir, int region);

// Ensures both copies hold the marker. A valid copy is never rewritten; an
// unreadable one is kept aside as <name>.corrupt. True if any copy is valid.
bool pkmsvv_badge_save(const char* dir, int region, PKMSVVRename mv = nullptr);

}  // namespace ps
