# Purple Garden — Complete Developer Handover Document

**Document ID:** `DOC.1a`  
**Date:** 2026-12-05  
**Repository:** `https://github.com/sudarshanng7/relationship-prototype`  
**Authoritative Branch:** `feature/annoyance-gif-partner-lifecycle`  
**Integration Checkpoint Tag:** `pg-integration-candidate-v1` (commit `ad194969f6a2927ffd049445b05baf12eebc9dbb`)  
**Remote Supabase Development Project:** `relationship-prototype-dev` (`taxxvpkgzyevrhbytlqi`, West EU — Ireland, PostgreSQL `17.6.1.166`)  
**Database Migration Parity:** **39 / 39** synchronized locally and remotely  
**Remote Edge Functions:** `klipy-gif-proxy` (`v1`, `ACTIVE`, `verify_jwt: true`) and `send-shared-moment-notification` (`v1`, `ACTIVE`, `verify_jwt: true`)  
**Acceptance Scope Status:** Web + Local/Remote Backend **VERIFIED (PASS)**; Native Android/iOS Cloud Builds & Physical Device Acceptance **DEFERRED** by product-owner decision.

---

## Verification & Evidence Convention Used Throughout This Document

To maintain strict engineering traceability, every claim in this handover distinguishes among four evidence states:
- **VERIFIED**: Directly proven by cryptographic Git ancestry, automated test suites, SQL catalog inspection, or live local/remote execution.
- **INFERRED HISTORY**: Sequential naming or intermediate intent inferred where multiple Git branches point to the same commit SHA (Git does not store branch-creation timestamps).
- **DEFERRED**: Intentionally postponed post-MVP or to a later phase by explicit product-owner decision (code/DB contracts preserved where noted).
- **UNVERIFIED (NATIVE / PRODUCTION)**: Requires physical iOS/Android hardware, EAS cloud builds, or multi-region production traffic not yet executed.

---

## Chapter 1 — Product Vision and Accepted MVP Scope

### 1.1 Product Vision
**Purple Garden** is a private, mobile-first relationship care companion built with Expo / React Native and Supabase. It helps couples notice positive moments, navigate everyday friction with calm structured repair, playfully reframe minor everyday annoyances into shared partner challenges with GIFs, reflect weekly, and watch their shared care accumulate visually in a living **Shared Garden** (an oak tree and parallel woodland ecosystem that grows truthfully from recorded acts of care).

Core product principles enforced across architecture, database RLS, and UI:
1. **Privacy-by-Default**: Personal reflections (`event_private_reflections`), annoyance irritation notes (`annoyance_private_notes`), and raw Playful Reframe text remain strictly private to their author and never leak to the partner, unrelated users, telemetry, or external APIs.
2. **Truthful, Non-Punitive Growth**: The Shared Garden never decays or punishes inactivity; every growth increment corresponds to a verified recorded care event (positive moment, reconnection, completed challenge, or shared important date).
3. **Calm, Bounded UX**: Structured arrival/settlement repair responses, optional playful reframing (bypassed automatically for serious/sensitive inputs), and independent per-partner Garden discovery acknowledgements.
4. **Local-First Symbolic Intelligence**: Playful Reframe runs 100% locally via a deterministic symbolic engine with zero runtime LLM API calls or external narrative transmission.

### 1.2 Accepted MVP Scope (Verified Web + Remote Backend)
- **Account, Onboarding & Pairing**: Email/password registration, session persistence, onboarding, couple space creation, invite code generation & acceptance (`accept_couple_invite`), personal cover and couple avatar uploads, and profile/settings management.
- **Home & Dual Spaces (`Mine` / `Ours`)**: Activity priority surface (`My Rhythm`), per-user activity receipts (`home_activity_receipts`), Mine/Ours moment listing with count consistency, origin-preserving navigation, moment creation, visibility transitions (`mine` ↔ `ours`), and active-member deletion protection.
- **Reflection, Repair & Repair Memory**: Author-only private reflections, weekly reflections, structured arrival → settlement → reconnection repair workflow (`relationship_event_repair_responses`, `relationship_event_repair_outcomes`), keyboard/touch accessible repair radio controls (D.5), and same-category private Repair Memory guidance (`friction_moment_relations`).
- **Annoyance Reframe, Real KLIPY GIFs & Partner Challenge Lifecycle**: Frozen local symbolic intelligence (`v1.2`), authenticated server-side KLIPY Edge Function proxy (`klipy-gif-proxy`), recommendation panel (capped at 5), manual GIF discovery (capped at 12), challenge sharing with optional reframe masking, partner acceptance/dismissal, idempotent challenge completion/outcomes, and persisted `challenge_memories`.
- **Shared Garden & Important Dates**: 8-stage painterly oak lifecycle with configurable 3-stage MVP ceiling, parallel woodland ecology, deterministic couple-unique memory identity, automatic independent per-partner new-growth discovery (`garden_growth_acknowledgements`), and past/present/future shared `couple_important_dates`.
- **Security & Privacy Hardening**: 26/26 RLS-enabled public tables, 0 `anon`-executable public functions, active-membership deletion guards, non-existence-leaking perspective RPCs, and foreground client membership-loss revalidation (`useCoupleMembershipGuard`).

### 1.3 Explicitly Deferred / Out-of-Scope for Current Milestone
- **Native Android & iOS EAS Cloud Builds & Physical Device Acceptance**: Deferred to a later development phase by product-owner decision (QA.1a readiness preserved).
- **Category C.1 — Independent Partner Perspectives UI**: DB tables/RPCs installed and hardened (`D.3`), UI deferred post-MVP.
- **Category C.2 — Dedicated `/my-contributions` Route**: Deferred post-MVP (existing `Mine` space covers personal reflections).
- **Further Symbolic Intelligence / Constraint-Based Algorithm Work**: Frozen per `docs/intelligence/frozen-mvp.md` until product-owner authorization.

---

## Chapter 2 — Complete Historical Development Genealogy (From `TestBranch` Onwards & Predecessors)

### 2.1 Repository Reference Summary (Verified at GIT.1 / INT.2)
- **Unique Logical Branches Audited**: **37** (union of 21 local `refs/heads/*`, 31 remote `refs/remotes/origin/*`, and 5 historical `refs/remotes/bundle/*` refs).
- **Annotated Tags**:
  - `pg-intelligence-v1.2-mvp-freeze` (tag `f88966b` → commit `1472ab279bb8e441ea0a3114300195af4a993495`)
  - `pg-annoyance-gif-mvp-checkpoint-v1` (`73185b5` → `06bd64f`)
  - `pg-integration-candidate-v1` (`de48ef4` → `ad19496`, created and pushed during INT.2)
