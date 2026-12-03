# Pokémon Chuyển Sinh 3.0.0 — final release handoff (QA only)

**Code and automated QA are finished. No new features or repeated gameplay builds.**

- Exact tested commit: `8bb9bff9d727ec6af3bb741a2e69dc4adbd64470`, [all green CI](https://github.com/votrivalley/PKMSVV/actions/runs/47081947680).
- Frozen 3.0.0 lock: `config/release-30-rc1.json`. Older `release-30-frozen.json` is pre-stamp 1.5.93 Noel, NOT the final version.
- Actual Windows and Android debug binaries were made in ephemeral QA; they were deleted on purpose. No player-download artifact or public deployment exists from this run.

## One release path, after explicit approval

1. Confirm credits and actual third-party distribution scope, including roster, G-Max and winter sprites. Keep project noncommercial and source attribution. Approve exact public platforms. Static Web and standalone Android provide Solo/AI Raid; human Raid requires supported local Node Host. Existing WebRTC survival routes are distinct. Do not promise unsupported modes.
2. Verify current live Web origin and exact backup artifact bytes/retention, before touching deployment. Existing backup ID 15405265763 expires Dec 14 17:32:50 UTC; take/verify a new backup if expired or live changed. Never overwrite live or clear player storage during preflight.
3. Reconstruct the tested commit in a disposable checkout using the source fetch/build sequence in `.github/workflows/release-30-reproduce-frozen.yml` (historical workflow is pre-stamp; **substitute RC1 source and its 13 flags**, preserving `GITHUB_SHA=8bb9bff9d727ec6af3bb741a2e69dc4adbd64470`). Compile once via npm run prepare:lan. From guard checkout run `node scripts/verify-release-30-frozen.cjs --rc1 <checkout>/dist/lan`. Confirm exact 78 hashes and repeat the prior Beta artwork byte comparison. Record full-tree digest for that particular build. No fresh version bump or code changes.
4. Build portable Windows from this verified site using npm run prepare:icons and npm run build:lan:win, verify all resources and run the actual Host smoke. Stage Android with exact PKMSVV_ANDROID_REUSE_QA_SHA256 equal to the verified app hash; retain FULL LAN package ID and HTTPS origin. Follow existing stable-signing procedure in [ANDROID_UPDATE_SIGNING.md](ANDROID_UPDATE_SIGNING.md); never use a new key, debug fallback, or expose credentials. Only sign after authorized, then verify package ID, versionCode 3000000, versionName 3.0.0 and pinned cert with verify-android-signing.cjs. Current legacy release workflows do not include all frozen flags; do not dispatch them unchanged.
5. Prepare authorized private device-acceptance builds, test as below, fix only actual blocking regression and re-pin evidence if runtime changes. Publish only on separately confirmed scope, same verified candidate, with rollback available.

## Physical acceptance — not yet performed

| Device / test | Required result | Evidence |
| --- | --- | --- |
| Existing permanent-signed Android app, backed-up old save | Install matching-signature update over existing install, preserve data and keys; do not uninstall; verify old owned Pokémon, Shiny, Rank, progress, receipts, currency, items | Pending |
| Android fresh profile | Cold boot, tutorial fixed Pikachu, touch movement and attacks, landscape controls, PokéBox, calendar/skin, save/reload | Pending |
| Windows portable, existing save copy | Boot 3.0.0, import exported old JSON in isolated test profile, compare inventory/story/currency, launch Solo and LAN Host | Pending |
| Steam Deck or physical gamepad | Controller-only menus, PokéBox, skills, Chapter dialogue and pause/back; no dead-end focus; no forced keyboard/mouse | Pending |
| Real supported LAN devices | Host/client ready, play Raid, disconnect/reconnect, reward once per player; do not confuse Android/Web static with local Node Host | Pending |
| Web current browser/profile | Back up existing JSON, verify updated routes, no automatic forced reload or save reset; UI no horizontal overflow | Pending |

No real device or player data was accessed by the assistant. Any device gate requires actual user-side tests and recorded outcome. If an old Android build used a different debug key, direct update is impossible; export a verified backup and use the documented one-time migration instead.

## Authorization boundary

Proposed public release number already tested: 3.0.0. Explicit approval is still required for distribution/signing/deployment. Before that, this handoff and report-only checks are not permission to publish. Do not automatically restart development or ask for repeated generic "continue" once the only remaining decision is release scope/approval.

## Owner-requested final editorial delta (3.0 vs 2.0)
Owner requested a differential 3.0 log and the explicit Christmas Event name. Compare named 2.0 release branch `03928374f8f320a381e7d396bd28a49192c900ba` to frozen RC1, not the cumulative 1.0 history. Replace the single VI/EN news entry with a delta; retain historical files and attribution. Rename only December's banner, event entry and modal heading/aria label to “Sự kiện Giáng sinh” / “Christmas Event”; retain “Lịch quà Giáng sinh” inside and keep UTC dates, rewards, season IDs, storage, map logic and all artwork unchanged. [Delta notes](RELEASE_30_CHANGELOG_VS_20.md). Update source and prepared locale tests and real browser checks in both languages. The previous 3.0.0 RC1 lock and green guard run 47102337959 remain historical; new UI text changes compiled hashes and requires the normal integrated QA and same-run packaging before a new lock. No gameplay additions, version bump, signing or deployment.

## Owner-requested concise, separate log and Christmas Event
Keep the permanent single bilingual 3.0-vs-2.0 entry free of seasonal text. Shorten each bullet to at most 155 characters; all seasonal information belongs to the existing calendar dialog, including rewards, boss, mission and six skin calendar days plus Snorlax. Preserve original dates, receipts, rewards, conditional costume capability and native navigation. See [permanent delta](RELEASE_30_CHANGELOG_VS_20.md) and [event copy](CHRISTMAS_EVENT_2026_COPY.md). Run 47150002493 December QA passed. Run 47150002385 failed only at the new banner visibility browser check after Settings close. Reuse the already passing calendar fixture, enter the visible event directly before opening Settings; inspect banner text, validate event content/mobile overflow and no seasonal copy in either news language. RC1 lock remains the previous green source; new text and CSS require updated QA. No feature, save policy, release version, signature or distribution changes.

## Owner authorized existing Web Beta test only
Owner explicitly approved Web 3.0 test at https://beta.pkmsvv-web.pages.dev/game/ after compact separate log/event changes. Android and PC wait for subsequent playtest approval. December run 47153631983 passed; integrated 47153631523 failed only on decorative banner DOM assertion. Require real visible event button, event dialog and compact bilingual news, optional decorative banner if retained by layout. No gameplay change. Marker `[publish-30-web-test]` enables exact same-run native QA with all 13 flags, and explicitly disables Windows/Android packaging. Retain only verified Web site and digest; check previous Beta archive 15405265763 digest and live bytes, refresh backup, compare five old artwork groups bytewise, deploy only existing beta alias, verify live assets and both live browser gates, rollback on failure. No production deploy, signing, tag, main merge or player save modifications. Third-party notices retained; scope is maintainer-approved Web testing, not independent rights verification. Live status requires completed successful deploy job.
