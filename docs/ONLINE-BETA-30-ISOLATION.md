# Online Beta 3.0 — isolation checkpoint

Base: verified Web release 3000015, commit 5e4b54834cdee6e68043960bf8d9244d054953bf. The public Cloudflare offline game and old Firebase project are out of scope. No deployment or migration is authorized by this checkpoint.

## Separation contract

- Use a newly provisioned Firebase project and its own hosting origin. The old project pkmsvv-b84d2 remains untouched, including Auth, Firestore, Realtime Database, Hosting, rules and old profiles.
- Online Beta never imports offline saves. Owner-approved, one-time legacy Online imports are now planned through a separate server-only migration; no automatic import or production write. Distinct browser origin isolates localStorage, IndexedDB and service-worker caches. Do not host a new game on the legacy origin before auditing its cached data and worker.
- Separate environment inputs: PKMSVV_ONLINE_BETA=1, PKMSVV_ONLINE_BETA_PROJECT_ID, PKMSVV_ONLINE_BETA_CONFIG_JSON. Do not reuse old secrets. Never expose service account keys in client assets or logs.
- Backend security: review and test owner-only saves, active-session token enforcement, transactions, recovery snapshots and RTDB room membership rules on the dedicated project. Check save schema/size against 3.0. No permissive temporary rules.
- The current prepare-web pipeline is the old Firebase/P2P pipeline. The 3.0 release installs important modules in prepare-lan; it is NOT yet equivalent to Online 3.0. Port content installation separately from LAN network replacement and test the actual browser bundle. Never deploy merely because package.json says 3.0.0.
- Disable donor/donation UI and stale donation news; keep attribution and noncommercial notice. Distribution rights remain a separate release gate.

## Gates before first hosted test

1. Provision dedicated Firebase Auth (Google), Firestore, RTDB and Hosting; restricted testers first. Verify project IDs and rules.
2. Build online content parity: ten chapters/Pippi, PokéBox/Regional, skills, research, fossils, raid and progression; separate LAN and remote P2P transports. Confirm UI routes, online rewards, reconnect, and no stale fallback.
3. Emulator/security tests: old/offline save unchanged, fresh account, write as owner, reject other UID, concurrent sessions, stale writer rejected, new account on second browser, failed network save and recovery, distinct room/presence records.
4. Host only at the new project's test origin; check actual Google login, two accounts in same room over different networks, save across two devices, rollback and current release metadata.
5. Only after owner approval and successful end-to-end verification, consider a legacy-site landing link or redirect. Preserve legacy data and rollback; do not replace the original client or rules automatically.

The initial commit adds fail-closed configuration preflight and tests. See ONLINE-BETA-30-MIGRATION.md for the isolated copy-once migration module and its additional gates. It is not a full Online 3.0 port, and nothing is deployed. Run: node --test tests/online-beta-config.test.cjs.
