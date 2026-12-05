# INT.3c — Remote Frontend and Backend Integration Acceptance

- **Date**: 2026-12-05
- **Repository**: `sudarshanng7/relationship-prototype`
- **Authoritative Branch**: `feature/annoyance-gif-partner-lifecycle`
- **Integration Checkpoint**: `pg-integration-candidate-v1` (commit `ad194969f6a2927ffd049445b05baf12eebc9dbb`)
- **Target Remote Supabase Project**: `relationship-prototype-dev` (`taxxvpkgzyevrhbytlqi`, West EU — Ireland, `39/39` migrations applied, both Edge Functions `ACTIVE`)
- **Overall Status**: **PASS (Web + Remote Backend / Edge Functions)** — Native mobile device acceptance remains **NOT VERIFIED** (out of web preview scope).

---

## 1. Isolated Remote-Connected Web Preview (`localhost:8082`)

An isolated production web export was built from the committed checkpoint (`ad19496`) into `/tmp/int3c-dist-remote` using `EXPO_NO_DOTENV=1 --clear` so `.env.local` remained untouched and did not override remote environment variables.

| Verification Check | Result | Evidence |
|---|---|---|
| Remote preview endpoint | **PASS** | `http://localhost:8082/` → `HTTP 200` |
| Local preview preserved | **PASS** | `http://localhost:8081/` → `HTTP 200`; `.env.local` unmodified |
| Local Supabase & local KLIPY proxy preserved | **PASS** | `./scripts/dev-health-check.sh` 3/3 `UP` (`HTTP 200`) |
| Client bundle targets remote Supabase exclusively | **PASS** | Static audit (25 exported files): `taxxvpkgzyevrhbytlqi.supabase.co` present (`1` entry JS hit); `127.0.0.1:54321` / `localhost:54321` = `0` hits |
| Zero secrets / service-role keys in client bundle | **PASS** | `KLIPY_API_KEY` value = `0` hits; `SUPABASE_SERVICE_ROLE` = `0` hits; no `sb_secret_*` key value (only `@supabase/supabase-js` SDK prefix validator) |
| Zero direct client calls to `api.klipy.com` | **PASS** | `api.klipy.com` = `0` hits in bundle; `klipy-gif-proxy` present; `EXPO_PUBLIC_GIF_PROVIDER=klipy` |
| Live browser network origin audit (`localhost:8082`) | **PASS** | `98` requests to `taxxvpkgzyevrhbytlqi.supabase.co`, `0` requests to `127.0.0.1:54321`, `0` direct requests to `api.klipy.com`, `1` `klipy-gif-proxy` call (`HTTP 200`), `12` `static.klipy.com` image loads, `0` console errors, `0` page errors |

---

## 2. Authenticated Remote KLIPY Verification (Closes INT.3b.2 Gap)

Tested against `https://taxxvpkgzyevrhbytlqi.supabase.co/functions/v1/klipy-gif-proxy` using a live authenticated remote JWT (Partner A) and limited requests to respect provider quota.

| Check | Status | HTTP | Latency | Evidence |
|---|---|---|---|---|
| Unauthenticated request (no JWT) | **PASS** | `401` | 82 ms | `{"error":"Authentication required."}` |
| Invalid JWT format | **PASS** | `401` | 48 ms | `UNAUTHORIZED_INVALID_JWT_FORMAT` |
| Authenticated `search` recommendations (`q="playful dance"`, `perPage=5`, `isManual=false`) | **PASS** | `200` | 487 ms | `5` items, all `https://static.klipy.com/...`, `source: "klipy"`, `hasMock: false` (e.g. `mint-playful-dance--kzCMtFo8S`) |
| Authenticated `trending` (`perPage=5`, `isManual=true`) | **PASS** | `200` | 780 ms | `5` items, all `https://static.klipy.com/...`, `source: "klipy"`, `hasMock: false` (e.g. `friday-friyay-5`) |
| Authenticated manual `search` (`q="happy hug"`, `perPage=8`, `isManual=true`) | **PASS** | `200` | 446 ms | `8` items, all `https://static.klipy.com/...`, `source: "klipy"`, `hasMock: false` (e.g. `hug-556--k2oY1UVXJ`) |
| Authenticated empty / no-match search (`q="zzzqxjkvmbnpw99887766"`) | **PASS** | `200` | 345 ms | `0` items, `hasMock: false` (graceful empty state; zero silent mock substitution) |
| Narrative / long-input privacy guard (21-word input) | **PASS** | `400` | 101 ms | `"Search must be a short keyword phrase (1–8 words, max 100 characters)."` |
| Returned media URL reachability (`HEAD https://static.klipy.com/...`) | **PASS** | `200` | — | `content-type: image/gif` |
| Live frontend GIF rendering (`/gif-discovery` on `localhost:8082`) | **PASS** | `200` | — | `12/12` `static.klipy.com` `<img>` elements rendered with `complete === true && naturalWidth > 0` |
| Per-user rate limiting (`20 req / 60s` → `429`) | **NOT VERIFIED (Live Burst)** | — | — | Code-verified in `supabase/functions/klipy-gif-proxy/index.ts` (in-memory per-isolate sliding window returning `429` with `{ items: [], rateLimited: true }`); live 21-request burst intentionally skipped to avoid unnecessary provider quota consumption |

