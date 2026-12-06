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
  if (nums.empty()) return nullptr;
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
