#include "core/pkmsvv_raid.h"

#include <cmath>
#include <cstdio>
#include <cstring>

#include "core/gamedata.h"

namespace ps {

namespace {
// dex, name, base HP, damage, speed, ranged (Web PROFILES / profile() rows; Mewtwo and Rayquaza have their own explicit values)
struct Base { int dex; const char* name; float hp, dmg, spd; bool ranged; };
const Base kBase[kRaidCount] = {
    {150, "Mewtwo", 4800, 26, 92, true},      {384, "Rayquaza", 6000, 30, 104, false}, {144, "Articuno", 5000, 26, 96, true},
    {145, "Zapdos", 4900, 28, 112, false},    {146, "Moltres", 5100, 29, 102, true},   {249, "Lugia", 6500, 27, 92, true},
    {250, "Ho-Oh", 6300, 31, 98, false},      {382, "Kyogre", 6600, 30, 86, true},     {383, "Groudon", 7000, 32, 80, false},
    {483, "Dialga", 6900, 32, 86, true},      {484, "Palkia", 6400, 33, 100, false},   {487, "Giratina", 7200, 30, 93, false},
    {643, "Reshiram", 6800, 31, 94, true},    {644, "Zekrom", 6900, 32, 108, false},   {646, "Kyurem", 7200, 32, 88, true},
    {716, "Xerneas", 6500, 29, 100, true},    {717, "Yveltal", 6800, 31, 103, true},   {718, "Zygarde", 7400, 31, 88, false},
    {791, "Solgaleo", 7100, 32, 105, false},  {792, "Lunala", 6800, 31, 94, true},     {800, "Necrozma", 7100, 33, 91, true},
    {888, "Zacian", 6800, 32, 117, false},    {889, "Zamazenta", 7300, 30, 104, false}, {890, "Eternatus", 7400, 33, 88, true},
    {1024, "Terapagos", 6700, 31, 92, true},  {1007, "Koraidon", 7200, 32, 110, false}, {1008, "Miraidon", 7000, 33, 110, false}};
constexpr float kHpMul = 2.0f;                 // Web HP_MULTIPLIER
}  // namespace

int raid_dex(int idx) { return idx >= 0 && idx < kRaidCount ? kBase[idx].dex : 0; }

int raid_index(int dex) {
  for (int i = 0; i < kRaidCount; ++i) if (kBase[i].dex == dex) return i;
  return -1;
}

bool raid_profile(int dex, bool shiny, RaidProfile& out) {
  const int i = raid_index(dex);
  if (i < 0) return false;
  const Base& b = kBase[i];
  out.dex = b.dex; out.name = b.name; out.ranged = b.ranged;
  if (!shiny) { out.hp = b.hp * kHpMul; out.dmg = b.dmg; out.spd = b.spd; return true; }
  if (b.dex == 150) { out.hp = 7200 * kHpMul; out.dmg = 34; out.spd = 101; return true; }        // explicit in the Web table
  if (b.dex == 384) { out.hp = 9000 * kHpMul; out.dmg = 39; out.spd = 115; return true; }
  out.hp = std::round(b.hp * 1.5f) * kHpMul; out.dmg = std::round(b.dmg * 1.3f); out.spd = std::round(b.spd * 1.1f);
  return true;
}

// ---- The fight ----
namespace {
struct Kit { int dex; int8_t type; int8_t a, b; const char* sig2; const char* sig3; int8_t t2, t3; uint32_t color; };
const Kit kKit[] = {
    {144, T_ICE, kRaidBeam, kRaidVolley, "Blizzard", "Sheer Cold", T_ICE, T_ICE, 0xa6e8ff},
    {145, T_ELECTRIC, kRaidDash, kRaidVolley, "Thunder", "Discharge", T_ELECTRIC, T_ELECTRIC, 0xf6d94f},
    {146, T_FIRE, kRaidNova, kRaidLeap, "Heat Wave", "Fire Blast", T_FIRE, T_FIRE, 0xff9460},
    {249, T_FLYING, kRaidBeam, kRaidNova, "Aeroblast", "Hurricane", T_FLYING, T_FLYING, 0xb4dbea},
    {250, T_FIRE, kRaidDash, kRaidRain, "Sacred Fire", "Brave Bird", T_FIRE, T_FIRE, 0xffb44e},
    {382, T_WATER, kRaidBeam, kRaidRain, "Origin Pulse", "Water Spout", T_WATER, T_WATER, 0x71b4ff},
    {383, T_GROUND, kRaidSlam, kRaidDash, "Precipice Blades", "Earthquake", T_GROUND, T_GROUND, 0xdb9863},
    {483, T_STEEL, kRaidVolley, kRaidSlam, "Roar of Time", "Flash Cannon", T_DRAGON, T_STEEL, 0x95bbff},
    {484, T_WATER, kRaidDash, kRaidBeam, "Spacial Rend", "Hydro Pump", T_DRAGON, T_WATER, 0xe4acf5},
    {487, T_GHOST, kRaidLeap, kRaidNova, "Shadow Force", "Dragon Pulse", T_GHOST, T_DRAGON, 0xc3a0f6},
    {643, T_FIRE, kRaidBeam, kRaidRain, "Blue Flare", "Fusion Flare", T_FIRE, T_FIRE, 0x71cfff},
    {644, T_ELECTRIC, kRaidDash, kRaidVolley, "Bolt Strike", "Fusion Bolt", T_ELECTRIC, T_ELECTRIC, 0x6bb8ff},
    {646, T_ICE, kRaidBeam, kRaidNova, "Glaciate", "Ice Beam", T_ICE, T_ICE, 0xb9eaff},
    {716, T_FAIRY, kRaidNova, kRaidBeam, "Geomancy", "Moonblast", T_FAIRY, T_FAIRY, 0xf5b6ff},
    {717, T_DARK, kRaidBeam, kRaidLeap, "Oblivion Wing", "Dark Pulse", T_FLYING, T_DARK, 0xe36b83},
    {718, T_GROUND, kRaidSlam, kRaidDash, "Thousand Arrows", "Lands Wrath", T_GROUND, T_GROUND, 0x75ed83},
    {791, T_STEEL, kRaidDash, kRaidNova, "Sunsteel Strike", "Psychic Fangs", T_STEEL, T_PSYCHIC, 0xffcd6e},
    {792, T_GHOST, kRaidBeam, kRaidVolley, "Moongeist Beam", "Moonblast", T_GHOST, T_FAIRY, 0xb1a2ff},
    {800, T_PSYCHIC, kRaidVolley, kRaidBeam, "Prismatic Laser", "Photon Geyser", T_PSYCHIC, T_PSYCHIC, 0xf5ceff},
    {888, T_FAIRY, kRaidDash, kRaidLeap, "Behemoth Blade", "Sacred Sword", T_STEEL, T_FIGHTING, 0x86dfff},
    {889, T_FIGHTING, kRaidSlam, kRaidDash, "Behemoth Bash", "Close Combat", T_STEEL, T_FIGHTING, 0xf99791},
    {890, T_POISON, kRaidBeam, kRaidRain, "Dynamax Cannon", "Eternabeam", T_DRAGON, T_DRAGON, 0xc077f5},
    {1024, T_NORMAL, kRaidVolley, kRaidNova, "Tera Starstorm", "Ancient Power", T_NORMAL, T_ROCK, 0x92f2e5},
    {1007, T_FIGHTING, kRaidDash, kRaidSlam, "Collision Course", "Dragon Claw", T_FIGHTING, T_DRAGON, 0xf28c6b},
    {1008, T_ELECTRIC, kRaidDash, kRaidBeam, "Electro Drift", "Dragon Pulse", T_ELECTRIC, T_DRAGON, 0x8fb9ff},
};
const Kit* kit_of(int dex) {
  for (const Kit& k : kKit) if (k.dex == dex) return &k;
  return nullptr;
}
}  // namespace

float raid_team_hp(float hp, int players, bool ai) {
  const int extra = players > 1 ? players - 1 : 0;
  return std::round(hp * (ai ? kRaidPartyHp : 1.0f + kRaidPeerHp * float(extra)));
}

int raid_type(int dex) {
  if (dex == 150) return T_PSYCHIC;
  if (dex == 384) return T_DRAGON;
  const Kit* k = kit_of(dex);
  return k ? int(k->type) : int(T_NORMAL);
}

const char* raid_signature_name(int dex, int phase) {
  if (phase != 2 && phase != 3) return "";
  if (dex == 150) return phase == 2 ? "Vực Tâm Linh" : "Cuồng Nộ";
  if (dex == 384) return phase == 2 ? "Draco Meteor" : "Dragon Ascent";
  const Kit* k = kit_of(dex);
  return k ? (phase == 2 ? k->sig2 : k->sig3) : "";
}

int raid_attack(int dex, int phase, int cast) {
  const bool odd = cast % 2 == 1;
  if (dex == 150) return phase == 2 && odd ? int(kRaidRain) : phase == 3 && odd ? int(kRaidBeam) : int(kRaidOwn);
  if (dex == 384) {
    if (phase == 1) return odd ? kRaidDash : kRaidBeam;
    return odd ? int(kRaidSign) : phase == 2 ? int(kRaidLeap) : int(kRaidDash);
  }
  const Kit* k = kit_of(dex);
  if (!k) return kRaidOwn;
  if (phase == 1) return (cast - 1) % 2 ? k->b : k->a;
  if (odd) return kRaidSign;
  return (cast / 2 - 1) % 2 ? k->b : k->a;
}

int raid_signature(int dex, int phase, bool shiny, float fbx, float fby, float ftx, float fty, float dmg, RaidShape* out, int& type, uint32_t& color) {
  if ((phase != 2 && phase != 3) || !(dmg > 0)) return 0;
  const double bx = fbx, by = fby, x = ftx, y = fty;
  const double kPiD = 3.14159265358979323846;
  const double angle = std::atan2(y - by, x - bx), cx = std::cos(angle), cy = std::sin(angle);
  const int n = shiny ? 5 : 3;
  int rows = 0;
  struct P { double x, y; };
  auto pos = [&](double ox, double oy) { return P{x + cx * ox - cy * oy, y + cy * ox + cx * oy}; };
  auto zone = [&](double px, double py, double r, double delay, double m = 1) {
    if (rows < kRaidMaxShapes) out[rows++] = {false, float(px), float(py), float(r), 0, 0, 0, float(delay), float(dmg * m)};
  };
  auto beam = [&](double px, double py, double a, double len, double w, double delay, double m = 1) {
    if (rows < kRaidMaxShapes) out[rows++] = {true, float(px), float(py), 0, float(std::atan2(std::sin(a), std::cos(a))), float(len), float(w), float(delay), float(dmg * m)};
  };
  auto ring = [&](double px, double py, int count, double radius, double size, double delay, double step = .12, double turn = 0) {
    for (int i = 0; i < count; i++) {
      const double a = angle + turn + i * kPiD * 2 / count;
      zone(px + std::cos(a) * radius, py + std::sin(a) * radius, size, delay + i * step, 1.06);
    }
  };
  auto lane = [&](double ox, double oy, double len, double w, double delay, double m, double turn = 0) {
    const P p = pos(ox, oy);
    beam(p.x, p.y, angle + turn, len, w, delay, m);
  };
  if (dex == 384) {
    type = T_DRAGON; color = 0xbfa3ff;
    if (phase == 2) {
      for (int i = 0; i < n; i++) {
        const double d = (i - (n - 1) / 2) * (shiny ? 72.0 : 95.0);
        zone(x - cy * d, y + cx * d, shiny ? 38 : 42, 1.2 + std::abs(i - (n - 1) / 2) * .18, 1.05);
      }
    } else {
      for (int i = 0; i < n; i++) beam(bx, by, angle + (i - (n - 1) / 2) * .46, 440, shiny ? 33 : 30, 1.15, 1.17);
    }
    return rows;
  }
  const Kit* k = kit_of(dex);
  if (!k) return 0;
  type = phase == 2 ? k->t2 : k->t3;
  color = k->color;
  switch(dex){
   case 144:
    if(phase == 2){zone(x,y,40,1.2);ring(x,y,n+2,116,34,1.45,.13);}
    else{for(int i=0;i<n;i++)lane(-180,(i-(n-1)/2.0)*83,390,32,1.45+(i%2)*.28,1.15);}
    break;
   case 145:
    if(phase == 2){for(int i=0;i<n+2;i++){const P p=pos((i-(n+1)/2.0)*48,i%2?65:-65);zone(p.x,p.y,35,1.2+i*.16,1.12);}}
    else{for(int i=0;i<n+3;i++)beam(bx,by,angle+i*kPiD*2/(n+3),385,26,1.3+(i%2)*.24,1.12);}
    break;
   case 146:
    if(phase == 2){for(int i=0;i<n;i++){const P p=pos((i-(n-1)/2.0)*65,i%2?78:-78);zone(p.x,p.y,43,1.3+i*.18,1.12);}}
    else{zone(x,y,47,1.35,1.18);for(int i=0;i<n;i++){const double a=angle+i*kPiD*2/n;zone(x+std::cos(a)*100,y+std::sin(a)*100,36,1.8,1.14);}}
    break;
   case 249:
    if(phase == 2){for(int i=0;i<n;i++)beam(bx,by,angle+(i-(n-1)/2.0)*.25,520,23,1.32+std::abs(i-(n-1)/2.0)*.13,1.17);}
    else{ring(x,y,n+4,125,32,1.2,.2,.55);zone(x,y,48,2.45,1.12);}
    break;
   case 250:
    if(phase == 2){ring(bx,by,n+3,130,42,1.3,.1);zone(x,y,42,1.75,1.16);}
    else{for(int i=0;i<n;i++)lane(-210,(i-(n-1)/2.0)*102,420,38,1.2+i*.22,1.2);}
    break;
   case 382:
    if(phase == 2){for(int i=0;i<n;i++)lane(-245,(i-(n-1)/2.0)*94,490,36,1.38,1.15);}
    else{ring(x,y,n+1,84,32,1.25,.06);ring(x,y,n+3,166,40,2,.06,.6);}
    break;
   case 383:
    if(phase == 2){for(int i=0;i<n+4;i++){const P p=pos(-144+i*48,i%2?34:-34);zone(p.x,p.y,34,1.2+i*.14,1.12);}}
    else{zone(bx,by,72,1.3,1.18);ring(bx,by,n+3,162,47,1.9,.05);ring(bx,by,n+5,270,45,2.55,.03,.3);}
    break;
   case 483:
    if(phase == 2){zone(x,y,60,2.05,1.3);ring(x,y,n+1,135,36,1.25,.09);}
    else{for(int i=0;i<n;i++)beam(bx,by,angle+(i-(n-1)/2.0)*.38,500,29,1.4+i*.22,1.2);}
    break;
   case 484:
    if(phase == 2){for(int i=0;i<n;i++)lane(-145,(i-(n-1)/2.0)*96,360,26,1.4+(i%2)*.35,1.17,kPiD/3);}
    else{beam(bx,by,angle,555,48,1.55,1.23);for(int i=0;i<n;i++){const P p=pos(70+i*36,i%2?82:-82);zone(p.x,p.y,35,1.85+i*.12,1.08);}}
    break;
   case 487:
    if(phase == 2){ring(x,y,n,105,39,1.2,.2,.4);zone(x,y,58,2.35,1.22);}
    else{for(int i=0;i<n+2;i++)beam(bx,by,angle+(i-(n+1)/2.0)*.39,470,27,1.3+i*.17,1.15);zone(x,y,36,2.6,1.15);}
    break;
   case 643:
    if(phase == 2){for(int i=0;i<n+2;i++){const P p=pos(-105+i*52,i%2?52:-52);zone(p.x,p.y,39,1.24+i*.15,1.12);}}
    else{ring(x,y,n+2,106,39,1.36,.11,.22);ring(x,y,n+4,208,43,2.12,.05,.48);}
    break;
   case 644:
    if(phase == 2){beam(bx,by,angle,490,39,1.4,1.2);for(int i=0;i<n;i++){const P p=pos(-85+i*78,i%2?66:-66);zone(p.x,p.y,33,1.62+i*.11,1.09);}}
    else{for(int i=0;i<n+2;i++)lane(-200,(i-(n+1)/2.0)*72,410,24,1.26+i*.16,1.13);}
    break;
   case 646:
    if(phase == 2){for(int j=0;j<2;j++)ring(x,y,n+2,90+j*100,34+j*5,1.28+j*.8,.08,j*.5);}
    else{for(int i=0;i<n;i++)beam(bx,by,angle+(i-(n-1)/2.0)*.31,540,35,1.55+i*.15,1.14);}
    break;
   case 716:
    if(phase == 2){ring(bx,by,n+3,145,34,1.32,.13,.12);ring(x,y,n,79,26,2.32,.09,.8);}
    else{zone(x,y,52,1.86,1.19);ring(x,y,n+2,148,29,1.25,.08,.32);}
    break;
   case 717:
    if(phase == 2){for(int i=0;i<n;i++)lane(-190,(i-(n-1)/2.0)*112,460,31,1.3+std::abs(i-(n-1)/2.0)*.21,1.16,-.3);}
    else{ring(bx,by,n+1,155,41,1.21,.14,.7);ring(x,y,n+1,72,29,2.25,.06,.11);}
    break;
   case 718:
    if(phase == 2){for(int i=0;i<n+2;i++){const P p=pos((i-(n+1)/2.0)*54,(i%3-1)*95);zone(p.x,p.y,32,1.22+i*.13,1.14);}}
    else{for(int i=0;i<n;i++)lane(-180,(i-(n-1)/2.0)*105,380,28,1.48+i*.12,1.16,kPiD/2);}
    break;
   case 791:
    if(phase == 2){beam(bx,by,angle,510,38,1.36,1.17);ring(x,y,n+2,118,37,1.84,.09,.63);}
    else{for(int i=0;i<n+1;i++){const P p=pos(100*std::cos(i*kPiD/3),100*std::sin(i*kPiD/3));beam(p.x,p.y,angle+kPiD+i*.62,225,27,1.29+i*.15,1.12);}}
    break;
   case 792:
    if(phase == 2){for(int i=0;i<n+2;i++)beam(bx,by,angle+(i-(n+1)/2.0)*.29,565,22,1.37+std::abs(i-(n+1)/2.0)*.16,1.16);}
    else{ring(x,y,n+3,103,28,1.31,.12,.9);zone(x,y,50,2.55,1.2);}
    break;
   case 800:
    if(phase == 2){for(int i=0;i<n+4;i++)beam(bx,by,angle+i*2*kPiD/(n+4),510,23,1.35+(i%3)*.32,1.16);}
    else{for(int i=0;i<n;i++){const P p=pos((i-(n-1)/2.0)*92,0);zone(p.x,p.y,46,1.5+std::abs(i-(n-1)/2.0)*.22,1.15);}ring(x,y,n+1,185,33,2.28,.07);}
    break;
   case 888:
    if(phase == 2){for(int i=0;i<n;i++)lane(-220,(i-(n-1)/2.0)*89,480,30,1.22+i*.18,1.18,.18);}
    else{for(int i=0;i<n+2;i++)beam(bx,by,angle+(i-(n+1)/2.0)*.52,315,37,1.32+i*.15,1.16);}
    break;
   case 889:
    if(phase == 2){zone(bx,by,65,1.5,1.18);ring(bx,by,n+4,194,38,2.02,.07,.2);}
    else{for(int i=0;i<n+2;i++){const P p=pos(-95+i*46,(i%2?1:-1)*48);zone(p.x,p.y,40,1.18+i*.24,1.13);}}
    break;
   case 890:
    if(phase == 2){beam(bx,by,angle,680,56,1.85,1.23);for(int i=0;i<n;i++)lane(-180,(i-(n-1)/2.0)*130+65,470,24,2.3+(i%2)*.25,1.06);}
    else{ring(x,y,n+2,126,42,1.4,.09,.45);for(int i=0;i<n;i++)beam(bx,by,angle+(i-(n-1)/2.0)*.43,610,31,2.12+i*.12,1.18);}
    break;
   case 1024:
    if(phase == 2){ring(x,y,n+3,119,34,1.3,.17,.35);ring(bx,by,n+1,195,31,2.35,.08,.65);}
    else{for(int i=0;i<n+2;i++){const P p=pos((i%3-1)*105,(std::floor(i/3)-.5)*116);zone(p.x,p.y,36,1.42+i*.17,1.15);}}
    break;
   case 1007:
    if(phase == 2){beam(bx,by,angle,545,43,1.38,1.19);for(int i=0;i<n;i++){const P p=pos(-132+i*65,(i%2?1:-1)*69);zone(p.x,p.y,44,1.55+i*.19,1.12);}}
    else{for(int i=0;i<n+2;i++)beam(bx,by,angle+(i-(n+1)/2.0)*.42,365,33,1.26+i*.18,1.18);ring(x,y,n,134,31,2.45,.06,.31);}
    break;
   case 1008:
    if(phase == 2){for(int i=0;i<n;i++)lane(-220,(i-(n-1)/2.0)*108,550,29,1.31+i*.16,1.16,(i%2?.32:-.32));ring(x,y,n+1,116,30,2.18,.07,.42);}
    else{for(int i=0;i<n+2;i++)beam(bx,by,angle+(i-(n+1)/2.0)*.34,590,27,1.54+(i%3)*.25,1.17);zone(x,y,44,2.65,1.14);}
    break;
  }
  return rows;
}

int raid_pick(float r01) {
  int i = int(r01 * kRaidCount);
  return i < 0 ? 0 : i >= kRaidCount ? kRaidCount - 1 : i;
}

float raid_hp_scale(int dex, bool shiny) {
  RaidProfile p;
  if (!raid_profile(dex, shiny, p)) return 1.0f;
  return p.hp / kRaidBaseHp * 2.0f;
}

bool raid_encounter_shiny(const RaidLedger& l, int idx, float r01) {
  if (idx >= 0 && idx < kRaidCount && l.row[idx].normal && l.row[idx].clears >= kRaidPityMax) return true;
  return r01 < kRaidShinyRate;
}

RaidAward raid_settle(RaidLedger& l, int idx, bool shiny, bool won) {
  if (!won || idx < 0 || idx >= kRaidCount) return RA_NONE;
  RaidLedger::Row& r = l.row[idx];
  if (!r.normal) { r.normal = true; return RA_NORMAL; }         // a shiny encounter still pays the plain species first
  if (shiny) {
    r.clears = 0;
    if (!r.shiny) { r.shiny = true; return RA_SHINY; }
    return RA_NONE;
  }
  if (r.clears < kRaidPityMax) ++r.clears;
  return RA_NONE;
}

int raid_progress(const RaidLedger& l) {
  int n = 0;
  for (int i = 0; i < kRaidCount; ++i) if (l.row[i].normal) ++n;
  return n;
}

static bool raid_path(char* out, size_t n, const char* dir) {
  if (!dir || !*dir) return false;
  return std::snprintf(out, n, "%s/raid-v1.dat", dir) < int(n);
}

RaidLedger pkmsvv_raid_load(const char* dir) {
  RaidLedger l;
  char path[240];
  if (!raid_path(path, sizeof(path), dir)) return l;
  FILE* f = std::fopen(path, "rb");
  if (!f) return l;
  char head[32] = {};
  if (std::fscanf(f, "%31s", head) != 1 || std::strcmp(head, "PKMSVV-RAID-1") != 0) { std::fclose(f); return RaidLedger(); }
  int idx, n, s, c;
  while (std::fscanf(f, "%d %d %d %d", &idx, &n, &s, &c) == 4) {
    if (idx < 0 || idx >= kRaidCount) continue;
    l.row[idx].normal = n != 0;
    l.row[idx].shiny = s != 0 && n != 0;
    l.row[idx].clears = uint8_t(c < 0 ? 0 : c > kRaidPityMax ? kRaidPityMax : c);
  }
  std::fclose(f);
  return l;
}

bool pkmsvv_raid_save(const char* dir, const RaidLedger& l) {
  char path[240], tmp[260];
  if (!raid_path(path, sizeof(path), dir)) return false;
  std::snprintf(tmp, sizeof(tmp), "%s.tmp", path);
  FILE* f = std::fopen(tmp, "wb");
  if (!f) return false;
  bool ok = std::fprintf(f, "PKMSVV-RAID-1\n") > 0;
  for (int i = 0; i < kRaidCount && ok; ++i) {
    const RaidLedger::Row& r = l.row[i];
    if (r.normal || r.shiny || r.clears) ok = std::fprintf(f, "%d %d %d %d\n", i, r.normal ? 1 : 0, r.shiny ? 1 : 0, int(r.clears)) > 0;
  }
  ok = ok && std::fflush(f) == 0;
  if (std::fclose(f) != 0 || !ok) { std::remove(tmp); return false; }
  std::remove(path);
  if (std::rename(tmp, path) != 0) { std::remove(tmp); return false; }
  return true;
}

}  // namespace ps
