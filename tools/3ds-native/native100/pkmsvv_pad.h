// The Web's controller layout (src/v14/pad-orb-map.js, src/pkmsvv-runtime-controls-qa.js, 4.2.3) on the 3DS buttons.
// X active skill (hold 2 s: auto), Y Orb, L special power, R speed, START pause, SELECT co-op ranking (the Web's R3),
// L again for the level-up reroll (the Web's LT: the old 3DS has no ZL) and ZR to pick a Pokemon (RT).
// Header-only and free of libctru so it is tested on its own. Own file pad-v1.dat, never the game save.
#pragma once
#include <cstdint>
#include <cstdio>
#include <string>

namespace ps {
namespace pad {

enum Action : uint8_t { DASH, USE, MEGA, PAUSE, CONFIRM, BACK, SPEED, RANKING, REROLL, BOX_USE, ACTIONS };
enum Button : uint8_t { A, B, X, Y, L, R, ZL, ZR, START, SELECT, BUTTONS };

// the bits of libctru's KEY_*
inline uint32_t bit(int b) {
  static const uint8_t n[BUTTONS] = {0, 1, 10, 11, 9, 8, 14, 15, 3, 2};
  return b >= 0 && b < BUTTONS ? 1u << n[b] : 0u;
}
inline const char* button_name(int b) {
  static const char* const n[BUTTONS] = {"A", "B", "X", "Y", "L", "R", "ZL", "ZR", "START", "SELECT"};
  return b >= 0 && b < BUTTONS ? n[b] : "?";
}
inline const char* action_name(int a) {
  static const char* const n[ACTIONS] = {"Kỹ năng chủ động", "Dùng Orb", "Sức mạnh đặc biệt", "Tạm dừng", "Chọn / xác nhận", "Quay lại",
                                         "Tốc độ (Solo/AI)", "Bật/tắt bảng hạng Co-op", "Đổi lựa chọn khi lên cấp", "Chọn nhanh Pokémon (PokéBox)"};
  return a >= 0 && a < ACTIONS ? n[a] : "?";
}

struct Map {
  uint8_t b[ACTIONS] = {X, Y, L, START, A, B, R, SELECT, L, ZR};
  uint32_t key(int a) const { return bit(b[a]); }
  const char* name(int a) const { return button_name(b[a]); }
};

// which buttons an action may use
inline bool allowed(int a, int b) {
  if (b < 0 || b >= BUTTONS) return false;
  switch (a) {
    case CONFIRM: case BACK: return b <= Y;
    case PAUSE: return b == START || b == SELECT;
    case REROLL: return b != A && b != B && b != X && b != Y && b != R && b != START;   // the Web's rule
    case BOX_USE: return b == ZL || b == ZR;                                            // the rest is taken on that page
    default: return a >= 0 && a < ACTIONS && b != START;
  }
}
// the Web's three groups: no button twice within one
inline bool valid(const Map& m) {
  static const int8_t g[3][6] = {{DASH, USE, MEGA, PAUSE, SPEED, RANKING}, {CONFIRM, BACK, PAUSE, SPEED, RANKING, -1}, {CONFIRM, BACK, BOX_USE, -1, -1, -1}};
  for (int a = 0; a < ACTIONS; ++a) if (!allowed(a, m.b[a])) return false;
  for (const auto& row : g)
    for (int i = 0; i < 6; ++i)
      for (int j = i + 1; j < 6; ++j)
        if (row[i] >= 0 && row[j] >= 0 && m.b[row[i]] == m.b[row[j]]) return false;
  return true;
}
// Menus are written for A = choose, B = back: swap the four face buttons so the chosen ones play those parts.
inline uint32_t menu_bits(const Map& m, uint32_t raw) {
  if (m.b[CONFIRM] == A && m.b[BACK] == B) return raw;
  uint8_t src[4] = {m.b[CONFIRM], m.b[BACK], 0, 0};
  int n = 2;
  for (uint8_t b = X; n < 4 && b <= Y; ++b) if (b != src[0] && b != src[1]) src[n++] = b;
  for (uint8_t b = A; n < 4 && b <= B; ++b) if (b != src[0] && b != src[1]) src[n++] = b;
  uint32_t out = raw & ~(bit(A) | bit(B) | bit(X) | bit(Y));
  for (int i = 0; i < 4; ++i) if (raw & bit(src[i])) out |= bit(i);
  return out;
}

inline std::string path(const char* dir) { return std::string(dir) + "/pad-v1.dat"; }
inline bool load(const char* dir, Map& m) {
  FILE* f = std::fopen(path(dir).c_str(), "rb");
  if (!f) return false;
  char h[4] = {};
  Map r;
  const bool ok = std::fread(h, 1, 4, f) == 4 && h[0] == 'P' && h[1] == 'A' && h[2] == 'D' && h[3] == '1' &&
                  std::fread(r.b, 1, ACTIONS, f) == ACTIONS && valid(r);
  std::fclose(f);
  if (ok) m = r;
  return ok;
}
inline bool save(const char* dir, const Map& m) {
  if (!valid(m)) return false;
  FILE* f = std::fopen(path(dir).c_str(), "wb");
  if (!f) return false;
  const bool ok = std::fwrite("PAD1", 1, 4, f) == 4 && std::fwrite(m.b, 1, ACTIONS, f) == ACTIONS;
  return std::fclose(f) == 0 && ok;
}

}  // namespace pad
}  // namespace ps
