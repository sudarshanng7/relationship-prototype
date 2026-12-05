# INT.1 — Complete Integrated Application Acceptance Report

**Repository:** `sudarshanng7/relationship-prototype`  
**Authoritative Integration Candidate:** `feature/annoyance-gif-partner-lifecycle` (`06bd64f` + GIT.2b.3 working tree)  
**External Durable Snapshot:** `/home/kaivlya/purple-garden-snapshots/int1-baseline-20261205/` (`67 files`, `SHA256SUMS.txt` verified with `0` failures)  
**Acceptance Date:** 2026-12-05  
**Verdict:** **READY FOR INT.1 COMMIT STAGING** (web/backend acceptance **PASS**; native mobile device checks documented separately)

---

## 1. Executive Verification Summary

| Verification Gate | Result | Details |
|---|---|---|
| **External Checksummed Snapshot** | **PASS** | 67 files copied outside repo and `/tmp` (`/home/kaivlya/purple-garden-snapshots/int1-baseline-20261205/`), `0` SHA-256 failures |
| **Project-Wide TypeScript (`tsc --noEmit`)** | **PASS** | **0 errors** across the entire codebase |
| **CI Offline Expo Web Build (`--output-dir /tmp/int1-ci-dist`)** | **PASS** | Exported 22 static routes with `EXPO_PUBLIC_GIF_PROVIDER=mock`; **0** occurrences of `EXPO_PUBLIC_KLIPY_API_KEY` or `api.klipy.com` in bundle |
| **pnpm Config & Lockfile Check (`scripts/check-pnpm-config.cjs`)** | **PASS** | Node 24.21.0, `pnpm-lock.yaml` v9.0, 0 competing lockfiles |
| **Garden World & Challenge Regression Suites** | **PASS** | **176 / 176 PASS** (`test-garden-world.mjs` + `test-challenge-garden-lifecycle.mjs`) |
| **Database Reproducibility & Security (39 Migrations)** | **PASS** | 39/39 isolated replay, 39/39 local `schema_migrations`, 0 `anon`-exec public functions, 25/25 5-persona auth matrix PASS |
| **Live Isolated-Couple Integrated Journeys (A–E)** | **PASS** | Registration, invite acceptance, onboarding/profile/settings/weekly-reflection, moment creation/deletion, repair arrival→settlement→reconnection (`+4`), future important date (`+2`), Garden `Memories (2)` |
| **Keyboard & Touch Repair A11y (D.5)** | **PASS** | Live Playwright verified `[role="radiogroup"]` + 3 `[role="radio"]`, `Enter` key sets `aria-checked="true"`, touch click submits settlement |
| **Client Privacy on Membership Loss (D.4)** | **PASS** | Live Playwright verified open `/event/[id]` clears immediately on revocation, unauthorized `/challenge-lifecycle-preview?id=...` shows `CHALLENGE UNAVAILABLE`, fresh login shows uncoupled state |
| **Local Health Check (`./scripts/dev-health-check.sh`)** | **PASS** | `Application: UP (http://localhost:8081/)`, `Backend: UP`, `KLIPY Proxy: UP` |
| **QA Baseline Preservation** | **PASS** | Existing QA couple untouched (`reframes=8, memories=1, events=1, garden_ack=2`); temporary isolated couple fully cleaned up |

---

## 2. Integrated Asset & Artifact Completeness Check

- **Database migrations**: **39 / 39** present in `supabase/migrations/` (`20261001000000` → `20261205004000`).
- **KLIPY Edge Function**: `supabase/functions/klipy-gif-proxy/index.ts` present and serving live on `http://127.0.0.1:54321/functions/v1/klipy-gif-proxy` (`verify_jwt = true`).
- **Knowledge & botanical assets**: `knowledge/mvp-coverage/categories.json`, `supported-situations.json`, and all calibrated realistic oak lifecycle assets intact.
- **Repository CI & handover docs**: `.github/workflows/ci.yml`, `.github/pull_request_template.md`, `.github/ISSUE_TEMPLATE/{bug,feature,refactor}.md`, `scripts/check-pnpm-config.cjs`, `scripts/dev-health-check.sh`, and all handover documents under `docs/handover/` and `docs/database/`.

---

## 3. Regressions, Deferred Items & Remaining Native Mobile Requirements

- **Demonstrated Regressions:** **None.** Zero regressions across Home, Moments, Repair, Weekly Reflection, Annoyance/KLIPY Challenges, or Shared Garden.
- **Intentionally Deferred (Pending Product-Owner Sign-Off):**
  - Category C.1: Independent Partner Perspectives UI (DB contracts & D.3 oracle fix preserved).
  - Category C.2: Separate `/my-contributions` route (personal reflections preserved in `Mine`).
  - Category F: ROS-03C `event_repair_states` competing repair model and conflicting `.agents/skills` instructions.
