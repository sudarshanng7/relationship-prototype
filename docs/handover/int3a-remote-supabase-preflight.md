# INT.3a — Remote Supabase Authentication and Migration Preflight Report

**Repository:** `sudarshanng7/relationship-prototype`  
**Authoritative Branch / Tag:** `feature/annoyance-gif-partner-lifecycle` (`ad194969f6a2927ffd049445b05baf12eebc9dbb`, tag `pg-integration-candidate-v1`)  
**Preflight Mode:** Strictly Read-Only (zero remote writes, zero secret changes, zero deployments)  
**Date:** 2026-12-05

---

## 1. Verified Remote Project Identity

| Property | Verified Value |
|---|---|
| **Project Name** | `relationship-prototype-dev` |
| **Project Ref** | `taxxvpkgzyevrhbytlqi` *(confirmed linked in `supabase/.temp/project-ref` and `.env`)* |
| **Region** | `eu-west-1` (West EU — Ireland) |
| **Status** | `ACTIVE_HEALTHY` |
| **PostgreSQL Engine** | `17.6.1.166` (GA) |
| **Supabase CLI** | `v2.120.0` *(not upgraded)* |

---

## 2. Remote Database Backup & Aggregate Data Evidence

- **Backup Directory (outside repo and `/tmp`):** `/home/kaivlya/purple-garden-snapshots/int3a-remote-backup-20261205/`
  - `remote_schema.sql` (`170 KB`) — `sha256sum -c`: **OK**
  - `remote_data.sql` (`165 KB`, `--data-only --use-copy`) — `sha256sum -c`: **OK**
  - `SHA256SUMS.txt` (`166 B`)
- **Restoration Procedure (if ever needed):** Restore `remote_schema.sql` followed by `remote_data.sql` into a clean PostgreSQL 17 target via `psql -v ON_ERROR_STOP=1` (never run `supabase db reset --linked` on the shared remote project).
- **Existing Remote Aggregate Counts (Non-Sensitive):**
  - `auth.users`: **24**, `public.profiles`: **23**, `public.couples`: **6**, `public.couple_members`: **9**, `public.couple_invites`: **6**
  - `public.relationship_events`: **50**, `public.event_private_reflections`: **31**
  - `public.relationship_event_repair_responses`: **35**, `public.relationship_event_repair_outcomes`: **10**, `public.friction_moment_relations`: **4**
  - `public.annoyance_reframes`: **4**, `public.couple_important_dates`: **1**, `public.weekly_reflections`: **3**, `public.home_activity_receipts`: **40**, `public.couple_tasks`: **2**
  - `public.user_device_push_tokens`: **2**, `public.user_notification_preferences`: **2**, `public.shared_moment_notification_deliveries`: **6**
  - `storage.buckets`: **1**, `storage.objects`: **4**

---

## 3. Migration History & Schema Compatibility Assessment

- **Local repository migrations:** **39** (`20261001000000` → `20261205004000`)
- **Remote applied migrations:** **28** (`20261001000000_initial_schema.sql` → `20261122174000_mobile_alpha_stability_batch2.sql`) — **100% exact prefix match**, **0 divergent migrations**, **0 reconciliation/repair needed**.
- **ROS-03C Compatibility Check:** `public.event_repair_states` is **NOT present** on remote (`false`). Remote has the exact **24** Lineage A public tables matching migrations 1–28. The 2 new tables to be added by pending migrations are `public.challenge_memories` and `public.garden_growth_acknowledgements`.

### Exact Pending Migration Inventory (11 Migrations — Dry-Run Verified)

Confirmed via `npx supabase db push --linked --dry-run` (`exit code 0`, `upToDate: false`, `dryRun: true`):

