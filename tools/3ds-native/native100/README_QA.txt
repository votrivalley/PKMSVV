POKÉMON CHUYỂN SINH — NATIVE 3DS ALPHA10.0 (BẢN THỬ NGHIỆM QA)

Cài đặt
  CIA : chép PKMSVV-Alpha10.0.cia vào thẻ SD rồi cài bằng FBI (hoặc công cụ
        homebrew sẵn có). Cùng Title ID 000400000F5B1400 nên sẽ cập nhật đè
        lên Alpha09.x đang cài.
  3DSX: chép PKMSVV-Alpha10.0.3dsx vào /3ds/ rồi mở bằng Homebrew Launcher.

TRƯỚC KHI THỬ: sao lưu cả thư mục sdmc:/3ds/pkmsvv-kanto01/. Nên thử trên thẻ
SD hoặc profile QA riêng. Không xóa save cũ, không chép save Web vào đây.

Thay đổi so với Alpha09.9
  - Đủ 10 vùng chơi được: Alola, Galar (Eternatus), Paldea (Terapagos), rồi Tháp
    Thiên Không (Rayquaza, cần đủ 9 Huy hiệu, quái mọi thế hệ trừ dạng vùng).
  - Sửa font tiếng Việt: thêm 92 chữ còn thiếu (Ọ, ạ, ế, ơ, ư...), mở chữ C để
    không giống chữ O.
  - Gia cố lưu Huy hiệu Vùng: không còn dựa vào việc đổi tên đè lên file cũ
    (chưa xác nhận máy thật có cho phép không). File hỏng được giữ lại thành
    .corrupt. Lưu thất bại sẽ báo và thử lại.
  - Sửa các thông báo cũ nói vùng kế tiếp "chưa được port" dù đã chơi được.
  - Người chơi mới mặc định là Pikachu (save cũ giữ nguyên).
  - Bỏ đăng nhập tài khoản web pokesurvivor.com.
  - Màn chọn vùng dùng 10 ảnh bìa của bản Web (cắt 400x240).
  - Việt hóa thêm: Tùy chọn, Có gì mới, Nhiệm vụ, Chiêu mộ, nhiều màn trong trận. Còn nhiều
    chữ tiếng Anh ở mô tả chiêu/đặc tính và các bảng dữ liệu dài.
  - Pippi hướng dẫn lần đầu (chỉ lời thoại, chưa phải bạn đồng hành Pippi đầy đủ).
  - Co-op: màn chọn theo bản Web; "Chơi với 1/2/3 AI" có đồng đội do máy điều khiển
    (chế độ Sống Sót). Năm chế độ còn lại chưa có.
  - Menu đổi tên/thứ tự theo bản Web; Túi đồ và Kecleon shop có nút riêng.
  - Shop tiếng Việt: Bạc hà và Viên nang đổi ngẫu nhiên như Web, không bán
    Viên nang Ẩn, bán lại nửa giá (bấm Y hai lần). Dùng vật phẩm ở thẻ Pokémon
    (bấm A hai lần; X cho Viên nang Ẩn).

Chưa có: bản đồ riêng của Web và tiến trình riêng của Tháp Thiên Không; toàn bộ truyện
và Pippi; Rank dạng vùng; lobby Raid AI; nhập save Web; crossplay.

Chỉ mới kiểm thử trên máy tính (host sanitizer và giả lập Azahar). CHƯA kiểm
thử trên 3DS thật: âm thanh, cảm ứng, nút bấm, cài đè, hiệu năng Old/New 3DS,
trận dài 30 phút. Xem docs/ và qa/ để biết chi tiết.
