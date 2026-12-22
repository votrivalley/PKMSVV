# Co-op between an old 3DS/2DS and a New 3DS/New 2DS XL

Status: **not blocked by the code, not proven on real consoles.** Emulator only.

## How it works

- Co-op (and Survival, Rescue, Raid with people) is a lockstep over UDS local wireless
  (`core/lockstep.h`, protocol 25). Every console simulates the whole run; only the inputs travel.
  UDS and the protocol are the same on every 3DS model, so an old and a New console can share a room.
- Nothing in `src/core` depends on the model. Only these places read it (`APT_CheckNew3DS`):
  `app.cpp` (effects quality 1 on the old model, 2 on the New one: drawing only),
  `gfx.cpp` (the old model leaves its second core to the system, 30% CPU time limit),
  `main.cpp` (`osSetSpeedupEnable(true)`, ignored by the old model).
- Because the simulation steps are fixed and lockstep waits for the slowest console
  (`kDelay` 6 steps, elastic clock up to -10%), **the whole room runs at the speed of the slowest console.**
  Nothing is skipped or reduced for the others, so there is no desync, only slow motion if the old console
  cannot keep up.

## What was measured (emulator, NOT a real console)

Azahar with `is_new_3ds=false`, Sky Tower scenario `tower100`, 120 s, solo, immortal bot:

| CPU clock setting | FPS average | FPS minimum |
|---|---|---|
| 100% (old model flag only) | 59.9 | 55 |
| 40% (roughly an old 3DS, 268 MHz vs 804 MHz) | 46.4 | 25 |

At 40% the logic step alone took about 23 ms in busy frames, more than the 16.7 ms a 60 Hz frame allows,
so a crowded fight on an old console may slow a shared room to roughly 70-80% speed. Azahar is not cycle
accurate: treat these numbers as a warning, not a result.

## Test with two real consoles (needs you)

1. Install the same build on both (`dist/alpha10-<commit>/pkmsvv-kanto01.cia`), use a QA save, not the real one.
2. Old console: host. New console: join. Then swap roles.
3. Play 10 minutes in a busy region (Alola or later). Watch for: slow motion on both screens,
   "waiting for ..." messages, a desync message (that would be a bug: report it with the time).
4. After the run, send `sdmc:/3ds/pkmsvv-kanto01/rendimiento.log` from each console: it lists, for slow
   moments, FPS, enemy counts and milliseconds spent in logic / ground / drawing.
5. Also try three and four players with one old console.

## If it is too slow on the old console

Not done on purpose, because it needs real numbers and must not reduce gameplay:
skip drawing on frames where the console is behind (local, cannot desync), lighter drawing on the old
model, and optimising the simulation hot spots found in `rendimiento.log`.
