# Bàn giao QA · Co-op 2

Xem [luồng, giới hạn, kết nối và chi phí](COOP2_SIMPLE_MULTIPLAYER.md). Không dùng nhánh này cho production. Đối chiếu commit trong Actions với nhánh trước khi tải, chỉ lấy cả ba gói từ cùng lần chạy xanh. Các kết quả bên dưới mô tả thử nghiệm phát triển trên Windows, không thay thế CI.

## Bằng chứng và cách chạy lại

Sau khi chuẩn bị đúng bản tích hợp theo workflow `raid-regional-fix-qa.yml`, dùng Node 22 và Playwright với Chromium hoặc đặt PKMSVV_BROWSER tới trình duyệt. Không dùng chung thư mục hồ sơ thật.

| Bài thử | Phạm vi |
| --- | --- |
| `node --test tests/coop2-signaling.test.cjs tests/lan-discovery.test.cjs tests/lan-connection.test.cjs` | Sai nguồn, phiên bản, quá hạn, hủy, chặn khung gameplay, tra LAN nhiều card mạng, link cũ và mới |
| `node tests/coop2-lab-browser.cjs` | 10 ngữ cảnh trình duyệt, WebRTC thật, vai trò, mã sai, thử lại, đổi Pokémon, AI, 40 thông điệp đúng thứ tự sau khi đóng ghép, kết thúc và rời. Kiểm tra adapter cuối bài dùng mô phỏng |
| `node tests/coop2-game-browser.cjs` | Game biên dịch, hai trang, 2 AI hoặc 8 AI, hai độ khó Berry, tọa độ nhân vật, hồ sơ mới, chọn tạm, xác nhận và vào đấu Arena và Champion |
| `node tests/coop2-ten-browser.cjs` | Tùy chọn trên máy đủ RAM. 10 hồ sơ độc lập cùng PC nhập mã, không AI. Ghi thời gian, số người, số bot, lượt và độ lệch vị trí chủ phòng. Không đo FPS hoặc thi đấu tới cuối |
| `PKMSVV_TEST_SIMPLE_PAIR=1 node tests/big-update-progression-coop-browser.cjs` | Sống Sót 61 giây, mô phỏng trạng thái gián đoạn trên kênh thật, giữ actor, thoát hợp lệ, phần thưởng, xác nhận ván hai, chống lặp và reload |
| `node tests/coop-ai-lobby-browser.cjs` | 24 trường hợp sáu chế độ, chuột và cảm ứng mô phỏng, Việt và Anh, nhân vật vào trận |
| `node tests/native-square-mixed-coop-browser.cjs` | Web và thư mục gốc Android trong Chromium, đổi bên tạo phòng bằng luồng thủ công. Cần chuẩn bị mobile/www |
| `node tests/raid-lan-lobby-browser.cjs` và `node tests/raid-lan-play-browser.cjs` | Giao thức LAN Raid cũ, bốn người, thao tác và vào lại. Không xác nhận Raid bằng mã ngắn |

Khi kiểm tra riêng hai tiến trình Electron với hai hồ sơ QA và cổng riêng trên cùng PC, đường broadcast mặc định không nhận phản hồi. Sau khi gửi riêng trên từng giao diện IPv4 riêng và gộp theo ID tiến trình, khách nhập mã, bấm sẵn sàng và cả hai cửa sổ chạy hơn 6 giây. Electron và Edge cùng máy cũng vào trận qua mã hoặc qua link. Đã thấy QR vẽ ra, chưa quét bằng camera điện thoại. Cửa sổ ẩn có thể bị giảm tốc nghiêm trọng. Giữ chủ phòng ở phía trước.

