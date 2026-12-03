# Pokémon Chuyển Sinh 3.0 — thay đổi so với 2.0

Bản log chênh lệch, đối chiếu nhánh `release/pokemon-chuyen-sinh-2.0-web` tại `03928374f8f320a381e7d396bd28a49192c900ba` và ứng viên 3.0.0 đã qua QA `8bb9bff9d727ec6af3bb741a2e69dc4adbd64470` (run 47081947680). Không tính lại đổi tên trò chơi, Mega, Arena, Co-op, Berry Rescue hay các tính năng đã có trong 2.0 như tính năng mới. Số liệu đối chiếu: 966 → 1.025 loài, 103 → 176 kỹ năng. Phạm vi chỉ những tính năng đã tích hợp; không đưa roadmap 3.1 hoặc quyền phân phối chưa xác nhận vào danh sách tính năng.

## Tính năng mới

- Pokédex hoàn chỉnh Gen 1–9: bổ sung 59 Pokémon, nâng tổng số từ 966 lên 1.025 loài; thêm hình thái vùng với ngoại hình, sở hữu và tiến trình riêng.
- Bổ sung 73 kỹ năng từ bản 3DS, nâng tổng số lên 176; mở rộng hiệu ứng, kỹ năng chủ động và kỹ năng đặc trưng của Pokémon Huyền thoại.
- Phòng nghiên cứu mới: khám phá hóa thạch, phục hồi Pokémon cổ đại, nâng cấp máy nghiên cứu, ấp trứng thu phục và tùy chỉnh trang trí phòng.
- Hệ thống Sức mạnh đặc biệt mở rộng từ Mega Evolution sang Dynamax, Gigantamax, Z-Move và Terastal; quay sức mạnh, xem kho và chọn sức mạnh đã mở khóa.
- Tinh thông Pokémon: tích lũy điểm qua các trận, mở danh hiệu và hiệu ứng trang trí. Tinh thông không cộng chỉ số chiến đấu.
- Máy ấp trứng thu phục riêng với 5 cấp nâng cấp, tối đa 15 ô chứa và 3 ô ấp đồng thời. 19 Pokémon Baby có hướng thu phục qua trứng riêng; trứng có thể nhận từ Boss, Rift, nhiệm vụ, Tranh Trứng và mốc Chiêu mộ.
- Sau chương 10, mở Thử thách Huyền thoại và săn Shiny Legendary: Mewtwo và Rayquaza có Raid nhiều giai đoạn, phần thưởng riêng và bảo hiểm Shiny riêng từng loài.
- Raid LAN có sảnh chọn Pokémon thường, Shiny hoặc hình thái vùng đã sở hữu; tối đa 4 người, có AI hỗ trợ, hồi sinh và kết nối lại. Raid người thật cần Host nội bộ tương thích; Web tĩnh và Android standalone hỗ trợ Solo/AI, không cung cấp Node Raid Host.
- Sự kiện Giáng sinh (01/12–06/01 UTC): cảnh tuyết, phòng nghiên cứu Noel, lời thoại Pippi theo mùa và lịch 24 ô quà, được nhận bù đến hết 06/01.
- Sự kiện Giáng sinh: nhiệm vụ hạ Boss vùng phút 15 thưởng trứng Baby; Vua Tuyết Abomasnow xuất hiện từ phút 20 sau khi hạ Boss 15 phút, với 3 giai đoạn chiến đấu và 2 vé thưởng nếu hạ trước 29:30.
- Sự kiện Giáng sinh: 7 skin Pokémon — Piplup, Glaceon, Stantler, Primarina, Lopunny, Tropius và Snorlax; 3 skin có bản Shiny gốc. Mở qua lịch quà hoặc nhiệm vụ, chỉ đổi ngoại hình khi Khám phá Solo.

## Thay đổi gameplay

- Viết lại tuyến truyện 10 chương: người chơi mới khởi đầu bằng Pikachu, Pippi đồng hành với bí mật về người em họ. Mở kỹ năng Gọi em họ theo tiến độ cốt truyện và độ thân thiết; hoàn thiện hồi kết chương 10.
- Nâng cấp Khám phá theo vùng: Boss mốc 15/30 phút, Huy hiệu Vùng, Pokédex phân biệt đã phát hiện và đã sở hữu; mở rộng Rift và đường thu phục Pokémon.
- Cộng hưởng kỹ năng (Fusion) làm lại thành 5 phản ứng nguyên tố: chọn một cộng hưởng khi có 2 kỹ năng MAX tương thích, giữ nguyên cả hai kỹ năng, áp dụng trong Khám phá Solo.
- Tranh Trứng và Support được mở rộng: thêm Jirachi hỗ trợ buff, cơ hội nhận trứng thu phục cho thứ hạng cao và hiển thị điểm trực tiếp. Giải Cứu Berry có thử thách Munchlax và Snorlax khổng lồ.
- Cải tiến Arena Solo/Champion, điều khiển tay cầm và cảm ứng; thêm giữ nút để bật AUTO cho kỹ năng chủ động, tùy chỉnh độ hiển thị hiệu ứng và cải tiến thống kê sau trận.
- PokéBox, đội hình, Rank, lọc theo Gen/độ hiếm, hình thái vùng, giao diện Phòng nghiên cứu và Cửa hàng Kecleon được rà lại, giữ các tính năng đã sở hữu từ 2.0.

## Cải tiến và sửa lỗi

- Cải thiện Save Guardian, sao lưu và nhập JSON, bảo vệ vật phẩm, tiền, trứng và phần thưởng khi giao dịch thất bại hoặc kết nối lại. Không tự xóa save cũ.
- Khắc phục lỗi hiển thị hình thái, Mega, các kỹ năng, chuyển cảnh Rift, kết nối Co-op, hồi sinh và nhận thưởng trùng; giảm tài nguyên hiệu ứng không còn dùng.
- Cập nhật giao diện, hướng dẫn, menu và bản tin Việt–Anh; kiểm tra đồng bộ nội dung giữa Web, Windows và Android trong phạm vi chế độ mỗi nền tảng hỗ trợ.

## Phạm vi phát hành

Chưa phát hành. Nội dung sử dụng trong Có gì mới song ngữ. Các bản tĩnh chỉ hỗ trợ Solo/AI Raid, cần Host Node tương thích để chơi Raid người thật. Trang phục chỉ đổi ngoại hình trong Khám phá Solo. Không tuyên bố kiểm thử thiết bị thật, APK ký chính thức hoặc quyền phân phối đã xong.
