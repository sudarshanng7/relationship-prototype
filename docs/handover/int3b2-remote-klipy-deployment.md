# INT.3b.2 — Remote KLIPY Edge Function Deployment Report

**Repository:** `sudarshanng7/relationship-prototype`  
**Source Checkpoint:** `feature/annoyance-gif-partner-lifecycle` (`ad194969f6a2927ffd049445b05baf12eebc9dbb`, tag `pg-integration-candidate-v1`)  
**Target Remote Project:** `relationship-prototype-dev` (`taxxvpkgzyevrhbytlqi`, West EU — Ireland)  
**Deployment Date:** 2026-12-05  
**Environment Scope:** Internal development / beta infrastructure (NOT public production release)

---

## 1. Deployment & Secret Configuration Evidence

- **Deployed Function:** `klipy-gif-proxy`
  - **Function ID:** `398a6287-1511-43c2-9386-be606df109cc`
  - **Version:** `1`
  - **Status:** `ACTIVE`
  - **Gateway JWT Verification:** `verify_jwt: true` (plus in-function `supabase.auth.getUser()` validation)
  - **Bundle Size:** `86 kB`
  - **Endpoint:** `https://taxxvpkgzyevrhbytlqi.supabase.co/functions/v1/klipy-gif-proxy`
- **Existing Function Preserved:** `send-shared-moment-notification` (`1019a993-c78c-4b0e-9d89-b4cc7fa109e5`, `ACTIVE`, `verify_jwt: true`).
- **Remote Secret Names Verified (no values exposed):**
  - `KLIPY_API_KEY` (**present** — rotated credential configured remotely; `.env.local` was NOT uploaded).
  - Platform defaults: `SUPABASE_ANON_KEY`, `SUPABASE_DB_URL`, `SUPABASE_JWKS`, `SUPABASE_PUBLISHABLE_KEYS`, `SUPABASE_SECRET_KEYS`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL`.

---

## 2. Verification Results

| Check | Target | Result |
|---|---|---|
| **CORS Preflight (`OPTIONS`)** | Remote `klipy-gif-proxy` | **PASS** (`HTTP 200`) |
| **Missing Authorization JWT** | Remote `klipy-gif-proxy` | **PASS** (`HTTP 401` rejected at gateway) |
| **Invalid Authorization JWT** | Remote `klipy-gif-proxy` | **PASS** (`HTTP 401` rejected) |
| **Rotated Key Live KLIPY Search** | Local `klipy-gif-proxy` (identical source `ad19496`) | **PASS** (`HTTP 200`, 5 live `static.klipy.com` GIFs, `error: null`) |
| **Remote Migrations (`db push --linked --dry-run`)** | Remote `taxxvpkgzyevrhbytlqi` | **PASS** (`upToDate: true`, **39 / 39** synchronized) |
| **Remote User Data Preservation** | Remote `taxxvpkgzyevrhbytlqi` | **PASS** (zero remote user/table writes performed) |
| **Local Services (`./scripts/dev-health-check.sh`)** | Local WSL | **PASS** (`Application: UP`, `Backend: UP`, `KLIPY Proxy: UP`) |

### Authenticated Remote End-to-End Probe Note
- None of the local `*.test.local` QA passwords exist on remote `relationship-prototype-dev`, and no remote `service_role` key is stored locally to delete a temporary signup user from remote `auth.users`. To strictly preserve existing remote user counts (`auth.users = 24`) without leaving an unremovable test account, remote authenticated GIF search/trending/manual/rate-limit verification should be executed directly by signing in with an existing remote beta account in the next native/dev-client acceptance test (or via a dedicated disposable remote QA account managed in the Supabase Dashboard).

---

## 3. Development-Environment Safeguards & Pre-Public-Release Requirements

- **Access & Quota Protection:**
  - Every request requires a valid Supabase user JWT (`verify_jwt: true` + `auth.getUser()`).
  - Request payloads are strictly validated to short keyword phrases (`1–8` words, max `100` chars); private relationship narratives are rejected with `HTTP 400` and never sent to KLIPY.
  - Recommendation results are capped at `5` items (`isManual: false`); manual discovery is capped at `12` items (`isManual: true`).
  - `KLIPY_API_KEY` stays strictly server-side (`0` occurrences in client bundles or responses).
- **Rate-Limiting Limitation (Must Address Before Public Rollout):**
  - The current sliding-window rate limiter (`20 req/min` per user) is **in-memory per Deno isolate**. This is acceptable for internal/dev beta testing on `relationship-prototype-dev`, but **must be backed by a distributed store** (e.g., PostgreSQL rate-limit table or Upstash Redis) before public production launch to enforce strict per-user and global KLIPY quota caps across concurrent isolates.
- **Remaining Prerequisites Before Public Release:**
  1. Complete authenticated remote smoke test (`search`, `trending`, `manual`, `empty`, `429`) using a real remote beta account on `relationship-prototype-dev`.
  2. Implement distributed rate limiting before opening public user registration.
  3. Complete physical iOS/Android EAS build acceptance (`INT.4`) before cutting the final release freeze tag.