Ở lần đo 10 hồ sơ, sau 8,25 giây thực, đồng hồ trận của các máy khoảng 7,76–7,85 giây. Đây là mẫu ngắn, một máy dùng chung tài nguyên. Có bật bảo vệ nhân vật trong bài thử ngắn. Lần kiểm tra tiến trình hai hồ sơ và hai bot ở giây 61 ghi nhận 73 lượt hạ ở cả hai trang và 10 Co-op Coins mỗi người sau khi tải lại. Trước đó có mẫu lệch một lượt hạ ngay trước khi kết thúc. Cần đo lại theo thời gian, không suy ra hoàn toàn đồng bộ từ một ảnh chụp.

## Nghiệm thu thiết bị

1. Dùng tài khoản Windows thử riêng, thiết bị Android trống hoặc máy ảo riêng và trình duyệt hồ sơ mới. Giữ bản chính và save ở nơi khác. Không kích hoạt trình cập nhật. Không dùng gói Update.zip để chơi. Web thử dùng máy chủ LAN hiện có với thư mục lan, hoặc máy chủ tĩnh riêng cho bài thử thủ công. Không mở HTML qua file trực tiếp.
2. Kiểm tra cả hai chiều PC–PC, PC–APK, APK–APK, APK–Web, PC–Web, Web–Web. Chưa có cặp nào được nghiệm thu trên hai thiết bị vật lý khác nhau. So sánh Wi-Fi có và không có Internet. Chọn cùng chế độ, tạo phòng, nhập mã nếu có cùng dịch vụ LAN. Ghi rõ khi phải chọn máy, dùng link hay dùng bắt tay thủ công. Ghi cả thời gian tìm, vào sảnh và vào trận.
3. Thử 2–4, 10, Tranh Trứng đủ bốn, hai độ khó Berry, hóa thạch và Raid riêng. Thử thêm, đổi và xóa AI, đổi Pokémon người, bỏ sẵn sàng, hủy, mã hết hạn, sai chế độ, rời và ván mới. Thử tay cầm vật lý, chạm, bàn phím và chuột ở màn vuông, dọc, ngang và 4:3.
4. Thử tắt và bật Wi-Fi khách, mất mạng kéo dài, khóa màn hình, đổi nền và đóng chủ phòng. Đo độ trễ, thời gian khôi phục, số nhân vật, sát thương, trạng thái thắng, số lượt, ví, vé, Shiny riêng, nhiệm vụ, trứng và tải lại hai lần. Không tính thành công nếu nhân bản, mất tài nguyên, khác kết quả hoặc thưởng lặp.
5. Trước phát hành phải giải quyết giới hạn mã cho Web tĩnh và APK độc lập, Raid người thật, thử mạng thật và được duyệt riêng. Giữ đầy đủ các cổng kiểm tra Build 54, xác minh SHA, gói, chữ ký, cài đè trên máy thử và phương án quay lui. Không bật nhánh phát hành, Worker, Cloudflare Pages hoặc feed khi chưa có phê duyệt.


## Additional tests — separate signaling directory (pending CI)

`tests/coop2-cross-origin-lab-browser.cjs` uses three distinct loopback origins, exact origin allowlist, wrong-origin rejection, six digits in both directions, 40 ordered RTC frames after directory room release. No compiled game in this fixture. `tests/coop2-cross-origin-game-browser.cjs` uses actual compiled Web `/ai/game/` and Android root `/index.html`, each separate origin, injects loopback-only directory meta into test responses, joins by six digits both ways, starts real Survival with two humans and two AI, checks actor position and unchanged saved partner. No new deployed service or real device claim. Full branch build must retain updater API33 square emulator recovery gate; a subsequent queued build must not cancel the running updater QA.


## Cross-origin compiled replay — 2026-12-13
Runs 48992755447 and 48996329150 passed native and Windows; Android packaging failed waiting for host code in the new cross-origin compiled-game test. The earlier square Android-root UI/controller, solo Raid and both-direction manual RTC tests passed. Root cause not proven. Test now uses the actual Host/Join buttons, asserts a registered code at the independent directory, pins the test-response CSP to that one loopback WebSocket, removes stale transport-length headers, records handshake status, message kinds and UI state without any codes/tickets/SDP/save, and handles the native optional Berry dialog. A separate short replay uses only the native-green artifact of 48996329150 (exact commit/app SHA checked). No gameplay, public CSP, native packaging, or release authorization changes. Passing a replay is not a same-commit build or physical device result.


