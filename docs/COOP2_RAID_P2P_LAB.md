# Legendary Raid P2P — isolated integration branch

Base: fully green Co-op 2.0 candidate 12fce48 / run 49007766703. Do not change public Build 54, signatures, saves, main, Web deployment or update feeds. Existing Raid AI and LAN runtime stay intact. User approved continuing Raid 2.0, not deployment.

## Stage R1 — host adapter (pending CI)

The browser-compatible authority prototype already preserves the legacy validator block. raid-peer-lab.cjs now wraps it with the actual Raid action names (create, join, raidReady, open, raidInput, raidState, raidSync, leave), bound peer identity, private room snapshots and recipient-specific award messages. Only 2–4 ready humans; no AI added to human Raid. Random encounter selected on lock using the existing pity/RNG logic. No save, injected grant or arbitrary relay. A true transport disconnect in a locked match closes the room; there is no reconnection or host migration yet. Already delivered terminal receipts cannot be revoked. This trusts the host, not an anti-cheat/account service.

The browser fixture uses real ordered RTC data channels, two loopback origins and 4/2 participants, exchanging SDP through the test runner only. Frames are synthetic protocol fixtures, not actual boss combat; no six-digit pairing in R1. No new runtime files are loaded by the compiled game. CI tests invalid actions, readiness, selection, scope, duplicate input/terminal, isolated receipts, disconnect and empty rooms. Next stages: wire an explicitly gated Raid mode to actual Wi-Fi bus and SimplePair without polluting normal Social; then connect the existing native Raid combat/lobby adapter, test real compiled scenes, rewards/reload and recovery, before any release consideration. Keep the prior fully green branch intact.
