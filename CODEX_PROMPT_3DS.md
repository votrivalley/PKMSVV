# Prompt giao việc cho Codex: tiếp tục port Pokémon CS (PKMSVV) sang Nintendo 3DS

Bạn là kỹ sư tiếp quản bản **3DS native (C++/libctru/citro2d, KHÔNG phải WebView)** của game "Pokémon CS" (Pokémon Chuyển Sinh, repo `https://github.com/votrivalley/PKMSVV`).

## Trạng thái hiện tại
- Nhánh: `feature/3ds-alola-badge-alpha100`. Commit mới nhất trên máy tôi: `0c6bd332` (Pippi). Commit cuối đã push lên GitHub: `e6c70b44` (tag thử `3ds-test-1`). Hai commit `8cc8239e` (đổi tên, icon, ẩn popup, +467 chuỗi Việt) và `0c6bd332` chưa push. Hãy `git log` để xác nhận trước khi làm.
- Gói đã qua CI replay 14 bước: `dist/alpha10-0c6bd332/` (`.cia`, `.3dsx`, zip QA, `SHA256SUMS.txt`). Đã chạy trên giả lập Azahar, **chưa thử trên máy 3DS thật**.
- Đọc trước: `docs/3DS_HANDOFF.md`, `docs/3DS_ALPHA100.md`, `docs/3DS_WEB_PARITY_MATRIX.md`, `docs/3DS_WEB_MENU_AUDIT.md`, `AGENTS.md` (luật phía Web).

## Ràng buộc BẮT BUỘC (không được vi phạm)
1. Giữ nguyên Title ID `000400000F5B1400`, product code `CTR-H-PK01`, thư mục save `sdmc:/3ds/pkmsvv-kanto01/`, schema save/ABI và cơ chế fallback.
2. Giữ pin engine native `7468ec9ba88c374a9b51230c6c8ae481e3bb0ce2` (juanluismm521/pokesurvivor3ds v1.0.0) và pin tham chiếu Web `9a9b6d7ee9bb566ce2720026265baf744c005e05`. Không đổi pin, không rebase engine.
3. Không bao giờ ghi đè save thật, không copy save Web vào thư mục save 3DS; chỉ test trên profile/save QA riêng.
4. Không xóa/bỏ qua test để CI xanh; không giảm gameplay để che lỗi hiệu năng. Giả lập thành công **không** chứng minh chạy được trên máy thật.
5. **Không merge vào `main`, không tạo release ổn định, không sửa workflow release PC/Android, không đụng chữ ký Android** nếu chưa hỏi tôi. Mỗi lần push hoặc đăng release công khai phải hỏi tôi trước. Nhánh Web `fix/raid-ai-lobby-20261204` chỉ để tham chiếu thiết kế.
6. Giữ bản quyền, nguồn asset và credits (tôi sở hữu asset Web). Không tự nhận đây là bản port đầy đủ Web 3.0 nếu bảng parity chưa chứng minh.
7. Báo cáo trung thực: lệnh nào đã chạy, kết quả thật, phần nào chưa kiểm tra trên máy thật.

## Cách repo này dựng bản 3DS (quan trọng)
- Mã engine 3DS không nằm trực tiếp trong repo: nó được **dựng lại** từ engine pin + `tools/3ds-native/alpha100.patch` (patch lên engine) + `tools/3ds-native/native100/*` (module mới, `test_native100.cpp`) qua `tools/3ds-native/port_slice100_alola.py`. Workflow: `.github/workflows/build-3ds-pipeline100.yml` (13–14 bước: build devkitARM, ghép CIA, kiểm tra không đè Title ID gốc, kịch bản giả lập Azahar, test host với ASan/UBSan, đóng gói).
- Danh sách kịch bản giả lập: `tools/3ds-native/qa_emulator100.py`. Branding: `assets/3ds-native/branding/`, tạo icon/banner bởi `tools/3ds-native/qa_banner.py`. Ảnh cốt truyện: `assets/3ds-native/story-art/`.
- Khi sửa engine: sửa trên cây engine đã patch, rồi tái tạo `alpha100.patch` bằng `git diff --no-color`; file nền tảng mới phải `git add -N` trước. Module core mới thêm vào danh sách copy trong `port_slice100_alola.py`.
- **Vòng làm việc cục bộ đã có sẵn trong repo: `tools/3ds-native/local/README.md`** (dựng lại cây engine đã patch `setup_study.sh`, test host `host_tests.sh`, build ARM `build_arm.sh`, replay CI `ci_replay.sh`, tái tạo patch `regen_patch.sh`, kịch bản giả lập `emu_scenario.sh`). Chạy trong Linux/WSL, trên clone nằm trong `~/` chứ không phải `/mnt/c`. Mỗi lần replay CI đầy đủ ~45 phút. Nếu bạn không có môi trường đó, dựa vào GitHub Actions (hỏi tôi trước khi push).
- Lỗi thường gặp: đừng chạy `git add -A` từ WSL trên checkout Windows (đổi line ending hàng loạt); stage đúng file. Script `.sh` viết bằng Windows có CRLF, cần `tr -d '\r'`.