---

## 3. Authenticated Remote Journeys (Frontend + Database)

Executed with three user-authorized, clearly identifiable temporary synthetic accounts (`int3c.qa.partner.a.*@example.com`, `int3c.qa.partner.b.*@example.com`, `int3c.qa.unrelated.c.*@example.com`) and exclusively fictional data.

| Journey | Status | Remote Database / RPC Evidence | Live Frontend (`localhost:8082`) Evidence |
|---|---|---|---|
| **Login & Session Persistence** | **PASS** | Active JWT sessions issued by remote Auth (`taxxvpkgzyevrhbytlqi.supabase.co`) | Signed in as Partner A via login form; session persisted across `page.reload()` (`sessionPersisted: true`) |
| **Partner Connection** | **PASS** | Partner A created couple (`couples.insert`) & invite (`couple_invites`); Partner B joined via `accept_couple_invite`; `couple_members` count = `2` | Connected couple context loaded across `/events`, `/garden`, `/profile` |
| **Home & Moments + Private Reflection** | **PASS** | Shared positive moment created via `create_relationship_moment` with private reflection; Partner A reads own private reflection (`1`); Partner B reads shared moment (`1`) and `0` private reflections; Unrelated C reads `0` | `/events` loaded shared couple moments from remote Supabase |
| **Repair & Reconnection** | **PASS** | Shared friction moment progressed through `submit_repair_response` (`arrival: heard`, `settlement: ready` for A & B) and `complete_repair_reconnection` (`takeaway_tag: feeling_heard`) | `/events` displayed friction moment with `Reconnected` status |
| **Annoyance Reframe + Real Remote KLIPY + Challenge Lifecycle** | **PASS** | Real `static.klipy.com` GIF saved via `save_annoyance_reframe` (`p_include_reframe_with_partner: false`); Partner B retrieved via `get_active_partner_annoyance_challenges` with real GIF URL, `reframe_text` masked (`null`), and `0` private notes leaked; Partner B accepted (`respond_to_annoyance_challenge`) and completed (`complete_annoyance_challenge`, reaction `"That felt good"`) | `/gif-discovery` loaded `12/12` live remote `static.klipy.com` GIFs via `klipy-gif-proxy` (`HTTP 200`) |
| **Challenge Memory Persistence** | **PASS** | Both Partner A and Partner B called `get_challenge_memories` with **0 Postgres errors** (confirming `20261204235500` `42702` fix live on remote) and retrieved the persisted memory (`1` row each) | Reflected in remote `/garden` (`Memory 1 of 4` alongside positive moment, reconnection, and future date) |
| **Important Dates (Future Date)** | **PASS** | Inserted `2027-06-15` using least-privilege client columns (`couple_id`, `label`, `event_date`); DB set `created_by = Partner A` (direct client write to `created_by` correctly rejected by column-level grant); Partner B reads `1`, Unrelated C reads `0` | Counted in remote `/garden` care history (confirming `20261204220000` live on remote) |
| **Garden Growth & Independent Acknowledgements** | **PASS** | Partner A acknowledged `completed_challenge` and `important_date` (`aAckCount: 2`) while Partner B still had `0` acknowledgements; Partner B then acknowledged `completed_challenge` independently (`bAckAfterCount: 1`); Unrelated C denied (`"Garden element unavailable"`, `0` rows) | `/garden` rendered live remote `Shared Garden` with all 4 care memories (`Memory 1 of 4`) |

---

## 4. Cross-User Privacy & Membership-Loss Verification

| Security / Privacy Control | Status | Evidence |
|---|---|---|
| Unrelated User C isolation across couple tables | **PASS** | `0` rows returned for `relationship_events`, `couple_important_dates`, `challenge_memories`, `garden_growth_acknowledgements`; `get_challenge_memories` denied (`"Forbidden: not a member of this couple"`); `acknowledge_garden_growth` denied (`"Garden element unavailable"`) |
| Non-existence-leaking perspective RPC (`GIT.2b.1` D.3) | **PASS** | Unrelated User C calling `submit_event_perspective` returned identical `"Event unavailable"` for both a real Partner A-B event UUID and a nonexistent UUID |
| Shared `relationship_events` delete protection (`GIT.2b.1` D.2) | **PASS** | Unrelated User C `DELETE` on Partner A-B's shared friction moment deleted `0` rows |
| Private reflection & annoyance private note isolation | **PASS** | Partner B read `0` rows from `event_private_reflections` and `annoyance_private_notes` authored by Partner A; `reframe_text` masked (`null`) when `include_reframe_with_partner = false` |
| Live membership-loss revocation (Backend RLS + Frontend UI `GIT.2b.2` D.4) | **PASS** | Partner B confirmed seeing shared moments on `localhost:8082/events` (`seesSharedBefore: true`). After revoking Partner B's `couple_members` row: (1) reloading `localhost:8082/events` cleared stale shared moments (`seesSharedAfter: false`, `frontendClearedStaleSharedData: true`); (2) remote RLS immediately returned `0` rows on `relationship_events` & `couple_important_dates` and denied `get_challenge_memories` (`"Forbidden: not a member of this couple"`) |

