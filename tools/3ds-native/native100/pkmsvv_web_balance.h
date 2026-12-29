// pkmsvv_web_balance.h — the live Web balance (4.2.3) as plain formulas, shared by the whole native build.
// Sources: src/pkmsvv-skill-balance.js (cooldowns, boosts, rift reward), game/js/systems/spawner.js and data/enemies.js
// (wild curve, elites, pressure), src/web/pkmsvv-royale.js + pkmsvv-arena.js (Sống Còn), entities/player.js (base stats).
#pragma once
#include <algorithm>
#include <cmath>

#include "core/gamedata.h"

namespace ps::webbal {

// ---- player ----
constexpr float kHp = 1.15f, kAtk = 1.10f, kSpd = 1.05f;   // every Pokemon plays with these on top of its table stats
constexpr int kResonanceCap = 3;                             // Legendary Resonance: x1.08 attack up to three times
constexpr float kResonanceAtk = 1.08f, kResonanceCd = 0.96f;

// ---- cooldowns ----
// Shortest cooldown of a family however much haste you stack; 0 = no family rule (the 3DS-born families).
inline float cd_floor(int kind) {
  switch (kind) {
    case K_MELEE: return 0.48f; case K_PROJECTILE: return 0.55f; case K_HOMING: return 0.62f; case K_BOUNCE: return 0.68f;
    case K_CONE: return 0.7f; case K_BEAM: return 0.8f; case K_NOVA: return 0.9f; case K_BOOMERANG: return 0.75f;
    case K_CHAIN: return 0.85f; case K_AURA: return 0.45f; case K_ORBIT: return 0.45f; case K_MINE: return 1.2f;
    case K_METEOR: return 1.3f; case K_TURRET: return 2.2f; case K_TRAIL: return 1.1f; case K_DASH: return 1.1f;
    case K_CHARGE: return 1.3f; case K_SPIN: return 0.85f; case K_QUAKE: return 1.15f; case K_VORTEX: return 1.5f;
    case K_STUN: return 1.2f; case K_SHOVE: return 0.8f; case K_BUFF: return 7.8f;
    default: return 0;
  }
}
inline float effective_cd(int kind, float cd, float cd_mul, float dur) {
  if (kind == K_BUFF) return std::max({dur + 0.8f, cd * std::min(1.5f, std::max(0.75f, cd_mul)), cd_floor(K_BUFF)});
  const float haste = std::max(0.01f, cd_mul), fl = cd_floor(kind);
  return std::max(fl > 0 ? fl : std::min(0.5f, cd), cd * haste);
}
constexpr float kForever = 1e9f;   // a boost at its last level never ends

// ---- wild Pokemon ----
constexpr int kCap = 60, kEliteFrom = 54;                  // alive at once; from here on they come out as elites
constexpr float kDensity = 0.24f, kDmg = 1.5f, kXp = 6.4f;
inline int late_cap(double t) { return kCap + int(std::min(20.0, std::floor(std::max(0.0, t - 600) / 30))); }
inline double spawn_factor(double t) {
  return t <= 180 ? 2.0 / 3 : t <= 540 ? 2.0 / 3 + (t - 180) / 1080 : t <= 900 ? 1 + (t - 540) * 0.0011 : std::min(1.9, 1.396 + (t - 900) * 0.0007);
}
inline double rate(double t) { return (1.6 + t * 0.028 + std::pow(t / 60, 1.6) * 0.5) * double(kDensity) * spawn_factor(t); }
inline double hp_k(double t) { return 1.65 + std::min(1.55, std::max(0.0, t) / 360) + std::min(2.15, std::max(0.0, t - 540) / 350); }
inline double mob_hp(double t) { return (1 + t / 95) * hp_k(t); }              // times the species' tier HP
inline double mob_dmg(double t) { return (1 + t / 420) * double(kDmg); }
inline double mob_spd(double t) { return 1 + std::min(0.35, t / 1400); }
inline int surge(double t, double group) { return int(std::floor((14 + std::floor(t / 22)) * group * 0.4 * spawn_factor(t) + 0.5)); }
// A group meets more of them, and tougher ones.
inline double group_rate(int n, bool royale) { return 1 + (royale ? 0.2 : 0.75) * std::max(0, n - 1); }
inline double group_hp(int n, bool royale) { return 1 + (royale ? 0.12 : 0.3) * std::max(0, n - 1); }
// Pressure of Explore and the group run: grows every five minutes.
inline void pressure(double seconds, double& hp, double& dmg) {
  static const double H[7] = {1, 1.10, 1.25, 1.40, 1.55, 1.75, 2}, D[7] = {1, 1.05, 1.15, 1.25, 1.35, 1.45, 1.50};
  const double t = std::max(0.0, std::min(1800.0, seconds)) / 300;
  const int i = std::min(5, int(t));
  hp = H[i] + (H[i + 1] - H[i]) * (t - i); dmg = D[i] + (D[i + 1] - D[i]) * (t - i);
}
inline void boss_pressure(double at, double& hp, double& dmg) { hp = at >= 1800 ? 2 : at >= 900 ? 1.5 : 1; dmg = at >= 1800 ? 1.35 : at >= 900 ? 1.25 : 1; }
struct Elite { float hp, dmg, xp; };
inline Elite elite(double t, bool pressured) {
  const float p = float(std::min(1.0, std::max(0.0, t / 600)));
  return {(1.2f + 0.4f * p) * (pressured ? 1.4f : 1.0f), (1.1f + 0.15f * p) * (pressured ? 1.2f : 1.0f), 1.2f + 0.4f * p};
}
inline void boss(double t, int n, double& hp, double& dmg) {   // times the slot's own HP and damage
  const double early = t < 600 ? 0.8 + 0.2 * std::max(0.0, t) / 600 : 1;
  hp = (1 + t / 600) * group_hp(n, false) * (n > 1 ? 1.4 : 1) * early; dmg = (1 + t / 600) * early;
}

// ---- drops of a wild one ----
constexpr float kTicket = 1.0f / 600, kHeal = 0.008f, kMagnet = 0.0133333f, kBomb = 0.0173333f;
constexpr float kLab = 0.008f / 3;                         // Bạc Hà and Viên Nang, each

// ---- Sống Còn ----
inline double royale_density(double t) { return std::min(2.55, 0.5 + std::pow(std::max(0.0, t - 45) / 240, 1.1) * 0.38); }
inline double royale_open(double t) { return 1 + 1.3 * (1 - std::min(180.0, std::max(0.0, t)) / 180); }
inline double royale_hp(double t) { return 1 + std::min(2.5, std::max(0.0, t - 85) / 270); }
inline double royale_dmg(double t) { return 1 + std::min(1.75, std::max(0.0, t - 90) / 390); }
inline double royale_spd(double t) { return std::pow(4.0 / 3, std::floor(std::max(0.0, t) / 300)); }
constexpr float kRoyaleR0 = 1900, kRoyaleGrace = 10;
inline float royale_radius(double t) {
  static const double K[6][2] = {{0, 1900}, {240, 1900}, {480, 1350}, {720, 900}, {960, 650}, {1200, 450}};
  for (int i = 1; i < 6; ++i) if (t < K[i][0]) return float(K[i - 1][1] + (K[i][1] - K[i - 1][1]) * (std::max(0.0, t) - K[i - 1][0]) / (K[i][0] - K[i - 1][0]));
  return 450;
}

}  // namespace ps::webbal