## Đã làm (đừng làm lại)
10 vùng Khám phá, Kecleon shop (tab Berry), Pikachu mặc định, bỏ login web, Co-op với AI (thiết kế riêng 3DS), Sống Còn (royale với AI), Giải Cứu Berry, Tranh Trứng, Khai quật hóa thạch (luật từ code Web nhánh feature/v4-endgame-20261215), Arena Solo (đội 6 theo loài), Berry, Phòng nghiên cứu (hóa thạch), trứng hỗ trợ, Ký Ức chương 1–7 (ảnh trên, lời dưới), Pippi, đổi tên Pokémon CS + icon/banner, popup "Có gì mới" tạm ẩn (`kNewsEnabled=false` trong `app_news.cpp`; nội dung cũ, phải cập nhật trước khi bật lại), tự cập nhật qua GitHub Releases (báo + tự tải + tự cài khi bấm A, SHA-256, từ chối `.cia` sai Title ID), chữ Việt mở rộng (~1395 chuỗi).

## Việc cần làm tiếp (theo thứ tự đề nghị)
1. **Auto-update song song với PC/Android:** các release PC/Android tên dạng `pkmsvv-beta-3000xxx-<sha>` (prerelease). Cần tìm workflow/script nào đăng chúng (tôi chưa tìm ra), rồi thêm đúng một bước gọi `build-3ds-pipeline100.yml` (đã có `workflow_call` với input `release_tag`, job `attach` đính `.cia`/`.3dsx` vào đúng release). Workflow dùng chung phải cùng nhánh với workflow đăng release. **Hỏi tôi trước khi sửa workflow của PC/Android hoặc chạm nhánh nào ngoài nhánh 3DS.**
2. Ảnh chụp lại dải lời thoại Pippi sau chỉnh cuối (che nhãn chiêu) và xác nhận trên giả lập.
3. Champion Arena + PokéBox (cần cách lưu từng cá thể; Web: `src/pkmsvv-champion-arena.js`), rồi Ký Ức chương 8–10 (cần Arena, Mega, Ấn Chứng).
4. Dịch nốt ~2000 chuỗi ngắn (tên chiêu, đặc tính, hình dạng) và ~124 đoạn dài; sprite riêng cho Berry/trứng/Pippi.
5. Web 4.0: đã có Chuyển Sinh (Phòng nghiên cứu → X) và Lulu (Phòng nghiên cứu → Y); còn thiếu +84 chiêu, Tháp Thiên Thượng, Tượng Vàng Lulu, tìm kiếm ở màn Nâng cấp.
6. Các chế độ còn thiếu: boss Raid theo từng loài (hazard riêng của Web), nhập save Web, crossplay, mời Wi-Fi.
6. Cập nhật tài liệu parity/handoff mỗi lần có thay đổi và nêu bằng chứng thật.

## Quy trình làm mỗi hạng mục
Đọc code Web tương ứng → viết module core có test host (ASan) → nối vào engine/app → thêm kịch bản giả lập có marker PASS/FAIL trong `qa_emulator100.py` → chụp ảnh màn hình → tái tạo patch → commit (chỉ file cần thiết) → chạy CI đầy đủ → đóng gói vào `dist/<tên>/` kèm SHA-256 → báo cáo cuối: commit/nhánh, thay đổi, test thật đã chạy và kết quả, link/SHA-256, lỗi còn lại, phần chưa thử trên máy 3DS thật.
