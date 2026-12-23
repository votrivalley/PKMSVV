// Companion chatter copied from the owner's Web game (src/pkmsvv-pippi.js LINES, src/v4/lulu.js).
// Display only: nothing here touches the simulation or lockstep.
#pragma once
namespace ps {
static const char* const kPippiIntro[] = {"Mèn ơi, cuối cùng cũng gặp! Tui là Pippi. Từ nay tui theo ní, hơi nhiều chuyện xíu chớ hổng bỏ đồng đội đâu nghen!", "Đi cùng tui là có người hồi máu, cổ vũ và nhắc đường. Còn tự tin thì tui chưa bao giờ thiếu!", "Hồi trước tui đã đủ nghịch rồi. Giờ tới lượt bạn đánh quái, tui ở bên cạnh hỗ trợ nha!"};
static const char* const kPippiTease[] = {"Sao đứng im vậy? Quái đang tới kìa, né chút đi!", "Lạc đường rồi hả? Nhìn bản đồ chút đi, tui còn theo được.", "Đứng lâu là quái kéo tới đó. Đi thôi, tui theo kịp mà!"};
static const char* const kPippiCheer[] = {"Ủa, đánh ngon dữ ta! Mà spotlight vẫn là của tui nghen.", "Mèn ơi, nay biết đánh rồi ta! Tui bất ngờ thiệt á!", "Đánh vậy mới xứng làm người đi cùng Pippi chứ!"};
struct LuluTalk { int face; const char* text; };
static const LuluTalk kLulu_boss = {LF_FOCUSED, "Tai trái rung rồi. Có thứ gì to lắm..."};
static const LuluTalk kLulu_danger = {LF_HURT, "Nép về phía tớ! Tớ canh sau lưng cậu."};
static const LuluTalk kLulu_stairs = {LF_HAPPY, "Có gió luồn qua bậc đá. Lối lên mở rồi!"};
static const LuluTalk kLulu_chest = {LF_HAPPY, "Cậu nghe không? Tiếng chuông ở trong rương!"};
static const LuluTalk kLulu_idle = {LF_PLAIN, "Tớ nhắm mắt tí thôi. Hai tai vẫn thức mà."};
static const LuluTalk kLulu_listen = {LF_FOCUSED, "Suỵt... hình như có ai bước cùng nhịp với mình."};
static const LuluTalk kLulu_outside = {LF_HAPPY, "Mùi cỏ sau mưa! Tớ chạy trước một chút nhé?"};
static const LuluTalk kLulu_start = {LF_HAPPY, "Tớ đếm bậc thang. Cậu đếm quái nhé!"};
}  // namespace ps
