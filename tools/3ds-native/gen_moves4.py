#!/usr/bin/env python3
"""Generate native100/pkmsvv_moves4_data.h (+ _vis.h, _ladder.h) from the Web move JSON.

The Web files data/v4/skill-wave1..9.json hold the reviewed numeric profiles of the 84 moves of 4.0 and
data/qa/december-moves-wave1..4.json those of the 105 December moves.  This script only transcribes them
into MoveDef initialisers with the same numbers: the 84 first (their ids were already in use), then the
105.  data/web-move-ladders.json is the rank 2..5 table of the running Web.  Nothing is invented here.

All 84 moves are written.  The Trail family (Torment) is filed with Terrain and the
five support moves use the native guard, rest and regeneration code.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "data")

TYPES = ["normal", "fire", "water", "grass", "electric", "ice", "fighting", "poison", "ground",
         "flying", "psychic", "bug", "rock", "ghost", "dragon", "dark", "steel", "fairy"]
KINDS = ["projectile", "melee", "beam", "orbit", "nova", "aura", "boomerang", "chain", "mine",
         "meteor", "turret", "dash", "trail", "cone", "homing", "bounce", "charge", "spin", "quake",
         "vortex", "shove", "stun", "buff", "tremor", "wave", "cross", "storm", "punch", "scissor",
         "blitz", "leap", "guard", "rest", "screen", "decoy", "boom", "weather",
         "hammer", "terrain", "geyser", "hitrun", "dive"]
# MoveStat enum order (core/gamedata.h); the last ten are new in stage 1.
STATS = ["cd", "dmg", "speed", "count", "spread", "pierce", "life", "size", "radius", "arc", "width",
         "knock", "burn", "poison", "slow", "homing", "amount", "dur", "stacks", "rate", "range", "hex",
         "drain", "pull", "bounce", "stun", "charge", "zap", "shred", "noItem", "puddle", "pr", "splash",
         "boost", "critUp", "minCd", "cost", "wx", "shield",
         "lowHp", "combo", "comboK", "recoil", "ramp", "rampMax", "fullHp", "tired", "finish", "mud", "wake"]
# How apply_mods treats them (kMoveStatOp): these add, the others the ladders use multiply.
ADDED = {"count", "pierce", "stacks", "bounce"}
SUPPORT_KINDS = {"guard", "rest", "buff"}
NEW_FAMILIES = {"hammer", "terrain", "geyser", "hitrun", "dive"}


def profiles():
    out = []
    for n in range(1, 10):
        with open(os.path.join(DATA, "skill-wave%d.json" % n), encoding="utf8") as f:
            out += json.load(f)["profiles"]
    for n in range(1, 5):
        with open(os.path.join(DATA, "december-moves-wave%d.json" % n), encoding="utf8") as f:
            out += json.load(f)["profiles"]
    for p in out:   # the 4.x releases ship this one with five strikes (scripts/install-december-moves-qa.cjs)
        if p["id"] == "wildbolt-storm":
            p["stats"]["count"] = 5
            p["vi"] = "Giáng năm tia điện xuống các mục tiêu."
    if len({p["id"] for p in out}) != len(out):
        raise SystemExit("duplicate move id")
    return out


def ladder(rows):
    cells = []
    for r in rows:
        for k, v in r["mods"].items():
            if k in ADDED and v != int(v):
                raise SystemExit("added stat with a fraction: %s" % k)
        m = ", ".join("{%d, %sf}" % (STATS.index(k), repr(round(float(v), 4))) for k, v in r["mods"].items())
        cells.append("{%s, %d, {%s}}" % (c_str(r["text"]), len(r["mods"]), m))
    return "{" + ", ".join(cells) + "}"


def c_str(s):
    return '"' + s.replace("\\", "\\\\").replace('"', '\\"') + '"'


def entry(p):
    for k in p["stats"]:
        if k not in STATS:
            raise SystemExit("unknown stat %s in %s" % (k, p["id"]))
    has = 0
    v = [0.0] * len(STATS)
    for k, val in p["stats"].items():
        i = STATS.index(k)
        has |= 1 << i
        v[i] = float(val)
    only = list(p.get("only") or [])
    if len(only) > 4:
        raise SystemExit("more than four owners: " + p["id"])
    only += [0] * (4 - len(only))
    nums = ", ".join(repr(round(x, 4)) + "f" for x in v)
    # The Web files the Trail family (Torment) with Terrain; the five support moves are status moves
    # without a physical/special side, and the healing ones are the native regeneration buff.
    kind = "terrain" if p["kind"] == "trail" else p["kind"]
    status = p["kind"] in SUPPORT_KINDS
    buff = 5 if p["kind"] == "buff" else -1
    cat = -1 if status else (0 if p["cat"] == "physical" else 1)
    return ("  {%s, %s, %s, %d, %d, %d, %d, 0x%xull, {%s}, -1, \"\", {%s}},"
            % (c_str(p["id"]), c_str(p["name"]), c_str(p["vi"]), TYPES.index(p["type"]),
               KINDS.index(kind), buff, cat, has, nums,
               ", ".join(str(x) for x in only)))


# Default projectile shape of each type (kTypeShape in the generated engine data); the Web picks the
# effect of these moves by type too (VFX.forType).
TYPE_SHAPE = [9, 0, 1, 3, 4, 5, 21, 7, 7, 12, 14, 8, 6, 22, 0, 15, 5, 9]
SH_LIGHTNING = 100


def vis(p):
    t = TYPES.index(p["type"])
    beam = SH_LIGHTNING if p["type"] == "electric" else TYPE_SHAPE[t]
    melee = 1 if p["cat"] == "physical" else 0
    return "  {%d, %d, %d, -1, %d, 0, %d, false, false}," % (TYPE_SHAPE[t], beam, TYPE_SHAPE[t], t, melee)


def main():
    allp = profiles()
    keep = allp
    with open(os.path.join(HERE, "native100", "pkmsvv_moves4_data.h"), "w", encoding="utf8", newline="\n") as f:
        f.write("// Generated by tools/3ds-native/gen_moves4.py from the Web skill waves. Do not edit.\n")
        f.write("// %d of %d moves (all of them).\n" % (len(keep), len(allp)))
        for p in keep:
            f.write(entry(p) + "\n")
    with open(os.path.join(HERE, "native100", "pkmsvv_moves4_vis.h"), "w", encoding="utf8", newline="\n") as f:
        f.write("// Generated by tools/3ds-native/gen_moves4.py. Same order as pkmsvv_moves4_data.h.\n")
        for p in keep:
            f.write(vis(p) + "\n")
    with open(os.path.join(DATA, "web-move-ladders.json"), encoding="utf8") as f:
        lad = json.load(f)
    if lad["families"]["trail"] != lad["families"]["terrain"]:
        raise SystemExit("Torment no longer shares the Terrain ranks")
    with open(os.path.join(HERE, "native100", "pkmsvv_moves4_ladder.h"), "w", encoding="utf8", newline="\n") as f:
        f.write("// Generated by tools/3ds-native/gen_moves4.py from data/web-move-ladders.json. Do not edit.\n")
        f.write("// Ranks 2..5 of the 189 December and 4.0 moves, by family (the families they do not use stay empty).\n")
        f.write("static const Ladder kLadder4[K_COUNT][4] = {\n")
        for k in KINDS:
            f.write("  " + (ladder(lad["families"][k]) if k in lad["families"] else "{}") + ",   // %s\n" % k)
        f.write("};\n// Three older moves have ranks of their own on the Web.\n")
        f.write("static const struct { const char* id; Ladder l[4]; } kLadderOwn[] = {\n")
        for k, rows in lad["moves"].items():
            f.write("  {%s, %s},\n" % (c_str(k), ladder(rows)))
        f.write("};\n")
    print("moves4: %d of %d written" % (len(keep), len(allp)))


if __name__ == "__main__":
    sys.exit(main())
