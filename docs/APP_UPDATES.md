# In-app native updates

Owner requested automatic updates for installed PC and Android on 2026-12-05.
One install-over bootstrap is required. After that, signed beta updates are checked
once on opening the main menu; network errors never block offline gameplay.
PC applies a verified portable EXE on quit or Apply, with atomic same-directory
replacement and an old EXE backup. Normal quit stays closed; explicit Apply restarts.
AppData/PKMSVV-LAN-Beta remains unchanged.
Android checks/downloads on Wi-Fi automatically (manual download on metered data),
then presents an Apply dialog at the menu and the Android system installer.
The user may need to allow installation from this app once; no root or uninstall.
The FULL LAN package ID and existing APK certificate remain fixed.

The native Settings button opens Update; keyboard/controller/touch share controls.
Automatic downloads can be disabled per device outside the gameplay save. Explicit
Apply saves through the existing DB commit first; a failed commit prevents Apply.
An active run cannot be interrupted by the Apply button. Future launches still
work fully offline; update metadata is fetched in native code, not by gameplay.
Full packages are downloaded (not binary delta patches).

## Publication

Increment config/android-release-build.json versionCode and previousVersionCode,
and config/update-channel.json build. Keep the public key and APK signer fixed.
Use commit tags [deploy-beta-en] [package-controller] [app-update]. Full retained
CI tests run, both packages reuse the same engine, and Beta Web passes live checks.
Then stage_app_update signs candidate metadata with the protected update signer,
uploads immutable PC/APK GitHub prerelease assets and leaves the live feed unchanged.
android_update_install_qa installs the OLD-CLIENT fixture in a disposable emulator,
rejects a forged feed and corrupted staged APK, downloads the actual candidate,
checks native Android installation permission, confirms the OS Update button and
verifies versionCode plus same-origin save sentinel after installation.
Only activate_app_update advances the signed pointer on updates/beta.json.
Release assets remain durable; Actions test artifacts are temporary.

The separate P-256 update key authenticates the exact UTF-8 JSON payload bytes in
an envelope {payload: base64, signature: base64 SHA256withECDSA DER}. It does not
replace the permanent Android APK signing key. config/update-channel.json contains
only the PUBLIC key. PKMSVV_UPDATE_SIGNING_KEY holds the protected private key;
local protected backup is outside the repository. Cloud agents publish through
Actions Secrets and never need to extract private signing material.

Schema includes product/channel/build/commit, exact sizes/hashes/immutable GitHub
URLs for both artifacts, and Android package/certificate/versionCode. HTTPS redirects
are constrained to known GitHub delivery hosts. Clients reject forged, stale,
corrupt, oversized or incompatible packages. Publication is monotonic and immutable.
A rollback is a new higher build containing the previous good content.

## QA boundaries

Tests separate protocol/PowerShell file replacement, browser UI/adapters, actual
packaged Electron, Android compilation and real emulator package installation.
A browser mock is not proof of native installation. Real physical Android/gamepad
checks remain separate. No Play Store distribution or silent installer bypass.
Do not distribute OLD-CLIENT-QA-ONLY.apk. Do not mix legacy PKMSVV-Offline userData
with the current LAN family; older PC editions need the agreed JSON save transfer.
