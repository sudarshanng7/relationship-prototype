# G.6.2 — Database Migration, Security and Reproducibility Audit

**Branch:** `feature/annoyance-gif-partner-lifecycle`  
**Functional Baseline:** `G.6.1b` (frozen)  
**Audit Date:** 2026-12-05  
**Local Supabase CLI:** `v2.120.0` (PostgreSQL 17, Deno Edge Runtime `v1.77.4`)

---

## 1. Executive Summary

- **Reproducibility:** All **36 / 36** repository migrations in `supabase/migrations/` replayed cleanly in chronological order inside a fresh isolated database (`g62_replay_audit`) with **0 errors** and **100% public schema equivalence** (tables, columns, function signatures, and RLS policies) against the working local QA database.
- **Backup & Restoration:** Full `pg_dump` backup (`/tmp/g62-snapshot/qa_postgres_backup.sql`, `1.1 MB`) restored cleanly into a separate isolated database (`g62_restore_audit`) with exact QA couple row preservation (`annoyance_reframes=8`, `challenge_memories=1`, `relationship_events=1`, `couple_important_dates=0`).
- **Security Posture:** All **26 / 26** public tables have Row Level Security (`RLS`) enabled, all **35 / 35** public functions configure `SET search_path`, and foreign-couple / private-reflection isolation is verified. Two defense-in-depth hardening items (revoking default `PUBLIC`/`anon` `EXECUTE` privileges on 13 older functions, and recording the 2 manually applied local migrations in `supabase_migrations.schema_migrations`) are documented below.
- **KLIPY Backend Readiness:** `supabase/functions/klipy-gif-proxy/index.ts` is configured with `verify_jwt = true`, server-only `KLIPY_API_KEY`, short-keyword validation, and per-user rate limiting. Credential rotation for the historically exposed key and distributed rate limiting are documented as pre-production deployment requirements.

---

## 2. Complete Migration Inventory & Dependency Order

The repository contains **36** SQL migrations under `supabase/migrations/`. They must be applied in strict timestamp order:

| # | Version | Filename | Local `schema_migrations` | Domain / Dependencies |
|---:|---|---|---:|---|
| 1 | `20261001000000` | `initial_schema.sql` | Recorded | Core `profiles`, `couples`, `couple_members`, `couple_invites`, `relationship_events`, `health_check`, `handle_new_user` |
| 2 | `20261013210000` | `secure_couple_invite_acceptance.sql` | Recorded | `accept_couple_invite` RPC & invite hardening |
| 3 | `20261014154911` | `separate_private_reflections.sql` | Recorded | `event_private_reflections` table & author-only isolation |
| 4 | `20261014155951` | `create_moment_save_function.sql` | Recorded | 7-arg `create_relationship_moment` RPC |
| 5 | `20261014193712` | `restrict_private_reflection_updates.sql` | Recorded | Tightens `event_private_reflections` update RLS |
| 6 | `20261014204124` | `secure_event_visibility_transitions.sql` | Recorded | `set_moment_visibility` RPC (`private` ↔ `shared`) |
| 7 | `20261016100826` | `create_event_perspectives.sql` | Recorded | `event_perspectives` table & `submit_event_perspective` |
| 8 | `20261016101735` | `restrict_perspective_updates.sql` | Recorded | Tightens `event_perspectives` update rules |
| 9 | `20261016144728` | `secure_perspective_resubmission.sql` | Recorded | Hardens perspective resubmission |
| 10 | `20261016152107` | `secure_perspective_withdrawal.sql` | Recorded | `withdraw_event_perspective` RPC |
| 11 | `20261016155850` | `preserve_suspended_perspective_author_access.sql` | Recorded | `suspend_event_perspectives` & author read continuity |
| 12 | `20261016193312` | `require_event_membership_for_reads.sql` | Recorded | Couple membership enforcement on `relationship_events` |
| 13 | `20261020120246` | `require_membership_for_private_reflections.sql` | Recorded | Membership enforcement on `event_private_reflections` |
| 14 | `20261020180334` | `restrict_private_reflection_mutations.sql` | Recorded | Restricts private reflection mutations |
| 15 | `20261110150712` | `create_couple_tasks.sql` | Recorded | `couple_tasks` table, RLS, `supabase_realtime` publication |
| 16 | `20261110163642` | `20261110162235_create_user_partner_profiles.sql` | Recorded | `user_partner_profiles` table & RLS |
| 17 | `20261110163732` | `20261110162242_create_couple_profiles_and_important_dates.sql` | Recorded | `couple_profiles`, `couple_important_dates` & RLS |
| 18 | `20261111115327` | `create_relationship_event_repair_workflow.sql` | Recorded | `relationship_event_repair_responses`, `relationship_event_repair_outcomes`, `submit_repair_response`, `complete_repair_reconnection` |
| 19 | `20261111120442` | `fix_private_reflection_author_policies.sql` | Recorded | Author policy fix on `event_private_reflections` |
| 20 | `20261113182708` | `create_relationship_event_attention_states.sql` | Recorded | `relationship_event_attention_states` & attention RPCs |
| 21 | `20261113205152` | `create_home_activity_receipts.sql` | Recorded | `home_activity_receipts` & `record_home_activity_receipt` |
| 22 | `20261116155443` | `create_friction_moment_relations.sql` | Recorded | `friction_moment_relations`, `friction_repair_memory_suppressions` |
| 23 | `20261117035659` | `enforce_repair_memory_same_category.sql` | Recorded | Same-category constraint trigger for repair memory links |
| 24 | `20261120142831` | `persist_personal_and_couple_images.sql` | Recorded | Profile/couple image columns & storage policies |
| 25 | `20261120172425` | `create_weekly_reflections.sql` | Recorded | `weekly_reflections` table & validation trigger |
| 26 | `20261120182706` | `harden_weekly_reflection_privileges.sql` | Recorded | Revokes `anon` execute on `weekly_reflections_validate` |
| 27 | `20261122145230` | `fix_private_reflections_shared_moments_rls.sql` | Recorded | Shared/private reflection RLS alignment |
| 28 | `20261122174000` | `mobile_alpha_stability_batch2.sql` | Recorded | `annoyance_reframes`, `annoyance_private_notes`, push tokens, notification prefs, 8-arg `create_relationship_moment`, `save_annoyance_reframe`, `get_partner_display_name` |
| 29 | `20261124213000` | `create_challenge_completion_and_memories.sql` | Recorded | `challenge_memories`, `complete_annoyance_challenge`, `get_challenge_memories`, `respond_to_annoyance_challenge` |
| 30 | `20261124222000` | `extend_challenge_rewards_and_outcomes.sql` | Recorded | `fallback_reward`, `challenge_outcome`, `resolve_challenge_outcome` |
| 31 | `20261126230000` | `fix_partner_annoyance_challenges_ambiguity.sql` | Recorded | Fixes column ambiguity in `get_active_partner_annoyance_challenges` |
| 32 | `20261204100000` | `add_gif_metadata_to_annoyance_reframes.sql` | Recorded | Adds `gif_provider`, `gif_id`, `gif_slug`, `gif_media_url`, `gif_preview_url`, `gif_title`, `client_request_id`; updates `save_annoyance_reframe` & `get_active_partner_annoyance_challenges` |
| 33 | `20261204101500` | `add_get_shared_annoyance_challenge_by_id.sql` | Recorded | Adds `get_shared_annoyance_challenge_by_id(p_reframe_id)` (depends on `20261204100000`) |
| 34 | `20261204194500` | `create_garden_growth_acknowledgements.sql` | Recorded | Adds `garden_growth_acknowledgements`, `acknowledge_garden_growth`, `get_garden_discovery_rollout_at` |
| 35 | `20261204220000` | `enable_future_important_date_garden_growth.sql` | **Manual SQL (not in `schema_migrations`)** | Updates `acknowledge_garden_growth` to accept past, present, and future shared important dates (depends on `20261204194500`) |
| 36 | `20261204235500` | `fix_get_challenge_memories_ambiguous_columns.sql` | **Manual SQL (not in `schema_migrations`)** | Fixes PostgreSQL `42702` ambiguous `id`/`couple_id`/`user_id` in `get_challenge_memories` (depends on `20261124213000`) |

