# Đối chiếu logic: bản 3DS (từ 4a6c317b) và bản Web 4.2.3 (df9369a4)

Cách làm: đọc mã nguồn hai bên. Chưa chơi thử song song. Các số nền ghi (*) đọc từ bản PC 3.0.17 trên máy;
lõi gốc của 4.2.3 cùng một commit ghim (11fe868c), nên các số này vẫn đúng.

## A. Đã sửa theo Web (sau 4a6c317b)
| Phần | Bây giờ trên 3DS |
|---|---|
| Máu và sát thương boss Raid | số cố định của Web (x1,6 với đội AI, +20% mỗi người trong phòng, Shiny theo bảng) |
| Giai đoạn Raid | khóa 1,25 s ở 65% và 30% máu; chiêu riêng của từng boss (đối chiếu 104 dòng với kết quả mã Web) |
| Đầu trận Raid | bỏ 6 cấp miễn phí mà Web không có; vì vậy cũng hết màn chọn thẻ trên nền tím |
| Đồng đội AI trong Raid | giữ tầm đánh và né chiêu như Web; thêm luật 3DS: tới đỡ đồng đội gục khi không bị đe dọa |
| Mini-boss Khám phá | mốc 3, 6, 9, 12, 15 phút, loài theo vùng |
| Đệ của boss | 1-3 con (Pichu, Riolu, Cleffa, Wynaut, Happiny, Igglybuff) trong Khám phá, khe nứt và Raid |

Đo bằng bot trên máy tính (không dùng sức mạnh đặc biệt, 3 boss, 4 máy, 72 trận): thắng 2/36 khi chưa nâng cấp,
6/36 khi nâng tối đa, trận thắng dài 2-5 phút. Người chơi thật và máy 3DS thật chưa đo.

Cố ý không chép: đường cong máu/sát thương của quái thường. Web cho EXP và sức mạnh tăng nhanh hơn nhiều
(phút 10: quái Web 7708 máu, 3DS 98), nên chép riêng con số này thì không đánh nổi.
Ba kiểu bùa của đệ (thủ vật lý, thủ đặc biệt, ngủ) trên Web chỉ có hình, không có tác dụng; 3DS cũng vậy.

## B. Số khác
| Phần | Web | 3DS |
|---|---|---|
| Thẻ lên cấp (*) | công +10%, tốc +7%, hồi chiêu -8%, thủ +6%, EXP +12% | +8%, +5%, -5%, +5%, +8% |
| Thẻ Sức mạnh nhiều lần | +10% (10 lần đầu), +6%, +3% | luôn +8%, tối đa 10 |
| Nâng cấp riêng mỗi cấp (*) | 8 máu, công 4%, tốc 3%, hồi chiêu 3%, thủ 2%, chí mạng 3% | 3 máu, 1,5%, 1,5%, 1%, 0,75%, 1% |
| Arena Solo: chuẩn bị | 5 phút | 10-15 phút |
| Champion: chuẩn bị | 5 phút, sau đó 2 phút | 4 phút, sau đó 1 phút 30 |
| Champion: boss lúc chuẩn bị | 4:00 vòng đầu, 1:00 trận chung kết | 1:30 và 3:00 vòng đầu |
| Cứu Quả: boss | máu x2-4 và x5-8, tối thiểu 3800/7900 | tối thiểu 3800/7900, không thấy hệ số nhân |
| Tháp: Khó và Nghịch Cảnh | mở dần, mỗi độ khó lưu tầng riêng | chọn tự do, chung một tiến độ |
| Máy ấp trứng | 120-480 Xu Đồng Đội | 1200-4800 xu thường |

## C. Thiếu
- Thẻ Wisdom (+15% EXP, hiếm, một lần mỗi trận).
- 26 chiêu Huyền thoại tiến hóa "+" (x1.7).
- Eternatus hóa Eternamax ở trận cuối Galar.
- Cộng hưởng (Fusion 2.0, 5 công thức).
- Chuyển Sinh: thưởng ở các mốc cấp 5-100 và hào quang.
- Giới hạn choáng/ngủ/chậm trên boss; chiêu đuổi mục tiêu của hệ Psychic.
- Hình thái vùng Alola/Galar/Hisui/Paldea xuất hiện trong Khám phá.
- 6 thành tựu Mystery Orb; Co-op Tháp.

## D. Khớp
Boss 15/30 phút, Khe nứt Khám phá, tỉ lệ Hiếm 4%, Nâng cấp Toàn Đội, Orb, luật tầng/điểm/quà của Tháp,
Egg Rush (30 s), nhịp giúp của Lulu, thưởng Cứu Quả, ổ và cấp máy ấp, nhiệm vụ và +0,5% mỗi cấp Chuyển Sinh.

## E. Chưa đối chiếu xong
Cốt truyện, Khai quật, Sống Còn, AI đối thủ Arena, đồ cầm và cửa hàng, Pippi, sưu tầm, tỉ lệ Shiny.
