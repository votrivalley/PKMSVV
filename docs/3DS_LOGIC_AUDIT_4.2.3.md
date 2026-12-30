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

## B. Các con số: đã sửa theo Web (sau 5f4455c8)
| Phần | Bây giờ trên 3DS |
|---|---|
| Thẻ lên cấp (*) | nhân dồn như Web: công +10%, tốc +7%, hồi chiêu -8%, thủ +6% (tối đa 70%), hồi máu 0,9/s, hút +30%, EXP +12%; số lần tối đa của Web |
| Thẻ Sức mạnh nhiều lần | trong Khám phá và Co-op: +10% (10 lần đầu), +6%, +3%, tối đa 40 lần; chế độ khác luôn +10% |
| Cách chia thẻ | tới cấp 6 mà chưa đủ 3 chiêu đánh thì luôn có một chiêu đánh mới; từ cấp 25 hoặc 8 chiêu có ít nhất 2 thẻ chỉ số |
| Nâng cấp riêng mỗi cấp (*) | 8 máu, công 4%, tốc 3%, hồi chiêu 3%, thủ 2%, hồi 0,2/s, EXP 5%, chí mạng 3% |
| Arena Solo | chuẩn bị 5 phút, một mini-boss ở 4:00 (ít nhất 450 máu) |
| Champion | chuẩn bị 5 phút rồi 2 phút; mini-boss ở 4:00 vòng đầu và 1:00 trước chung kết, loài theo vùng; quái và boss mạnh dần theo vùng |
| Cứu Quả | Munchlax máu x2-4, tốc x3; Snorlax khổng lồ máu x5-8 |
| Tháp | Thường, Khó, Nghịch Cảnh có tầng và quà riêng, mở dần; điểm và 12 giờ chờ dùng chung. Tiến độ cũ tính là Thường |
| Máy ấp trứng | 120, 240, 360, 480 Xu Đồng Đội |

Đo lại bằng bot (cùng 72 trận Raid): thắng 2/36 khi chưa nâng cấp, 26/36 khi nâng tối đa (trước là 6/36).
Còn khác: bot không đo cảm giác chơi; Snorlax trên 3DS giữ cỡ hình boss của engine, không phóng to gấp 3;
Cứu Quả chưa có chế độ Dễ; Co-op Tháp chưa có.

## B2. Nút bấm, phòng nghiên cứu và Chiêu mộ: đã sửa theo Web (sau 4fc054a9)
| Phần | Bây giờ trên 3DS |
|---|---|
| Nút trong trận | X chiêu chủ động, Y Orb, L sức mạnh đặc biệt, R tốc độ, START dừng, SELECT bảng hạng Co-op, L đổi thẻ; đổi được ở Tùy chọn → Gán nút (`pad-v1.dat`) |
| Chiêu tự đánh | mọi chiêu tự đánh ở mọi chế độ (trước đây Co-op, Arena, Tháp chỉ đánh ô đang chọn) |
| Số ô chiêu | 3 đến 8 theo số quái đã hạ và số nâng cấp, tính riêng từng người trong phòng; AI vẫn 4 ô |
| Trang trí phòng nghiên cứu | phòng đổi hình theo số máy đã làm đẹp; nền Cơ bản, Full trang trí, nền Noel đã gỡ theo yêu cầu 30/12/2026 (`labtheme-v1.dat`) |
| Chiêu mộ | Huyền thoại 0,8%, Phổ biến 45,7%, bảo hiểm 150 lượt, Shiny 0,45% (x2 khi đủ Pokédex vùng) |
| Chưa mở 5 sao | vẫn quay 1-4 sao, bảo hiểm được giữ tới khi mở |
| Vùng đủ 80% | 15% ưu tiên con còn thiếu cùng bậc |
| Thẻ Trí Tuệ | +15% EXP, một lần mỗi trận, trong Khám phá và Co-op thường |
| Khống chế boss | choáng và ngủ chung một lần tối đa 0,65 s rồi miễn nhiễm 2 s; chậm tối đa 40% trong 1,5 s; đối thủ Arena 1,1 s / 1 s / 60% |
| Khác | 750 xu khi tạo save mới; Kẹo Tái Huấn Luyện 3000 xu (3DS dùng ngay ở trang Pippi, không cất vào túi) |

Chưa làm: mức "elite" của Web (quái tinh anh theo áp lực) vì 3DS không có loại quái này.

## B3. Chiêu "+", Pokémon dạng vùng và Eternamax: đã thêm theo Web (sau 0f61b9bf)
- 26 chiêu Huyền thoại thành "+" (x1,7 sát thương, giữ hồi chiêu và hiệu ứng): chiêu cấp tối đa + thẻ Sức mạnh, đúng Pokémon
  chủ chiêu, chỉ ở Khám phá một người và lúc chuẩn bị Arena Solo / Quán quân.