---

## 5. Temporary QA Cleanup & Remote Data Preservation

### Cleanup Executed
All three temporary synthetic accounts and their single temporary couple (`417422f5-ec6c-4c98-8a30-1cc66229f6cc`) were removed cleanly in a single atomic transaction via the authenticated linked Supabase CLI (`npx supabase db query --linked`), double-guarded by exact UUIDs and synthetic email prefix `int3c.qa.%@example.com`, without retrieving or exposing service-role credentials. Temporary local state file `/tmp/int3c-qa-state.json` was also deleted. **No manual Supabase Dashboard cleanup is required.**

Removed temporary synthetic identifiers:
- Couple: `417422f5-ec6c-4c98-8a30-1cc66229f6cc`
- Partner A: `19efd868-1ce8-4fb6-a612-aaac6233f6fc` (`int3c.qa.partner.a.1796433356625@example.com`)
- Partner B: `d8bb62da-695f-4cf9-8920-08730cc5eb57` (`int3c.qa.partner.b.1796433356625@example.com`)
- Unrelated User C: `f0ff141b-854b-48b3-a4e4-c9601da42482` (`int3c.qa.unrelated.c.1796433356625@example.com`)

### 27-Table Remote Data Preservation Proof

| Table | Pre-Test Baseline | Post-Cleanup Count | Preserved |
|---|---:|---:|---|
| `auth.users` | 24 | 24 | **PASS (Exact)** |
| `profiles` | 23 | 23 | **PASS (Exact)** |
| `couples` | 6 | 6 | **PASS (Exact)** |
| `couple_members` | 9 | 9 | **PASS (Exact)** |
| `couple_invites` | 6 | 6 | **PASS (Exact)** |
| `couple_profiles` | 2 | 2 | **PASS (Exact)** |
| `couple_important_dates` | 1 | 1 | **PASS (Exact)** |
| `couple_tasks` | 2 | 2 | **PASS (Exact)** |
| `relationship_events` | 50 | 50 | **PASS (Exact)** |
| `event_private_reflections` | 31 | 31 | **PASS (Exact)** |
| `event_perspectives` | 0 | 0 | **PASS (Exact)** |
| `relationship_event_attention_states` | 8 | 8 | **PASS (Exact)** |
| `relationship_event_repair_responses` | 35 | 35 | **PASS (Exact)** |
| `relationship_event_repair_outcomes` | 10 | 10 | **PASS (Exact)** |
| `friction_moment_relations` | 4 | 4 | **PASS (Exact)** |
| `friction_repair_memory_suppressions` | 0 | 0 | **PASS (Exact)** |
| `annoyance_reframes` | 4 | 4 | **PASS (Exact)** |
| `annoyance_private_notes` | 0 | 0 | **PASS (Exact)** |
| `challenge_memories` | 0 | 0 | **PASS (Exact)** |
| `garden_growth_acknowledgements` | 0 | 0 | **PASS (Exact)** |
| `home_activity_receipts` | 40 | 40 | **PASS (Exact)** |
| `shared_moment_notification_deliveries` | 6 | 6 | **PASS (Exact)** |
| `user_device_push_tokens` | 2 | 2 | **PASS (Exact)** |
| `user_notification_preferences` | 2 | 2 | **PASS (Exact)** |
| `user_partner_profiles` | 10 | 10 | **PASS (Exact)** |
| `weekly_reflections` | 3 | 3 | **PASS (Exact)** |
| `health_check` | 1 | 1 | **PASS (Exact)** |

---

## 6. Remaining Native Acceptance Requirements (NOT VERIFIED in INT.3c)

The following items require physical iOS / Android devices or EAS development/preview builds and were intentionally outside the web-preview scope of INT.3c:
1. **Native EAS build & install** (`eas build --profile development` / preview APK & iOS build) against `relationship-prototype-dev`.
2. **Native push notification delivery** via `send-shared-moment-notification` (`user_device_push_tokens`, background/foreground tap routing).
3. **On-device Playful Reframe latency** (local symbolic engine p95 measured on target mobile hardware rather than desktop Node).
4. **Native touch gestures, safe-area insets, keyboard avoidance, and animated GIF memory/performance** on iOS and Android devices.
5. **Live KLIPY `429` burst verification** (if desired in a controlled staging window).
