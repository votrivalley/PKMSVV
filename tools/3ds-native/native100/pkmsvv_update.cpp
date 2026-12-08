#include "core/pkmsvv_update.h"

#include <cctype>
#include <cstdio>
#include <cstring>
#include <string>

#include "core/json.h"

namespace ps {
namespace {

bool digits(const char*& p, long& out, long max) {
  if (*p < '0' || *p > '9') return false;
  long v = 0;
  for (; *p >= '0' && *p <= '9'; ++p) {
    v = v * 10 + (*p - '0');
    if (v > max) return false;
  }
  out = v;
  return true;
}

bool is_3ds_asset(const std::string& name) {
  std::string n;
  for (char c : name) n += char(std::tolower(static_cast<unsigned char>(c)));
  auto ends = [&](const char* s) { const size_t k = std::strlen(s); return n.size() >= k && n.compare(n.size() - k, k, s) == 0; };
  return n.find("3ds") != std::string::npos && (ends(".cia") || ends(".3dsx"));
}

}  // namespace

long pkmsvv_release_serial(const char* tag) {
  if (!tag) return 0;
  static const char* const kBeta = "pkmsvv-beta-";
  if (std::strncmp(tag, kBeta, std::strlen(kBeta)) == 0) {
    const char* p = tag + std::strlen(kBeta);
    long v = 0;
    return digits(p, v, 999999999L) && (*p == '-' || *p == 0) ? v : 0;
  }
  const char* p = tag;
  if (*p == 'v') ++p;
  else return 0;
  long x = 0, y = 0, z = 0;
  if (!digits(p, x, 999) || *p++ != '.' || !digits(p, y, 999) || *p++ != '.' || !digits(p, z, 999) || *p != 0) return 0;
  return x * 1000000 + y * 1000 + z;
}

void pkmsvv_release_label(long serial, char* out, std::size_t cap) {
  std::snprintf(out, cap, "%ld.%ld.0 (build %ld)", serial / 1000000, (serial / 1000) % 1000, serial % 1000);
}

bool pkmsvv_release_pick(const char* json, std::size_t len, long current, UpdateInfo& out) {
  out = UpdateInfo();
  Json root;
  if (!json || !root.parse(json, len) || !root.is_arr()) return false;
  for (size_t i = 0; i < root.size(); ++i) {
    const Json& r = root[i];
    if (!r.is_obj() || r["draft"].as_bool()) continue;
    const std::string& tag = r["tag_name"].as_str();
    const long serial = pkmsvv_release_serial(tag.c_str());
    if (serial <= 0 || serial <= out.serial || tag.size() >= sizeof(out.tag)) continue;
    const Json& assets = r["assets"];
    bool has = false;
    for (size_t k = 0; k < assets.size(); ++k) has = has || is_3ds_asset(assets[k]["name"].as_str());
    if (!has) continue;
    out.serial = serial;
    std::snprintf(out.tag, sizeof(out.tag), "%s", tag.c_str());
    // Only a page of this repository is ever shown to the player.
    std::snprintf(out.url, sizeof(out.url), "https://github.com/votrivalley/PKMSVV/releases/tag/%s", tag.c_str());
  }
  out.newer = out.serial > current;
  return true;
}

}  // namespace ps
