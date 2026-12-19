# Rescue for Fast Start build 4000000 → 4.1.0 / Cứu hộ Fast Start 4000000 → 4.1.0

**Who needs it / Ai cần:** players on Fast Start build 4000000 whose in-game *Apply update* shows
`Windows installer did not start. Close other game windows and retry.`
The 4000000 client contains the old installer launcher, so no fix inside 4.1.x can repair it; the update has to be applied once from outside.

1. Close the game completely. / Đóng hẳn game.
2. Copy this folder next to `GameData` (or into it). / Chép thư mục này cạnh (hoặc vào trong) `GameData`.
3. Double-click `Rescue-Update-4.1.cmd`. It reuses the update ZIP the game already downloaded
   (or downloads the official one), checks the pinned SHA-256, installs the new `app-4001000-…` folder, keeps the old folder, never touches the save, and starts the game.
   Nhấp đúp `Rescue-Update-4.1.cmd`. Công cụ dùng lại tệp ZIP game đã tải (hoặc tải bản chính thức), kiểm tra SHA-256, cài thư mục mới, giữ thư mục cũ, không đụng tới save và mở game.

Exit codes / Mã lỗi: `RESCUE-01..07` explain what to do; the installer's own codes are `UPD-F01..F07`.
Portable EXE players: download the 4.1.0 EXE from the release page and replace the old EXE (saves are stored in `%APPDATA%\PKMSVV-LAN-Beta`).