- Dạng vùng trong Khám phá một người ở Alola, Galar (có Hisui), Paldea: từ phút 2, cách nhau 90 s, tối đa 12 con mỗi trận, độ hiếm
  tăng theo phút, Shiny 1/64, ưu tiên con chưa có. Hạ là thu phục, con trùng lên Rank riêng (`rank-forms-v1.dat`), không rơi đồ.
  Máu và sát thương giữ tỉ lệ so với quái thường như Web (3DS giữ đường máu quái riêng). Dạng vùng không có cá thể riêng trong
  PokéBox: Tính cách và Đặc tính dùng chung theo loài.
- Trận cuối Galar: Eternatus còn 55% máu thì hóa Eternamax (1,2 s bất tử, +10% tốc độ, +20% sát thương), xen kẽ Pháo Năng Lượng
  và Mưa Kịch Độc; chỉ lần gục thứ hai mới tính thắng.

## B4. Cộng hưởng, mốc Chuyển Sinh, thành tựu Orb: đã thêm theo Web (sau 560a8e9d)
- Cộng hưởng (`pkmsvv_resonance.*`, theo `pkmsvv-bond-fusion.js`): 5 công thức, hai chiêu cấp tối đa, một lần mỗi trận, giữ cả hai chiêu.
  Dấu 5 s, hồi 3 s, tối đa 5 mục tiêu (Lôi Vũ 4), Boss chịu nửa sát thương. Chỉ trong Khám phá một người. Chọn bằng thẻ lên cấp
  hoặc nút X ở màn tạm dừng. Dấu tính cả phát đạn và đòn đánh thẳng.
- Mốc Chuyển Sinh 5-100 và hào quang (`pkmsvv_prestige.h`, theo `prestige-store.js`): Khám phá một người, Arena Solo, Raid AI, Tháp.
  Màn Chuyển Sinh: X xem thưởng, Y bật/tắt hào quang (`csfx-v1.dat`). Hào quang vẽ bằng bóng màu quanh sprite, Web dùng shadow của canvas.
  Hướng dẫn từng nhiệm vụ của Web chưa có. 3DS không có trạng thái choáng/đóng băng trên người chơi, nên CS 100 chỉ gỡ làm chậm.
- 6 thành tựu kỹ năng/Orb (`pkmsvv_orbach.h`, theo `orb-achievements.js`), tệp riêng `orbach-v1.dat`, nằm cuối danh sách Thành tựu.
  Hai danh hiệu chỉ hiện trong thông báo, chưa chọn được trong hồ sơ.

## C. Thiếu
- Chiêu đuổi mục tiêu của hệ Psychic.
- Co-op Tháp.
- Ở Sống Còn, Tranh Trứng và Arena, Web không dừng trận khi lên cấp (chọn thẻ bằng A/X/Y); 3DS vẫn dừng.
- Trang phục và boss mùa đông; bỏ phiếu tốc độ trong Co-op; Cứu Quả bản Dễ.

## D. Khớp
Boss 15/30 phút, Khe nứt Khám phá, tỉ lệ Hiếm 4%, Nâng cấp Toàn Đội, Orb, luật tầng/điểm/quà của Tháp,
Egg Rush (30 s), nhịp giúp của Lulu, thưởng Cứu Quả, ổ và cấp máy ấp, nhiệm vụ và +0,5% mỗi cấp Chuyển Sinh.

## E. Rà lần 4 (29-12-2026, trên 3af3f7f8): đã sửa hết trong bản sau 3af3f7f8
Cột "3DS" là số cũ, trước khi sửa.
Đọc mã hai bên; số lõi Web lấy từ bản PC 3.0.17 và các tệp vá của 4.2.3. Chưa chơi thử song song.

| Phần | Web | 3DS |
|---|---|---|
| Hồi chiêu (`pkmsvv-skill-balance.js`) | bảng riêng cho 23 kiểu chiêu, có mức sàn | số của engine gốc: 103/103 chiêu chung khác, Web chậm hơn khoảng 1,5-3 lần (đánh gần 0,99 s so với 0,55 s) |
| Sát thương gốc của chiêu | bảng lõi Web | 95/103 chiêu lệch trên 2% (Ember 18 so với 26,7) |
| Chiêu buff | mạnh x1,4, không cộng dồn, cấp tối đa thì giữ mãi | cộng dồn tới 5 lần, hết giờ thì mất |
| Chỉ số người chơi | máu x1,15, công x1,1, tốc x1,05 | không có |
| Thắng khe nứt | Cộng hưởng huyền thoại: hồi chiêu -4%, công +8% (tối đa 3 lần) | Vínculo của engine: gộp chiêu |
| Choice Band | công +25%, tốc -15% | công +40%, khóa đổi chiêu |
| Life Orb | mất 1% máu, tối đa 2 giây một lần, chiêu buff không tốn | mất 1% mỗi lần ra chiêu, kể cả buff |
| Sóng lan Dynamax/G-Max | mọi đòn, kể cả đạn | đòn trực tiếp; đạn không có |
| Arena Solo, chung kết Quán quân | giữ chỉ số đã farm; máu và công AI tính theo bộ chiêu; AI có 3-8 chiêu thật | cả hai về 320 máu; AI chỉ bắn thường |
| Sống Còn: vòng bo | 1900 px tới phút 4, thu dần còn 450 ở phút 20; ra ngoài có 10 s, sau đó 1%/s | 700 px, thu ngay 2 px/s còn 90; ra ngoài mất 6%/s |
| Sống Còn: quái | đông, trâu, mạnh dần; tốc độ x4/3 mỗi 5 phút | như trận thường |
| Sưu tầm | tem 150 xu mỗi loài, mốc 10-500 loài, thưởng thế hệ, Pokémon của ngày/tuần | không thấy trong mã |
| Vé tím ×10 mỗi chương truyện | có | không thấy trong mã |
| Quái rơi Bạc hà / Viên nang | 0,27% mỗi loại (tinh anh x2, boss x4) | không có |
| Rơi hồi máu, nam châm, bom, vé | bản Web giảm còn 2/3 | mức cũ |

