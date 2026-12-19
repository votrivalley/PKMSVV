#include "core/pkmsvv_champion.h"

#include "core/pkmsvv_arena.h"

#include <cstdio>
#include <cstdlib>
#include <cstring>

namespace ps {
namespace {

const char* const kRegionName[kChampRegions] = {"Kanto", "Johto", "Hoenn", "Sinnoh", "Unova",
                                                "Kalos", "Alola", "Galar", "Paldea", "Tháp Thiên Không"};
// The region's own species on the cover and the Champion stand-ins (Web TEMP_CHAMPIONS; no Mega art here).
const int kRegionDex[kChampRegions] = {6, 212, 260, 445, 530, 658, 768, 870, 998, 149};
const ChampChampion kChampion[kChampRegions] = {
    {6, "Charizard", false},   {248, "Tyranitar", true},  {282, "Gardevoir", true}, {448, "Lucario", true},
    {530, "Excadrill", false}, {691, "Dragalge", true},   {780, "Drampa", true},    {823, "Corviknight", true},
    {978, "Tatsugiri", true},  {149, "Dragonite", true}};

const ChampMapEffect kMap[kChampRegions] = {
    {"Kanto · Đồng cỏ", "Sân đấu cân bằng", 1.0f, 1.0f, false},
    {"Johto · Đất", "Tốc độ chạy -8%", 1.0f, 0.92f, false},
    {"Hoenn · Nước", "Pokémon trên mặt đất chạy chậm 10%", 1.0f, 0.90f, true},
    {"Sinnoh · Băng", "Tốc độ chạy -10%", 1.0f, 0.90f, false},
    {"Unova · Thép", "Sát thương -8%", 0.92f, 1.0f, false},
    {"Kalos · Núi đá", "Sát thương -5%, tốc độ -6%", 0.95f, 0.94f, false},
    {"Alola · Rừng", "Tốc độ chạy +12%", 1.0f, 1.12f, false},
    {"Galar · Võ đài", "Sát thương +10%", 1.10f, 1.0f, false},
    {"Paldea · Lửa", "Sát thương +8%", 1.08f, 1.0f, false},
    {"Tháp Thiên Không · Rồng", "Sát thương +15%, tốc độ +5%", 1.15f, 1.05f, false}};

const ChampBalance kBalance[kChampRegions] = {
    {1.00f, 1.00f, 1.00f}, {1.02f, 1.00f, 0.98f}, {1.04f, 1.01f, 0.96f}, {1.06f, 1.01f, 0.95f}, {1.08f, 1.02f, 0.93f},
    {1.10f, 1.03f, 0.91f}, {1.12f, 1.04f, 0.90f}, {1.13f, 1.05f, 0.88f}, {1.14f, 1.06f, 0.86f}, {1.15f, 1.07f, 0.84f}};

const char* const kRound[kChampRounds] = {"Vòng sơ kết", "Tứ kết", "Bán kết", "Chung kết", "Tranh hạng ba"};
const float kRange[kChampRounds][2] = {{0.90f, 1.10f}, {0.95f, 1.15f}, {1.00f, 1.20f}, {1.10f, 1.25f}, {1.00f, 1.20f}};

const int kPool0[] = {6, 9, 25, 65, 94, 112, 115, 128, 130, 131, 134, 143, 149};
const int kPool1[] = {154, 157, 160, 181, 196, 197, 208, 212, 214, 227, 230, 232, 248};
const int kPool2[] = {254, 257, 260, 282, 286, 306, 319, 330, 334, 350, 373, 376};
const int kPool3[] = {389, 392, 395, 405, 407, 426, 428, 430, 437, 445, 448, 461, 468, 471, 475};
const int kPool4[] = {497, 500, 503, 523, 530, 534, 537, 553, 560, 571, 579, 589, 609, 612, 623, 635};
const int kPool5[] = {652, 655, 658, 663, 668, 671, 675, 681, 687, 691, 693, 700, 706, 715};
const int kPool6[] = {724, 727, 730, 733, 738, 740, 745, 748, 752, 758, 763, 768, 778, 784, 799};
const int kPool7[] = {812, 815, 818, 823, 826, 834, 839, 841, 844, 849, 858, 861, 865, 870, 887};
const int kPool8[] = {908, 911, 914, 923, 934, 937, 945, 952, 959, 964, 967, 970, 977, 978, 998};
const int kPool9[] = {149, 230, 330, 373, 445, 635, 706, 715, 780, 784, 887, 998};
#define POOL(a) {a, int(sizeof(a) / sizeof(a[0]))}
struct Pool { const int* p; int n; };
const Pool kPools[kChampRegions] = {POOL(kPool0), POOL(kPool1), POOL(kPool2), POOL(kPool3), POOL(kPool4),
                                    POOL(kPool5), POOL(kPool6), POOL(kPool7), POOL(kPool8), POOL(kPool9)};
#undef POOL

constexpr const char* kHead = "PKMSVV_CHAMP_V1\n";
int clampi(int v, int lo, int hi) { return v < lo ? lo : v > hi ? hi : v; }
int region_ok(int r) { return clampi(r, 0, kChampRegions - 1); }
bool path_of(char (&out)[240], const char* dir) {
  if (!dir) return false;
  const int n = std::snprintf(out, sizeof(out), "%s/champion-v1.dat", dir);
  return n > 0 && n < int(sizeof(out));
}

}  // namespace

const char* champ_region_name(int r) { return kRegionName[region_ok(r)]; }
int champ_region_dex(int r) { return kRegionDex[region_ok(r)]; }
ChampMapEffect champ_map_effect(int r) { return kMap[region_ok(r)]; }
ChampBalance champ_balance(int r) { return kBalance[region_ok(r)]; }
const char* champ_round_name(int round) { return kRound[clampi(round, 0, kChampRounds - 1)]; }
void champ_round_range(int round, float* lo, float* hi) {
  const int r = clampi(round, 0, kChampRounds - 1);
  if (lo) *lo = kRange[r][0];
  if (hi) *hi = kRange[r][1];
}
float champ_round_ratio(int round, float unit) {
  float lo = 0, hi = 0;
  champ_round_range(round, &lo, &hi);
  const float u = unit < 0.0f ? 0.0f : unit > 1.0f ? 1.0f : unit;
  return lo + (hi - lo) * u;
}
ChampChampion champ_champion(int r) { return kChampion[region_ok(r)]; }
int champ_pool(int r, const int** out) {
  const Pool& p = kPools[region_ok(r)];
  if (out) *out = p.p;
  return p.n;
}
float champ_prep_secs(int round) { return round == 0 ? kChampFirstPrep : kChampPrep; }
float champ_preview_secs(int round) { return round == 0 ? kChampFirstPreview : kChampNextPreview; }
float champ_fight_secs(int round) { return round == 3 ? kChampFinalPhase : kChampFight; }
float champ_mega_speed(int r) {
  const float v = 1.16f + float(region_ok(r)) * 0.018f;
  return v > 1.32f ? 1.32f : v;
}

ChampAi champ_ai(float ratio, int region, int round) {
  const float k = ratio < 0.5f ? 0.5f : ratio > 1.6f ? 1.6f : ratio;
  const ChampBalance bal = champ_balance(region);
  const float tempo = bal.tempo * (round == 3 ? 0.90f : 1.0f);
  return {float(int(kArenaHp * k + 0.5f)) * bal.hp, float(int(kArenaSpd * k + 0.5f)),
          float(int(11.0f * k * 10 + 0.5f)) / 10.0f * bal.atk, float(int(2.5f / k * 100 + 0.5f)) / 100.0f * tempo};
}

// ---- ledger ----
bool champ_region_unlocked(const ChampLedger& l, int region) {
  if (region < 0 || region >= kChampRegions) return false;
  if (region == 0 || l.seal[region]) return true;
  for (int i = 0; i < region; ++i)
    if (!l.seal[i]) return false;
  return true;
}
int champ_seal_count(const ChampLedger& l) {
  int n = 0;
  for (int i = 0; i < kChampRegions; ++i) n += l.seal[i] ? 1 : 0;
  return n;
}
bool champ_sky_open(const ChampLedger& l) { return champ_seal_count(l) == kChampRegions && !l.sky; }
bool champ_story_completed(const ChampLedger& l) { return champ_seal_count(l) == kChampRegions; }
int champ_next_story_region(const ChampLedger& l) {
  for (int i = 0; i < kChampRegions; ++i)
    if (!l.seal[i] && champ_region_unlocked(l, i)) return i;
  return 0;
}

int champ_tickets_for_rank(int rank) { return rank == 1 ? 10 : rank == 2 ? 6 : rank == 3 ? 3 : 0; }
int champ_coins_for_rank(int rank) { return rank == 1 ? 500 : rank == 2 ? 350 : rank == 3 ? 200 : 120; }

ChampSettle champ_settle(ChampLedger& l, int region, int rank, bool cup, bool league) {
  ChampSettle out{0, 0, false, false};
  if (region < 0 || region >= kChampRegions || rank < 1) return out;
  if (league) return out;                    // the post-game league pays Arena Points on the Web, nothing here
  if (l.seal[region]) return out;            // no coins or tickets on a replay of a sealed region
  const int paid = l.reward_rank[region];
  if (paid == 0 || paid > rank) {            // each better rank is paid once, as the difference in tickets
    const int tickets = champ_tickets_for_rank(rank);
    const int delta = tickets - int(l.reward_tickets[region]);
    out.tickets = delta > 0 ? delta : 0;
    out.coins = champ_coins_for_rank(rank);
    out.paid = true;
    l.reward_rank[region] = uint8_t(rank > 255 ? 255 : rank);
    l.reward_tickets[region] = uint8_t(tickets);
  }
  if (cup && !l.trophy[region]) { l.trophy[region] = 1; out.new_cup = true; }
  return out;
}

bool champ_claim_seal(ChampLedger& l, int region, bool story_mode) {
  if (!story_mode || region < 0 || region >= kChampRegions) return false;
  if (!l.trophy[region] || l.seal[region]) return false;
  l.seal[region] = 1;
  return true;
}

void champ_history_add(ChampLedger& l, int region, int dex, int rank) {
  if (l.hist_n >= kChampHistory) {
    std::memmove(&l.hist[0], &l.hist[1], sizeof(ChampHistory) * (kChampHistory - 1));
    l.hist_n = kChampHistory - 1;
  }
  l.hist[l.hist_n++] = ChampHistory{int8_t(region_ok(region)), int16_t(dex), int8_t(rank)};
}

// ---- bracket ----
float ChampRng::next() {
  s ^= s << 13;
  s ^= s >> 17;
  s ^= s << 5;
  return float(s >> 8) * (1.0f / 16777216.0f);
}

void champ_bracket_make(ChampBracket& b, ChampRng& rng, int region, bool league, int player_dex) {
  const int r = region_ok(region);
  const int* pool = nullptr;
  const int np = champ_pool(r, &pool);
  b = ChampBracket();
  ChampSeat seats[kChampSeats];
  seats[0] = ChampSeat{0, int16_t(player_dex > 0 ? player_dex : 25), CT_HUMAN};
  for (int i = 0; i < 15; ++i) {
    int k = int(rng.next() * float(np));
    if (k > np - 1) k = np - 1;
    uint8_t tier = CT_ELITE;
    if (!(league || i < 3)) {
      float p = 0.64f + float(r) * 0.025f;
      if (p > 0.93f) p = 0.93f;
      tier = rng.next() < p ? CT_TRAINED : CT_NOVICE;
    }
    seats[i + 1] = ChampSeat{int8_t(i + 1), int16_t(pool[k]), tier};
  }
  for (int i = kChampSeats - 1; i > 0; --i) {   // Fisher-Yates, as the Web does
    int j = int(rng.next() * float(i + 1));
    if (j > i) j = i;
    const ChampSeat t = seats[i]; seats[i] = seats[j]; seats[j] = t;
  }
  for (int i = 0; i < kChampSeats; ++i) b.seat[i] = seats[i];
  b.n = kChampSeats;
  b.round = 0;
}

bool champ_ai_beats(const ChampSeat& a, const ChampSeat& b, ChampRng& rng) {
  auto w = [](uint8_t t) { return t == CT_ELITE ? 0.68f : t == CT_TRAINED ? 0.5f : t == CT_NOVICE ? 0.35f : 0.5f; };
  return rng.next() < w(a.tier) / (w(a.tier) + w(b.tier));
}

static int player_at(const ChampBracket& b) {
  for (int i = 0; i < b.n; ++i)
    if (b.seat[i].id == 0) return i;
  return -1;
}

ChampSeat champ_player_opponent(const ChampBracket& b) {
  const int at = player_at(b);
  if (at < 0) return ChampSeat{-1, 0, CT_NOVICE};
  return b.seat[(at % 2 == 0) ? at + 1 : at - 1];
}

void champ_bracket_advance(ChampBracket& b, ChampRng& rng, bool player_won) {
  if (b.n < 2) return;
  ChampSeat next[kChampSeats / 2], loss[kChampSeats / 2];
  int m = 0;
  bool player_lost = false;
  for (int i = 0; i + 1 < b.n; i += 2) {
    const ChampSeat a = b.seat[i], c = b.seat[i + 1];
    ChampSeat win, lose;
    if (a.id == 0 || c.id == 0) {
      const bool a_is_player = a.id == 0;
      const bool a_wins = a_is_player ? player_won : !player_won;
      win = a_wins ? a : c;
      lose = a_wins ? c : a;
      player_lost = !player_won;
    } else {
      const bool a_wins = champ_ai_beats(a, c, rng);
      win = a_wins ? a : c;
      lose = a_wins ? c : a;
    }
    next[m] = win;
    loss[m] = lose;
    ++m;
  }
  if (b.round == 2) {
    b.n_semi = m > 2 ? 2 : m;
    for (int i = 0; i < b.n_semi; ++i) b.semi_loser[i] = loss[i];
  }
  for (int i = 0; i < m; ++i) b.seat[i] = next[i];
  b.n = m;
  if (b.round == 2) b.round = player_lost ? 4 : 3;   // a semi final loss plays for third place
  else b.round += 1;
}

ChampSeat champ_next_opponent(const ChampBracket& b, int champion_region) {
  if (b.round == 4) {
    for (int i = 0; i < b.n_semi; ++i)
      if (b.semi_loser[i].id != 0) return b.semi_loser[i];
    const ChampChampion c = champ_champion(champion_region);
    return ChampSeat{-2, int16_t(c.dex), CT_ELITE};
  }
  ChampSeat o = champ_player_opponent(b);
  if (o.id < 0 || b.round != 3) return o;
  const ChampChampion c = champ_champion(champion_region);   // the final is against the regional Champion, elite
  o.dex = int16_t(c.dex);
  o.tier = CT_ELITE;
  return o;
}

int champ_rank_on_loss(int round) { return round == 0 ? 9 : round == 1 ? 5 : round == 4 ? 4 : 2; }
int champ_rank_on_third_place(bool won) { return won ? 3 : 4; }

// ---- file ----
ChampLedger champ_load(const char* dir) {
  ChampLedger out;
  char path[240];
  if (!path_of(path, dir)) return out;
  FILE* f = std::fopen(path, "rb");
  if (!f) return out;
  static char buf[4096];
  const size_t n = std::fread(buf, 1, sizeof(buf) - 1, f);
  const bool bad = std::ferror(f);
  std::fclose(f);
  buf[n] = 0;
  const size_t head = std::strlen(kHead);
  if (bad || n <= head || std::memcmp(buf, kHead, head) != 0) return ChampLedger();
  const char* p = buf + head;
  auto digits = [&](const char* key, uint8_t* dst, int cnt, int maxv) {
    const size_t kl = std::strlen(key);
    if (std::strncmp(p, key, kl) != 0) return false;
    const char* q = p + kl;
    for (int i = 0; i < cnt; ++i) {
      char* e = nullptr;
      const long v = std::strtol(q, &e, 10);
      if (e == q) return false;
      dst[i] = uint8_t(clampi(int(v), 0, maxv));
      q = e;
      if (*q == ',') ++q;
    }
    while (*q && *q != '\n') ++q;
    p = *q ? q + 1 : q;
    return true;
  };
  ChampLedger t;
  if (!digits("SEAL=", t.seal, kChampRegions, 1) || !digits("CUP=", t.trophy, kChampRegions, 1) ||
      !digits("RANK=", t.reward_rank, kChampRegions, 9) || !digits("TICK=", t.reward_tickets, kChampRegions, 10))
    return ChampLedger();
  if (std::strncmp(p, "SKY=", 4) == 0) {   // (older files have no such line)
    t.sky = std::atoi(p + 4) ? 1 : 0;
    while (*p && *p != '\n') ++p;
    if (*p) ++p;
  }
  int hn = 0;
  if (std::sscanf(p, "HIST=%d", &hn) != 1) return ChampLedger();
  hn = clampi(hn, 0, kChampHistory);
  while (*p && *p != '\n') ++p;
  if (*p) ++p;
  for (int i = 0; i < hn; ++i) {
    int r = 0, d = 0, k = 0;
    if (std::sscanf(p, "H=%d,%d,%d", &r, &d, &k) != 3) break;
    champ_history_add(t, clampi(r, 0, kChampRegions - 1), clampi(d, 0, 2000), clampi(k, 1, 16));
    while (*p && *p != '\n') ++p;
    if (*p) ++p;
  }
  for (int i = 0; i < kChampRegions; ++i)   // a seal without a cup is impossible in play, so a hand-edited file is repaired
    if (t.seal[i]) t.trophy[i] = 1;
  return t;
}

bool champ_save(const char* dir, const ChampLedger& l) {
  char path[240], tmp[260];
  if (!path_of(path, dir)) return false;
  std::snprintf(tmp, sizeof(tmp), "%s.tmp", path);
  FILE* f = std::fopen(tmp, "wb");
  if (!f) return false;
  bool ok = std::fputs(kHead, f) >= 0;
  auto line = [&](const char* key, const uint8_t* v) {
    ok = ok && std::fputs(key, f) >= 0;
    for (int i = 0; i < kChampRegions; ++i) ok = ok && std::fprintf(f, "%s%d", i ? "," : "", int(v[i])) > 0;
    ok = ok && std::fputc('\n', f) != EOF;
  };
  line("SEAL=", l.seal);
  line("CUP=", l.trophy);
  line("RANK=", l.reward_rank);
  line("TICK=", l.reward_tickets);
  ok = ok && std::fprintf(f, "SKY=%d\n", int(l.sky)) > 0;
  ok = ok && std::fprintf(f, "HIST=%d\n", l.hist_n) > 0;
  for (int i = 0; i < l.hist_n; ++i)
    ok = ok && std::fprintf(f, "H=%d,%d,%d\n", int(l.hist[i].region), int(l.hist[i].dex), int(l.hist[i].rank)) > 0;
  ok = ok && std::fflush(f) == 0;
  if (std::fclose(f) != 0 || !ok) { std::remove(tmp); return false; }
  std::remove(path);
  if (std::rename(tmp, path) != 0) { std::remove(tmp); return false; }
  return true;
}

}  // namespace ps
