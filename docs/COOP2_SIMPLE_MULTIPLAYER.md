# Co-op 2.0 · Bản thử nội bộ

Nhánh `feature/coop2-simple-20261212` tách từ [Build 54](https://github.com/votrivalley/PKMSVV/commit/9daaa4b514e74510dc9c776cd3e3b22971ae4c27). Giữ nguyên 3.0.0, 3000054, 281 chiêu, chữ ký, ID, save và cơ chế thưởng. Không phát hành các gói thử này cho người chơi. Không dùng save thật, không cài đè APK hiện có. Không triển khai Web, cập nhật tự động, tag, main hay 3DS.

## Người chơi

- Cùng mạng tin cậy, bật Wi-Fi cho phép các thiết bị liên lạc. Giữ game của chủ phòng ở phía trước.
- Chọn chế độ → Tạo phòng → đọc 6 số cho bạn. Mã có hiệu lực tối đa 5 phút trong cùng dịch vụ LAN, dừng khi khóa phòng. Nếu hết hạn, chọn Thử lại để lấy mã mới.
- Bạn chọn cùng chế độ → Tham gia → nhập mã và xác nhận. Khi chỉ có một máy LAN được phát hiện, PC hoặc APK chọn máy đó. Nếu nhiều máy cùng mở dịch vụ, cần chọn đúng máy. Sao chép link hoặc mở **Nâng cao → QR** nếu muốn mời bằng cách khác. Không thực hiện cả ba.
- Chọn Pokémon trong phòng, khách bấm Sẵn sàng. Đổi Pokémon hoặc sang ván tiếp phải sẵn sàng lại. Chủ phòng quản lý AI và bắt đầu. Tranh Trứng cần đủ bốn. Sống Còn giới hạn mười. Không tự ghi lựa chọn trong phòng lên save.
- Chơi với AI giữ đường ngoại tuyến, không cần mã. Legendary Raid có điều kiện mở khóa cũ và hệ thống riêng khi chơi với người thật.
- Mã ngắn cần máy tra cứu. Bản Web tĩnh độc lập và APK không có máy LAN gần đó chưa thể chỉ dùng mã. Khi đó luồng ghép thủ công hai chiều trong [WIFI_CROSSPLAY](WIFI_CROSSPLAY.md) vẫn hoạt động. Không bảo đảm trình duyệt mở từ một địa chỉ khác sẽ có cùng save. Không gửi save cho người mời.

## Kiến trúc và quyết định

Trước đây, người tạo phải tạo riêng từng lời mời, gửi tệp hoặc QR, nhận phản hồi rồi xác nhận. Phòng LAN truyền thống còn có địa chỉ và mã dài. Web tĩnh không có quyền phát UDP tìm máy. Game Raid dùng giao thức có thẩm quyền riêng.

```text
Cũ   Chủ → lời mời → khách → mã phản hồi → chủ → kết nối

Mới  Co-op chung  ─┬─ AI → solo-ai-bus cục bộ
                   ├─ PC dò UDP / Android tìm LAN / Web do LAN phục vụ
                   │    └─ SimplePair → /pair → mã ngắn và SDP
                   │         └─ wifi-bus → WebRTC giữa các máy → trận đấu
                   ├─ QR hoặc tệp ngoại tuyến → cùng wifi-bus
                   └─ Raid người thật → giao thức Raid LAN hiện hành
```

- A đang thử. `src/shared/coop-unified.js` giữ thẻ và hành động. `src/lan/wifi-ui.js` xử lý nhập mã, hủy, thử lại và tùy chọn. `src/lan/simple-pair.js` điều phối mã và sảnh. `desktop/lan-connection.cjs` giới hạn điều hướng. Android mở Activity LAN riêng. UDP 37820 phục vụ tìm máy, không tự mở cổng router.
- `lan-server/pair.cjs` trong máy LAN có sẵn chỉ giữ trạng thái ghép tạm trong RAM. Phiên bản 2, kiểm tra chế độ, mã ngẫu nhiên có kiểm tra trùng trong một tiến trình, tối đa 9 yêu cầu đang ghép mỗi phòng. Giới hạn 40 giây mỗi lần, 60 kết nối mỗi phút mỗi IP, 64 socket đồng thời, 18.000 byte mỗi khung. Khi vào trận không cần socket ghép nữa. Không tắt máy chủ trận hay máy đang phục vụ tài nguyên.
- `wifi-bus.js` giữ quyền quyết định của chủ phòng và khóa sẵn sàng. `social-lan.js` chỉ gửi thông tin nhân vật cần cho trận. Kênh ghép không nhận lệnh gameplay hoặc save. Mời cũ PKMWIFI1 vẫn có đường thủ công. Khách thiếu khả năng sẵn sàng không được vào phòng mới. Chưa xác minh mọi cặp phiên bản cũ.
- Kết nối chập chờn dùng cơ chế phục hồi cũ. Sống Sót có cửa sổ chờ ngắn, khôi phục phiên 90 giây vẫn thuộc luồng kiểm thử có bật cờ. Mất hẳn kênh có thể phải ghép lại. Không có chuyển chủ phòng. Số lượt, trạng thái kết thúc và biên nhận thưởng vẫn được kiểm tra.
- Sống Sót, Sống Còn, Tranh Trứng, Giải Cứu Berry hai độ khó và Khai quật hóa thạch dùng đường ghép mới. Arena và Champion giữ vị trí và luật chọn đội cũ. Kiểm tra thêm bước chọn đội và vào giao tranh PvP trên kênh mới. Raid người thật còn cần LAN hiện hành vì có bộ thông điệp riêng về đội, seed, đồng bộ, tái kết nối và xác nhận thưởng. Cần chuyển cả quyền quyết định sang máy chủ phòng và thử lại giao dịch trước khi bật mã ngắn cho Raid.
- Không đưa dịch vụ LAN ra Internet. HTTP và WS nội bộ không có xác thực người chơi. Mã 6 số dễ chia sẻ và có thể bị đoán. Kiểm tra nguồn, giới hạn kích thước và tốc độ không thay thế xác thực. Vé kết nối có thể chứa địa chỉ mạng. Không ghi vé vào log hay chia sẻ công khai.

## Phương án B cho Web tĩnh và APK độc lập

Đề xuất dùng một Worker HTTPS và WebSocket bảo mật tới Durable Object với SQLite để giữ chỗ mã duy nhất theo phòng. Khách nhập mã, dịch vụ chuyển đề nghị và phản hồi [WebRTC](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Signaling_and_video_calling). Phát token ngắn hạn riêng từng kết nối, đối chiếu nguồn và phiên bản, chống phát lại, giới hạn theo IP và phòng, không lưu SDP, không cho gửi dữ liệu đấu hoặc save. Hết hạn và ngắt ghép khi bắt đầu. Cần kiểm tra NAT, mạng khách, các máy không tạo được kênh trực tiếp và việc lạm dụng trước khi chạy công khai. Không dùng TURN chuyển tiếp gameplay.

[Workers](https://developers.cloudflare.com/workers/platform/pricing/) Free có 100.000 yêu cầu mỗi ngày, 10 ms CPU mỗi lần gọi. [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) Free có 100.000 yêu cầu và 13.000 GB-giây mỗi ngày với SQLite. Xem [giới hạn](https://developers.cloudflare.com/durable-objects/platform/limits/) và dùng WebSocket Hibernation khi chờ. Đây là hạn mức dịch vụ, không quy đổi trực tiếp thành số ván. Hết hạn mức có thể bị từ chối. Gói Workers trả phí khởi điểm 5 USD/tháng. Chưa tạo tài nguyên hay duyệt chi phí. Cần chủ dự án duyệt trước khi triển khai. Khi mất Internet, không tạo hoặc tra mã qua dịch vụ công khai. Giữ đường A, ghép thủ công và AI. Trận P2P đã nối có thể tiếp tục nếu Wi-Fi và kênh dữ liệu còn hoạt động.


## Separate directory prototype — internal only

A loopback-only, server-authored lab meta selects an independent `ws://127.0.0.1:port/pair` endpoint. No arbitrary URL/query endpoint, no deployment, no change to real hosted or installed Android default routing. Two separate static client origins can use the same six-digit directory; the directory permits only an explicit list of loopback origins. Existing LAN and manual offline paths are untouched. The new lab and compiled-game tests require code-only join both directions and release the directory on match lock; actual data travels through RTC. This is a local architectural proof, not Cloudflare Worker, production WSS, native APK, physical network or Internet outage certification. A public signaling service still requires hardened authenticated routing/rate limits, TLS, short-lived tickets, privacy and cost approval. No TURN or gameplay relay.
