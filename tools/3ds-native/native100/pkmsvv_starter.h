// Every new PKMSVV profile starts as Pikachu, as in the Web game
// (src/pkmsvv-story.js, canonicalStarterPatch). No personality quiz.
#pragma once

#include "core/save.h"

namespace ps {

constexpr int kPKMSVVStarterDex = 25;

// Only fills an untouched profile. Existing saves are never rewritten.
inline bool pkmsvv_grant_starter(Save& s, int64_t now) {
  if (s.partner) return false;
  s.starter = kPKMSVVStarterDex;
  s.partner = kPKMSVVStarterDex;
  save_grant_dex(s, kPKMSVVStarterDex, FROM_STARTER, now);
  if (!s.created) s.created = now;
  return true;
}

}  // namespace ps