- **Major Architectural Divergence Point**: Commit `8d54809` (PR #4, 2026-10-16 — local `main` and `current`):
  - **Lineage A (Product / MVP Lineage — 27 ancestor branches + `HEAD`)**: `8d54809` → `TestBranch` (`34a7ecf`) → Purple Garden Foundation (`def605e`) → Repair Memory → Branding → Home/Images/Weekly Reflections → Android Alpha `v0.1.0`/`v0.1.1`/`v0.1.2` → Symbolic Intelligence → `feature/annoyance-gif-partner-lifecycle` (`06bd64f` → INT.2 `ad19496`).
  - **Lineage B (Remote `origin/main` Lineage — 9 branches)**: `8d54809` → `ros-03b-independent-perspectives` (`35ca8af`) → `ros-frontend-integration` (`f4154ea`) → competing `ros-03c` `event_repair_states` model (`4eb6407`, `aa1c4e2`, `2c062f5`) → PR #8 CI/skills (`01d9930`) → PR #9 templates/roadmap (`b7e9cbc`) → `origin/main` (`f0dab9b`).
  - **Side Checkpoint (1 branch)**: `checkpoint/purple-garden-after-d392c08` (`dd4c1a0`, superseded by `def605e` and G.5e–G.5g.3).

### 2.2 Complete Branch Genealogy Diagram (Cryptographically Verified DAG)

```mermaid
flowchart TD
  R0["f544b1e -> d2ec3a8\nfeature/ros-01-privacy-audit"]
  R1["68ae3b8\nfeature/ros-02-supabase-migrations"]
  R2["40f2d55\nfeature/ros-03-relationship-event-model"]
  M0["8d54809 (PR #4)\nlocal main & current [SPLIT POINT]"]

  R0 --> R1 --> R2 --> M0

  TB["34a7ecf\nTestBranch"]
  PG1["81bfb3a\npurple-garden-completion (local/origin/bundle)"]
  PG2["fb8eec4 -> 0314a23\nbundle/garden-aesthetic..unique-growth"]
  PGD["dd4c1a0\ncheckpoint/purple-garden-after-d392c08 (Superseded)"]
  PGF["def605e\ncheckpoint/purple-garden-mvp-foundation-final"]
  ND["ce1d7cf -> 29b7f49\nRepair Memory, Branding, Home, Images, Weekly Refl."]
  REL["c201aa6 -> 7dfbae1 -> 2b57bdb\nAndroid Alpha v0.1.0 -> v0.1.1 -> v0.1.2\n(tag pg-intelligence-v1.2-mvp-freeze -> 1472ab2)"]
  GIF["06bd64f\nexperiment/symbolic-intelligence-consolidation\nfeature/annoyance-gif-partner-lifecycle (tag gif-mvp-v1)"]
  INT2["ad19496 (INT.2 — 7 commits)\nfeature/annoyance-gif-partner-lifecycle\n[TAG: pg-integration-candidate-v1]"]

  M0 --> TB --> PG1 --> PG2
  PG2 --> PGD
  PG2 --> PGF --> ND --> REL --> GIF --> INT2

  R3B["35ca8af\norigin/feature/ros-03b-independent-perspectives"]
  RFE["f4154ea (PR #5)\norigin/feature/ros-frontend-integration"]
  R3C["4eb6407 / aa1c4e2 / 2c062f5\nROS-03C competing repair model + privacy/a11y"]
  OM["01d9930 -> b7e9cbc -> f0dab9b (PR #8, #9)\norigin/main (CI, templates, .agents/skills)"]

  M0 --> R3B --> RFE --> R3C --> OM
  R3C -. "Selective Recovery (D.1-D.5)" .-> INT2
  OM -. "Selective Recovery (E.1-E.3)" .-> INT2
```

---

## Chapter 3 — Individual Documentation of All 37 Logical Branches

Every logical branch across local, `origin`, and `bundle` remotes is documented individually below. Ancestry is **VERIFIED** via `git merge-base --is-ancestor`; sequential ordering among branches sharing an identical tip SHA is noted as **INFERRED HISTORY**.

| # | Branch Name | Ref Location | Parent Lineage (Verified) | Key Commits (First → Tip) | Date | Purpose & Developed Features | Primary Affected Components / Migrations | Final Integration Status |
|---:|---|---|---|---|---|---|---|---|
| 1 | `feature/ros-01-privacy-audit` | `origin` | *(root)* | `f544b1e` → `d2ec3a8` | 2026-10-13 | Initial Expo/RN scaffold & ROS-01 privacy audit principles | `src/app/`, `docs/` | **Integrated** (Cat A — Ancestor) |
| 2 | `feature/ros-02-supabase-migrations` | `origin` | #1 (`d2ec3a8`) | `7a46329` → `68ae3b8` | 2026-10-14 | Core Supabase schema & auth trigger | `20261001000000_initial_schema.sql` (`profiles`, `couples`, `couple_members`, `couple_invites`, `relationship_events`) | **Integrated** (Cat A — Ancestor) |
| 3 | `feature/ros-03-relationship-event-model` | `origin` | #2 (`68ae3b8`) | `7c6267c` → `40f2d55` | 2026-10-16 | Mine/Ours visibility, private reflections separation, atomic moment save, invite hardening | `20261013210000`–`20261014204124`, `record-moment.tsx`, `events.tsx`, `event/[id].tsx` | **Integrated & Improved** (Cat A — Ancestor) |
| 4 | `current` | `local` | #3 (`40f2d55`) | `4f5e70d` → `8d54809` | 2026-10-16 | PR #4 merge checkpoint; local `main` alias and major Lineage A/B split point | Same as #3 | **Integrated** (Cat A — Ancestor) |
| 5 | `TestBranch` | `local` + `origin` | #4 (`8d54809`) | `3144ac3` → `34a7ecf` | 2026-11-11 | Lineage A root: Onboarding, partner/couple profiles, important dates, couple tasks, Lineage A repair workflow, initial Garden | `onboarding.tsx`, `profile.tsx`, `shared-list.tsx`, `event/[id].tsx`, `garden.tsx`, `20261110150712`–`20261111120442` | **Integrated & Improved** (Cat A — Ancestor) |
| 6 | `checkpoint/purple-garden-completion` | `local` + `origin` | #5 (`34a7ecf`) | `16d8e96` → `81bfb3a` | 2026-11-15 | Early 2.5D Garden lifecycle foundation, attention states, Home activity receipts | `src/lib/garden/*`, `src/lib/home-activity.ts`, `20261113182708`, `20261113205152` | **Integrated & Improved** (Cat A — Ancestor) |
| 7 | `bundle/purple-garden-completion` | `bundle` | #5 (`34a7ecf`) | `16d8e96` → `81bfb3a` | 2026-11-15 | Bundle archive snapshot identical to #6 (`81bfb3a`) | Same as #6 | **Integrated** (Cat A — Same SHA as #6) |
| 8 | `bundle/garden-aesthetic` | `bundle` | #6/#7 (`81bfb3a`) | `fb8eec4` → `fb8eec4` | 2026-11-15 | Softened Garden growth visual presentation | `src/components/garden/*`, `src/lib/garden/*` | **Integrated & Improved** (Cat A — Ancestor) |
| 9 | `bundle/branching-foliage` | `bundle` | #8 (`fb8eec4`) | `7144c9c` → `7144c9c` | 2026-11-15 | Progressive branching foliage reveal | `src/components/garden/*`, `src/lib/garden/*` | **Integrated & Improved** (Cat A — Ancestor) |
| 10 | `bundle/mvp-three-stage-journey` | `bundle` | #9 (`7144c9c`) | `999396b` → `999396b` | 2026-11-15 | Bounded MVP oak visual ceiling (Acorn → Shoot → Seedling) | `src/lib/garden/stage-contracts.ts`, `build-garden-world.ts` | **Integrated & Improved** (Cat A — Ancestor) |
| 11 | `bundle/unique-growth` | `bundle` | #10 (`999396b`) | `433a30a` → `0314a23` | 2026-11-15 | Deterministic couple-unique memory diversification (`couple-dna.ts`) | `src/lib/garden/couple-dna.ts`, `build-garden-world.ts` | **Integrated & Improved** (Cat A — Ancestor) |
| 12 | `checkpoint/purple-garden-after-d392c08` | `local` + `origin` | #11 (`d392c08`) | `d392c08` → `dd4c1a0` | 2026-11-15 | Intermediate post-verification Garden side-checkpoint | `src/lib/garden/*` | **Superseded** (Cat B — Replaced by `def605e` + G.5e–G.5g.3; do not merge) |
| 13 | `checkpoint/purple-garden-mvp-foundation-final` | `local` + `origin` | #11 (`d392c08`) | `d392c08` → `def605e` | 2026-11-16 | Frozen Garden foundation reference, truthful growth, `test-garden-world.mjs` | `src/lib/garden/*`, `src/components/garden/*`, `scripts/test-garden-world.mjs` | **Integrated & Improved** (Cat A — Ancestor) |
| 14 | `feature/next-development` | `local` + `origin` | #13 (`def605e`) | `39e2e6d` → `ce1d7cf` | 2026-11-16 | Private Repair Memory guidance backend & data model | `src/lib/repair-memory.ts`, `20261116155443_create_friction_moment_relations.sql` | **Integrated** (Cat A — Ancestor) |
| 15 | `feature/purple-garden-branding` | `local` + `origin` | #14 (`ce1d7cf`) | `cd58479` → `3214c95` | 2026-11-17 | Brand identity assets, app icons, mascots, splash, permission normalization | `assets/`, `app.json` | **Integrated** (Cat A — Ancestor) |
| 16 | `feature/repair-memory-mvp-integration` | `local` + `origin` | #15 (`3214c95`) | `5d686b0` → `5d686b0` | 2026-11-17 | End-to-end Repair Memory MVP UI integration | `src/app/event/[id].tsx`, `WhatHelpedBefore.tsx`, `RepairMemorySuggestion.tsx` | **Integrated** (Cat A — Ancestor) |
| 17 | `fix/repair-memory-category-matching` | `local` + `origin` | #16 (`5d686b0`) | `88f2459` → `164c990` | 2026-11-17 | Same-category repair memory trigger + backported 8 ROS-03B DB migrations | `20261117035659_*`, `20261016100826`–`20261020180334` | **Integrated** (Cat A — Ancestor) |
| 18 | `fix/home-activity-receipt-and-reflection` | `local` + `origin` | #17 (`164c990`) | `b2ca371` → `b2ca371` | 2026-11-20 | Preserved Home reflection access & cleared opened activity receipts | `src/app/home.tsx`, `src/lib/home-activity.ts` | **Integrated** (Cat A — Ancestor) |
| 19 | `feature/persistent-personal-and-couple-images` | `local` + `origin` | #18 (`b2ca371`) | `86c7dda` → `86c7dda` | 2026-11-20 | Persistent personal cover & couple avatar image uploads via Storage | `src/lib/profile-media.ts`, `home.tsx`, `profile.tsx`, `20261120142831_*` | **Integrated** (Cat A — Ancestor) |
| 20 | `fix/space-count-consistency-and-origin-navigation` | `local` + `origin` | #19 (`86c7dda`) | `2fed673` → `2fed673` | 2026-11-20 | Aligned Mine/Ours counts & origin-preserving navigation | `src/lib/spaces-summary.ts`, `events.tsx`, `event/[id].tsx` | **Integrated** (Cat A — Ancestor) |
| 21 | `feature/weekly-reflection-integration` | `local` + `origin` | #20 (`2fed673`) | `157e08f` → `29b7f49` | 2026-11-20 | Weekly reflections feature *(sequential order w/ #22–#23 inferred)* | `weekly-reflection.tsx`, `weekly-reflection.ts`, `20261120172425_*` | **Integrated** (Cat A — Ancestor) |
| 22 | `fix/weekly-reflection-security-hardening` | `local` + `origin` | #20 (`2fed673`) | `157e08f` → `29b7f49` | 2026-11-20 | Revoked `anon` execute on `weekly_reflections_validate` *(shares tip `29b7f49`)* | `20261120182706_harden_weekly_reflection_privileges.sql` | **Integrated** (Cat A — Ancestor) |
| 23 | `integration/mvp-customer-journey` | `local` + `origin` | #20 (`2fed673`) | `157e08f` → `29b7f49` | 2026-11-20 | MVP customer journey integration point *(shares tip `29b7f49`)* | Full MVP screen set | **Integrated** (Cat A — Ancestor) |
| 24 | `release/android-alpha-v0.1.0` | `local` + `origin` | #23 (`29b7f49`) | `3a27a82` → `c201aa6` | 2026-11-20 | First EAS Android preview APK (`versionCode: 1`), EAS project link, image extension fixes | `app.json`, `eas.json`, `assets/` | **Integrated** (Cat A — Ancestor) |
| 25 | `fix/mobile-alpha-stability-v0.1.1` | `local` + `origin` | #24 (`c201aa6`) | `6f41b58` → `7dfbae1` | 2026-11-22 | Annoyance reframes, private notes, push tokens, 8-arg moment save, Firebase Android config (`versionCode: 2`) | `annoyance-reframe.ts`, `notifications.ts`, `app.config.js`, `20261122145230`, `20261122174000` | **Integrated & Improved** (Cat A — Ancestor) |
| 26 | `develop/post-alpha-feedback-v0.1.2` | `local` + `origin` | #25 (`7dfbae1`) | `125e0ef` → `2b57bdb` | 2026-11-29 | Challenge completion/memories/rewards, frozen symbolic intelligence `v1.2` (tag `pg-intelligence-v1.2-mvp-freeze` → `1472ab2`) | `reframe-generator.ts`, `knowledge/`, `challenge-lifecycle-preview.tsx`, `20261124213000`–`20261126230000` | **Integrated & Improved** (Cat A — Ancestor) |
| 27 | `experiment/symbolic-intelligence-consolidation` | `local` + `origin` | #26 (`2b57bdb`) | `5ffa9e6` → `06bd64f` | 2026-12-04 | Annoyance GIF MVP, PG-HKB consolidation, challenge preview UX *(tip `06bd64f`)* | `src/lib/gif-recommendations/*`, `knowledge/`, `playful-reframe.tsx` | **Integrated** (Cat A — Ancestor of `ad19496`) |
| 28 | `feature/annoyance-gif-partner-lifecycle` | `local` + `origin` | #26 (`2b57bdb`) | `5ffa9e6` → `ad19496` | 2026-12-05 | **AUTHORITATIVE BRANCH**: Full oak lifecycle, auto-discovery, future dates, live KLIPY Edge Function, D.1–D.5 security/a11y, E.1–E.3 CI, INT.1–INT.3c | `supabase/functions/klipy-gif-proxy/`, migrations `20261204100000`–`20261205004000`, `useCoupleMembershipGuard.ts`, `RepairRadioGroup*`, `.github/workflows/ci.yml` | **AUTHORITATIVE HEAD** (`pg-integration-candidate-v1`) |
| 29 | `feature/ros-03b-independent-perspectives` | `origin` | #4 (`8d54809`) | `81563c4` → `35ca8af` | 2026-10-20 | Independent partner perspectives DB (`event_perspectives`) + UI (`0451c37`) | `20261016100826`–`20261020180334`, `event/[id].tsx` | **DB Equivalent (Cat B) / UI Deferred (Cat C.1)** |
| 30 | `feature/ros-frontend-integration` | `origin` | #29 (`35ca8af`) | `d951f60` → `f4154ea` | 2026-10-23 | PR #5: Phase 1 redesigned Home, Moments, Record Moment, bottom nav | `src/app/*` | **Superseded** (Cat B — Replaced by Lineage A MVP UI) |
| 31 | `feature/ros03c-local-dev-readiness` | `origin` | #30 (`f4154ea`) | *(ROS-03C)* → `4eb6407` | 2026-11-17 | Competing ROS-03C `event_repair_states` migrations, security hardening (`revoke_anon_execute`, delete guard), `/my-contributions`, `check-pnpm-config.cjs` | `20261023090000`–`20261116190000`, `scripts/check-pnpm-config.cjs` | **Selectively Recovered (D.1–D.3, E.2) / Deferred (C.2) / Excluded (Cat F ROS-03C model)** |
| 32 | `integration/ros03c-testbranch-ui` | `origin` | #30 (`f4154ea`) | *(ROS-03C)* → `aa1c4e2` | 2026-11-11 | Privacy revalidation on open screens (`aa1c4e2`, `c876c0b`), keyboard-accessible repair radios (`0c880da`), perspective UI hardening (`14444cb`) | `event/[id].tsx`, `events.tsx`, `RepairRadioGroup*` | **Selectively Recovered (D.4, D.5) / Deferred (C.1)** |
| 33 | `feature/ros-03c-independent-repair-states` | `origin` | #31 + #32 | `bcd55c2` → `2c062f5` | 2026-12-01 | Merged ROS-03C backend + UI, bounded secure refresh (`9bf2360`), Python acceptance suite | ROS-03C repair migrations, `scripts/ros03c_acceptance.py` | **Selectively Recovered (D.4 refresh) / Excluded (Cat F ROS-03C)** |
| 34 | `integration/ros03c-v0-acceptance` | `origin` | #31 + #32 | `bcd55c2` → `2c062f5` | 2026-12-01 | ROS-03C v0 acceptance checkpoint *(identical tip `2c062f5` to #33)* | Same as #33 | **Same as #33** (D.4 recovered; Cat F excluded) |
| 35 | `chore/agents-skills-setup` | `origin` | #33 (`2c062f5`) | `be19052` → `01d9930` | 2026-12-04 | PR #8: GitHub Actions starter CI, `.agents/skills/*` (11 skills), `REPO_INDEX.md` generator | `.github/workflows/ci.yml`, `.agents/skills/*` | **Selectively Recovered (E.3 CI) / Deferred (E.4 conflicting `.agents/skills`)** |
| 36 | `chore/housekeeping-ci-templates-roadmap` | `origin` | #35 (`01d9930`) | `779f78e` → `b7e9cbc` | 2026-12-04 | PR #9: GitHub PR & Issue templates with privacy checklists, roadmap docs | `.github/pull_request_template.md`, `.github/ISSUE_TEMPLATE/*` | **Selectively Recovered (E.1 templates)** |
| 37 | `main` | `local` (`8d54809`) / `origin` (`f0dab9b`) | #36 (`b7e9cbc`) on `origin` | `f0dab9b` (PR #9 merge) | 2026-12-04 | Cumulative Lineage B remote trunk (`+92/-73` vs `06bd64f`); local `main` remains at `8d54809` | Cumulation of #29–#36 | **Divergent Trunk — Do NOT Merge Wholesale** (All valuable D.1–D.5 & E.1–E.3 items selectively recovered onto #28) |

---

## Chapter 4 — Chronological Feature Development History

1. **Phase 1 — Privacy & Core Schema Foundation (2026-10-13 → 2026-10-16)**: ROS-01 privacy audit (`d2ec3a8`), initial Supabase schema (`68ae3b8`), Mine/Ours relationship event model, separated private reflections, and atomic moment save (`40f2d55` → PR #4 `8d54809`).
2. **Phase 2 — Lineage Split & Core MVP Surfaces (2026-10-16 → 2026-11-11)**:
   - *Lineage A (`TestBranch`, `34a7ecf`)* built Onboarding, Partner/Couple Profiles, Important Dates, Couple Tasks, the accepted Repair Workflow (`relationship_event_repair_responses` + `outcomes`), and initial Garden growth.
   - *Lineage B (`origin/main`)* explored ROS-03B Independent Perspectives (`35ca8af`) and an alternative `event_repair_states` repair model (`4eb6407`–`2c062f5`), alongside strong security/privacy/a11y/CI practices later recovered in GIT.2b.
3. **Phase 3 — Purple Garden Foundation (2026-11-15 → 2026-11-16)**: 2.5D Garden lifecycle, Home activity receipts, attention states, branching foliage, 3-stage MVP ceiling, deterministic couple DNA (`couple-dna.ts`), and frozen Garden foundation (`def605e`) with `scripts/test-garden-world.mjs`.
4. **Phase 4 — Repair Memory, Branding, Media & Weekly Reflections (2026-11-16 → 2026-11-20)**: Private same-category Repair Memory (`ce1d7cf`, `5d686b0`, `164c990`), Purple Garden visual branding (`3214c95`), persistent personal cover & couple avatar uploads (`86c7dda`), Mine/Ours count consistency (`2fed673`), and Weekly Reflections + privilege hardening (`29b7f49`).
5. **Phase 5 — Android Alpha Releases & Symbolic Intelligence Freeze (2026-11-20 → 2026-12-04)**: EAS Android preview APKs `v0.1.0` (`c201aa6`) and `v0.1.1` (`7dfbae1`, adding `annoyance_reframes`, push tokens, Firebase config), challenge memories & rewards (`2b57bdb`; tag `pg-intelligence-v1.2-mvp-freeze` → `1472ab2`), and Annoyance GIF MVP (`06bd64f`, tag `pg-annoyance-gif-mvp-checkpoint-v1`).
6. **Phase 6 — Integrated MVP Completion, Selective Security Recovery & Remote Synchronization (2026-12-04 → 2026-12-05)**:
   - **G.5e–G.5g.3**: Full 8-stage painterly oak lifecycle, parallel woodland ecology, automatic independent new-growth discovery (`20261204194500`), future important-date Garden eligibility (`20261204220000`), and multi-viewport visual QA.
   - **GIF.1–GIF.2**: Live authenticated `klipy-gif-proxy` Edge Function (`verify_jwt: true`, server-only `KLIPY_API_KEY`), GIF metadata migrations (`20261204100000`, `20261204101500`), and `get_challenge_memories` `42702` ambiguity fix (`20261204235500`).
   - **G.6.1b–G.6.2**: Project-wide 0-error TypeScript stabilization, 16 ESLint fixes, local health check (`scripts/dev-health-check.sh`), and full isolated DB replay/restore audit.
   - **GIT.1–GIT.2b.3**: 37-branch genealogy, selective recovery of D.1–D.3 DB security migrations (`20261205003000`–`20261205004000`), D.4 client membership-loss privacy (`useCoupleMembershipGuard.ts`), D.5 accessible repair radio groups (`RepairRadioGroup*`), and E.1–E.3 CI/templates.
   - **INT.1–INT.3c**: Integrated local acceptance (`176/176` regressions), 7 structured commits pushed to `origin` (`ad19496`, tag `pg-integration-candidate-v1`), remote DB backup + 11 pending migrations pushed (`39/39` parity), rotated `KLIPY_API_KEY` + remote `klipy-gif-proxy` deployed, and full authenticated remote web + backend acceptance on `localhost:8082` with 100% 27-table data preservation.
   - **QA.1a**: Native Android/iOS build readiness & footprint assessment completed; cloud builds and physical device QA deferred by product-owner decision.

---

## Chapter 5 — Current Application Architecture

### 5.1 Technology Stack (Exact Versions in `package.json`)
- **Framework**: Expo SDK `~57.0.33`, React Native `0.86.3`, React `19.2.3`, Expo Router `~57.0.31` (file-based routing under `src/app/`, `typedRoutes: true`, `reactCompiler: true`).
- **Package Manager & Runtime**: `pnpm` (`pnpm-lock.yaml` v9.0, enforced by `scripts/check-pnpm-config.cjs`), Node.js `v24.21.0`, TypeScript `~6.0.3` (strict, **0 errors**).
- **Backend & Auth**: Supabase (`@supabase/supabase-js ^2.116.0`, PostgreSQL 17, Row Level Security on all 26 public tables, Deno Edge Functions, Supabase Storage).
- **UI, Graphics & Gestures**: `react-native-svg 15.15.4`, `expo-image ~57.0.5`, `react-native-gesture-handler ~2.32.0`, `react-native-reanimated 4.5.1`, `react-native-worklets 0.10.1`, `react-native-safe-area-context ~5.7.0`, `@expo-google-fonts/material-symbols`.
- **Native Capabilities**: `expo-notifications ~57.0.25`, `expo-image-picker ~57.0.21`, `expo-device ~57.0.2`, `expo-linking ~57.0.14`, `@react-native-async-storage/async-storage 2.2.0`.

### 5.2 High-Level System Architecture

```mermaid
flowchart LR
  subgraph Client["Expo / React Native Client (Web / Android / iOS)"]
    UI["Expo Router Screens\n(src/app/*)"]
    CTX["Contexts & Guards\nUserIdentityContext\nuseCoupleMembershipGuard"]
    SYM["Local Symbolic Intelligence\ngif-discovery.ts + gif-recommendations/*\ncompiled-knowledge-data.{ts,mjs}\n(Zero LLM / Offline)"]
    GRD["Garden World Engine\nbuild-garden-world.ts\nPainterlyGardenRenderer"]
    KPR["klipy-provider.ts\n(Short keywords only)"]
  end

  subgraph Supa["Supabase Backend (Local 54321 / Remote taxxvpkgzyevrhbytlqi)"]
    AUTH["Supabase Auth (JWT)"]
    DB["PostgreSQL 17\n26 Public Tables + RLS\n39 Migrations + RPCs"]
    STG["Supabase Storage\n(Profile & Couple Media)"]
    EF1["Edge Function: klipy-gif-proxy\n(verify_jwt=true, KLIPY_API_KEY)"]
    EF2["Edge Function:\nsend-shared-moment-notification\n(verify_jwt=true)"]
  end

  KLIPY["KLIPY API (api.klipy.com)\n& Media CDN (static.klipy.com)"]

  UI --> CTX --> AUTH
  UI --> DB
  UI --> STG
  UI --> SYM
  UI --> GRD --> DB
  UI --> KPR --> EF1 --> KLIPY
  UI --> EF2
```

---

## Chapter 6 — Complete Feature Inventory and Implementation Locations

| Domain | Feature | Primary Screens / UI | Core Services / Hooks / Libs | Database / Backend Objects | Verification Status |
|---|---|---|---|---|---|
| **Auth & Setup** | Login, signup, session persistence, logout | `src/app/index.tsx`, `src/app/_layout.tsx` | `src/lib/supabase.ts`, `src/context/UserIdentityContext.tsx` | `auth.users`, `profiles`, `handle_new_user` | **VERIFIED** (Local + Remote) |
| **Auth & Setup** | Onboarding & couple pairing | `src/app/onboarding.tsx`, `src/app/profile.tsx` | `UserIdentityContext.tsx` | `couples`, `couple_members`, `couple_invites`, `accept_couple_invite` | **VERIFIED** (Local + Remote) |
| **Profile & Media** | Partner/couple profiles, persistent images, settings | `src/app/profile.tsx`, `src/app/settings.tsx` | `src/lib/profile-media.ts`, `src/lib/notifications.ts` | `couple_profiles`, `user_partner_profiles`, `user_device_push_tokens`, `user_notification_preferences`, Storage | **VERIFIED** (Web/DB); Native picker/push **UNVERIFIED** |
| **Home & Spaces** | Home (`My Rhythm`), activity receipts, Mine/Ours spaces | `src/app/home.tsx`, `src/app/events.tsx`, `src/app/shared-list.tsx` | `src/lib/home-activity.ts`, `src/lib/spaces-summary.ts`, `src/components/AppBottomNav.tsx` | `home_activity_receipts`, `relationship_event_attention_states`, `couple_tasks` | **VERIFIED** (Local + Remote) |
| **Moments** | Moment recording, visibility transitions, private reflections | `src/app/record-moment.tsx`, `src/app/event/[id].tsx` | `src/lib/draft-reflection-store.ts`, `src/lib/event-heading.ts` | `relationship_events`, `event_private_reflections`, `create_relationship_moment`, `set_moment_visibility` | **VERIFIED** (Local + Remote) |
| **Repair** | Arrival/settlement responses, reconnection, a11y radios, Repair Memory | `src/app/event/[id].tsx`, `src/app/repair-memory-qa.tsx` | `src/lib/use-repair-workflow.ts`, `src/lib/repair-memory.ts`, `src/components/RepairRadioGroup.tsx`/`.web.tsx`, `WhatHelpedBefore.tsx`, `RepairMemorySuggestion.tsx` | `relationship_event_repair_responses`, `relationship_event_repair_outcomes`, `friction_moment_relations`, `friction_repair_memory_suppressions`, `submit_repair_response`, `complete_repair_reconnection` | **VERIFIED** (Local + Remote + Keyboard A11y) |
| **Reflections** | Weekly reflection | `src/app/weekly-reflection.tsx` | `src/lib/weekly-reflection.ts` | `weekly_reflections`, `weekly_reflections_validate` | **VERIFIED** (Local + Unit) |
| **Annoyance & GIF** | Active GIF-based playful intelligence + safety gate + KLIPY recommendations & manual search *(text-humor `reframe-generator.ts` frozen/dormant)* | `src/app/playful-reframe.tsx`, `src/app/gif-discovery.tsx` | `src/lib/gif-discovery.ts`, `src/lib/knowledge-resolver.ts`, `src/lib/gif-recommendations/*`, `src/lib/klipy-provider.ts`, `src/components/GifRecommendationPanel.tsx` | Local compiled KB (`1.1 MB` + `2.8 MB`); `klipy-gif-proxy` Edge Function | **VERIFIED** (Local + Remote KLIPY) |
| **Challenges** | Challenge builder, sharing, acceptance, completion, memories | `src/app/make-challenge-preview.tsx`, `src/app/challenge-lifecycle-preview.tsx` | `src/lib/annoyance-reframe.ts`, `src/context/ChallengePreviewContext.tsx` | `annoyance_reframes`, `annoyance_private_notes`, `challenge_memories`, `save_annoyance_reframe`, `get_active_partner_annoyance_challenges`, `get_shared_annoyance_challenge_by_id`, `respond_to_annoyance_challenge`, `complete_annoyance_challenge`, `resolve_challenge_outcome`, `get_challenge_memories` | **VERIFIED** (Local + Remote) |
| **Shared Garden** | 8-stage oak, parallel ecology, auto-discovery, future important dates | `src/app/garden.tsx`, `src/app/profile.tsx` | `src/lib/use-garden-data.ts`, `src/lib/garden/*`, `src/components/garden/*` | `garden_growth_acknowledgements`, `couple_important_dates`, `acknowledge_garden_growth`, `get_garden_discovery_rollout_at` | **VERIFIED** (176/176 Regressions + Local + Remote) |
| **Privacy Guard** | Foreground membership-loss revalidation | All couple-scoped routes | `src/hooks/useCoupleMembershipGuard.ts` | Authoritative `couple_members` RLS | **VERIFIED** (Local + Remote Live Revocation) |

---

## Chapter 7 — Frontend Routes, Components and Navigation

### 7.1 Expo Router Screen Inventory (`src/app/` — 21 files)
- **Root Layout**: `src/app/_layout.tsx` (wraps `ThemeProvider`, `UserIdentityProvider`, `ChallengePreviewProvider`, `RepairPreviewProvider`, and Expo Router `<Stack>`).
- **Production User Routes (15)**:
  1. `src/app/index.tsx` — Authentication (Sign In / Sign Up) entry screen.
  2. `src/app/onboarding.tsx` — New user display name & initial onboarding.
  3. `src/app/home.tsx` — Primary Home (`My Rhythm`, priority cards, Garden entry card, reflection shortcuts).
  4. `src/app/events.tsx` — `Mine` & `Ours` moments list with space switcher and count consistency.
  5. `src/app/record-moment.tsx` — Create positive or friction moment with privacy & visibility selection.
  6. `src/app/event/[id].tsx` — Moment detail, private reflection, structured Repair workflow (accessible `RepairRadioGroup`), and Repair Memory suggestions.
  7. `src/app/garden.tsx` — Interactive Shared Garden (`PainterlyGardenRenderer`, `GardenExplorer`, `GardenProgressSection`, auto-discovery highlight).
  8. `src/app/playful-reframe.tsx` — Local symbolic Playful Reframe & KLIPY GIF recommendation flow.
  9. `src/app/gif-discovery.tsx` — Manual KLIPY GIF search & trending discovery (`perPage: 12`).
  10. `src/app/make-challenge-preview.tsx` — Turn playful reframe into a partner challenge with optional GIF, timeframe, reward, and fallback reward.
  11. `src/app/challenge-lifecycle-preview.tsx` — Partner challenge invitation view, acceptance/dismissal, completion, and persisted `challenge_memories`.
  12. `src/app/weekly-reflection.tsx` — Weekly relationship reflection flow.
  13. `src/app/shared-list.tsx` — Shared couple tasks (`couple_tasks`).
  14. `src/app/profile.tsx` — Couple pairing/invites, personal & couple profiles, persistent cover/avatar images, and Important Dates CRUD.
  15. `src/app/settings.tsx` — Notification preferences, theme, and account/session controls.
- **QA / Diagnostic Routes (5 — kept outside normal bottom navigation)**:
  - `src/app/explore.tsx`, `src/app/garden-fixture.tsx`, `src/app/garden-asset-lab.tsx`, `src/app/garden-visual-qa.tsx`, `src/app/repair-memory-qa.tsx`.

### 7.2 Shared Components, Contexts & Hooks
- **Navigation & Design System**: `src/components/AppBottomNav.tsx`, `src/components/CouplyUI.tsx`, `src/components/couply-tokens.ts`.
- **Accessibility & Repair**: `src/components/RepairRadioGroup.tsx`, `src/components/RepairRadioGroup.web.tsx` (`role="radiogroup"`/`"radio"`, arrow/Enter/Space keyboard navigation, `aria-checked`), `WhatHelpedBefore.tsx`, `RepairMemorySuggestion.tsx`, `HelpfulnessQuestion.tsx`.
- **GIF UI**: `src/components/GifRecommendationPanel.tsx` (image `onError` graceful fallback, zero silent mock substitution).
- **Garden UI**: `src/components/garden/{GardenEntryCard,GardenExplorer,GardenProgressSection,GardenStoryPlayer,GardenVisualizer,PainterlyGardenRenderer,PainterlyTreeStructure,ProceduralGardenRenderer}.tsx`.
- **Contexts & Hooks**: `UserIdentityContext.tsx`, `ChallengePreviewContext.tsx`, `RepairPreviewContext.tsx`, `ThemeContext.tsx`, `src/hooks/useCoupleMembershipGuard.ts` (25 s foreground interval + `AppState` / web `focus` / `online` / `visibilitychange` revalidation).

---

## Chapter 8 — Database Architecture, Tables, RPCs, RLS Policies and All 39 Migrations

### 8.1 Database Security Posture (Verified Local & Remote)
- **PostgreSQL Engine**: PostgreSQL 17 (`17.6.1.166` remote).
- **RLS Coverage**: **26 / 26** public tables have `rowsecurity = true`.
- **Function Hardening**: All public functions configure explicit `SET search_path`; **0** public functions grant `EXECUTE` to `PUBLIC` or `anon` (verified in GIT.2b.1 and remotely in INT.3b.1 via `HTTP 401` probes).
- **Private Data Isolation**: `event_private_reflections` and `annoyance_private_notes` are strictly author-only (`author_id = auth.uid()`).
- **Least-Privilege Column Grants**: `couple_profiles` and `couple_important_dates` restrict client `INSERT`/`UPDATE` to safe columns only (`created_by`/`updated_by` are server-managed).

### 8.2 Public Tables Inventory (26 Tables)
1. `profiles` — User display names, avatar/cover URLs, onboarding state.
2. `couples` — Shared relationship space root entity.
3. `couple_members` — Authoritative membership join table (`couple_id`, `user_id`, max 2 members).
4. `couple_invites` — Time-limited couple invitation codes (`pending`/`accepted`/`cancelled`/`expired`).
5. `couple_profiles` — Relationship stage, `together_since`, shared interests, description.
6. `user_partner_profiles` — Personal partner metadata.
7. `couple_important_dates` — Shared past, present, and future milestone dates.
8. `couple_tasks` — Shared to-do list items (`supabase_realtime` enabled).
9. `relationship_events` — Positive and friction moments (`mine` / `ours` visibility, status).
10. `event_private_reflections` — Author-only private notes attached to moments.
11. `event_perspectives` — Installed & hardened (`D.3`) ROS-03B table (UI deferred post-MVP).
12. `relationship_event_repair_responses` — Structured arrival and settlement repair responses.
13. `relationship_event_repair_outcomes` — Completed reconnection outcomes & takeaway tags.
14. `relationship_event_attention_states` — Per-user unread/opened attention tracking.
15. `friction_moment_relations` — Links between recurring same-category friction moments.
16. `friction_repair_memory_suppressions` — Per-user dismissal of specific repair memory suggestions.
17. `home_activity_receipts` — Per-user opened/acknowledged Home activity receipts.
18. `weekly_reflections` — Private weekly relationship reflections.
19. `annoyance_reframes` — Playful reframes, shared challenges, outcomes, rewards, and KLIPY GIF metadata.
20. `annoyance_private_notes` — Strictly author-only raw irritation notes linked to `annoyance_reframes`.
21. `challenge_memories` — Shared memories & reactions recorded upon challenge completion.
22. `garden_growth_acknowledgements` — Per-user, per-source Garden new-growth discovery acknowledgements.
23. `user_device_push_tokens` — Expo/FCM push tokens per user/device.
24. `user_notification_preferences` — User notification opt-in preferences.
25. `shared_moment_notification_deliveries` — Push delivery audit log.
26. `health_check` — Minimal connectivity check table.

### 8.3 Key Production RPCs (19 Core RPCs)
`accept_couple_invite`, `get_partner_display_name`, `create_relationship_moment` (8-arg active; 7-arg legacy overload retained), `set_moment_visibility`, `submit_repair_response`, `complete_repair_reconnection`, `record_home_activity_receipt`, `mark_relationship_event_attention_opened`, `save_annoyance_reframe`, `get_active_partner_annoyance_challenges`, `get_shared_annoyance_challenge_by_id`, `respond_to_annoyance_challenge`, `complete_annoyance_challenge`, `resolve_challenge_outcome`, `get_challenge_memories`, `acknowledge_garden_growth`, `get_garden_discovery_rollout_at`, `register_device_push_token`, `unregister_device_push_token` (plus hardened `submit_event_perspective` / `withdraw_event_perspective` / `suspend_event_perspectives` for deferred Cat C.1).

### 8.4 Complete 39-Migration Chronological Register (100% Local & Remote Parity)

| # | Version | Filename | Purpose & Dependencies | Sync Status |
|---:|---|---|---|---|
| 1 | `20261001000000` | `initial_schema.sql` | Core `profiles`, `couples`, `couple_members`, `couple_invites`, `relationship_events`, `health_check`, `handle_new_user` | Local + Remote |
| 2 | `20261013210000` | `secure_couple_invite_acceptance.sql` | Hardened `accept_couple_invite` RPC | Local + Remote |
| 3 | `20261014154911` | `separate_private_reflections.sql` | `event_private_reflections` table & author-only RLS | Local + Remote |
| 4 | `20261014155951` | `create_moment_save_function.sql` | 7-arg `create_relationship_moment` RPC | Local + Remote |
| 5 | `20261014193712` | `restrict_private_reflection_updates.sql` | Tightens private reflection UPDATE RLS | Local + Remote |
| 6 | `20261014204124` | `secure_event_visibility_transitions.sql` | `set_moment_visibility` RPC (`mine` ↔ `ours`) | Local + Remote |
| 7 | `20261016100826` | `create_event_perspectives.sql` | `event_perspectives` table & `submit_event_perspective` | Local + Remote |
| 8 | `20261016101735` | `restrict_perspective_updates.sql` | Tightens `event_perspectives` update rules | Local + Remote |
| 9 | `20261016144728` | `secure_perspective_resubmission.sql` | Hardens perspective resubmission | Local + Remote |
| 10 | `20261016152107` | `secure_perspective_withdrawal.sql` | `withdraw_event_perspective` RPC | Local + Remote |
| 11 | `20261016155850` | `preserve_suspended_perspective_author_access.sql` | `suspend_event_perspectives` & author read continuity | Local + Remote |
| 12 | `20261016193312` | `require_event_membership_for_reads.sql` | Couple membership enforcement on `relationship_events` reads | Local + Remote |
| 13 | `20261020120246` | `require_membership_for_private_reflections.sql` | Membership enforcement on `event_private_reflections` | Local + Remote |
| 14 | `20261020180334` | `restrict_private_reflection_mutations.sql` | Restricts private reflection mutations | Local + Remote |
| 15 | `20261110150712` | `create_couple_tasks.sql` | `couple_tasks` table, RLS, realtime publication | Local + Remote |
| 16 | `20261110163642` | `20261110162235_create_user_partner_profiles.sql` | `user_partner_profiles` table & RLS | Local + Remote |
| 17 | `20261110163732` | `20261110162242_create_couple_profiles_and_important_dates.sql` | `couple_profiles`, `couple_important_dates`, least-privilege column grants | Local + Remote |
| 18 | `20261111115327` | `create_relationship_event_repair_workflow.sql` | `relationship_event_repair_responses`, `outcomes`, `submit_repair_response`, `complete_repair_reconnection` | Local + Remote |
| 19 | `20261111120442` | `fix_private_reflection_author_policies.sql` | Author policy fix on `event_private_reflections` | Local + Remote |
| 20 | `20261113182708` | `create_relationship_event_attention_states.sql` | `relationship_event_attention_states` & attention RPCs | Local + Remote |
| 21 | `20261113205152` | `create_home_activity_receipts.sql` | `home_activity_receipts` & `record_home_activity_receipt` | Local + Remote |
| 22 | `20261116155443` | `create_friction_moment_relations.sql` | `friction_moment_relations`, `friction_repair_memory_suppressions` | Local + Remote |
| 23 | `20261117035659` | `enforce_repair_memory_same_category.sql` | Same-category constraint trigger for repair memory links | Local + Remote |
| 24 | `20261120142831` | `persist_personal_and_couple_images.sql` | Profile/couple image columns & Storage RLS policies | Local + Remote |
| 25 | `20261120172425` | `create_weekly_reflections.sql` | `weekly_reflections` table & validation trigger | Local + Remote |
| 26 | `20261120182706` | `harden_weekly_reflection_privileges.sql` | Revokes `anon` execute on `weekly_reflections_validate` | Local + Remote |
| 27 | `20261122145230` | `fix_private_reflections_shared_moments_rls.sql` | Shared/private reflection RLS alignment | Local + Remote |
| 28 | `20261122174000` | `mobile_alpha_stability_batch2.sql` | `annoyance_reframes`, `annoyance_private_notes`, push tokens, notification prefs, 8-arg `create_relationship_moment`, `save_annoyance_reframe`, `get_partner_display_name` | Local + Remote |
| 29 | `20261124213000` | `create_challenge_completion_and_memories.sql` | `challenge_memories`, `complete_annoyance_challenge`, `get_challenge_memories`, `respond_to_annoyance_challenge` | Local + Remote *(INT.3b.1)* |
| 30 | `20261124222000` | `extend_challenge_rewards_and_outcomes.sql` | `fallback_reward`, `challenge_outcome`, `resolve_challenge_outcome` | Local + Remote *(INT.3b.1)* |
| 31 | `20261126230000` | `fix_partner_annoyance_challenges_ambiguity.sql` | Fixes column ambiguity in `get_active_partner_annoyance_challenges` | Local + Remote *(INT.3b.1)* |
| 32 | `20261204100000` | `add_gif_metadata_to_annoyance_reframes.sql` | Adds `gif_*` & `client_request_id` columns; updates `save_annoyance_reframe` & partner challenge RPC | Local + Remote *(INT.3b.1)* |
| 33 | `20261204101500` | `add_get_shared_annoyance_challenge_by_id.sql` | Adds `get_shared_annoyance_challenge_by_id(p_reframe_id)` | Local + Remote *(INT.3b.1)* |
| 34 | `20261204194500` | `create_garden_growth_acknowledgements.sql` | Adds `garden_growth_acknowledgements`, `acknowledge_garden_growth`, `get_garden_discovery_rollout_at` | Local + Remote *(INT.3b.1)* |
| 35 | `20261204220000` | `enable_future_important_date_garden_growth.sql` | Enables past, present, and future shared important dates in `acknowledge_garden_growth` | Local + Remote *(INT.3b.1)* |
| 36 | `20261204235500` | `fix_get_challenge_memories_ambiguous_columns.sql` | Fixes PostgreSQL `42702` ambiguous column error in `get_challenge_memories` | Local + Remote *(INT.3b.1)* |
| 37 | `20261205003000` | `harden_legacy_function_privileges_and_challenge_memory_roles.sql` | **D.1**: Revokes `PUBLIC`/`anon` `EXECUTE` on 13 legacy functions; scopes `challenge_memories` policies to `authenticated` | Local + Remote *(INT.3b.1)* |
| 38 | `20261205003500` | `require_membership_for_relationship_event_deletion.sql` | **D.2**: Requires active couple membership for `relationship_events` DELETE/UPDATE | Local + Remote *(INT.3b.1)* |
| 39 | `20261205004000` | `close_perspective_rpc_existence_oracle.sql` | **D.3**: Uniform `'Event unavailable'` in `submit_event_perspective` / `withdraw_event_perspective` | Local + Remote *(INT.3b.1)* |

---

## Chapter 9 — Garden Lifecycle, Growth Accounting, Assets and Memory Architecture

### 9.1 8-Stage Oak Lifecycle & MVP Ceiling
- **World Engine**: `src/lib/garden/build-garden-world.ts`, `stage-contracts.ts`, `couple-dna.ts`, `ecosystem.ts`, `explorable-memories.ts`, `world-projection.ts`, `ambient-life.ts`.
- **Lifecycle Architecture**: Full 8-stage oak progression with a configurable 3-stage MVP visual ceiling (`Acorn` → `Shoot` → `Seedling` → `Sapling` → `Branching` → `Mature` + canopy density) and parallel woodland ecology (groundcover, wildflowers, ambient life).
- **Deterministic Couple Identity**: `couple-dna.ts` seeds organic variation from `couple_id` so both partners see the exact same garden layout and memory placement across devices.

### 9.2 Truthful Care-Event Growth Accounting & Independent Discovery
- **Care Event Sources** (`src/lib/use-garden-data.ts`):
  - Shared positive moments (`relationship_events`, `event_type = 'positive'`, `visibility = 'ours'`)
  - Reconnected friction moments (`relationship_event_repair_outcomes`, contributing `+4` reconnection care weight)
  - Completed shared annoyance challenges (`annoyance_reframes` with `challenge_outcome = 'completed'`, contributing `+2` growth)
  - Shared important dates (`couple_important_dates` — past, present, and future dates enabled by migration `20261204220000`)
- **Independent Per-Partner New-Growth Discovery (`G.5g.1`)**:
  - Backed by `public.garden_growth_acknowledgements` (`UNIQUE (user_id, couple_id, event_kind, source_id)` with `ON DELETE CASCADE` on both `couple_id` and `user_id`).
  - Partner A acknowledging a new growth event via `acknowledge_garden_growth` marks it discovered for Partner A ONLY; Partner B still sees the new-growth highlight until Partner B visits and acknowledges it independently (`new-growth-highlight.ts`, `use-garden-highlight-param.ts`).

### 9.3 Painterly Botanical Assets
- Located in `assets/garden/painterly/` (**8 PNG files, ~10.4 MB total**, all verified 100% PNG magic bytes):
  - `woodland-backplate-light-v1.png` (3.1 MB), `oak-structure-sapling-alpha-v1.png` (1.7 MB), `oak-shoot-emerging-alpha-v1.png` (1.5 MB), `oak-structure-mature-alpha-v1.png` (1.4 MB), `oak-seedling-alpha-v1.png` (1.2 MB), `foliage-oak-cluster-alpha-v1.png` (657 KB), `oak-structure-branching-alpha-v1.png` (468 KB), `oak-acorn-planted-alpha-v1.png` (382 KB).
- Rendered via `PainterlyGardenRenderer.tsx` and `PainterlyTreeStructure.tsx`, verified by `scripts/test-garden-world.mjs` and `scripts/test-challenge-garden-lifecycle.mjs` (**176 / 176 PASS**).

---

## Chapter 10 — Annoyance Intelligence, Symbolic Knowledge Base and Frozen Architecture

### 10.1 Active GIF-Based Production Intelligence vs. Dormant Symbolic Text-Humor Baseline (`FINAL.KB`)
Static import-graph analysis from all production screens (`src/app/playful-reframe.tsx`, `gif-discovery.tsx`, `make-challenge-preview.tsx`, `challenge-lifecycle-preview.tsx`, `GifRecommendationPanel.tsx`) establishes a clear distinction between two preserved intelligence layers:

1. **Active Production Intelligence (17 `src/lib/` Modules — Invoked at Runtime)**:
   - **Mandatory Safety & Sensitivity Gate**: `src/app/playful-reframe.tsx` → `assessGifDiscoverySafety` (`src/lib/gif-discovery.ts`) → `src/lib/knowledge-resolver.ts`, `knowledge-graph-service.ts`, `semantic-normalizer.ts`, `semantic-parser.ts`, and compiled bundle `src/lib/compiled-knowledge-data.ts` (`1.1 MB`, SHA-256 `f4e8ba68...`). Serious, sensitive, or protected inputs bypass playful GIF recommendations completely.
   - **Symbolic GIF Recommendation & Matching**: `GifRecommendationPanel.tsx` → `src/lib/gif-recommendations/{runtime,gif-recommendation-plan,direct-retriever,compiled-lookup,compiled-knowledge-data,raw-intelligence}.mjs` (`2.8 MB` compiled bundle, SHA-256 `7eb8252f...`, `sourceFingerprint: ad132f55...`) + `lightweight-gif-planner.mjs`, `gif-search-planner-core.mjs`, `gif-search-phrase-refiner.mjs`.
   - **Live Retrieval & Persistence**: `src/lib/klipy-provider.ts` (calls `supabase/functions/klipy-gif-proxy/index.ts`) and `src/lib/annoyance-reframe.ts`.
   - **Zero Runtime LLMs**: Zero references to Qwen3, BGE, SetFit, ERG/ACE, OpenAI, Anthropic, Gemini, or `generate-lighter-angles` anywhere in `src/` or runtime `dependencies`.

2. **Frozen but Dormant Symbolic Text-Humor Intelligence (12 `src/lib/` Modules — Preserved for Future Development)**:
   - `src/lib/reframe-generator.ts`, `reframe-quality-guard.ts`, `gtvh/{factual_contract_types,relationship-experiment,symbolic_gtvh_generator,systemic_semantic_parser}.ts`, `pg-hkb-composer.ts`, `humor-strategies.ts`, `tone-composer.ts`, `semantic-classifier.ts`, `semantic-topics.ts`, and `situation-interpreter.ts`.
   - **Zero imports from `src/app/`, `src/components/`, `src/context/`, or `src/hooks/`** following the pivot to the GIF-driven Annoyance MVP (`pg-annoyance-gif-mvp-checkpoint-v1`). Retained intact and exercised by `scripts/knowledge/test-production-gtvh-routing.mjs` and `eval-symbolic-mvp-gate-a.mjs`. Further algorithm work remains frozen per `docs/intelligence/frozen-mvp.md` (`pg-intelligence-v1.2-mvp-freeze`) until product-owner authorization.

### 10.2 Knowledge-Base Completeness & Reproducibility Resources
- Both compiled bundles (`compiled-knowledge-data.ts` `1.1 MB` + `compiled-knowledge-data.mjs` `2.8 MB`) and all authored `knowledge/` directories retain the exact frozen baseline: **24 categories** (15 prioritized + all 9 non-prioritized preserved), **65 situation families** (65 answer-bearing mappings, 43 shared records), **11,708 concepts**, **11,229 word senses**, **25,434 indexed lexical forms** (30,823 search-ready phrases), **4,768 relationships**, **40 frames**, **36 mechanisms**, **34 metaphor families**, **221 constructions**, and **8 VerbNet classes / 755 verbs**.
- **Build-Time & Reproducibility Resources**: `scripts/knowledge/compile_knowledge.py`, `knowledge/{concepts,lexical,mvp-coverage,relationships,compiled,humor,semantic-frames,domains,ontology,modifiers,emotions,contexts,behaviors,sensitivity,licenses,manifest.json,PROVENANCE.md}` (~15.4 MB), plus raw upstream corpora (`knowledge/sources/`, 79 MB) and benchmarks (`knowledge/benchmarks/`, 1.1 MB).

### 10.3 FINAL.KB Resource Classification & Historical Recovery Locations (`FINAL.KB.2`)

| Category | Resources | Current Status & Recovery Reference |
|---|---|---|
| **A — Required Production Runtime** | 17 active `src/lib/` modules, both compiled bundles (`1.1 MB` + `2.8 MB`), `supabase/functions/klipy-gif-proxy/`, `assets/` (`18 MB`) | **Retained unchanged** (checksum-verified). |
| **B — Build-Time / Reproducibility** | Authored `knowledge/` directories, `PROVENANCE.md`, `licenses/`, `scripts/knowledge/compile_knowledge.py` & validators | **Retained unchanged**. |
| **C — Evaluation / Dev Resources** | 12 dormant symbolic text-humor modules (`reframe-generator.ts`, `gtvh/*`), `knowledge/{sources,benchmarks}`, `scripts/knowledge/` eval/test suites | **Retained unchanged** for frozen baseline verification. |
| **D — Historical Recovery Only** | 329 historical `test-results/` files (`81 MB`: `symbolic-intelligence-consolidated/`, `erg-15-category-rollout-recovery.tar.gz` 33 MB, `functional-intelligence-scaling-pilot-recovery.tar.gz`, `reference-guided-semantic-foundation-recovery.tar.gz`) | **Untracked from Git index (`git rm --cached`)**; local copies preserved on disk under gitignored `test-results/`; permanently recoverable from commits `1f89e74`, `ad19496` (`pg-integration-candidate-v1`), and `06bd64f`. Archive scan found `0` remote secrets (`BASELINE-SOURCE.tar.gz` contained only local Supabase CLI demo JWTs in historical E2E scripts). |
| **E — Redundant / Unintentionally Retained** | `checkpoints/checkpoint-130/` (382 MB untracked BGE/SetFit `BertModel`); `pg-matcher-review.zip` (2.7 MB); unused `supabase/functions/generate-lighter-angles/` (12 KB) | `checkpoints/` added to `.gitignore`; `pg-matcher-review.zip` and `generate-lighter-angles/` removed from tracked tree with checksummed recovery copies at `/home/kaivlya/purple-garden-snapshots/final-kb2-recovery-20261205/` and Git commits `1f89e74` / `ad19496`. |

### 10.4 Measured Frozen Text-Humor Capability & Known Guard Limitations (`docs/intelligence/frozen-mvp.md`)
- Historical controls: **325/325**; additional safety probes: **12/12**; observed external inference calls: **0**; desktop Node p95: **3.88 ms** (full-scope run; **27.42 ms** under concurrent replay; native mobile device p95 is **UNVERIFIED**).
- Full frozen development corpus displayed humor: **61/650**; paired qualitative review: factual/polarity accuracy **77/89**, complete semantic understanding **31/89**, satisfactory humor **4/89**.
- Known limitation: Rule-based extraction and lexical validation can miss clause context or event status; keep automatic free-text humor gated and follow `docs/intelligence/constraint-based-roadmap.md` only when reopened.

---

## Chapter 11 — KLIPY Integration and Partner Challenge Lifecycle

### 11.1 Authenticated Server-Side KLIPY Proxy (`GIF.1`)
- **Edge Function**: `supabase/functions/klipy-gif-proxy/index.ts` (`verify_jwt: true` in `supabase/config.toml` and deployed remotely as `v1`, `ACTIVE`, `86 kB`, Function ID `398a6287-1511-43c2-9386-be606df109cc`).
- **Security Controls**:
  - Validates Supabase JWT at gateway **and** via in-function `supabase.auth.getUser()` (rejects missing/invalid JWTs with `HTTP 401`).
  - Reads rotated `KLIPY_API_KEY` exclusively from server-side Deno environment (`supabase secrets`); zero exposure in client bundles or responses.
  - Enforces short keyword phrase validation (`1–8` words, max `100` chars) — rejects private narratives with `HTTP 400`.
  - Uses pseudonymous hashed `customer_id` (`pg_<fnv1a>`), `content_filter=high`, and strict `https://` media URL extraction (`static.klipy.com`).
  - Caps recommendation results at `5` (`isManual: false`) and manual discovery at `12` (`isManual: true`).
  - **Rate Limiting**: Currently an in-memory per-isolate sliding window (`20 requests / 60s` per `user.id`, returning `429` with `{ items: [], rateLimited: true }`). Adequate for dev/beta; **must be backed by a distributed store before public production launch**.
- **Client Provider (`src/lib/klipy-provider.ts`)**: Defaults to `"klipy"` (`mock` is strictly opt-in via `EXPO_PUBLIC_GIF_PROVIDER=mock` for offline CI); never silently substitutes mock GIFs on live error or empty search.

### 11.2 End-to-End Partner Challenge Lifecycle (`GIF.2`)
1. Partner A generates a playful angle in `playful-reframe.tsx`, optionally selects a live KLIPY GIF (recommendations or `/gif-discovery`), and builds a challenge in `make-challenge-preview.tsx`.
2. Saving calls `save_annoyance_reframe` with `p_client_request_id` (deduplicating retries), optional `p_include_reframe_with_partner` masking, strictly isolated `annoyance_private_notes`, and KLIPY metadata (`gif_provider`, `gif_id`, `gif_slug`, `gif_media_url`, `gif_preview_url`, `gif_title`).
3. Partner B discovers the challenge via Home notification / `get_active_partner_annoyance_challenges` (with `reframe_text` masked as `NULL` when not shared, and zero private notes exposed), views it in `challenge-lifecycle-preview.tsx`, and accepts or dismisses via `respond_to_annoyance_challenge`.
4. Completing via `complete_annoyance_challenge` (or `resolve_challenge_outcome` for `'not_this_time'` with `fallback_reward`) is idempotent, records a shared memory in `challenge_memories` (retrieved cleanly via `get_challenge_memories` after `20261204235500` fixed Postgres `42702`), and awards `+2` Shared Garden growth.


---

## Chapter 12 — Repair, Reflections, Home and Shared-Space Architecture

### 12.1 Accepted Lineage A Repair Workflow (vs. Excluded ROS-03C Model)
- **Active Schema**: `relationship_event_repair_responses` (arrival codes: `heard`, `need_time`, `suggest_next_step`; settlement codes: `ready`, `reconnecting`, `need_time`), `relationship_event_repair_outcomes` (takeaway tags: `feeling_heard`, `giving_space`, `small_gesture`, `talking_it_through`, `time_together`), `submit_repair_response`, and `complete_repair_reconnection`.
- **Frontend Hook & UI**: `src/lib/use-repair-workflow.ts` and `src/app/event/[id].tsx`, using keyboard- and touch-accessible `RepairRadioGroup.tsx` / `RepairRadioGroup.web.tsx` (Category D.5 recovered from `0c880da`).
- **Repair Memory Guidance**: `src/lib/repair-memory.ts`, `WhatHelpedBefore.tsx`, `RepairMemorySuggestion.tsx`, backed by `friction_moment_relations` and `friction_repair_memory_suppressions` with a strict same-category database constraint trigger (`20261117035659`).
- **Why ROS-03C Was Excluded (Category F)**: Lineage B's `event_repair_states` model (`20261023090000`–`20261108180000`) retires `relationship_events.status`, `repair_method`, and `reconnected_at`, which would break Lineage A's Repair Memory, Home activity receipts, and Garden `+4` reconnection accounting. Only its standalone security, privacy, and accessibility improvements (Categories D.1–D.5) were adapted cleanly.

### 12.2 Reflections, Home & Dual-Space (`Mine` / `Ours`) Consistency
- **Private Reflections**: Stored strictly in `event_private_reflections` (`author_id = auth.uid()`), never returned to the partner even on shared (`ours`) moments.
- **Weekly Reflections**: `src/app/weekly-reflection.tsx` + `src/lib/weekly-reflection.ts`, backed by `weekly_reflections` and hardened `weekly_reflections_validate` trigger (`20261120182706`).
- **Home (`My Rhythm`) & Attention Tracking**: `src/app/home.tsx`, `src/lib/home-activity.ts`, `home_activity_receipts`, and `relationship_event_attention_states` prioritize active repair moments, shared partner challenges, and unread activity while clearing opened receipts per user.
- **Mine / Ours Consistency**: `src/lib/spaces-summary.ts` aligns space counters and preserves origin navigation between Home, `Mine`, `Ours`, and `/event/[id]`.

---

## Chapter 13 — Security and Privacy Improvements

All five Category D security & accessibility items from Lineage B were cleanly adapted and verified on the authoritative branch without altering Lineage A's repair model:

| Category | Improvement | Implementation | Verification Evidence |
|---|---|---|---|
| **D.1** | Revoke `PUBLIC`/`anon` `EXECUTE` on 13 legacy functions; scope `challenge_memories` RLS to `{authenticated}` | `supabase/migrations/20261205003000_harden_legacy_function_privileges_and_challenge_memory_roles.sql` | Local 5-persona matrix (25/25 PASS); Remote `HTTP 401` on 7 anon RPC probes (INT.3b.1) |
| **D.2** | Require active couple membership for `relationship_events` DELETE/UPDATE | `supabase/migrations/20261205003500_require_membership_for_relationship_event_deletion.sql` | Former member & Unrelated User C DELETE returns `0` rows locally and remotely (INT.3c) |
| **D.3** | Close existence/visibility oracle in `submit_event_perspective` & `withdraw_event_perspective` | `supabase/migrations/20261205004000_close_perspective_rpc_existence_oracle.sql` | Remote Unrelated User C received identical `"Event unavailable"` for real and nonexistent UUIDs (INT.3c) |
| **D.4** | Foreground client membership-loss revalidation & unauthorized deep-link blocking | `src/hooks/useCoupleMembershipGuard.ts` wired into `UserIdentityContext.tsx`, `events.tsx`, `event/[id].tsx`, `challenge-lifecycle-preview.tsx` | Live revocation cleared stale shared moments on both `localhost:8081` (GIT.2b.2) and `localhost:8082` (INT.3c) |
| **D.5** | Keyboard- and touch-accessible repair radio controls | `src/components/RepairRadioGroup.tsx`, `RepairRadioGroup.web.tsx`, `CouplyUI.tsx`, `event/[id].tsx` | Live Playwright `[role="radiogroup"]` / `[role="radio"]` + `Enter` key `aria-checked="true"` (INT.1) |

Additional security controls enforced:
- **Zero Client Secret Exposure**: `KLIPY_API_KEY` rotated and stored exclusively in remote Supabase Edge Function secrets (and gitignored `.env.local` locally); audited at `0` hits across web (`dist/`, `/tmp/int3c-dist-remote`) and Android Hermes (`.hbc`) bundles.
- **No Sensitive Data in Telemetry / External Requests**: Raw irritation text, private reflections, extracted facts, and provenance never leave the device or enter `klipy-gif-proxy` (which rejects >8-word / >100-char narrative inputs with `HTTP 400`).

---

## Chapter 14 — Local and Remote Environment Setup and Configuration

### 14.1 Prerequisites
- Node.js `v24.x` (`v24.21.0` verified), `pnpm` `10.x` (`pnpm-lock.yaml` v9.0), Docker (for local Supabase), Supabase CLI `v2.120.0` (pinned in devDependencies; do not upgrade arbitrarily).

### 14.2 Environment Files & Variable Contract (Zero Secret Values Listed)
- **`.env` (Remote development target — gitignored)**:
  - `EXPO_PUBLIC_SUPABASE_URL=https://taxxvpkgzyevrhbytlqi.supabase.co`
  - `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<remote-publishable-key>`
- **`.env.local` (Local development target — gitignored, overrides `.env` when running local Expo)**:
  - `EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321`
  - `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<local-supabase-anon-key>`
  - `EXPO_PUBLIC_GIF_PROVIDER=klipy` (or `mock` for offline CI)
  - `KLIPY_API_KEY=<server-only-rotated-key-for-local-edge-function>` *(never prefixed with `EXPO_PUBLIC_`)*
- **Remote Supabase Edge Function Secrets (`taxxvpkgzyevrhbytlqi`)**:
  - `KLIPY_API_KEY` (rotated credential set via `npx supabase secrets set`), plus Supabase platform defaults (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, etc.).
- **EAS `preview` Environment Variables (`kaivlya1993s-team/purple-garden-alpha`)**:
  - `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and secret file `GOOGLE_SERVICES_JSON` (consumed by `app.config.js`).

### 14.3 Running Locally (Standard Procedure)
```bash
# 1. Verify pnpm config & install exact lockfile dependencies
node scripts/check-pnpm-config.cjs
pnpm install --frozen-lockfile

# 2. Start local Supabase (PostgreSQL 17, Auth, Storage, Studio)
npx supabase start

# 3. Serve local KLIPY Edge Function (reads server-only KLIPY_API_KEY from .env.local)
npx supabase functions serve klipy-gif-proxy --env-file .env.local

# 4. Start Expo dev server (or export static web preview)
pnpm exec expo start
# Health check (verifies localhost:8081, local Auth 54321, local klipy-gif-proxy):
./scripts/dev-health-check.sh
```
> **Expo `.env.local` Precedence Warning**: When building an isolated remote-connected web bundle while `.env.local` exists locally, pass `EXPO_NO_DOTENV=1` and `--clear` alongside explicit `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` so Metro does not silently inline `127.0.0.1:54321`.

---

## Chapter 15 — GitHub Synchronization and Checkpoint History

### 15.1 Authoritative Remote Checkpoint (`INT.2`, 2026-12-05)
- **Branch**: `feature/annoyance-gif-partner-lifecycle` (pushed cleanly via non-force push to `origin`).
- **Annotated Tag**: `pg-integration-candidate-v1` (`de48ef41cafe4616725b751a550912a0158adcff` → `ad194969f6a2927ffd049445b05baf12eebc9dbb`).
- **7 Structured Integration Commits (atop `06bd64f`)**:
  1. `1505c62` — `feat(db): add GIF, Garden discovery, and D.1-D.3 security hardening migrations`
  2. `4d4712b` — `feat(garden): complete oak lifecycle, parallel ecology, auto-discovery, and important-date integration`
  3. `03d7efe` — `feat(gif): integrate authenticated KLIPY Edge Function proxy and real-GIF partner challenge lifecycle`
  4. `dc5b32d` — `fix(privacy,a11y,ts): add membership-loss revalidation, accessible repair radios, and zero-error TypeScript stabilization`
  5. `6371bbf` — `ci(verify): add offline GitHub Actions CI, PR/issue templates, health check, and regression updates`
  6. `3372875` — `docs(handover): add database audit, 37-branch genealogy, selective integration plan, and INT.1 acceptance reports`
  7. `ad19496` — Final INT.2 handover checkpoint synchronization.

### 15.2 Outstanding Files Requiring Final Documentation Commit (Section 4 Audit)
As of `DOC.1a`, **zero source code files are modified or untracked**. The only untracked files in `git status --short` are the 6 post-INT.2 handover reports:
1. `docs/handover/int3a-remote-supabase-preflight.md`
2. `docs/handover/int3b1-remote-database-synchronization.md`
3. `docs/handover/int3b2-remote-klipy-deployment.md`
4. `docs/handover/int3c-remote-integration-acceptance.md`
5. `docs/handover/qa1a-native-build-readiness.md`
6. `docs/handover/purple-garden-complete-developer-handover.md` *(this document)*

### 15.3 Minimal GitHub Actions CI Change to Enable CI on Authoritative Branch
Inspecting `.github/workflows/ci.yml` (lines 3–7):
```yaml
on:
  pull_request:
    branches: [main, feature/annoyance-gif-partner-lifecycle]
  push:
    branches: [main]
```
- **Minimal Required Change (1 line, zero deployment jobs added)**: Change line 7 from `branches: [main]` to `branches: [main, feature/annoyance-gif-partner-lifecycle]` so direct pushes to the authoritative branch automatically trigger the offline verification workflow (`check-pnpm-config.cjs`, `pnpm install --frozen-lockfile`, `tsc --noEmit`, stabilized ESLint, `176/176` Garden/Challenge regressions, offline Expo web export, and zero-secret `dist/` check). *(Not modified in DOC.1a per no-code-changes rule.)*

---

## Chapter 16 — Local and Remote Acceptance Evidence

| Milestone | Scope | Key Verified Evidence | Verdict |
|---|---|---|---|
| **G.6.1b / G.6.2** | TS, ESLint, DB Replay & Restore | `0` TS errors; 36→39 isolated replay `0` errors; full `pg_dump` restore verified; `26/26` RLS enabled | **PASS** |
| **GIT.2b.1–2b.3** | D.1–D.5 Security/A11y + E.1–E.3 CI | 5-persona DB auth matrix **25/25 PASS**; live revocation & deep-link block; `176/176` regressions | **PASS** |
| **INT.1** | Full Local Integrated Web + DB | Isolated couple Journeys A–E, keyboard radio a11y, offline CI export (`22` routes, `0` secrets), external snapshot (`67` files, `0` SHA-256 errors) | **PASS** |
| **INT.3a / 3b.1** | Remote Preflight & 11 Pending Migrations | Remote backup checksummed (`remote_schema.sql` 170 KB, `remote_data.sql` 165 KB); isolated rehearsal PASS; `39/39` remote parity; **100% row preservation** (`auth.users: 24`, `couples: 6`, `relationship_events: 50`, `annoyance_reframes: 4`); `7/7` anon RPCs `HTTP 401` | **PASS** |
| **INT.3b.2** | Remote `klipy-gif-proxy` Deployment | Rotated `KLIPY_API_KEY` set remotely; `klipy-gif-proxy` `v1` `ACTIVE` (`verify_jwt: true`, `86 kB`); `OPTIONS 200`, missing/invalid JWT `401` | **PASS** |
| **INT.3c** | Remote Frontend (`localhost:8082`) + Remote Backend | `98` remote Supabase requests, `0` local `54321`, `0` direct `api.klipy.com`, `0` console/page errors; live KLIPY `search` (5), `trending` (5), `manual` (8), `empty` (0, no mock), `narrative` (`400`), `HEAD static.klipy.com` (`200 image/gif`), `12/12` live `<img>` loads; Partner A/B/C end-to-end journeys + live membership-loss UI/RLS verification; atomic cleanup with **27/27 remote tables** restored to exact pre-test baseline | **PASS** |
| **QA.1a** | Native Android & iOS Build Readiness | `38/38` asset magic-byte match; Android Hermes export `10.20 MB` `.hbc` + `15.07 MB` assets (`0` secrets); `v0.1.1` APK `119.27 MB`; estimated candidate APK `~132–136 MB`, installed `~150–220 MB` (≤ 300 MB budget) | **READY AFTER `.easignore` (Builds Deferred)** |

---

## Chapter 17 — Known Defects, Limitations and Deferred Development

### 17.1 Known Technical Limitations (Transparent Register)
1. **In-Memory KLIPY Rate Limiter**: `klipy-gif-proxy` enforces `20 req/min/user` in Deno isolate memory (live 21-request `429` burst not triggered to conserve quota). Must move to a distributed store (Postgres or Redis/Upstash) before public multi-region scale.
2. **Legacy 7-Arg `create_relationship_moment` Overload**: Coexists alongside the active 8-arg overload for backward compatibility with older Alpha APKs; safe to retire in a future additive cleanup migration.
3. **Repository ESLint Debt**: Stabilized routes (`challenge-lifecycle-preview.tsx`, `onboarding.tsx`, `klipy-provider.ts`, `GifRecommendationPanel.tsx`, `gif-discovery.tsx`, `useCoupleMembershipGuard.ts`, `RepairRadioGroup*.tsx`) enforce **0 ESLint errors** in CI; legacy screens still carry pre-existing lint warnings/debt tracked for incremental cleanup.
4. **Local `main` vs `origin/main` Divergence**: Local `main` remains at `8d54809` while `origin/main` is at `f0dab9b` (Lineage B). Do **not** merge `origin/main` wholesale into `feature/annoyance-gif-partner-lifecycle`.
5. **Symbolic Intelligence Guard Limitations**: Documented in `docs/intelligence/frozen-mvp.md` (missed clause roles/event-status edge cases; free-text humor remains conservatively gated).
6. **Untracked Experimental Model Checkpoints (`./checkpoints/`, 382 MB)**: Present in local workspace only (not committed); must be excluded via `.easignore` before any future EAS cloud build.

### 17.2 Explicitly Deferred Features (Category C & Product-Owner Decisions)
- **Category C.1 — Independent Partner Perspectives UI (`0451c37`, `14444cb`)**: DB table `event_perspectives` and hardened RPCs (`D.3`) are installed on both local and remote DBs; UI composer deferred post-MVP to avoid duplicating cognitive load in the repair loop.
- **Category C.2 — Dedicated `/my-contributions` Route (`27ad9d1`, `d4897f9`)**: Deferred post-MVP; existing `Mine` space in `src/app/events.tsx` preserves author-owned private reflections even after couple departure.
- **Category E.4 — Lineage B `.agents/skills` (`01d9930`)**: Intentionally deferred because its instructions conflict with authoritative `AGENTS.md` (references excluded ROS-03C repair model and Node 22).
- **Native Android & iOS Cloud Builds & Physical Device QA**: Deferred to a later development phase by product-owner decision.
- **Constraint-Based Symbolic Intelligence Roadmap (`docs/intelligence/constraint-based-roadmap.md`)**: Deferred until product-owner authorization.

### 17.3 Intentionally Excluded Incompatible Implementations (Category F)
- **ROS-03C `event_repair_states` migrations & acceptance suite** (`20261023090000`–`20261108180000`, `scripts/ros03c_acceptance.py`): Competing repair data model incompatible with Lineage A's repair workflow, Repair Memory, and Garden `+4` reconnection accounting.
- **Disabled local KLIPY pilot server** (`test-results/klipy-pilot/server.mjs`): Superseded by `supabase/functions/klipy-gif-proxy/index.ts`.

---

## Chapter 18 — Native Android and iOS Readiness (Builds & Device Tests Explicitly Deferred)

> **Product-Owner Decision (2026-12-05)**: Android and iOS EAS cloud builds, physical device acceptance, `app.json` version bumps, and on-device installed-footprint measurement are **deferred** to a later development phase. Full readiness evidence is preserved in `docs/handover/qa1a-native-build-readiness.md`.

### 18.1 Android Readiness (`com.purplegarden.alpha`)
- **Historical EAS Builds**: `v0.1.0` (`versionCode: 1`, `a9c5d2df`) and `v0.1.1` (`versionCode: 2`, `ee27909a`, **119.27 MB** universal APK) built cleanly via `npx eas-cli@27.11.0 build --platform android --profile preview` under `kaivlya1993s-team/purple-garden-alpha` (`projectId: 6fe9f272-713b-46f1-957d-51f6bb0fd0f7`).
- **Pre-Build Safeguards Required When Native Phase Resumes**:
  1. Add a **surgical `.easignore`** excluding `checkpoints/` (`382 MB` experimental model weights), `test-results/` (`632 MB` local recovery archives), `knowledge/sources/` (`79 MB` raw upstream corpora), `knowledge/benchmarks/` (`1.1 MB`), `docs/`, `scratch/`, `dist/`, and `.env.local` — while **retaining** `knowledge/PROVENANCE.md`, `knowledge/licenses/`, `knowledge/manifest.json`, and `knowledge/mvp-coverage/` (do not blindly exclude the entire `knowledge/` directory).
  2. Bump `app.json` `android.versionCode` from `2` → `3` (and `version` to `"0.1.2"` or `"0.2.0-rc.1"`) for in-place upgrade compatibility over `v0.1.1`.
  3. Run `npx eas-cli@27.11.0 build --platform android --profile preview` (internal APK only) and measure actual installed size on physical hardware (**target ≤ 300 MB**; estimated **~150–220 MB**).

### 18.2 iOS Readiness (`UNVERIFIED / NOT READY`)
- Zero historical EAS iOS builds (`[]`).
- Required before iOS acceptance: configure `ios.bundleIdentifier`, `ios.buildNumber`, `ios.infoPlist` (`NSPhotoLibraryUsageDescription`), Apple Developer Team credentials, Ad Hoc/TestFlight provisioning, APNs push key, and physical iOS hardware verification.

---

## Chapter 19 — Developer Continuation Instructions

1. **Checkout Authoritative Branch**:
   ```bash
   git checkout feature/annoyance-gif-partner-lifecycle
   git status
   ```
2. **Verify Local Environment & Quality Gates**:
   ```bash
   node scripts/check-pnpm-config.cjs
   pnpm install --frozen-lockfile
   NODE_OPTIONS=--max-old-space-size=4096 npx tsc --noEmit
   node --experimental-loader ./scripts/ts-resolver.mjs --test \
     scripts/test-garden-world.mjs \
     scripts/test-challenge-garden-lifecycle.mjs
   ```
3. **Database Changes Policy**: Always add **additive, timestamped SQL migrations** under `supabase/migrations/`. Never edit historical applied migrations (`20261001000000`–`20261205004000`), never run `supabase db reset --linked` against remote `taxxvpkgzyevrhbytlqi`, and always verify isolated replay before proposing remote `supabase db push`.
4. **Expo / Native Dependency Changes**: Read the `expo` major version (`57`) in `package.json`, consult `https://docs.expo.dev/versions/v57.0.0/` and `https://docs.expo.dev/llms.txt`, and always install via `npx expo install <package>`. Never hand-create `android/` or `ios/`.
5. **Next Planned Milestones (Upon Product-Owner Approval)**:
   - Optional 1-line `.github/workflows/ci.yml` push-trigger update + final documentation commit for the 6 post-INT.2 handover files.
   - Later native phase: add `.easignore`, bump `versionCode: 3`, build internal Android preview APK, complete physical Android/iOS device acceptance.

---

## Chapter 20 — AI Coding-Agent Guardrails (Authoritative `AGENTS.md` Rules)

1. **Intelligence Freeze**: Keep the symbolic engine (`src/lib/reframe-generator.ts`, `knowledge/`) frozen; do not start algorithm work or add runtime LLM providers without explicit product-owner authorization and privacy review.
2. **Privacy & Secret Hygiene**: Never log, print, commit, or transmit raw user narratives, private reflections, extracted facts, `KLIPY_API_KEY`, or Supabase `service_role` keys in client bundles, telemetry, or chat.
3. **Expo SDK Verification**: Never rely on stale training memory for Expo/EAS/RN APIs; verify against versioned Expo SDK 57 docs (`docs.expo.dev/versions/v57.0.0/`).
4. **Approval Gates**: Obtain explicit user approval before Git commits/pushes, remote Supabase migrations/writes, secret rotations, and EAS cloud builds/deployments.
5. **Preserve Dirty Work & Historical Assets**: Never destructively reset branches, delete experimental `test-results/` or snapshots, or merge divergent `origin/main` wholesale.
6. **Keep Diagnostic Harnesses Outside Mobile Imports**: Keep `scripts/knowledge/`, oracle annotations, and `test-results/` strictly outside `src/` mobile imports.

---

## Chapter 21 — Backup, Recovery and Troubleshooting Procedures

### 21.1 Verified External Backups & Snapshots (Outside Repo & `/tmp`)
1. **INT.1 Application Snapshot**: `/home/kaivlya/purple-garden-snapshots/int1-baseline-20261205/` (`67` essential files + `SHA256SUMS.txt`, `0` checksum failures).
2. **INT.3a Remote Database Backup (`taxxvpkgzyevrhbytlqi`)**: `/home/kaivlya/purple-garden-snapshots/int3a-remote-backup-20261205/`:
   - `remote_schema.sql` (`170 KB`) — verified via `sha256sum -c SHA256SUMS.txt`
   - `remote_data.sql` (`165 KB`, `--data-only --use-copy`) — verified via `sha256sum -c SHA256SUMS.txt`
   - **Restore Command (to clean PostgreSQL 17 target)**: `psql -v ON_ERROR_STOP=1 -f remote_schema.sql && psql -v ON_ERROR_STOP=1 -f remote_data.sql`.
3. **G.6.2 Working-Tree Snapshot (Ignored Local)**: `test-results/snapshots/g62-working-tree-snapshot-20261205/` (`46` files, `SHA256SUMS.txt` verified `OK`).

### 21.2 Outstanding Direct WSL PostgreSQL Connectivity Limitation
- **Docker Desktop WSL2 Host-Port Reset (`127.0.0.1:54322`)**: Direct host-level PostgreSQL client commands (`psql postgresql://postgres:postgres@127.0.0.1:54322/postgres` and `npx supabase db lint --local`) intermittently fail in WSL2 with `ECONNRESET` across the Docker Desktop port-forwarder.
- **Verified Workaround**: Execute direct local PostgreSQL catalog, replay, backup, and lint SQL checks inside the running database container via `docker exec -i supabase_db_relationship-prototype psql -U postgres ...`. HTTP-based Supabase endpoints on `127.0.0.1:54321` (PostgREST, Auth, Storage, Edge Functions) are unaffected.

### 21.3 Common Troubleshooting
- **Metro loads `127.0.0.1:54321` when building for remote**: Pass `EXPO_NO_DOTENV=1` and `--clear` so `.env.local` does not override explicit env vars.
- **Local `klipy-gif-proxy` times out on first request**: Deno Edge Runtime isolate cold start under heavy CPU load (~4 s); retry once warm or verify via `./scripts/dev-health-check.sh`.
- **Android AAPT2 `gradlew` failure on assets**: Run a magic-byte vs extension check across `assets/` (all 38 current images verified clean).
- **`permission denied for table couple_important_dates` on INSERT**: Do not pass `created_by` explicitly; column-level least-privilege grants allow only `(couple_id, label, event_date)` and populate `created_by` server-side.
- **WSL2 `supabase db lint --local` `ECONNRESET` on `127.0.0.1:54322`**: Execute catalog/SQL checks directly inside container `supabase_db_relationship-prototype` via `docker exec`.

---

## Chapter 22 — Public-Release Prerequisites

Before any public beta or App Store / Google Play launch (beyond internal development on `relationship-prototype-dev`), complete all of the following:
1. **Distributed KLIPY Rate Limiting**: Replace the per-isolate in-memory rate limiter in `supabase/functions/klipy-gif-proxy/index.ts` with a shared backing store (PostgreSQL table or Upstash Redis) enforcing per-user and global quotas across concurrent Deno isolates.
2. **Production Supabase Project & Environment Separation**: Provision a dedicated production Supabase project separate from `relationship-prototype-dev` (`taxxvpkgzyevrhbytlqi`), apply all 39 migrations, configure production `KLIPY_API_KEY`, and enable automated daily point-in-time recovery (PITR).
3. **Native Android & iOS Acceptance**: Add `.easignore`, increment `versionCode`, build signed Android `.aab` (Play Store) and iOS `.ipa` (TestFlight/App Store), verify installed footprint ≤ 300 MB on physical hardware, verify FCM/APNs push delivery, camera/photo picker, gestures, and on-device symbolic intelligence p95 latency.
4. **Playful Reframe Gate A / MVP Acceptance**: Complete product-owner qualitative Gate A review (`node scripts/knowledge/eval-symbolic-mvp-gate-a.mjs`, ≥ 18/24 satisfactory) before expanding free-text humor beyond current gates.
5. **Repository Trunk Consolidation**: Merge or fast-forward the authoritative integrated branch into the chosen production trunk after product-owner sign-off, enable CI on the active trunk, and cut the final release freeze tag.
6. **Legal, Store & Privacy Compliance**: Finalize Privacy Policy, Terms of Service, account/data deletion flow (GDPR/App Store requirement), and App Store / Play Store data-safety disclosures.
