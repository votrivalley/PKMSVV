// pkmsvv_webimport.cpp - see the header.
#include "core/pkmsvv_webimport.h"

#include "core/websave.h"

namespace ps {

bool webimport_merge(const std::string& file_text, const Json& mine, int64_t now_ms, Json& merged, std::string& why) {
  Json root;
  if (file_text.empty() || !root.parse(file_text) || !root.is_obj()) { why = "File không phải JSON"; return false; }
  const Json& body = (root.has("save") && root["save"].is_obj()) ? root["save"] : root;
  if (!body["stats"].is_obj() || !body["owned"].is_obj()) { why = "Không phải file save của game Web"; return false; }
  const Json remote = web::migrate(body, "", now_ms, false);
  const Json local = web::migrate(mine, "", now_ms, false);
  Json joined = web::merge_safe(local, remote, now_ms);
  std::string what;
  if (web::loses_progress(local, joined, what)) { why = "Gộp sẽ làm mất: " + what; return false; }
  merged = std::move(joined);
  return true;
}

}  // namespace ps
