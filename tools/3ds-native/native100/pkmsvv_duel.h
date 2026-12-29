// PKMSVV one-on-one duels (Arena Solo and Champion Arena) as in Web 4.2.3 (src/pkmsvv-combat-tactics-qa.js): you keep the build
// you trained, the rival's numbers are worked out from it, and the rival fights with a kit of real moves, may use one special
// power and, in the Champion bracket, brings one or two support Pokemon.
#pragma once
#include <cstdint>

#include "core/gamedata.h"
#include "core/moves.h"

namespace ps {

struct Game;
struct Player;
struct Enemy;
struct Hazard;

namespace duel {

constexpr int kMaxKit = 8;
constexpr int kCastSkill = 20;    // BossAI::cast while the rival uses a move of its kit
constexpr int kCastPower = 21;    // ... and its special power

enum Style : int8_t { ST_MIXED, ST_KEEP_RANGE, ST_PRESS };
enum Family : int8_t { FM_NONE, FM_SHOT, FM_NOVA, FM_BEAM, FM_MELEE, FM_ZONE, FM_BUFF };
enum Power : int8_t { PW_NONE, PW_DYNAMAX, PW_ZMOVE, PW_TERA, PW_MEGA, PW_GMAX };
enum Support : int8_t { SP_NONE, SP_ATTACK, SP_HEAL, SP_SLOW, SP_SLEEP, SP_PHYSICAL, SP_SPECIAL };

struct Profile {
  float hp = 320, atk = 1.3f, spd = 112;
  double pressure = 0, duel_pressure = 0, close = 0, ranged = 0;
  int attacks = 0, support = 0;
  double lvl_sum = 0;
  int nmoves = 0;
  float mitigation = 1, regen = 0;
  int8_t style = ST_MIXED;
};
struct Ratios { float hp = 1, dmg = 1, spd = 1; };
struct Stats { float hp = 320, dmg = 11, spd = 112, tempo = 1, shot_cd = 2.5f; };

Profile profile(const Player& p);
// champion_round: -1 for Arena Solo, else 0..4
Stats stats(const Profile& b, const Ratios& r, int champion_round);
int family(const MoveDef& d);
double hash(int dex, const char* id);

struct KitMove {
  MoveInst m;
  int8_t family = FM_NONE;
  bool own = false;
  float reach = 0, ready = 0, last = -100, cd = 2, power = 0;
  double rank = 0;
};
struct Helper {
  int32_t id = 0;
  int8_t role = SP_NONE, uses = 0;
  float clock = 0, ready = 0;
  bool pending = false;      // its zone is on the ground
  float until = 0, slow = 0;
};

struct State {
  bool on = false;
  int32_t rival = -1;
  int8_t round = -1;         // -1: Arena Solo
  Profile build;
  Stats st;
  KitMove kit[kMaxKit];
  int8_t nkit = 0;
  // the fighter's clock and what it saw of your movement
  float clock = 0, buff_until = 0, buff_amount = 0;
  int8_t buff_stat = -1;
  int uses = 0, casts = 0, resolved = 0, interrupted = 0, last = -1;
  float ox = 0, oy = 0, ot = 0, ovx = 0, ovy = 0;
  // the cast in progress
  int8_t cur = -1;
  bool strike = false;
  float cast_dmg = 0;
  // distance plan and dodging
  float plan_left = 0;
  bool plan_far = true;
  float hold = 0, wait = 0, axis_x = 0, axis_y = 0;
  bool has_axis = false;
  // special power
  int8_t power = PW_NONE, power_type = T_NORMAL;
  bool power_used = false, power_on = false, signature = false;
  float power_left = 0, power_clock = 0, bonus_hp = 0, ring = 0;
  int16_t old_sprite = 0;
  float old_anim_scale = 1, old_scale = 1, old_body = 0;
  bool visual = false;
  // the Champion's helpers
  Helper help[2];
  int8_t nhelp = 0;
  float team_clock = 0, control_ready = 0, control_until = 0, boost_until = 0, boost_amount = 0;
  int8_t boost_cat = -1;
  int32_t boost_by = 0;
};

// Another species for the duel: what you won in the run is carried over to it (Web arenaPreserveFighter).
void preserve(Player& p, const Mon& before, bool swapped);

void begin(Game& g, Enemy& e, const Profile& b, const Stats& s, int champion_round, bool powers);   // the rival enters
void helpers(Game& g, Enemy& champion);                // its support Pokemon (Champion bracket)
void stop(Game& g);
void transition(Game& g, Enemy& e);                    // the Champion starts its Mega evolution
void tick(Game& g, float dt);                          // helpers, once per step

bool fights(const Game& g, const Enemy& e);            // the rival of a running duel
bool frozen(const Game& g, const Enemy& e);            // everybody waits during the Mega transition
int helper_of(const Game& g, const Enemy& e);          // index, or -1
void before_status(Game& g, Enemy& e, float dt);       // interruptions and the power's clock
void skill_clock(Game& g, float dt);
void plan(Game& g, Enemy& e, float dt);
bool start(Game& g, Enemy& e, float dist);             // true: the kit decides (even when it waits)
bool cast(Game& g, Enemy& e, float dt);                // true: finished
float recovery(const Game& g, const Enemy& e, float cd);
bool steer(Game& g, Enemy& e, float spd, float dt, float& vx, float& vy);          // the rival: spacing and dodging
bool helper_steer(Game& g, Enemy& e, float spd, float dt, float& vx, float& vy);   // a helper
void hazard_hit(Game& g, const Hazard& h, Player& p, float hp_before);
float power_mult(const State& d, int type);
const char* power_name(int power);

}  // namespace duel
}  // namespace ps
