# Selective Integration Plan & Architectural Resolution (GIT.2a)

**Authoritative Base:** `feature/annoyance-gif-partner-lifecycle` (`06bd64f` + G.6.2 working tree)  
**Target for Selective Recovery:** `origin/main` (`f0dab9b`) — Lineage B  
**Constraint:** Preserve accepted Garden, Annoyance, KLIPY Edge Function, and Repair workflow architecture.

---

## 1. Architectural Resolution: ROS-03C Repair Model vs. Accepted Lineage A Repair Workflow

| Dimension | ROS-03C (`origin/main`, `20261023090000`–`20261108120000`) | Accepted Lineage A (`20261111115327`, `20261116155443`) | Resolution |
|---|---|---|---|
| **Data Model** | `event_repair_states` (per-partner private-by-default repair state rows; version-checked saves/shares/withdrawals) | `relationship_event_repair_responses` + `relationship_event_repair_outcomes` + `friction_moment_relations` | **Incompatible competing models.** Keep Lineage A. |
| **Parent Event Columns** | Retires `relationship_events.status`, `repair_method`, `reconnected_at` (`20261027214000`, `20261028220000`) | Uses `relationship_event_repair_outcomes` + event status transitions for Garden `+4` reconnection growth & Home receipts | **Do NOT merge ROS-03C repair migrations.** Merging would break Garden `+4` growth, Repair Memory, and Home activity. |
| **Migration Preflights** | Fail-closed preflights checking exact ROS-03C predecessor function bodies (`20261108120000`, `160000`, `180000`) | 36-migration clean chain verified in G.6.2 | Cannot cherry-pick ROS-03C SQL verbatim; **adapt** only the standalone security guarantees as new additive migrations. |
| **Genuinely Valuable Security Guarantees** | `anon` `EXECUTE` revocation, membership-checked event deletion, perspective existence-oracle closure, membership-revocation fencing, client privacy revalidation, keyboard-accessible radio groups | Not yet present on Lineage A (flagged in G.6.2 audit) | **Adapt cleanly as Category D items** without altering our repair data model. |

---

## 2. Classification of All Identified Changes (Categories A–F)

### Category A — Already Integrated and Verified
- All **27** ancestor branches on Lineage A (`ros-01` → `ros-03` → `TestBranch` → Purple Garden → Repair Memory → Weekly Reflections → Android Alpha `v0.1.0`/`v0.1.1`/`v0.1.2` → Symbolic Intelligence → `feature/annoyance-gif-partner-lifecycle` `06bd64f`) plus the **43** uncommitted working-tree files (`G.5e`–`G.6.2`).

### Category B — Functionally Equivalent or Superseded
- `checkpoint/purple-garden-after-d392c08` (`dd4c1a0`): Superseded by `def605e` and G.5e–G.5g.3.
- `origin/feature/ros-03b-independent-perspectives` (`35ca8af`) **DB migrations**: Already present in Lineage A via `164c990`.
- `origin/feature/ros-frontend-integration` (`f4154ea`): Superseded by Lineage A Purple Garden MVP UI.

### Category C — Missing Intended Functionality Requiring Product-Owner Decision
1. **ROS-03B Independent Partner Perspectives UI**
   - **Origin:** `0451c37` (`origin/feature/ros-03b-independent-perspectives`) + `14444cb` (`origin/integration/ros03c-testbranch-ui`).
   - **DB Dependencies:** Already installed on Lineage A (`event_perspectives`, `submit_event_perspective`, `withdraw_event_perspective`).
   - **Files:** `src/app/event/[id].tsx` (perspective composer/list).
   - **Conflict / Risk:** Medium — `src/app/event/[id].tsx` diverged heavily with Repair Memory & R.1 fixes. Requires manual UI integration, not cherry-pick.
   - **Recommendation:** Confirm with product owner whether to recover for MVP or defer post-MVP.
2. **Private Author-Owned Contributions View ("My Contributions")**
   - **Origin:** `27ad9d1` (`origin/feature/ros03c-local-dev-readiness`) + `d4897f9` (`origin/integration/ros03c-testbranch-ui`).
   - **Conflict / Risk:** Low-Medium — overlaps with Lineage A's `Mine` space in `src/app/events.tsx`; check if `Mine` already satisfies the product need or if former-member contribution viewing is required.

### Category D — Security & Accessibility Improvements Requiring Adaptation (Recommended Recovery Order)