---

## 3. Feature-to-Database Alignment

Every production `.from(...)` table reference (22 tables) and `.rpc(...)` call (19 RPCs) in `src/` maps cleanly to an existing, RLS-protected database object:

| Feature Area | Tables Read/Written | RPCs Invoked | Authorization & Idempotency |
|---|---|---|---|
| Auth & Couple Membership | `profiles`, `couples`, `couple_members`, `couple_invites`, `user_partner_profiles`, `couple_profiles` | `accept_couple_invite`, `get_partner_display_name` | Couple membership enforced via RLS & `auth.uid()` |
| Shared & Private Moments | `relationship_events`, `event_private_reflections`, `weekly_reflections` | `create_relationship_moment`, `set_moment_visibility` | Private notes strictly author-only (`author_id = auth.uid()`) |
| Repair & Reconnection | `relationship_event_repair_responses`, `relationship_event_repair_outcomes`, `friction_moment_relations`, `friction_repair_memory_suppressions` | `submit_repair_response`, `complete_repair_reconnection` | Couple-scoped `SECURITY DEFINER` RPCs |
| Home Activity & Attention | `home_activity_receipts`, `relationship_event_attention_states`, `couple_tasks` | `record_home_activity_receipt`, `mark_relationship_event_attention_opened` | Per-user receipts & couple membership checks |
| Annoyance, GIF & Challenge Lifecycle | `annoyance_reframes`, `annoyance_private_notes` | `save_annoyance_reframe`, `get_active_partner_annoyance_challenges`, `get_shared_annoyance_challenge_by_id`, `respond_to_annoyance_challenge`, `complete_annoyance_challenge`, `resolve_challenge_outcome` | `annoyance_private_notes` author-only; `client_request_id` deduplicates retries; repeated completion is idempotent |
| Challenge Memories | `challenge_memories` | `get_challenge_memories` | Couple-member check in `SECURITY DEFINER` RPC; foreign couples receive `Forbidden` |
| Important Dates & Garden | `couple_important_dates`, `garden_growth_acknowledgements` | `acknowledge_garden_growth`, `get_garden_discovery_rollout_at` | Independent per-user discovery acknowledgements; `ON CONFLICT DO NOTHING` idempotency |
| Notifications | `user_device_push_tokens`, `user_notification_preferences` | `register_device_push_token`, `unregister_device_push_token` | User-scoped RLS & `SECURITY DEFINER` RPCs |

---

## 4. Schema Drift & Migration History Findings

1. **Public Schema Equivalence:** Comparing `postgres` vs. a clean 36-migration replay (`g62_replay_audit`) produced **0 diffs** across all tables, columns, function signatures, and RLS policies. There is **no uncaptured schema drift**.
2. **Local `schema_migrations` History Gap (2 manual applies):** `20261204220000` and `20261204235500` are active in local `postgres` and exist as idempotent files in `supabase/migrations/`, but were applied via `psql` rather than `supabase migration up`. For remote deployment (`supabase db push`), both files will apply cleanly in order.
3. **Legacy Function Overload (`create_relationship_moment`):** Two overloads exist in `public` (7-arg from `20261014155951` and 8-arg with `p_custom_category_label` from `20261122174000`). Not breaking today, but the legacy 7-arg overload can be retired in a future additive cleanup migration once all clients pass the 8-arg signature.

---

## 5. Security Audit Findings

