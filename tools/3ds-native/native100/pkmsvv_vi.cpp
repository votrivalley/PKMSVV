#include "core/pkmsvv_vi.h"

#include <cctype>
#include <string>
#include <unordered_map>
#include <unordered_set>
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

// Move names stay in English (the player asked for them back), also when they fill a template.
static std::unordered_set<std::string>& kept_english() {
  static std::unordered_set<std::string> s;
  return s;
}
void pkmsvv_vi_keep(const char* english) {
  if (english && *english) kept_english().insert(english);
}

const char* pkmsvv_vi_lookup(const char* english) {
  if (!english || kept_english().count(english)) return nullptr;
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

// Any other text built from a template ("{x}-type attacks deal no damage"): the template with the most
// fixed text wins; what fills each slot is translated if the table has it (type names), else kept.
static const char* by_pattern(const char* english) {
  struct Pat { std::vector<std::string> lit; const char* vi; size_t fixed; };
  static const std::vector<Pat> pats = [] {
    std::vector<Pat> out;
    for (int i = 0; i < kViDictCount; ++i) {
      const std::string en = kViDict[i].en;
      if (en.find("{x}") == std::string::npos) continue;
      Pat p{{}, kViDict[i].vi, 0};
      size_t from = 0, at;
      while ((at = en.find("{x}", from)) != std::string::npos) { p.lit.push_back(en.substr(from, at - from)); from = at + 3; }
      p.lit.push_back(en.substr(from));
      for (const auto& l : p.lit) p.fixed += l.size();
      if (p.fixed >= 8) out.push_back(p);   // (shorter ones would match almost anything)
    }
    return out;
  }();
  static std::unordered_map<std::string, std::string> cache;
  const std::string text(english);
  const auto done = cache.find(text);
  if (done != cache.end()) return done->second.empty() ? nullptr : done->second.c_str();
  const Pat* best = nullptr;
  std::vector<std::string> fill, got;
  for (const Pat& p : pats) {
    if (best && p.fixed <= best->fixed) continue;
    const std::string &head = p.lit.front(), &tail = p.lit.back();
    if (text.size() < p.fixed || text.compare(0, head.size(), head) != 0 || text.compare(text.size() - tail.size(), tail.size(), tail) != 0) continue;
    got.clear();
    size_t at = head.size();
    const size_t end = text.size() - tail.size();
    bool ok = true;
    for (size_t k = 1; k + 1 < p.lit.size() && ok; ++k) {
      const size_t next = p.lit[k].empty() ? std::string::npos : text.find(p.lit[k], at + 1);
      if (next == std::string::npos || next + p.lit[k].size() > end) { ok = false; break; }
      got.push_back(text.substr(at, next - at));
      at = next + p.lit[k].size();
    }
    if (!ok || at >= end) continue;
    got.push_back(text.substr(at, end - at));
    for (const auto& g : got) ok = ok && g.size() <= 40;   // a slot holds a name or a number, not a sentence
    if (ok) { best = &p; fill = got; }
  }
  if (cache.size() > 2000) cache.clear();
  std::string out;
  if (best) {
    size_t used = 0;
    for (const char* v = best->vi; *v;) {
      if (v[0] == '{' && v[1] == 'x' && v[2] == '}' && used < fill.size()) {
        const char* t = pkmsvv_vi_lookup(fill[used].c_str());
        out += t ? std::string(t) : fill[used];
        ++used; v += 3;
      } else out += *v++;
    }
    if (used != fill.size()) out.clear();
  }
  const auto it = cache.emplace(text, out).first;
  return it->second.empty() ? nullptr : it->second.c_str();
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
  if (nums.empty()) {
    const char* named = by_name(english);
    return named ? named : by_pattern(english);
  }
  const char* vi = pkmsvv_vi_lookup(key.c_str());
  if (!vi) return by_pattern(english);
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
