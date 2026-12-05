# INT.3b.1 — Remote Database Synchronization Report

**Repository:** `sudarshanng7/relationship-prototype`  
**Authoritative Checkpoint:** `feature/annoyance-gif-partner-lifecycle` (`ad194969f6a2927ffd049445b05baf12eebc9dbb`, tag `pg-integration-candidate-v1`)  
**Target Remote Project:** `relationship-prototype-dev` (`taxxvpkgzyevrhbytlqi`, West EU — Ireland, PostgreSQL `17.6.1.166`)  
**Execution Date:** 2026-12-05  
**Result:** **SUCCESS — 39 / 39 migrations synchronized, 0 pending, 100% existing remote data preserved**

---

## 1. Pre-Migration Safeguards & Isolated Rehearsal

- **Verified Remote Backup:** `/home/kaivlya/purple-garden-snapshots/int3a-remote-backup-20261205/` (`remote_schema.sql` 170 KB, `remote_data.sql` 165 KB, `sha256sum -c SHA256SUMS.txt` = **OK**).
- **Isolated Rehearsal (`int3b1_remote_rehearsal`):** Restored `remote_schema.sql` + `remote_data.sql` into a disposable local Postgres 17 database and applied all **11** pending migrations with `ON_ERROR_STOP=1`:
  - All **11 / 11** migrations succeeded with **0 errors**.
  - Aggregate counts identical pre/post rehearsal (`users=24, couples=6, events=50, reframes=4, dates=1`).
  - Disposable rehearsal database dropped immediately after verification.

---

## 2. Remote Migrations Applied (`npx supabase db push --linked --yes`)

Applied in strict chronological order (zero historical edits, zero resets, zero history repairs):

1. `20261124213000_create_challenge_completion_and_memories.sql`
2. `20261124222000_extend_challenge_rewards_and_outcomes.sql`
3. `20261126230000_fix_partner_annoyance_challenges_ambiguity.sql`
4. `20261204100000_add_gif_metadata_to_annoyance_reframes.sql`
5. `20261204101500_add_get_shared_annoyance_challenge_by_id.sql`
6. `20261204194500_create_garden_growth_acknowledgements.sql`
7. `20261204220000_enable_future_important_date_garden_growth.sql`
8. `20261204235500_fix_get_challenge_memories_ambiguous_columns.sql`
9. `20261205003000_harden_legacy_function_privileges_and_challenge_memory_roles.sql`
10. `20261205003500_require_membership_for_relationship_event_deletion.sql`
11. `20261205004000_close_perspective_rpc_existence_oracle.sql`

---

## 3. Post-Migration Synchronization & Row Preservation Evidence

- **Subsequent Dry-Run (`npx supabase db push --linked --dry-run`):** `{"upToDate":true,"dryRun":true,"migrations":[],"message":"Remote database is up to date."}` (**39 / 39** applied, **0** pending).
- **Remote Public Tables:** Increased from **24 → 26** with exact expected additions: `public.challenge_memories` (`true`) and `public.garden_growth_acknowledgements` (`true`).
- **Existing Edge Function Status:** `send-shared-moment-notification` remains `ACTIVE` (`v1`, `verify_jwt: true`).

### Pre vs. Post Aggregate Row Counts (100% Exact Preservation)

| Table | Pre-Migration | Post-Migration | Delta |
|---|---:|---:|---:|
| `auth.users` | 24 | 24 | 0 |
| `public.profiles` | 23 | 23 | 0 |
| `public.couples` | 6 | 6 | 0 |
| `public.couple_members` | 9 | 9 | 0 |
| `public.couple_invites` | 6 | 6 | 0 |
| `public.relationship_events` | 50 | 50 | 0 |
| `public.event_private_reflections` | 31 | 31 | 0 |
| `public.relationship_event_repair_responses` | 35 | 35 | 0 |
| `public.relationship_event_repair_outcomes` | 10 | 10 | 0 |
| `public.friction_moment_relations` | 4 | 4 | 0 |
| `public.annoyance_reframes` | 4 | 4 | 0 |
| `public.couple_important_dates` | 1 | 1 | 0 |
| `public.weekly_reflections` | 3 | 3 | 0 |
| `public.home_activity_receipts` | 40 | 40 | 0 |
| `public.couple_tasks` | 2 | 2 | 0 |
| `public.user_device_push_tokens` | 2 | 2 | 0 |
| `public.user_notification_preferences` | 2 | 2 | 0 |
| `public.shared_moment_notification_deliveries` | 6 | 6 | 0 |
| `storage.buckets` / `storage.objects` | 1 / 4 | 1 / 4 | 0 / 0 |

---

## 4. Remote Security Verification

Executed read-only against `https://taxxvpkgzyevrhbytlqi.supabase.co/rest/v1/`:
- **Anonymous RPC restrictions (D.1 / D.3):**
  - `get_partner_display_name` → `HTTP 401`
  - `accept_couple_invite` → `HTTP 401`
  - `get_active_partner_annoyance_challenges` → `HTTP 401`
  - `get_shared_annoyance_challenge_by_id` → `HTTP 401`
  - `submit_event_perspective` → `HTTP 401`
  - `get_challenge_memories` → `HTTP 401`
  - `acknowledge_garden_growth` → `HTTP 401`
- **Anonymous table RLS (`challenge_memories`):** `SELECT` → `0 rows` (all 4 policies scoped to `{authenticated}`).
- **Backward Compatibility:** Existing `annoyance_reframes` rows (4) and repair/reconnection records (35/10) preserved intact; all new `save_annoyance_reframe` parameters default to `NULL`.

---

## 5. Remaining Limitations & Next Step (INT.3b.2)

- **`klipy-gif-proxy` Edge Function** is intentionally not deployed yet; `KLIPY_API_KEY` has not been set remotely (requires rotated KLIPY credential set by user via `npx supabase secrets set` before **INT.3b.2**).
- Local services (`http://localhost:8081/`, local Supabase, local `klipy-gif-proxy`) and local QA records remain completely intact.
- Documentation files created in INT.3a/INT.3b.1 (`int3a-remote-supabase-preflight.md`, `int3b1-remote-database-synchronization.md`) remain uncommitted pending explicit commit instruction.