- **RLS Coverage:** **26 / 26** public tables have `rowsecurity = true`.
- **`search_path` Hardening:** **35 / 35** public functions explicitly set `search_path`.
- **`RETURNS TABLE(...)` Ambiguity Audit:** Audited all 3 `RETURNS TABLE` functions (`get_active_partner_annoyance_challenges`, `get_shared_annoyance_challenge_by_id`, `get_challenge_memories`). All 3 now use qualified table aliases (`ar.*`, `cm.*`) with zero remaining `42702` ambiguity risks.
- **Private Data Isolation:** Verified live that `annoyance_private_notes` and `event_private_reflections` cannot be read by the other partner or by foreign-couple users, and never appear in shared challenge or Garden RPC payloads.
- **Advisory Findings (Non-Blocking for Local QA; Recommended Hardening Before Public Launch):**
  1. **Default `PUBLIC`/`anon` `EXECUTE` grants on 13 older functions:** Because PostgreSQL grants `EXECUTE` to `PUBLIC` by default, 6 user-facing RPCs (`accept_couple_invite`, `get_active_partner_annoyance_challenges`, `get_partner_display_name`, `get_shared_annoyance_challenge_by_id`, `save_annoyance_reframe`, `suspend_event_perspectives`) and 7 trigger functions still show `anon_exec = true`. All RPCs enforce `auth.uid()` internally, so unauthenticated callers are rejected, but an additive hardening migration revoking `EXECUTE` from `PUBLIC`/`anon` is recommended before production launch.
  2. **`challenge_memories` policy role scope:** Policies on `challenge_memories` target `{public}` rather than `{authenticated}`. Although `auth.uid()` evaluates to `NULL` for `anon`, scoping policies to `TO authenticated` aligns with the rest of the schema.
  3. **Local `supabase db lint --local` note:** Direct host connection to `127.0.0.1:54322` hit Docker Desktop WSL2 `ECONNRESET`; all catalog, privilege, RLS, and PL/pgSQL checks were executed directly inside `supabase_db_relationship-prototype`.

---

## 6. Reproducibility, Backup & Restoration Evidence

Executed via `verify_g62_reproducibility.sh` without modifying or resetting the working QA `postgres` database:
- **Backup created:** `/tmp/g62-snapshot/qa_postgres_backup.sql` (`1.1 MB`, `--no-owner --no-privileges`), alongside full `supabase/` source snapshot in `/tmp/g62-snapshot/supabase/`.
- **Clean 36-migration replay (`g62_replay_audit`):** `36 / 36` passed (`failed=0`), **100% schema equivalence** with working `postgres`, and verified `Authentication required` enforcement on `get_garden_discovery_rollout_at()` and `get_challenge_memories()`.
- **Backup restoration (`g62_restore_audit`):** Restored cleanly with exact QA couple data (`reframes=8`, `memories=1`, `events=1`, `dates=0`).
- **Cleanup:** Both temporary audit databases were dropped immediately on completion; working QA database untouched.

---

## 7. KLIPY Backend Readiness & Remote Deployment Prerequisites

- **Edge Function:** `supabase/functions/klipy-gif-proxy/index.ts` configured in `supabase/config.toml` with `[functions.klipy-gif-proxy] verify_jwt = true`.
- **Required Secret Names (no values exposed):**
  - Server-side Edge Function secret: `KLIPY_API_KEY` (set via `supabase secrets set KLIPY_API_KEY=...`; `SUPABASE_URL` and `SUPABASE_ANON_KEY` are platform-injected).
  - Client-side public env vars: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, optional `EXPO_PUBLIC_GIF_PROVIDER` (`klipy` default; `mock` for isolated tests only).
- **Mandatory Pre-Production Deployment Prerequisites:**
  1. **Rotate historical KLIPY credential:** Because `EXPO_PUBLIC_KLIPY_API_KEY` existed in earlier branch history and local `.env.local` prior to GIF.1, rotate the KLIPY API key before remote deployment and store the new key exclusively as the server-side `KLIPY_API_KEY` secret.
  2. **Distributed rate limiting:** Current per-user rate limiter (`20 req/min`) in `klipy-gif-proxy` is in-memory per Deno isolate; back it with a shared store (e.g., Postgres/Upstash) before multi-region production traffic.
  3. **Remote migration & Edge Function deploy sequence (when approved):**
     1. Take a remote database backup before any push.
     2. Run `supabase db push` to apply all 36 migrations in chronological order (`20261001000000` → `20261204235500`).
     3. Set rotated `KLIPY_API_KEY` secret and run `supabase functions deploy klipy-gif-proxy`.
     4. Verify `401` on unauthenticated calls, `200` on authenticated keyword search, and `0` occurrences of `EXPO_PUBLIC_KLIPY_API_KEY` in client bundles.