Replay 49005790425: actual Web host lobby open, simple=2, no code, zero directory rooms, socket error and close before handshake; no CSP violation or JS page exception. Both package preparations and pinned app hash passed. This isolates failure to connection establishment rather than room UI, but exact network cause remains unproven. Replace browser interception with two direct disposable HTTP origins proxying only their fixed local static asset servers; patch only entry HTML and exact loopback connect-src in the fixture. Record allowlist rejection counts and verify Node and Chromium handshakes separately before real Host/Join. No live endpoint, production CSP changes, or release gate bypass.


### Room lifecycle regression — 2026-12-13
Replay 49007357041 reached real Survival with Web Host and Android-root guest, two AI, selected dex 4, preserved saved partner 25, and synchronized mate position. Node/Chromium handshakes and origin admission passed. Failure was precisely the directory room count (1 instead of 0) after entering the battle; trace recorded a second host registration after socket close, with both game rooms closed and both games playing. Reverse direction not reached. Source inspection: in the compiled engine SimplePair subscribes before Social, unlike the old lab HTML. stop() dispatched a synchronous render into the stale open Social room, reopening the directory. Clear the invitation state and DOM without that render; normal new lobby events register again. Lab HTML now follows actual compiled script order. Added assertions for no re-registration during RTC data exchange, exactly one registration on the next lobby, and cleanup on leave, in both directions. Full compilation needed to certify the changed runtime; the older pinned artifact replay is not a valid fix verification. No public or release changes.


## Verified checkpoint and next Raid transport experiment

Run 49007766703 at 12fce48 passed native, Windows, Linux/Android, compiled cross-origin Survival in both directions, and the API33 square updater test (real system install from lower-version fixture, corrupt APK rejected then verified re-download; same-origin save retained). No physical device certification. The directory lifecycle regression is fixed and tested. This is still internal, not production six-digit signaling.

`lan-server/raid-p2p-session-lab.cjs` is a deliberately isolated adapter, not bundled in game. It uses real authenticated `wifi-bus` links of a locked 2–4 human test carrier, reuses the browser authority validators, supports random Raid create/join/ready/lock, host frames, normalized guest input, scoped sync and recipient-only receipts. No network-supplied actor identity, no save payload or game award mutation. No replacement channel or native combat integration yet; carrier loss fails closed. New four-peer browser test uses six-digit pairing and real RTC, then synthetic Raid frames; tests ready and host gates, member validation, sequence, private receipts, terminal replay and directory closure. Results pending CI. The existing legacy Raid path remains unchanged.


## Native Raid RTC bridge — next gate (pending CI)

Commit 8de1ab6: fast lab 49061488435 passed all 9 units, both cross-origin lifecycle directions, and four actual RTC clients with synthetic scoped Raid frames and unique recipient receipts. The new `tests/coop2-native-raid-p2p-browser.cjs` uses the compiled standalone game and exact original Raid controller with only its bus binding substituted in a disposable HTTP fixture. Each parent game uses a same-origin isolated carrier frame with the mock Co-op profile and real six-digit RTC links; no Node gameplay relay or actual legacy Raid WebSocket. Does not bundle the adapter or claim native player-facing Raid routing. Tests random Shiny pity with fixture histories, real host actor and remote guest actor, simulated movement axis, native death and teammate rescue, guest cannot heal itself, accelerated lethal damage through actual phase handlers, native reward transaction (+300 coins each, two incubator slots, distinct receipts), repeated sync and reload. Existing production modules are untouched. A pinned-artifact diagnostic uses green run 49007766703 and exact app hash; full build runs the same test on its newly compiled source. Carrier replacement/reconnect, full UX and physical device proof remain pending. No public services, payment or feed changes.


