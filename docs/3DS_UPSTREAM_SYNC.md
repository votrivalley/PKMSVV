# Native upstream review — Alpha09.9

Pinned original engine: `7468ec9ba88c374a9b51230c6c8ae481e3bb0ce2` (v1.0.0).
Reviewed latest available source in this session:
`24d35fe7cc91c64da71aad603f2ff1dcb81ca482` (v1.0.4), repository
[juanluismm521/pokesurvivor3ds](https://github.com/juanluismm521/pokesurvivor3ds).

The diff is not a general performance rewrite. It mainly adds shared
difficulty changes, Quick Arceus behavior and cloud/news paths. Blanket
rebasing would risk changing PKMSVV Explore rules and platform services.

Selected reuse: bounded Quick Arceus balancing from v1.0.2: six summons,
capped speed, reduced contact damage and cooldown/recoil behavior. Included
as an attributed source patch, with upstream `test_judgment.cpp` additions.
The patch affects `game.h` and `judgment.cpp`; native PKMSVV 15/30-minute
Explore boss definitions and save schema stay under their existing rules.

Not imported: upstream global difficulty policy, cloud/login, live update
news and unrelated progression changes. No claim that v1.0.4 is fully merged.

Validation: selected native host suites `test_native099.cpp`,
`test_judgment.cpp`, `test_save.cpp` with AddressSanitizer, UndefinedBehaviorSanitizer
and leak detection: 22 test cases, 42,182 assertions passed. Other 155 host
test cases were outside this selected invocation; this is not a full suite
pass. Eight final 3DSX Azahar scenarios also passed; hardware is pending.
