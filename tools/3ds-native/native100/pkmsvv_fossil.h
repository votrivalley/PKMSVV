// Phòng nghiên cứu (Research Lab): fossils dug out of broken rocks and revived into the 15 fossil Pokémon.
// Data and rates are the Web ones (src/pkmsvv-fossil-system.js). Own state file (fossil-v1.dat), never the game save.
#pragma once
#include <cstdint>

namespace ps {

constexpr int kFossilMaterials = 15;
constexpr int kFossilRecipes = 15;
constexpr int kFossilSpecies = 25;   // 15 revived + 10 evolutions

struct FossilState {
  uint16_t inv[kFossilMaterials] = {};
  uint32_t restored = 0;         // bit r: recipe r was revived at the lab
  bool kabuto_given = false;     // the guaranteed first Dome Fossil (minute 15) was found
  bool machine = false;          // lab machine unlocked (3DS: first finished AI Co-op run)
  bool great = false;            // "Nhà khảo cổ vĩ đại" earned
};

const char* pkmsvv_fossil_material_name(int m);
const char* pkmsvv_fossil_recipe_name(int r);
int pkmsvv_fossil_recipe_dex(int r);
int pkmsvv_fossil_recipe_materials(int r, int out[2]);   // material ids needed; returns how many (1 or 2)
int pkmsvv_fossil_species_dex(int i);                    // 0..24
bool pkmsvv_fossil_is_dex(int dex);

// Chance a broken rock holds a fossil: 2% normal, 4% Rock-type partner, 6% fossil-species partner.
float pkmsvv_fossil_rate(int partner_dex, bool partner_is_rock);
// One rock break in Explore region `region` (0..8). Returns the material found or -1.
// `time` is the run clock in seconds; `roll` and `pick` are uniform [0,1).
int pkmsvv_fossil_roll(FossilState& st, int region, float rate, float time, float roll, float pick);

enum FossilRestore { FR_OK = 0, FR_BAD, FR_LOCKED, FR_OWNED, FR_MISSING };
// Spends the materials. The caller grants the Pokémon (owned_at) only on FR_OK.
int pkmsvv_fossil_restore(FossilState& st, int recipe, bool already_owned);
// `owned_species`: how many of the 25 species the player owns after the revival.
bool pkmsvv_fossil_update_great(FossilState& st, int owned_species);

FossilState pkmsvv_fossil_load(const char* dir);
bool pkmsvv_fossil_save(const char* dir, const FossilState& st);

}  // namespace ps
