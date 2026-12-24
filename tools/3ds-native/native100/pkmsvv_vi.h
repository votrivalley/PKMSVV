// Vietnamese layer on top of the engine's English translation (see gen_vi_dict.py).
#pragma once

namespace ps {

struct ViEntry { const char* en; const char* vi; };
extern const ViEntry kViDict[];
extern const int kViDictCount;

// Vietnamese text for an English string that is in the table exactly, or nullptr.
const char* pkmsvv_vi_lookup(const char* english);
// Never translate this string (move names).
void pkmsvv_vi_keep(const char* english);
// Same, but also matches text whose numbers differ ("Reach level 12 in a run"); the numbers
// are carried into the Vietnamese text. The pointer stays valid until the cache is cleared.
const char* pkmsvv_vi_tr(const char* english);

}  // namespace ps
