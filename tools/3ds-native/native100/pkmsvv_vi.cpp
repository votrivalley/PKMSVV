#include "core/pkmsvv_vi.h"

#include <cctype>
#include <string>
#include <unordered_map>
#include <vector>

namespace ps {
namespace {

const std::unordered_map<std::string, const char*>& table() {
  static const std::unordered_map<std::string, const char*> kMap = [] {
    std::unordered_map<std::string, const char*> m;
    for (int i = 0; i < kViDictCount; ++i) m.emplace(kViDict[i].en, kViDict[i].vi);
    return m;
  }();
  return kMap;
}

// A number is digits optionally followed by groups like ",000" or ".5".
bool is_digit(char c) { return c >= '0' && c <= '9'; }

}  // namespace

const char* pkmsvv_vi_lookup(const char* english) {
  if (!english) return nullptr;
  const auto& m = table();
  const auto it = m.find(english);
  return it == m.end() ? nullptr : it->second;
}

// "Kyurem is enraged!" and "A shiny Kyurem was waiting in the rift!": the table keeps these with {x} where
// the species name goes. Try one to three words at the start, or right after "A shiny ", as the name.
static const char* by_name(const char* english) {
  static std::unordered_map<std::string, std::string> cache;
  const std::string text(english);
  const bool shiny = text.compare(0, 8, "A shiny ") == 0;
  const size_t head = shiny ? 8 : 0;
  size_t end = head;
  for (int words = 1; words <= 3; ++words) {
    end = text.find(' ', end == head ? head : end + 1);
    if (end == std::string::npos) return nullptr;
    const std::string name = text.substr(head, end - head);
    if (name.empty() || !std::isupper(static_cast<unsigned char>(name[0]))) return nullptr;
    const std::string key = text.substr(0, head) + "{x}" + text.substr(end);
    const char* vi = pkmsvv_vi_lookup(key.c_str());
    if (!vi) continue;
    std::string out;
    for (const char* p = vi; *p;) {
      if (p[0] == '{' && p[1] == 'x' && p[2] == '}') { out += name; p += 3; } else out += *p++;
    }
    if (cache.size() > 2000) cache.clear();
    return cache.emplace(text, out).first->second.c_str();
  }
  return nullptr;
}

const char* pkmsvv_vi_tr(const char* english) {
  if (!english || !*english) return nullptr;
  if (const char* exact = pkmsvv_vi_lookup(english)) return exact;
  // Turn every number into {x} and remember them.
  std::string key;
  std::vector<std::string> nums;
  for (const char* p = english; *p;) {
    if (is_digit(*p)) {
      std::string n;
      while (is_digit(*p)) n += *p++;
      while ((*p == ',' || *p == '.') && is_digit(p[1])) {
        n += *p++;
        while (is_digit(*p)) n += *p++;
      }
      nums.push_back(n);
      key += "{x}";
    } else {
      key += *p++;
    }
  }
  if (nums.empty()) return by_name(english);
  const char* vi = pkmsvv_vi_lookup(key.c_str());
  if (!vi) return nullptr;
  std::string out;
  size_t used = 0;
  for (const char* p = vi; *p;) {
    if (p[0] == '{' && p[1] == 'x' && p[2] == '}') {
      if (used >= nums.size()) return nullptr;
      out += nums[used++];
      p += 3;
    } else {
      out += *p++;
    }
  }
  if (used != nums.size()) return nullptr;
  static std::unordered_map<std::string, std::string> cache;
  if (cache.size() > 2000) cache.clear();
  return cache.emplace(english, out).first->second.c_str();
}

}  // namespace ps
