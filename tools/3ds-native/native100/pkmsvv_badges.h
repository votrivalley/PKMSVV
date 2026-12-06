// Native-only Region Badge ledger (not the Web/Android Save Guardian).
// File names and marker bytes are the ones Alpha04..Alpha09 already wrote.
#pragma once

namespace ps {

constexpr int kPKMSVVNativeRegions = 7;  // Kanto..Alola are playable

// Region N opens with the badge of region N-1; Kanto is always open.
constexpr bool pkmsvv_region_open(int region, const bool (&badge)[kPKMSVVNativeRegions]) {
  return region >= 0 && region < kPKMSVVNativeRegions && (region == 0 || badge[region - 1]);
}

// Same contract as std::rename. The 3DS SD filesystem refuses to rename onto an
// existing file; host tests inject that behaviour because Linux allows it.
using PKMSVVRename = int (*)(const char* from, const char* to);

// True when the primary or the backup copy holds the exact marker.
bool pkmsvv_badge_load(const char* dir, int region);

// Ensures both copies hold the marker. A valid copy is never rewritten; an
// unreadable one is kept aside as <name>.corrupt. True if any copy is valid.
bool pkmsvv_badge_save(const char* dir, int region, PKMSVVRename mv = nullptr);

}  // namespace ps
