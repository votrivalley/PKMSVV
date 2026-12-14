# Build 56 — Cloudflare deployment readiness, 2026-12-14

Build55 remains public; held publication branch 196e8a8 is unchanged. Current combined private integration b78c9dd run 49213989029 continues independently. No cloud resource created, no plan change, no public build or feed change. This isolated branch prepares the exact verified service for deployment and adds a real live WSS protocol check, not another game rebuild.

## Account owner action (one-time)

Cloudflare read-only preflight 49203890592: scripts list HTTP 200, no target Worker; account subdomain and subscriptions both HTTP 403. Successful diagnostic is not deployment readiness. Open Cloudflare Dashboard > Workers & Pages. Confirm Workers Free plan and create the Worker named pkmsvv-coop2-directory if authorized; do not upgrade the plan. Use the existing account's workers.dev subdomain. Do not overwrite a different Worker. New Worker creation requires product-scoped Admin; after creation grant a scoped Editor token for this Worker only and store it in a dedicated protected GitHub Actions secret, not chat or source. Existing Pages publishing token need not be broadened. See https://developers.cloudflare.com/workers/authorization/workers/ and https://developers.cloudflare.com/workers/platform/limits/ . No authorization to purchase services or modify account settings beyond this project.

## Dry-run package

The workflow stages the exact three service modules, correct production name, SQLite DO migration, disabled PAIR_ENABLED=0, workers_dev=false, preview_urls=false, no account/route or secret in config; Wrangler dry-run only. The resulting archive is not a deployed Worker. Review, then deploy to the approved account with a protected random PAIR_IP_HMAC secret and explicit approval for activation, enable only the exact workers.dev route, retain fail-closed rate/expiry bounds and no TURN. Do not paste secrets in issues or chat.

## Live endpoint check

After owner confirms Free plan and the actual service is deployed and enabled, set repository Actions variables PKMSVV_COOP2_FREE_PLAN_CONFIRMED=1 and PKMSVV_COOP2_DIRECTORY_URL=wss://pkmsvv-coop2-directory.<confirmed-subdomain>.workers.dev/pair. This is owner attestation, not automatic plan verification. The dedicated live probe is skipped when either variable is absent; it never deploys or signs anything. Actual TLS/WSS on allowed Web, Android and PC origins, synthetic host/join/offer/answer, explicit denial and wrong-origin rejection; no player data, no real SDP, no gameplay. A live protocol pass still does not prove cross-network WebRTC, physical client support or zero costs on an unknown paid plan.

## Remaining integration and release

Pin approved endpoint into actual production client config and CSP, enable deliberate Internet mode with local LAN/QR/AI fallback, real direct Raid and ordinary cross-network tests, actual signed OS installation/update, activate native feed and deploy verified Web. No silent fallback to LAN-only public release while the combined update remains requested. Public game and Auto Update stay on Build55 until actual release gates pass. Track issue #50.


## Owner confirms Workers Free — 2026-12-14
The owner explicitly confirmed "Cloudflare đang dùng gói Free" after creating the dedicated Worker and GitHub secret. Authorize activating ONLY the previously staged `wss://pkmsvv-coop2-directory.ronbuff08-0a9.workers.dev/pair` using exact service source and existing SQLite namespace. Run 49250556260 verified account ownership, dedicated secret, uploaded disabled Worker and HTTP 503. Billing API remains unreadable; owner attestation, not independent billing verification. No plan changes, paid services, TURN, other Worker, or Pages mutations. The explicit one-time activation marker supplies approval to this branch's existing deployment gate, which verifies real WSS on seven exact platform origins, five paired synthetic sessions and denial checks; disable route on validation failure. Build56 remains public. Before Build57, verify actual endpoint with compiled clients, real Raid and release-specific installer/updater gates. Local pinned routes passed run 49254342224. Do not infer physical-device or independent-network success from same-runner tests.