---

## 8. Remaining Blockers

- **No technical blockers** prevent reproducible database deployment or local QA continuation.
- **Pre-release operational items (require explicit product-owner approval before remote execution):**
  - KLIPY API key rotation prior to public launch.
  - Optional additive hardening migration to revoke `PUBLIC`/`anon` `EXECUTE` on the 13 legacy functions and scope `challenge_memories` policies to `authenticated`.
  - Remote `supabase db push` and `supabase functions deploy klipy-gif-proxy`.

---

## 9. GIT.2b.1 Addendum — Selective Database Security Integration (2026-12-05)

### Updated Migration Count & Reconciliation
- **Total repository migrations:** **39** (up from 36)
- **Local `supabase_migrations.schema_migrations`:** **39 / 39** reconciled (including `20261204220000`, `20261204235500`, and the 3 new additive migrations below).
- **Isolated replay verification (`git2b1_replay_check`):** **39 / 39** replayed cleanly with `0` errors, `0` anon-executable public functions, and `0` `{public}` policies on `challenge_memories`.

### New Additive Migrations (Adapted from Lineage B)
1. `20261205003000_harden_legacy_function_privileges_and_challenge_memory_roles.sql` *(adapted from `95aa286` / `20261116190000`)*:
   - Revoked `PUBLIC` and `anon` `EXECUTE` on 5 user-facing RPCs (`accept_couple_invite`, `get_active_partner_annoyance_challenges`, `get_partner_display_name`, `get_shared_annoyance_challenge_by_id`, `save_annoyance_reframe`) while preserving `authenticated` `EXECUTE`.
   - Revoked `PUBLIC`, `anon`, and `authenticated` `EXECUTE` on 8 internal trigger functions (`annoyance_reframes_validate`, `friction_moment_relations_*`, `friction_repair_memory_suppressions_*`, `handle_new_user`, `suspend_event_perspectives`).
   - Re-scoped all 4 `challenge_memories` RLS policies from `{public}` to `{authenticated}` and enforced active couple membership on `UPDATE` and `DELETE`.
2. `20261205003500_require_membership_for_relationship_event_deletion.sql` *(adapted from PR #7 Finding 8 / `20261106120000`)*:
   - Updated `relationship_events` `DELETE` and `UPDATE` policies to require active couple membership (`couple_id IN (SELECT private.user_couple_ids())`) in addition to creator identity.
3. `20261205004000_close_perspective_rpc_existence_oracle.sql` *(adapted from PR #7 Finding 5 / `20261105100000`)*:
   - Updated `public.submit_event_perspective(uuid, text)` to authorize active couple membership **before** checking visibility or validating input text, returning a uniform `'Event unavailable'` error for non-existent, private, and foreign-couple events.

### Before / After Authorization Evidence (5-Persona Matrix)

| Security Property | Before GIT.2b.1 | After GIT.2b.1 (Verified Live) |
|---|---|---|
| Public functions executable by `anon` | **13** | **0** (`HTTP 401` on all RPCs) |
| `challenge_memories` policies targeting `{public}` | **4** | **0** (all 4 scoped to `{authenticated}`) |
| Former couple member deleting own prior event | **Allowed** (`creator_id = auth.uid()` only) | **Blocked** (`0` rows deleted; `UPDATE` returns `HTTP 403`) |
| Unrelated user probing `submit_event_perspective` | Distinct errors leaked existence & visibility | Uniform `'Event unavailable'` across shared, private, and non-existent UUIDs |
| Partner A / Partner B permitted workflows | Functional | **All verified PASS** (moments, visibility, perspectives, repair responses, creator reconnection, challenges, memories, Garden acks) |
| Existing regression suites | 176/176 PASS | **176/176 PASS**; QA baseline preserved (`reframes=8, memories=1, events=1, garden_ack=2`) |

### Remaining Limitations
- Concurrent membership-revocation row-lock fencing (`20261108160000` / `20261108180000`) and client privacy revalidation (`D.4`–`D.5`) remain pending for subsequent selective integration steps.
- All 39 migrations are local-only until remote `supabase db push` is explicitly approved.
