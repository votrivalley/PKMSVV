# Wi-Fi crossplay — no rented server (v1.5.29 work in progress)

Final user requirement, 2026-10-28: PC, Web and APK play together on the same
Wi-Fi. Any device can run the authoritative Host. No mandatory PC, Internet
room directory, Node service rental, STUN or TURN. Offline AI stays independent.

## Pairing

1. All devices open the game on the same Wi-Fi; Host chooses mode / Create room.
2. Host chooses **Mời bạn cùng Wi-Fi**, generates a separate invitation per guest.
3. Guest chooses Join and opens/pastes the invitation or reads its QR image.
4. Guest generates an answer and transfers it back to Host by text, file or QR.
5. Host accepts that answer; Guest chooses Enter room. Repeat for another guest.

This is two-way manual signaling, not a short room code or automatic LAN search.
Invitations expire after two minutes. Cancel pending invitations before retrying.
The QR encoder is bundled locally with MIT notices; QR image reading uses the
browser's BarcodeDetector when available, with text/file fallback. No remote QR
service, external script, cloud account or game-save upload is involved.

The Web version must have been loaded/installed with its needed assets before
losing Internet; a website's address alone does not make the game available
offline. Wi-Fi client isolation can prevent direct connections even on the same
SSID. Host needs to remain open and foregrounded, especially on Android.
`tests/wifi-pwa-offline.cjs` checks real service-worker routing with Internet
disabled, including the Wi-Fi query and versioned script cache fallback.

## Implementation and boundaries

`src/lan/wifi-bus.js` replaces the room bus only on `pkmsvvWifi=1`. It uses
RTCPeerConnection with an empty ICE server list and ordered reliable data channels.
Host owns room membership, AI additions, kicks and game events. A reply must match
the one-time invitation token and room. Guests cannot impersonate another peer's
channel identity. No save keys, ticket ownership or Shiny ownership are changed.
The original PC LAN bus remains available for existing LAN invitation links.

`src/lan/wifi-ui.js` is shared by all packaged engines. Host/Join in the shared
menu route to it; Android stays on its own packaged origin instead of borrowing
a PC-served origin. `scripts/bundle-wifi-qr.cjs` bundles the installed QR encoder.

Tests: `tests/wifi-transport-runtime.cjs` exercises ten independent browser clients,
ordered data, Host authority, room cap, replay rejection, kick and leave, with
WebSocket forbidden and HTTP blocked after initial loading. `wifi-coop-runtime.cjs`
exercises the actual compiled game in all three modes, two human contexts and up
to eight AI. Local browser tests are not proof of actual installed APK / separate
PC / public HTTPS Web networking. Physical mixed-device Wi-Fi testing remains
required. Stage 17a (isolated QA): a previously open ordered reliable WebRTC link in a locked normal Co-op room can retain its membership for up to 45 seconds during a transient ICE disconnect, provided the same DataChannel remains open and its bounded send queue does not overflow. No fresh channel, ICE restart, reload or Host migration; channel close/ICE failure/expiry removes the peer. No guarantee of physical Wi-Fi recovery. The native browser test simulates connection-state notifications on real WebRTC, not a physical outage.

Keep the persistent Android release signature. Never label a debug APK as a
player update. See `ANDROID_UPDATE_SIGNING.md` and `CLOUD_HANDOFF.md`.

### Stage 17b — experimental replacement transport (not yet active in gameplay)
`src/lan/wifi-resume.js` is bundled only in the isolated Big Update QA engine. It provides per-match/per-peer in-memory sequencing and cumulative ACKs, bounded replay storage, and HMAC-authenticated offer/answer tickets binding the original pairing secret, room, Host, guest, match serial, fresh generation, nonce, SDP and receive watermark. Requires Web Crypto secure context. Original invitation and response must be kept private; this is peer pairing, not account authentication. A replacement connection is not automatically authorized by a matching username or room code. Both endpoints must authenticate and bind before replay. A separate browser fixture closes actual WebRTC links and tests replacement with lost acknowledgements and queued data; fixture handlers are not native combat. Native live `wifi-bus.js` remains at Stage 17a until complete combat-state and settlement reconciliation is verified. No persistence across reload, Host migration, or physical-device guarantee.

### Stage 17c1 — negotiated native combat journal (QA only)
Both clients must explicitly launch the isolated QA game with `?pkmsvvWifi=1&pkmsvvWifiResume=1` in a secure context. Capability is exchanged on the initial offer/answer; the Host selects the journal at match lock only for normal Co-op with exactly two humans, optionally AI. Each native combat frame is sequenced and acknowledged on the original ordered channel, bound to the locked room/Host/guest/serial; unsequenced raw frames cannot bypass it and old-epoch packets cannot apply. Other modes, ordinary players and mixed capabilities retain the existing wire format. Native application errors invalidate the link instead of acknowledging partial effects. Closing the channel still uses 17a fail-closed behavior; there is no native combat replacement or re-pair UI in 17c1. New CI checks actual guest Rift damage duplication and full native Co-op settlement with the journal. Real physical Wi-Fi and reconnect barrier remain pending.

### Stage 17c2 — live two-human reconnect pilot (QA opt-in only)
When the original DataChannel closes in an active negotiated normal Co-op, retain the original actors and room/serial for a bounded 90-second manual re-pair. Both devices must keep the same game runtime open. Simulation and input pause while an in-game reconnect overlay exchanges a new authenticated offer/reply by text, file or QR. The replacement channel binds without emitting frames until both peers are ready; ordered replay, cumulative drained watermarks and a fresh native Host state frame precede the final confirmation. No full reload, arbitrary new peer, Host migration or PvP recovery. Cancel, expired deadline, corrupted journal or failed replacement ends the reservation safely. Existing 45s transient recovery remains unchanged. CI exercises true RTC closure and UI pairing mid-Rift and mid-Survival; physical devices remain unverified.

17c2 build follow-up: the QA freeze guard now runs in the existing LAN RAF loop patch, independent of controller input anchor changes. It resets the frame timestamp while frozen; stale finish requests/no-op lock calls cannot cancel a current reservation. New compile/native reconnect CI required; previous 350-unit and replacement fixture success is not native reconnect certification.

17c2 confirmed in CI 46263848873: both original RTC peer connections really close; actual in-game re-pair controls create new PCs, hold clocks and actors, replay withheld native damage exactly once (Rift 5825 -> 5688 -> 5515), resume and settle native 61-second Survival (two humans + two AI) with single Mastery/incubation/terminal receipt and reload. All native regression gates and 355+2+5 units green. Still isolated opt-in, no real-device outage certification, reload resume, PvP or Host migration. Do not auto-enable in production.

### Owner hardware regression and candidate compatibility (2026-12-06)

The actual player reports Android-to-Android succeeds, PC menu Host/Join fails,
and Android-to-Web manual pairing fails. Source root cause for PC: the standalone
engine attempted /ai/game/ on Electron, whose allowlist permits /game/. Candidate
routes by platform without relaxing the allowlist. For mixed browser/WebView,
normal RTC stays unchanged; users may export an uncompressed PKMWIFI1.J code
and optionally enter the sending device's private IPv4 to add a UDP host
candidate alongside a .local mDNS candidate. No automatic IP disclosure,
external signaling, change to credentials, peer identity, limits or rewards.
A failed direct Wi-Fi link may still be blocked by multicast, client isolation
or WebView/browser differences. New mixed-route real RTC browser QA and native
Electron click QA are release gates; physical mixed-device confirmation pending.
