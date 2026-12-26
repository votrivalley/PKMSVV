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

// 1 = a 3DS .cia, 2 = a 3DS .3dsx, 0 = something else.
int kind_3ds(const std::string& name) {
  std::string n;
  for (char c : name) n += char(std::tolower(static_cast<unsigned char>(c)));
  auto ends = [&](const char* s) { const size_t k = std::strlen(s); return n.size() >= k && n.compare(n.size() - k, k, s) == 0; };
  if (n.find("3ds") == std::string::npos) return 0;
  return ends(".cia") ? 1 : ends(".3dsx") ? 2 : 0;
}

bool hex32(const std::string& s, uint8_t out[32]) {
  if (s.size() != 7 + 64 || s.compare(0, 7, "sha256:") != 0) return false;
  auto nib = [](char c) { return c >= '0' && c <= '9' ? c - '0' : c >= 'a' && c <= 'f' ? c - 'a' + 10 : c >= 'A' && c <= 'F' ? c - 'A' + 10 : -1; };
  for (int i = 0; i < 32; ++i) {
    const int a = nib(s[7 + i * 2]), b = nib(s[8 + i * 2]);
    if (a < 0 || b < 0) return false;
    out[i] = uint8_t(a * 16 + b);
  }
  return true;
}

PkUpdateFile file_of(const Json& asset) {
  PkUpdateFile f;
  static const char* const kRepo = "https://github.com/votrivalley/PKMSVV/releases/download/";
  const std::string& url = asset["browser_download_url"].as_str();
  const double size = asset["size"].as_num();
  if (url.compare(0, std::strlen(kRepo), kRepo) != 0 || url.size() >= sizeof(f.url) || size < 1024 || size > 400e6) return f;
  if (!hex32(asset["digest"].as_str(), f.sha256)) return f;   // no published hash: never installed
  std::snprintf(f.url, sizeof(f.url), "%s", url.c_str());
  f.size = uint64_t(size);
  f.ok = true;
  return f;
}

}  // namespace

namespace {
const uint32_t kK[64] = {
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2};
inline uint32_t rotr(uint32_t v, int n) { return (v >> n) | (v << (32 - n)); }
void sha_block(uint32_t h[8], const uint8_t* p) {
  uint32_t w[64];
  for (int i = 0; i < 16; ++i)
    w[i] = uint32_t(p[i * 4]) << 24 | uint32_t(p[i * 4 + 1]) << 16 | uint32_t(p[i * 4 + 2]) << 8 | uint32_t(p[i * 4 + 3]);
  for (int i = 16; i < 64; ++i) {
    const uint32_t s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >> 3);
    const uint32_t s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >> 10);
    w[i] = w[i - 16] + s0 + w[i - 7] + s1;
  }
  uint32_t a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], k = h[7];
  for (int i = 0; i < 64; ++i) {
    const uint32_t t1 = k + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + kK[i] + w[i];
    const uint32_t t2 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c));
    k = g; g = f; f = e; e = d + t1; d = c; c = b; b = a; a = t1 + t2;
  }
  h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += k;
}
}  // namespace

PkSha256::PkSha256() {
  static const uint32_t kInit[8] = {0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19};
  for (int i = 0; i < 8; ++i) h[i] = kInit[i];
}

void PkSha256::add(const void* data, std::size_t n) {
  const uint8_t* p = static_cast<const uint8_t*>(data);
  bytes += n;
  if (used) {
    while (n && used < 64) { block[used++] = *p++; --n; }
    if (used < 64) return;
    sha_block(h, block);
    used = 0;
  }
  for (; n >= 64; p += 64, n -= 64) sha_block(h, p);
  while (n) { block[used++] = *p++; --n; }
}

void PkSha256::done(uint8_t out[32]) {
  const uint64_t bits = bytes * 8;
  const uint8_t one = 0x80, zero = 0;
  add(&one, 1);
  while (used != 56) add(&zero, 1);
  uint8_t len[8];
  for (int i = 0; i < 8; ++i) len[i] = uint8_t(bits >> (56 - 8 * i));
  add(len, 8);
  for (int i = 0; i < 8; ++i)
    for (int k = 0; k < 4; ++k) out[i * 4 + k] = uint8_t(h[i] >> (24 - 8 * k));
}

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

unsigned pkmsvv_title_version(long serial) {
  const long major = serial / 1000000, minor = serial / 1000 % 1000, patch = serial % 1000;
  if (major < 3 || minor > 63 || patch > 127) return 0u;
  const long v = 1024L + (major - 3) * 8192 + minor * 128 + patch;
  return v <= 65535 ? unsigned(v) : 0u;
}

void pkmsvv_release_label(long serial, char* out, std::size_t cap) {
  if (serial == 3000000L) std::snprintf(out, cap, "bản thử");   // a hand build (pkmsvv_release.h)
  else if (serial >= 4000000L) std::snprintf(out, cap, "%ld.%ld.%ld", serial / 1000000, (serial / 1000) % 1000, serial % 1000);
  else std::snprintf(out, cap, "%ld.%ld.0 (build %ld)", serial / 1000000, (serial / 1000) % 1000, serial % 1000);   // (the 3.x betas counted builds)
}

bool pkmsvv_release_pick(const char* json, std::size_t len, long current, PkUpdateInfo& out) {
  out = PkUpdateInfo();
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
    PkUpdateFile cia, x3dsx;
    for (size_t k = 0; k < assets.size(); ++k) {
      const int kind = kind_3ds(assets[k]["name"].as_str());
      if (!kind) continue;
      has = true;
      (kind == 1 ? cia : x3dsx) = file_of(assets[k]);
    }
    if (!has) continue;
    out.cia = cia;
    out.x3dsx = x3dsx;
    out.serial = serial;
    std::snprintf(out.tag, sizeof(out.tag), "%s", tag.c_str());
    // Only a page of this repository is ever shown to the player.
    std::snprintf(out.url, sizeof(out.url), "https://github.com/votrivalley/PKMSVV/releases/tag/%s", tag.c_str());
  }
  out.newer = out.serial > current;
  return true;
}

}  // namespace ps
