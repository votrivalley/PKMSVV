// PKMSVV Mega (Web src/pkmsvv-mega-phase3.js + src/pkmsvv-mega-gacha.js), with no engine or screen code: the 96-form catalog,
// the Arena Points banner (Mega Stones), the unlock rule and the battle numbers. State lives in mega-v1.dat, never in the save.
//
// What the Web does, and what the 3DS plays:
//   - Stones come only from the Arena Points banner (100 points a pull; 1.5% legendary stone, pity 30, duplicates refund).
//   - The banner opens after Chapter 7 and only holds stones whose form is finished on the Web (nine ordinary, seven legendary).
//   - A form is playable when the base Pokémon and its stone are owned and Chapters 3 and 7 were read. The legendary stones can
//     be drawn, but the Web has no way yet to complete their story, so those forms stay locked there and here.
//   - In a run: Mega Energy fills to 100% (a hit +1, a kill +2, a boss +3 more), then Mega lasts 30 s with the move cooldowns
//     x0.7, and cannot be used again for 200 s after it ends. The energy resets on activation and refills during the cooldown.
#pragma once
#include <cstdint>

namespace ps {

constexpr int kMegaForms = 96;
constexpr int kMegaBattleForms = 9;          // bits of the battle mask, in the order of gen_mega_data.py
constexpr int kMegaRegions = 10;
constexpr int kMegaPullCost = 100, kMegaLegendPity = 30;
constexpr float kMegaLegendRate = 0.015f;

constexpr float kPkMegaDuration = 30.0f, kPkMegaReuse = 200.0f, kPkMegaCdFactor = 0.7f;
constexpr float kPkMegaEnergyMax = 100.0f, kPkMegaHit = 1.0f, kPkMegaKill = 2.0f, kPkMegaBoss = 3.0f;

struct MegaFormInfo { const char* key; int dex; const char* name; const char* stone; bool shared, story, art; int battle; };
const MegaFormInfo& mega_form(int i);                // 0..95, sorted by dex then name (the Web order)
int mega_form_sprite(int i);                          // its own Mega sprite, or the species number when nobody has drawn it
int mega_battle_form(int bit);                       // catalog index of battle form 0..8
int mega_battle_dex(int bit);                        // 6, 530, 448, 208, 229, 302, 308, 428, 691
int mega_battle_slot(int bit);                       // the engine's kMegas slot of that form
int mega_battle_bit_for_dex(int dex);                // -1 when that species has no playable Mega

struct MegaLedger {
  uint8_t stone[kMegaForms] = {};                    // the stone of this form is owned (set for every form that shares it)
  int32_t points = 0, pity = 0, pulls = 0;
  uint8_t champion_paid[kMegaRegions] = {};          // the 140 points of a region's first Crown Seal
  uint8_t trophy_paid[kMegaRegions] = {};            // the 60 points of a region's first title
  uint32_t seed = 0;                                 // xorshift state of the banner (so a pull can't be replayed by reloading)
};

struct MegaRng { uint32_t s = 1; float next(); };

struct MegaPull { bool ok = false; int form = -1; bool legendary = false, duplicate = false; int refund = 0, pity = 0, balance = 0; };
bool mega_can_pull(const MegaLedger& l, bool chapter7);
MegaPull mega_pull(MegaLedger& l, bool chapter7, MegaRng& rng);
int mega_pool_size(bool legendary);                  // distinct stones in the ordinary / legendary banner (9 / 7)
bool mega_owns_stone(const MegaLedger& l, int form);
int mega_stones_owned(const MegaLedger& l);          // distinct stones
int mega_legacy_stones(const MegaLedger& l);         // distinct owned stones of the Web's one-time compensation list

// Arena Points (Web grantTournament / grantChampion).
int mega_grant_tournament(MegaLedger& l, int region, int rank, bool replay = false);   // 60 / 30 / 15 (50 for a later title); 50 / 25 / 10 once sealed
int mega_grant_champion(MegaLedger& l, int region);               // 140, once per region

// Web isUnlocked for the playable forms: base Pokémon owned + stone + Chapters 3 and 7 read.
// base_owned[b] says whether the base species of battle form b is in the collection.
unsigned mega_battle_mask(const MegaLedger& l, const bool base_owned[kMegaBattleForms], bool chapter3, bool chapter7);

MegaLedger mega_load(const char* dir);
bool mega_save(const char* dir, const MegaLedger& l);

}  // namespace ps
