#include "core/pkmsvv_mega.h"

#include <cstdio>
#include <cstdlib>
#include <cstring>

#include "core/gamedata.h"
#include "core/pkmsvv_mega_data.h"

namespace ps {
namespace {

constexpr const char* kHead = "PKMSVV_MEGA_V1\n";

bool path_of(char (&out)[240], const char* dir) {
  if (!dir) return false;
  const int n = std::snprintf(out, sizeof(out), "%s/mega-v1.dat", dir);
  return n > 0 && n < int(sizeof(out));
}

bool same_stone(int a, int b) { return kPKMSVVMegaForms[a].stone[0] && std::strcmp(kPKMSVVMegaForms[a].stone, kPKMSVVMegaForms[b].stone) == 0; }

// The banner's pool: the first form of every distinct stone (the Web de-duplicates by stone key), and only forms that are
// finished there (publicCombatSupported): a preview is not a prize.
int pool(bool legendary, int* out) {
  int n = 0;
  for (int i = 0; i < kMegaForms; ++i) {
    const PKMSVVMegaForm& f = kPKMSVVMegaForms[i];
    if (!f.stone[0] || f.story != legendary || !(f.story ? f.art : f.battle >= 0)) continue;
    bool seen = false;
    for (int k = 0; k < n && !seen; ++k) seen = same_stone(out[k], i);
    if (!seen) out[n++] = i;
  }
  return n;
}

}  // namespace

float MegaRng::next() {
  s ^= s << 13; s ^= s >> 17; s ^= s << 5;
  if (!s) s = 1;
  return float(s >> 8) / 16777216.0f;
}

const MegaFormInfo& mega_form(int i) {
  static MegaFormInfo cache[kMegaForms];
  static bool ready = false;
  if (!ready) {
    for (int k = 0; k < kMegaForms; ++k) {
      const PKMSVVMegaForm& f = kPKMSVVMegaForms[k];
      cache[k] = MegaFormInfo{f.key, f.dex, f.name, f.stone, f.shared, f.story, f.art, f.battle};
    }
    ready = true;
  }
  return cache[i < 0 ? 0 : i >= kMegaForms ? kMegaForms - 1 : i];
}

// The two catalogs name the stones in different languages, so a form is matched by species and by its X / Y / Z ending.
int mega_form_sprite(int i) {
  const MegaFormInfo& f = mega_form(i);
  const auto ending = [](const char* name) {
    const size_t n = std::strlen(name);
    const char c = n > 1 && (name[n - 2] == ' ' || name[n - 2] == '-') ? name[n - 1] : 0;
    return c == 'X' || c == 'Y' || c == 'Z' ? c : char(0);
  };
  for (int k = 0; k < kMegaCount; ++k)
    if (kMegas[k].base == f.dex && kMegas[k].own_sprite && ending(kMegas[k].mon.name) == ending(f.name)) return kMegas[k].sprite;
  return f.dex;
}

int mega_battle_form(int bit) {
  for (int i = 0; i < kMegaForms; ++i) if (kPKMSVVMegaForms[i].battle == bit) return i;
  return -1;
}
int mega_battle_dex(int bit) { const int i = mega_battle_form(bit); return i < 0 ? 0 : kPKMSVVMegaForms[i].dex; }
int mega_battle_slot(int) { return 0; }   // each one is its species' first engine Mega
int mega_battle_bit_for_dex(int dex) {
  for (int b = 0; b < kMegaBattleForms; ++b) if (mega_battle_dex(b) == dex) return b;
  return -1;
}

int mega_pool_size(bool legendary) { int tmp[kMegaForms]; return pool(legendary, tmp); }

bool mega_owns_stone(const MegaLedger& l, int form) {
  if (form < 0 || form >= kMegaForms) return false;
  for (int i = 0; i < kMegaForms; ++i) if ((i == form || same_stone(i, form)) && l.stone[i]) return true;
  return false;
}

int mega_stones_owned(const MegaLedger& l) {
  int n = 0, seen[kMegaForms], ns = 0;
  for (int i = 0; i < kMegaForms; ++i) {
    if (!l.stone[i] || !kPKMSVVMegaForms[i].stone[0]) continue;
    bool dup = false;
    for (int k = 0; k < ns && !dup; ++k) dup = same_stone(seen[k], i);
    if (!dup) { seen[ns++] = i; ++n; }
  }
  return n;
}

int mega_legacy_stones(const MegaLedger& l) {
  int n = 0;
  for (int i = 0; i < kMegaForms; ++i) {
    if (!kPKMSVVMegaForms[i].legacy || !mega_owns_stone(l, i)) continue;
    bool seen = false;
    for (int k = 0; k < i && !seen; ++k) seen = same_stone(k, i);
    if (!seen) ++n;
  }
  return n;
}

bool mega_can_pull(const MegaLedger& l, bool chapter7) { return chapter7 && l.points >= kMegaPullCost; }

MegaPull mega_pull(MegaLedger& l, bool chapter7, MegaRng& rng) {
  MegaPull r;
  if (!mega_can_pull(l, chapter7)) return r;
  int ord[kMegaForms], rare[kMegaForms];
  const int no = pool(false, ord), nr = pool(true, rare);
  if (!no && !nr) return r;
  const bool guaranteed = l.pity >= kMegaLegendPity - 1;
  const bool special = nr > 0 && (guaranteed || !no || rng.next() < kMegaLegendRate);   // (short-circuit like the Web)
  const int* choice = special ? rare : ord;
  const int n = special ? nr : no;
  if (!n) return r;
  float u = rng.next();
  if (u < 0) u = 0;
  int index = int(u * float(n));
  if (index > n - 1) index = n - 1;
  const int picked = choice[index];
  l.points -= kMegaPullCost;
  ++l.pulls;
  l.pity = special ? 0 : (l.pity + 1 < kMegaLegendPity - 1 ? l.pity + 1 : kMegaLegendPity - 1);
  const bool dup = mega_owns_stone(l, picked);
  const int refund = dup ? (special ? 200 : 50) : 0;
  if (!dup) for (int i = 0; i < kMegaForms; ++i) if (i == picked || same_stone(i, picked)) l.stone[i] = 1;
  l.points += refund;
  r.ok = true; r.form = picked; r.legendary = special; r.duplicate = dup; r.refund = refund; r.pity = l.pity; r.balance = l.points;
  return r;
}

int mega_grant_tournament(MegaLedger& l, int region, int rank, bool replay) {
  if (region < 0 || region >= kMegaRegions) return 0;
  const bool first = !replay && rank == 1 && !l.trophy_paid[region];
  const int award = rank == 1 ? (first ? 60 : 50) : rank == 2 ? (replay ? 25 : 30) : rank == 3 ? (replay ? 10 : 15) : 0;
  if (!award) return 0;
  if (first) l.trophy_paid[region] = 1;
  l.points += award;
  return award;
}

int mega_grant_champion(MegaLedger& l, int region) {
  if (region < 0 || region >= kMegaRegions || l.champion_paid[region]) return 0;
  l.champion_paid[region] = 1;
  l.points += 140;
  return 140;
}

unsigned mega_battle_mask(const MegaLedger& l, const bool base_owned[kMegaBattleForms], bool chapter3, bool chapter7) {
  unsigned m = 0;
  if (!chapter3 || !chapter7) return 0;
  for (int b = 0; b < kMegaBattleForms; ++b) {
    const int f = mega_battle_form(b);
    if (f >= 0 && base_owned[b] && !kPKMSVVMegaForms[f].shared && mega_owns_stone(l, f)) m |= 1u << b;
  }
  return m;
}

MegaLedger mega_load(const char* dir) {
  MegaLedger out;
  char path[240];
  if (!path_of(path, dir)) return out;
  FILE* f = std::fopen(path, "rb");
  if (!f) return out;
  static char buf[1024];
  const size_t n = std::fread(buf, 1, sizeof(buf) - 1, f);
  const bool bad = std::ferror(f);
  std::fclose(f);
  buf[n] = 0;
  const size_t head = std::strlen(kHead);
  if (bad || n <= head || std::memcmp(buf, kHead, head) != 0) return MegaLedger();
  int pts = 0, pity = 0, pulls = 0;
  unsigned seed = 0;
  char stones[112] = {}, champ[24] = {}, cup[24] = {};   // (wider than the %99s / %19s fields below)
  const int got = std::sscanf(buf + head, "PTS=%d PITY=%d PULLS=%d SEED=%u\nSTONES=%99s\nCHAMP=%19s\nCUP=%19s", &pts, &pity, &pulls, &seed, stones, champ, cup);
  if (got != 7 || int(std::strlen(stones)) != kMegaForms || int(std::strlen(champ)) != kMegaRegions || int(std::strlen(cup)) != kMegaRegions)
    return MegaLedger();
  MegaLedger t;
  t.points = pts < 0 ? 0 : pts > 1000000 ? 1000000 : pts;
  t.pity = pity < 0 ? 0 : pity > kMegaLegendPity - 1 ? kMegaLegendPity - 1 : pity;
  t.pulls = pulls < 0 ? 0 : pulls;
  t.seed = seed;
  for (int i = 0; i < kMegaForms; ++i) t.stone[i] = stones[i] == '1' && kPKMSVVMegaForms[i].stone[0] ? 1 : 0;
  for (int i = 0; i < kMegaRegions; ++i) { t.champion_paid[i] = champ[i] == '1'; t.trophy_paid[i] = cup[i] == '1'; }
  return t;
}

bool mega_save(const char* dir, const MegaLedger& l) {
  char path[240];
  if (!path_of(path, dir)) return false;
  FILE* f = std::fopen(path, "wb");
  if (!f) return false;
  char stones[kMegaForms + 1], champ[kMegaRegions + 1], cup[kMegaRegions + 1];
  for (int i = 0; i < kMegaForms; ++i) stones[i] = l.stone[i] ? '1' : '0';
  stones[kMegaForms] = 0;
  for (int i = 0; i < kMegaRegions; ++i) { champ[i] = l.champion_paid[i] ? '1' : '0'; cup[i] = l.trophy_paid[i] ? '1' : '0'; }
  champ[kMegaRegions] = cup[kMegaRegions] = 0;
  const bool ok = std::fprintf(f, "%sPTS=%d PITY=%d PULLS=%d SEED=%u\nSTONES=%s\nCHAMP=%s\nCUP=%s\n", kHead, int(l.points), int(l.pity), int(l.pulls),
                               unsigned(l.seed), stones, champ, cup) > 0;
  return std::fclose(f) == 0 && ok;
}

}  // namespace ps