| Order | Migration File | Purpose | Backward Compatibility w/ Deployed APKs |
|---:|---|---|---|
| 1 | `20261124213000_create_challenge_completion_and_memories.sql` | Adds `challenge_memories` table & completion RPCs | Additive (safe) |
| 2 | `20261124222000_extend_challenge_rewards_and_outcomes.sql` | Adds nullable `fallback_reward`, `challenge_outcome`, `resolve_challenge_outcome` | Additive nullable columns (safe) |
| 3 | `20261126230000_fix_partner_annoyance_challenges_ambiguity.sql` | Fixes column ambiguity in partner challenge RPC | Non-breaking fix (safe) |
| 4 | `20261204100000_add_gif_metadata_to_annoyance_reframes.sql` | Adds nullable `gif_*` & `client_request_id` columns; `DEFAULT NULL` params on `save_annoyance_reframe` | Additive w/ defaults (safe for v0.1.0/v0.1.1 APKs) |
| 5 | `20261204101500_add_get_shared_annoyance_challenge_by_id.sql` | Adds `get_shared_annoyance_challenge_by_id` RPC | Additive (safe) |
| 6 | `20261204194500_create_garden_growth_acknowledgements.sql` | Adds `garden_growth_acknowledgements` & discovery RPCs | Additive (safe) |
| 7 | `20261204220000_enable_future_important_date_garden_growth.sql` | Enables past/present/future shared important-date ack | Additive behavior (safe) |
| 8 | `20261204235500_fix_get_challenge_memories_ambiguous_columns.sql` | Fixes `42702` ambiguous column in `get_challenge_memories` | Non-breaking fix (safe) |
| 9 | `20261205003000_harden_legacy_function_privileges_and_challenge_memory_roles.sql` | Revokes `PUBLIC`/`anon` `EXECUTE` on 13 legacy functions; scopes `challenge_memories` to `authenticated` | Safe (all APK calls are authenticated) |
| 10 | `20261205003500_require_membership_for_relationship_event_deletion.sql` | Requires active couple membership for `relationship_events` DELETE/UPDATE | Safe (blocks only former members) |
| 11 | `20261205004000_close_perspective_rpc_existence_oracle.sql` | Closes existence/visibility oracle in `submit_event_perspective` | Safe (uniform `'Event unavailable'`) |

---

## 4. Remote Edge Function Inventory & KLIPY Deployment Readiness

- **Currently Deployed Remote Edge Functions (1):**
  - `send-shared-moment-notification` (`v1`, `ACTIVE`, `verify_jwt: true`)
- **Remote Secrets Present (names only):** `SUPABASE_ANON_KEY`, `SUPABASE_DB_URL`, `SUPABASE_JWKS`, `SUPABASE_PUBLISHABLE_KEYS`, `SUPABASE_SECRET_KEYS`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL`.
- **KLIPY Readiness Findings:**
  - `klipy-gif-proxy` is **not yet deployed** remotely.
  - `KLIPY_API_KEY` is **not yet configured** in remote Edge Function secrets.
  - **Mandatory Security Prerequisite (Credential Rotation):** Rotate the historically exposed KLIPY API key before setting `KLIPY_API_KEY` on remote Supabase so the legacy key is invalidated.
  - **Rate Limiting Assessment:** The current in-memory sliding-window rate limiter (`20 req/min/user`) in `klipy-gif-proxy` is sufficient for **internal/dev beta testing** on `relationship-prototype-dev`, where traffic runs on low isolate counts. Before **public production launch**, migrate rate limiting to a shared store (e.g., Postgres or Redis/Upstash) to guarantee quota enforcement across multiple Deno isolates.

---

## 5. Blockers & Recommended INT.3b Execution Plan (Pending Explicit Approval)

### Blockers
- **Technical / Schema Blockers:** **None.** All 11 pending migrations dry-run cleanly with zero conflicts, zero data loss, and full backward compatibility with deployed APKs.
- **Operational Prerequisites:**
  1. Explicit product-owner approval to execute remote `supabase db push --linked`.
  2. Rotated `KLIPY_API_KEY` provisioned securely by the user via `npx supabase secrets set KLIPY_API_KEY=...` (never in chat) prior to enabling live remote KLIPY calls.

### Recommended INT.3b Sequence
1. Apply the 11 pending migrations via `npx supabase db push --linked` (preserving all existing remote data).
2. Verify `npx supabase migration list --linked` shows **39 / 39** local-to-remote parity and confirm `0` anon-executable public functions remotely.
3. User sets rotated `KLIPY_API_KEY` via `npx supabase secrets set` in their WSL terminal.
4. Deploy `npx supabase functions deploy klipy-gif-proxy --project-ref taxxvpkgzyevrhbytlqi` (with `verify_jwt = true`).
5. Verify remote `klipy-gif-proxy` returns `HTTP 401` without JWT and `HTTP 200` (`<= 5` GIFs, zero secret leakage) with a valid authenticated session.