Khớp: giá cửa hàng Kecleon (Bạc hà, Viên nang), 9 đồ cầm còn lại, điều kiện mở các chương, số của Khai quật so với ghi chép 4.2.2
(lõi `fossil-expedition-core` không có trong bản PC nên chưa so trực tiếp).

Cách sửa:
- Chiêu: `build_web_moves.cjs` chạy mã Web (bản PC 3.0.17) rồi ghi 103 chiêu vào `gamedata.cpp`. Host test so từng số ở cấp 1, 3, 5
  và 97 chiêu tiến hóa với chính mã Web (`Web move numbers`, `Web evolved moves`). Buff x1,4, không cộng dồn, cấp tối đa giữ mãi.
- Quái: đường máu, số lượng, tốc độ và chiêu quái theo Web (`pkmsvv_web_balance.h`, `pkmsvv_explore.h`).
- Vào trận bằng đúng loài đã chọn; tiến hóa hiện bảng chọn như Web (`pkmsvv_web_evo.h`).
- Arena Solo và Quán quân: `pkmsvv_duel.*` là bản chuyển của AI đấu Web: giữ chỉ số đã farm, máu/công theo bộ chiêu, 3-8 chiêu
  thật, giữ khoảng cách, né đạn, 1-2 Pokémon hỗ trợ và sức mạnh đặc biệt (sau Chương 7). Số đối chiếu bằng golden từ mã Web.
- Sống Còn: vòng bo 1900 → 450 px, 10 s ân hạn, 1%/s; quái đông và mạnh dần.
- Sưu tầm: `pkmsvv_collect.h`, tệp riêng `collect-v1.dat`, thẻ "Bộ sưu tập" trong Nhiệm vụ. Vé tím mỗi chương truyện cũng ở đó,
  tính cả các chương đã đọc.
- Bạc hà / Viên nang rơi 0,27%; máu, nam châm, bom, vé rơi theo Web.
- Bỏ sự kiện Eternatus ở phút 20 trong co-op Sống Sót: Web không có (Arceus phút 30 vẫn giữ).
- Giao thức co-op lên 30: mọi máy trong phòng phải cùng bản này.

Dạng vùng ở mục B3 nay dùng cùng đường máu quái của Web.

## F. Chưa đối chiếu xong
Từng câu thoại truyện, thưởng Quán quân, từng hiệu ứng nâng cấp của 176 chiêu cũ.

## Khác Web 4.2.3 theo yêu cầu của chủ dự án (30/12/2026)

- Mega: 3DS cho dùng cả 90 dạng có hình; Web 4.2.3 đang phát hành chỉ cho 9 dạng. Nhánh Web `feature/web-mega-all-art` làm cùng luật này, chưa phát hành.
- Băng chuyền đá vì vậy có nhiều loại đá hơn (tỉ lệ huyền thoại 1,5% và bảo hiểm 30 lượt giữ nguyên).
- Giao thức co-op lên 31.

## 365 chiêu và độ khó Khám phá (30/12/2026)

- 3DS đủ 365 chiêu như Web, số ở cả 5 cấp giống Web (kiểm tra tự động 1.825 dòng).
- Độ khó Khám phá của 3DS bằng Web/Android/PC ở cả 10 vùng (máu quái lệch trung bình 0,3-2%).
- Khác Web: 189 chiêu mới dùng được ở mọi chế độ trên 3DS, Web chỉ cho chơi đơn. (Acid giảm thủ và Cross Chop, Cross Poison,
  Dragon Rush tăng chí mạng: Web 4.2.3 ghi số nhưng chưa áp dụng; bản 4.3.0 trên nhánh Web đã sửa, giờ hai bên giống nhau.)
- Giao thức co-op lên 33: mọi máy trong phòng phải cùng bản này.