- **Remaining Native Mobile Acceptance (Physical iOS/Android / EAS Build):**
  - Native push notification token registration & delivery (`expo-notifications`).
  - Native camera/photo-library picker for personal cover & couple avatar (`expo-image-picker`).
  - Multi-touch pinch-to-zoom & pan smoothness on physical Android/iOS devices (`react-native-gesture-handler`).
  - On-device symbolic intelligence p95 latency measurement (desktop Node p95 is development-only).
- **Pre-Production Operational Prerequisites:**
  - Rotate historical KLIPY API key prior to public deployment and store exclusively in Supabase Edge Function secrets (`KLIPY_API_KEY`).
  - Back `klipy-gif-proxy` rate limiting with a shared store before multi-region production scale.
  - Apply all 39 migrations to remote Supabase (`supabase db push`) and deploy `klipy-gif-proxy` only after explicit approval.

---

## 4. Final Commit Staging Readiness

The working tree on `feature/annoyance-gif-partner-lifecycle` is clean of secrets and temporary build/test artifacts (`.env.local`, `dist/`, `test-results/` are gitignored) and ready for structured commit staging upon explicit product-owner approval:
- Full file-by-file staging inventory is documented in [docs/handover/git-integration-status.md](file:///home/kaivlya/projects/relationship-prototype/docs/handover/git-integration-status.md) (Section 5).
- Full feature-by-feature acceptance matrix is documented in [docs/handover/integrated-feature-acceptance-matrix.md](file:///home/kaivlya/projects/relationship-prototype/docs/handover/integrated-feature-acceptance-matrix.md).

---

## 5. INT.2 Synchronization & Authoritative Branch Record (2026-12-05)

- **Authoritative Remote Branch URL:** https://github.com/sudarshanng7/relationship-prototype/tree/feature/annoyance-gif-partner-lifecycle
- **Base Commit Prior to INT.2:** `06bd64fa73ab7ae9d9afc937a02f44f6c2754e1e`
- **Structured Commits Created & Pushed (Normal Non-Force Push):**
  1. `1505c62` — `feat(db): add GIF, Garden discovery, and D.1-D.3 security hardening migrations` *(8 additive migrations; 39-migration chain)*
  2. `4d4712b` — `feat(garden): complete oak lifecycle, parallel ecology, auto-discovery, and important-date integration` *(16 files)*
  3. `03d7efe` — `feat(gif): integrate authenticated KLIPY Edge Function proxy and real-GIF partner challenge lifecycle` *(11 files)*
  4. `dc5b32d` — `fix(privacy,a11y,ts): add membership-loss revalidation, accessible repair radios, and zero-error TypeScript stabilization` *(12 files)*
  5. `6371bbf` — `ci(verify): add offline GitHub Actions CI, PR/issue templates, health check, and regression updates` *(9 files)*
  6. `3372875` — `docs(handover): add database audit, 37-branch genealogy, selective integration plan, and INT.1 acceptance reports` *(9 files)*
- **Annotated Integration-Candidate Checkpoint Tag:** `pg-integration-candidate-v1` (created after verification and pushed to `origin`).
- **Verification of Committed Tree:**
  - `NODE_OPTIONS=--max-old-space-size=4096 npx tsc --noEmit`: **0 errors**
  - Stabilized ESLint gate: **0 errors**
  - `node scripts/check-pnpm-config.cjs`: **PASS**
  - Garden World & Challenge Lifecycle regression suites: **176 / 176 PASS**
  - Isolated `git archive HEAD` verification: **39** migrations, `klipy-gif-proxy`, `knowledge/mvp-coverage/categories.json` present; `.env.local` and `dist/` excluded.
- **GitHub Actions CI Note:** `gh` CLI is not installed in the local workspace; `.github/workflows/ci.yml` is configured for PRs targeting `main` and `feature/annoyance-gif-partner-lifecycle` (and pushes to `main`), and all CI-equivalent commands passed locally with 0 errors.
- **Remaining Remote Prerequisites (Requires Explicit Approval):**
  - Rotate historical KLIPY API key and set server-side `KLIPY_API_KEY` secret in remote Supabase.
  - Apply all 39 migrations to remote Supabase (`supabase db push`) and deploy `supabase functions deploy klipy-gif-proxy`.
  - Complete physical iOS/Android EAS build acceptance before creating the final release freeze tag.