| Order | Item | Source Commit(s) / Migration(s) | Target Files | Dependencies & Conflicts | Risk |
|---:|---|---|---|---|---|
| **D.1** | **Revoke `PUBLIC`/`anon` `EXECUTE` on 13 legacy functions + scope `challenge_memories` policies to `authenticated`** | Adapted from `20261116190000_ros03c_revoke_anon_execute_on_couple_rpcs.sql` (`95aa286`) | `supabase/migrations/20261205003000_harden_legacy_function_privileges_and_challenge_memory_roles.sql` | **COMPLETED & VERIFIED (GIT.2b.1)** — 39/39 isolated replay + 5-persona matrix PASS. | **Low (Done)** |
| **D.2** | **Require active couple membership for `relationship_events` deletion** | Adapted from `20261106120000` & `20261106160000` (`origin/main`) | `supabase/migrations/20261205003500_require_membership_for_relationship_event_deletion.sql` | **COMPLETED & VERIFIED (GIT.2b.1)** — Former member DELETE/UPDATE blocked. | **Low (Done)** |
| **D.3** | **Close existence oracle on `submit_event_perspective` / `withdraw_event_perspective`** | Adapted from `20261105100000_ros03c_perspective_rpc_privacy.sql` | `supabase/migrations/20261205004000_close_perspective_rpc_existence_oracle.sql` | **COMPLETED & VERIFIED (GIT.2b.1)** — Uniform `'Event unavailable'` across all probes. | **Low (Done)** |
| **D.4** | **Client privacy revalidation on membership loss + bounded refresh** | `aa1c4e2`, `c876c0b`, `9bf2360` (`origin/main`) | `src/hooks/useCoupleMembershipGuard.ts`, `UserIdentityContext.tsx`, `events.tsx`, `event/[id].tsx`, `challenge-lifecycle-preview.tsx` | **COMPLETED & VERIFIED (GIT.2b.2)** — Live revocation, deep-link, and fresh-login checks PASS. | **Medium (Done)** |
| **D.5** | **Keyboard-accessible repair radio groups** | `0c880da` (`origin/integration/ros03c-testbranch-ui`) | `src/components/RepairRadioGroup.tsx`, `RepairRadioGroup.web.tsx`, `CouplyUI.tsx`, `event/[id].tsx` | **COMPLETED & VERIFIED (GIT.2b.2)** — `radiogroup`/`radio` + `aria-checked` semantics wired. | **Low (Done)** |

### Category E — Useful Development Infrastructure (Low-Risk Selective Adoption)

| Order | Item | Source Commit(s) | Files | Adaptation Needed | Risk |
|---:|---|---|---|---|---|
| **E.1** | **GitHub PR & Issue Templates** | `6755321` (PR #9) | `.github/pull_request_template.md`, `.github/ISSUE_TEMPLATE/{bug,feature,refactor}.md` | **COMPLETED (GIT.2b.3)** — Adapted to Purple Garden privacy, KLIPY secret, and CI guardrails. | **Very Low (Done)** |
| **E.2** | **Reproducible `pnpm` config check** | `89f8d22`, `01d9930` | `scripts/check-pnpm-config.cjs` | **COMPLETED & VERIFIED (GIT.2b.3)** — Validated against Node 24 & `pnpm-lock.yaml` v9.0. | **Very Low (Done)** |
| **E.3** | **GitHub Actions CI Workflow** | `698c47c`, `01d9930` | `.github/workflows/ci.yml` | **COMPLETED & VERIFIED (GIT.2b.3)** — Frozen pnpm install, 0-error TS, stabilized ESLint, 176 regressions, offline Expo Web export + zero-secret dist check. | **Low (Done)** |
| **E.4** | **Multi-agent skills & repo index tooling** | `0c2bcc4`, `40ac923`, `1c1d23b` (PR #8) | `.agents/skills/*` | **INTENTIONALLY DEFERRED** — Conflicts with authoritative `AGENTS.md` (ROS-03C repair model & Node 22 pin). | **Low (Deferred)** |

### Category F — Intentionally Excluded Experimental or Incompatible Work
- **ROS-03C `event_repair_states` migrations & UI** (`20261023090000`, `20261027214000`, `20261028184500`, `20261028200000`, `20261028220000`, `20261102180000`, `20261103200000`, `20261104100000`, `20261104120000`, `20261108120000`, `20261108180000`, `scripts/ros03c_acceptance.py`): Incompatible repair model; would destroy Lineage A's accepted repair workflow, Repair Memory, and Garden `+4` reconnection accounting.
- **Disabled local KLIPY pilot server** (`test-results/klipy-pilot/server.mjs`): Superseded by `supabase/functions/klipy-gif-proxy/index.ts`; retain only as archived historical evidence.

---

## 3. Proposed Recovery Sequence (Pending Approval for GIT.2b)

1. **Approve & commit G.6.2 baseline** on `feature/annoyance-gif-partner-lifecycle` (or a dedicated integration branch) first so the verified baseline is safely recorded in Git.
2. **Apply Category D.1–D.3** as clean additive migrations, verified in an isolated 37+ migration replay DB.
3. **Adopt Category E.1–E.3** (PR/issue templates, pnpm check, adapted GitHub Actions CI).
4. **Apply Category D.4–D.5** (client privacy revalidation & repair a11y) with targeted Playwright verification.
5. **Product-owner decision on Category C** (Independent Partner Perspectives UI & My Contributions view): either schedule as a post-MVP feature or port cleanly onto `src/app/event/[id].tsx`.
