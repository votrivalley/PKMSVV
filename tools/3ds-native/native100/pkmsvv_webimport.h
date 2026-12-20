// pkmsvv_webimport.h - read a save exported from the Web game (.json) and merge it into
// the console save without losing anything from either side.
#pragma once
#include <cstdint>
#include <string>

#include "core/json.h"

namespace ps {

// `file_text` is either the whole export envelope ({"format":"PKMSVV_SAVE","save":{...}}) or a bare
// Web save ({"stats":..,"owned":..}). `mine` is the console save as the engine writes it.
// On success `merged` holds both sides joined (Web numbers win where the 3DS has none; the larger of
// each count; every Pokemon either side owns). Refuses (false + `why`) when the file is not a Web
// save or when the merge would lose something the console save already had.
bool webimport_merge(const std::string& file_text, const Json& mine, int64_t now_ms, Json& merged, std::string& why);

}  // namespace ps
