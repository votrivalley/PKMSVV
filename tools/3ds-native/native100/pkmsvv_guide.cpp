#include "core/pkmsvv_guide.h"

#include <cstdio>
#include <cstring>

namespace ps {
namespace {

const char* const kStarter[] = {
    "Tui là Pippi nè! Giờ tui chỉ ní cách chơi nha. Đi chung cho đỡ lạc nghen!",
    "Gặp boss thì bình tĩnh nghen, coi nó ra đòn rồi hẵng nhào vô.",
    "Khám phá để chiến đấu, Chiêu mộ để có thêm Pokémon, Kecleon shop để mua Bạc hà và Viên nang. Nút R mở shop nhanh nè!",
};
const char* const kRegion[] = {
    "Lần đầu chọn vùng Khám phá hả? Mỗi vùng có Pokémon khác nhau. Chọn nơi muốn đi nghen!",
    "Phút 15 có boss mở vùng mới, phút 30 mới kết màn.",
};
const char* const kExplore[] = {
    "Đây là Khám phá. Cứ di chuyển, đánh quái và nhặt EXP để lên cấp.",
    "Lên cấp thì chọn kỹ năng. Chiêu tự động tự đánh, còn chiêu chủ động phải bấm nút. Chọn hợp nhau thì sống dai hơn!",
    "Với chiêu lướt (nút X), bấm nhanh để tự dùng. Giữ 2 giây bật AUTO tìm quái gần nhất; giữ thêm 2 giây để tắt.",
    "Máu yếu thì lui khỏi bầy quái coi! Chớ ní đứng lì ăn đòn.",
    "Boss phút 15 mở đường sang vùng tiếp theo, boss phút 30 mới kết màn. Giờ thử đi đánh quái đi, đứng ngắm tui hoài à?",
};
const char* const kCoop[] = {
    "Sống Sót Co-op nè! Đi chung với đồng đội nghen, đừng có chạy mất tiêu. Ai bị hạ thì chạy lại cứu, chớ bỏ bạn nằm đó coi sao được!",
    "Đội có 2–4 thành viên. Chưa có bạn thì chơi với AI cũng được.",
};

struct Scene { const char* const* lines; int n; };
const Scene kScenes[GS_COUNT] = {
    {kStarter, int(sizeof(kStarter) / sizeof(kStarter[0]))},
    {kRegion, int(sizeof(kRegion) / sizeof(kRegion[0]))},
    {kExplore, int(sizeof(kExplore) / sizeof(kExplore[0]))},
    {kCoop, int(sizeof(kCoop) / sizeof(kCoop[0]))},
};

constexpr const char* kHead = "PKMSVV_GUIDE_V1\nSEEN=";

bool path_of(char (&out)[240], const char* dir) {
  if (!dir) return false;
  const int n = std::snprintf(out, sizeof(out), "%s/pippi-guide-v1.dat", dir);
  return n > 0 && n < int(sizeof(out));
}

}  // namespace

int pkmsvv_guide_lines(int scene, const char* const** out) {
  if (scene < 0 || scene >= GS_COUNT) return 0;
  if (out) *out = kScenes[scene].lines;
  return kScenes[scene].n;
}

unsigned pkmsvv_guide_load(const char* dir) {
  char path[240];
  if (!path_of(path, dir)) return 0;
  FILE* f = std::fopen(path, "rb");
  if (!f) return 0;
  char buf[64] = {};
  const size_t n = std::fread(buf, 1, sizeof(buf) - 1, f);
  const bool bad = std::ferror(f);
  std::fclose(f);
  const size_t head = std::strlen(kHead);
  if (bad || n <= head || std::memcmp(buf, kHead, head) != 0) return 0;
  unsigned v = 0;
  for (const char* p = buf + head; *p >= '0' && *p <= '9'; ++p) v = v * 10 + unsigned(*p - '0');
  return v & ((1u << GS_COUNT) - 1);
}

bool pkmsvv_guide_mark(const char* dir, int scene) {
  if (scene < 0 || scene >= GS_COUNT) return false;
  char path[240], tmp[260];
  if (!path_of(path, dir)) return false;
  std::snprintf(tmp, sizeof(tmp), "%s.tmp", path);
  const unsigned mask = pkmsvv_guide_load(dir) | (1u << scene);
  FILE* f = std::fopen(tmp, "wb");
  if (!f) return false;
  const bool ok = std::fprintf(f, "%s%u\n", kHead, mask) > 0 && std::fflush(f) == 0;
  if (std::fclose(f) != 0 || !ok) { std::remove(tmp); return false; }
  std::remove(path);   // the 3DS filesystem is not assumed to replace on rename
  if (std::rename(tmp, path) != 0) { std::remove(tmp); return false; }
  return true;
}

}  // namespace ps
