# Online 3.0 legacy save migration (development only)

Owner decision: let existing Google players keep their old progress, without replacing or deleting their legacy profile. Source Firebase project is pkmsvv-b84d2; destination is an explicitly configured new pkmsvv-* Firebase project. Do not deploy to the existing origin or Cloudflare.

## Implemented in this checkpoint
- Server-only functions in scripts/online-beta-legacy-migration.cjs, no HTTP route or deployment.
- Two independently verified Google ID tokens (revocation checked) and the same linked Google provider subject. Firebase UIDs may differ across projects. Never trust submitted UID/email or a browser-supplied save.
- Read the existing Firestore saves/{uid} document only. Preview is read-only, reports counts and source schema version, and does not return sensitive save contents.
- Explicit consent AND a trusted server-side write enable flag needed to write. A destination transaction creates the new save, exact legacy backup, immutable destination migration receipt and source claim together. Existing destination or conflicting receipts stop the migration. Backup/receipt/claim are server-only collections (existing catch-all rules deny client access; verify with emulator before rollout).
- Preserve game data, old schema version, moderation flag, unknown JSON fields, chapter receipts, ledgers, currency, ownership and progress exactly; drop only stale _webSession from the destination. Do not change the original starter or give items/rewards in this transfer. Runtime 3.0 migration/onboarding (including canonical story Pikachu) must be independently verified on actual game bundles. No fake completion flags or automatic currency conversions.
- Source remains unchanged; snapshot is a one-time fork, not sync. The user should manually save and stop playing old Online before consenting; subsequent old-server activity will not follow automatically. If the target already has progress, no automatic merge. Account deletion/receipt retention must be reviewed before launch; deleted target saves are not automatically reimported.

## QA and rollout gates
1. Run node --test tests/online-beta-config.test.cjs tests/online-beta-legacy-migration.test.cjs. Mock tests cover malformed/oversize data, exact preservation, identity binding, same user with distinct Firebase UIDs, atomic failure, concurrent retries, deletion replay and refusal to overwrite.
2. These tests use synthetic data and simulated Firestore; they do not prove Firebase permissions, runtime migration or compatibility of actual legacy saves. Validate with pinned production source and current 3.0 Online candidate; inspect source schema version and all receipts, compare real browser before/after, preserve original partner, verify chapter and achievement reward idempotency, test old-vs-new cloud sessions, rules, size and write errors.
3. New dedicated Firebase project, source read-only service account with minimum Auth lookup and Firestore get permissions, separate target credentials, restricted migration access. Both apps must be created in trusted server code; tokens must never be logged or stored; consent and write enable are server-controlled, not request booleans. Backups need retention policy and privacy review. No real data in repository or CI logs.
4. Run emulator security and transactional tests, then a single owner-approved test account, before inviting players. Existing source server hosting, rules, accounts and writes remain untouched. Do not publish 3.0 just because the migration unit tests pass.

No live user data read, migrated or deployed by this checkpoint.