## Raid RTC close-scope regression — 2026-12-13

Pinned engine run 49063911285 job 150921662482 failed at line 186, guest wait for native room=null after Host leave. Its diagnostic explicitly proves native guest movement, teammate revival, read-only replica, all three phases, random Shiny pity, 300 Co-op Coins per participant, two egg slots per participant, distinct receipts and repeated-sync idempotence all passed BEFORE failure. No JS errors, both sockets belonged to signaling directory, both game scenes were UI; guest retained Raid seq 44 despite adapter disconnected. Original native controller requires m.id===room.id for room-closed; isolated RTC adapter emitted close without id. Fix adapter only: scope close to authenticated carrier id, reject mismatched remote close, explicitly release RTC carrier when Host/peer initiates Raid leave, avoid double leave after carrier closure. Preserve all prior assertions and require one scoped close on each synthetic peer, null Raid and carrier rooms on both real engine clients, disconnected carrier, unchanged rewards, no extra directory registration, then actual reload. No production game changes. Full previous run 49061488441 is green on all three platform packages and square Android updater. New pinned replay and same-commit full integration remain pending.


## Verified native Raid and dedicated direct-room lab

Run 49064564939 passed the scoped-close RTC regression. Run 49064564950 passed the complete native Raid fixture, including actual reload and carrier release. Commit 8b2731c. Next, the dedicated Raid-only Wi-Fi bus factory is exposed solely on a loopback HTTP fixture with an explicit validated server meta tag. The original regular bus is independent and unchanged for ordinary Co-op. Pair directory accepts raid mode only under the explicit lab allowRaid option; no production or cloud registration. New direct room client creates a Raid room before pairing and joins by six digits without a Survival carrier or G.Social room, reuses the exact authority validators and profile reader, keeps recipient receipts private, rejects generic data packets, closes the directory on lock, and fails closed on loss/leave. Four-peer actual RTC synthetic-frame regression pending CI; native menu and gameplay integration with this *new direct room path* remain to be done, as do reconnect and physical pairs. No public changes or new cost. Previous successful native fixture is retained as a separate regression.

Direct-room run 49064969780: four real RTC clients completed code pairing, ready/lock, validated input/state, per-recipient synthetic victory receipt and peer-leave closure. Final closed-room RPC error assertion failed because the wrapper delegated to a missing channel, producing the generic Vietnamese Wi-Fi error rather than the scoped Raid closure error. Reject non-create/non-join requests before transport when the direct room no longer exists. Require all four closed clients to reject stale sync and confirm zero further directory registration. No assertions removed. The separate native-combat fixture replay 49064969807 remained green, including reload.


## Native direct Raid menu (pending CI)

Run 49065112325 job 150925488937 is green: 9/9 unit tests, four real RTC peers in dedicated Raid room, no Survival carrier, ready/host/input gates, distinct private receipts, directory release, scoped leave and stale RPC rejection. Previous run 49063911293 failed using the pre-fix adapter missing the room ID; it is not evidence of a new failure in 40947ba. Latest full build 49065112318 still in progress.

Native UI now recognizes the dedicated transport only if the active Raid socket advertises direct=true. The normal random Raid flow accepts a 6-digit numeric code, presents the host code with copy and collapsed Advanced QR (digits, not an external link), allows renewing an expired code, and leaves the original 16-character LAN flow unchanged. The native controller, reward policies, AI and save schemas are unchanged. New full game fixture loads exact committed authority/transport in its loopback Raid controller response, uses no iframe or Survival carrier, exercises actual Co-op mode card and host/join/ready/start/result controls, actual native combat and the previously verified payout/reload assertions. Pinned replay overlays the newly committed native UI onto the older hashed engine and records that limitation; same-commit full build asserts actual UI bytes. Neither fixture deploys or bundles the direct service, nor provides actual APK/physical-device proof. No public signaling, release or feed changes.
