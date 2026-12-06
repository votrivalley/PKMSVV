#include "core/pkmsvv_badges.h"

#include <cstdio>
#include <cstring>

namespace ps {
namespace {

struct Badge { const char* stem; const char* marker; };
constexpr Badge kBadges[kPKMSVVNativeRegions] = {
    {"region-progress-v1", "PKMSVV_REGION_V1\nKANTO=1\n"},
    {"johto-progress-v1", "PKMSVV_JOHTO_V1\nJOHTO=1\n"},
    {"hoenn-progress-v1", "PKMSVV_HOENN_V1\nHOENN=1\n"},
    {"sinnoh-progress-v1", "PKMSVV_SINNOH_V1\nSINNOH=1\n"},
    {"unova-progress-v1", "PKMSVV_UNOVA_V1\nUNOVA=1\n"},
    {"kalos-progress-v1", "PKMSVV_KALOS_V1\nKALOS=1\n"},
    {"alola-progress-v1", "PKMSVV_ALOLA_V1\nALOLA=1\n"},
    {"galar-progress-v1", "PKMSVV_GALAR_V1\nGALAR=1\n"},
    {"paldea-progress-v1", "PKMSVV_PALDEA_V1\nPALDEA=1\n"},
    {"sky-progress-v1", "PKMSVV_SKY_V1\nSKY=1\n"},
};

bool copy_valid(const char* path, const char* marker) {
  FILE* f = std::fopen(path, "rb");
  if (!f) return false;
  char buf[64] = {};
  const size_t n = std::fread(buf, 1, sizeof(buf) - 1, f);
  const bool ok = !std::ferror(f) && n == std::strlen(marker) &&
                  std::memcmp(buf, marker, n) == 0;
  std::fclose(f);
  return ok;
}

bool write_copy(const char* path, const char* marker, PKMSVVRename mv) {
  if (copy_valid(path, marker)) return true;
  char tmp[256], bad[256];
  std::snprintf(tmp, sizeof(tmp), "%s.tmp", path);
  std::snprintf(bad, sizeof(bad), "%s.corrupt", path);
  FILE* f = std::fopen(tmp, "wb");
  if (!f) return false;
  const size_t len = std::strlen(marker);
  const bool wrote = std::fwrite(marker, 1, len, f) == len && std::fflush(f) == 0;
  if (std::fclose(f) != 0 || !wrote) {
    std::remove(tmp);
    return false;
  }
  // Move an unreadable target out of the way instead of renaming onto it.
  if (FILE* old = std::fopen(path, "rb")) {
    std::fclose(old);
    std::remove(bad);
    if (mv(path, bad) != 0) {
      std::remove(tmp);
      return false;
    }
  }
  if (mv(tmp, path) != 0) {
    std::remove(tmp);
    return false;
  }
  return true;
}

bool copy_path(char (&out)[240], const char* dir, int region, const char* ext) {
  if (!dir || region < 0 || region >= kPKMSVVNativeRegions) return false;
  const int n = std::snprintf(out, sizeof(out), "%s/%s.%s", dir, kBadges[region].stem, ext);
  return n > 0 && n < int(sizeof(out));
}

}  // namespace

bool pkmsvv_badge_load(const char* dir, int region) {
  char dat[240], bak[240];
  if (!copy_path(dat, dir, region, "dat") || !copy_path(bak, dir, region, "bak")) return false;
  const char* marker = kBadges[region].marker;
  return copy_valid(dat, marker) || copy_valid(bak, marker);
}

bool pkmsvv_badge_save(const char* dir, int region, PKMSVVRename mv) {
  char dat[240], bak[240];
  if (!copy_path(dat, dir, region, "dat") || !copy_path(bak, dir, region, "bak")) return false;
  if (!mv) mv = [](const char* a, const char* b) { return std::rename(a, b); };
  const char* marker = kBadges[region].marker;
  // Independent files: if the second write fails, the first still survives.
  const bool primary = write_copy(dat, marker, mv);
  const bool backup = write_copy(bak, marker, mv);
  return primary || backup;
}

}  // namespace ps
