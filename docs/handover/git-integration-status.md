# Git Integration Status & Preliminary Recovery Inventory

**Authoritative Integration Candidate:** `feature/annoyance-gif-partner-lifecycle` (`06bd64f` + G.6.2 working tree)  
**Comparison Target:** All 37 unique logical branches + 2 tags (as of 2026-12-05)

---

## 1. Classification Matrix

| Classification | Count | Branches | Action for GIT.2 / Consolidation |
|---|---:|---|---|
| **Integrated Ancestors of `HEAD`** | **27** | `ros-01`, `ros-02`, `ros-03`, `current`, `TestBranch`, `purple-garden-completion` (local/origin/bundle), `bundle/garden-aesthetic`, `bundle/branching-foliage`, `bundle/mvp-three-stage-journey`, `bundle/unique-growth`, `purple-garden-mvp-foundation-final`, `next-development`, `purple-garden-branding`, `repair-memory-mvp-integration`, `repair-memory-category-matching`, `home-activity-receipt-and-reflection`, `persistent-personal-and-couple-images`, `space-count-consistency-and-origin-navigation`, `weekly-reflection-integration`, `weekly-reflection-security-hardening`, `mvp-customer-journey`, `release/android-alpha-v0.1.0`, `fix/mobile-alpha-stability-v0.1.1`, `develop/post-alpha-feedback-v0.1.2`, `experiment/symbolic-intelligence-consolidation`, `feature/annoyance-gif-partner-lifecycle` | Already in `HEAD` commit history. Verify runtime preservation only where superseded (e.g., Garden, Repair, Intelligence). |
| **Superseded Side-Checkpoint** | **1** | `checkpoint/purple-garden-after-d392c08` (`dd4c1a0`) | Superseded by `checkpoint/purple-garden-mvp-foundation-final` (`def605e`) and G.5e–G.5g.3. Archive/retain tag reference only; do not merge. |
| **Equivalent / Backported Work** | **1** | `origin/feature/ros-03b-independent-perspectives` (`35ca8af`) | Its 8 ROS-03B DB migrations (`20261016100826`–`20261020180334`) are already present in Lineage A (`164c990`). UI differences require GIT.2 check. |
| **Divergent — Potentially Missing Accepted Security, CI & Governance Work (`origin/main`)** | **8** | `origin/feature/ros-frontend-integration` (`f4154ea`), `origin/feature/ros03c-local-dev-readiness` (`4eb6407`), `origin/integration/ros03c-testbranch-ui` (`aa1c4e2`), `origin/feature/ros-03c-independent-repair-states` (`2c062f5`), `origin/integration/ros03c-v0-acceptance` (`2c062f5`), `origin/chore/agents-skills-setup` (`01d9930`), `origin/chore/housekeeping-ci-templates-roadmap` (`b7e9cbc`), `origin/main` (`f0dab9b`) | **Primary GIT.2 audit focus.** Contains 16 ROS-03C security/repair migrations, privacy revocation revalidation, GitHub Actions CI, PR/issue templates, `.agents/skills`, and `TestBranch` re-integration roadmap. |
| **Uncommitted Working-Tree Development (G.5e–G.6.2)** | **43 files** | 33 modified + 10 untracked files on `feature/annoyance-gif-partner-lifecycle` | Authoritative frozen G.6.2 baseline (realistic oak lifecycle, Garden auto-discovery, future important dates, live KLIPY Edge Function, GIF.2 fixes, 0-error TS, G.6.2 DB audit). Commit only after explicit approval. |

---

## 2. High-Value Divergent Items on `origin/main` (`f0dab9b`) for GIT.2 Evaluation

1. **Database Security & Hardening (`20261023090000`–`20261116190000`, 16 migrations):**
   - `20261116190000_ros03c_revoke_anon_execute_on_couple_rpcs.sql` directly addresses the `anon_exec = true` defense-in-depth finding flagged in G.6.2!
   - Client table privilege hardening (`20261102180000`), event deletion membership guards (`20261106120000`/`160000`), visibility membership fencing (`20261108160000`), and write revocation guards (`20261108180000`).
   - *Caution:* ROS-03C's individual repair states (`20261023090000`–`20261104120000`) represent a **competing repair data model** vs. Lineage A's accepted `relationship_event_repair_responses` / `relationship_event_repair_outcomes` (`20261111115327`). Do **not** blindly merge; selectively evaluate in GIT.2.
2. **Client Privacy & Accessibility Hardening:**
   - Bounded secure refresh and membership-revocation revalidation on open event details and private views (`9bf2360`, `aa1c4e2`, `c876c0b`).
   - Keyboard-accessible repair radio groups (`0c880da`).
3. **Repository CI, Governance & Templates (PR #8 & PR #9):**
   - GitHub Actions verification workflow (`698c47c`, `01d9930`, `01fc331`).
   - PR and issue templates with privacy/engineering checklists (`6755321`).
   - `.agents/skills` and multi-agent coordination configs (`0c2bcc4`, `e653757`).
   - `TestBranch` re-integration roadmap (`d2cdcba`).

---

## 3. Current Working-Tree Delta (`feature/annoyance-gif-partner-lifecycle` atop `06bd64f`)

- **Modified tracked files (33):** Core Garden engine & renderers (`src/lib/garden/*`, `src/components/garden/*`, `src/app/garden.tsx`, `src/lib/use-garden-data.ts`), Challenge/GIF lifecycle (`src/lib/klipy-provider.ts`, `src/components/GifRecommendationPanel.tsx`, `src/app/gif-discovery.tsx`, `src/app/challenge-lifecycle-preview.tsx`, `src/app/make-challenge-preview.tsx`), Home/Events/Profile/Onboarding (`src/app/home.tsx`, `src/app/events.tsx`, `src/app/profile.tsx`, `src/app/onboarding.tsx`, `src/app/event/[id].tsx`), `supabase/config.toml`, `tsconfig.json`, and regression tests.
- **Untracked files (10):**
  - `supabase/functions/klipy-gif-proxy/index.ts` (GIF.1 live Edge Function)
  - 5 new migrations (`20261204100000` through `20261204235500`)
  - `scripts/dev-health-check.sh`
  - `docs/database/g62-migration-security-reproducibility-audit.md`
  - `docs/handover/git-branch-genealogy.md`, `branch-feature-inventory.md`, `git-integration-status.md`

---

## 4. Evidence Gaps & Notes for GIT.2

- **Local `main` is 92 commits behind `origin/main`**: Local `main` points to `8d54809` (2026-10-16) while `origin/main` points to `f0dab9b` (2026-12-04). No local branch was fast-forwarded during GIT.1 (read-only audit).
- **Ancestry ≠ Runtime Verification**: Being an ancestor of `HEAD` proves historical inclusion, not that every feature still functions unchanged; GIT.2 will perform selective functional comparison and recovery planning between Lineage A (`feature/annoyance-gif-partner-lifecycle` + G.6.2) and Lineage B (`origin/main`).

---

## 5. Final 37-Branch Classification & INT.1 Integration Inventory (GIT.2b.3 — 2026-12-05)

### Final Classification Across All 37 Logical Branches
- **Integrated (27 branches — Lineage A ancestors + `HEAD`):** `feature/ros-01-privacy-audit`, `feature/ros-02-supabase-migrations`, `feature/ros-03-relationship-event-model`, `current`, `TestBranch`, `checkpoint/purple-garden-completion`, `bundle/purple-garden-completion`, `bundle/garden-aesthetic`, `bundle/branching-foliage`, `bundle/mvp-three-stage-journey`, `bundle/unique-growth`, `checkpoint/purple-garden-mvp-foundation-final`, `feature/next-development`, `feature/purple-garden-branding`, `feature/repair-memory-mvp-integration`, `fix/repair-memory-category-matching`, `fix/home-activity-receipt-and-reflection`, `feature/persistent-personal-and-couple-images`, `fix/space-count-consistency-and-origin-navigation`, `feature/weekly-reflection-integration`, `fix/weekly-reflection-security-hardening`, `integration/mvp-customer-journey`, `release/android-alpha-v0.1.0`, `fix/mobile-alpha-stability-v0.1.1`, `develop/post-alpha-feedback-v0.1.2`, `experiment/symbolic-intelligence-consolidation`, `feature/annoyance-gif-partner-lifecycle`.
- **Superseded (2 branches):** `checkpoint/purple-garden-after-d392c08` (`dd4c1a0`, superseded by `def605e` + G.5e–G.5g.3), `origin/feature/ros-frontend-integration` (`f4154ea`, superseded by Lineage A MVP UI).
- **Functionally Equivalent (DB) + Deferred Post-MVP (UI) (1 branch):** `origin/feature/ros-03b-independent-perspectives` (`35ca8af`) — 8 DB migrations already in Lineage A (`164c990`); Independent Partner Perspectives UI (`0451c37`, `14444cb`) recommended **deferred post-MVP** pending final product-owner sign-off (DB contracts preserved & hardened in D.3).
- **Selectively Recovered + Intentionally Excluded Incompatible Portions (7 branches — Lineage B `origin/main` stack):**
  - `origin/feature/ros03c-local-dev-readiness` (`4eb6407`), `origin/integration/ros03c-testbranch-ui` (`aa1c4e2`), `origin/feature/ros-03c-independent-repair-states` (`2c062f5`), `origin/integration/ros03c-v0-acceptance` (`2c062f5`), `origin/chore/agents-skills-setup` (`01d9930`), `origin/chore/housekeeping-ci-templates-roadmap` (`b7e9cbc`), `origin/main` (`f0dab9b`).
  - **Selectively Recovered:** D.1–D.3 database security migrations (`20261205003000`–`20261205004000`), D.4 client membership-loss privacy safeguards (`useCoupleMembershipGuard.ts` + 4 screens), D.5 accessible repair controls (`RepairRadioGroup.tsx`/`.web.tsx` + `CouplyUI.tsx` + `event/[id].tsx`), E.1–E.3 repository CI & templates (`.github/workflows/ci.yml`, PR/issue templates, `scripts/check-pnpm-config.cjs`).
  - **Deferred Post-MVP:** Separate `/my-contributions` route (`27ad9d1`, `d4897f9`) — recommended NOT to add a separate destination; fold into `Mine` only if later requested.
  - **Intentionally Excluded:** ROS-03C `event_repair_states` competing repair model (`20261023090000`–`20261108180000`, `scripts/ros03c_acceptance.py`) and conflicting ROS-03C `.agents/skills` instructions (superseded by `AGENTS.md`).

### Complete Final Integration File Inventory (Ready for INT.1 Commit Staging)
1. **Production Source (35 files):**
   - Modified (30): `src/app/{challenge-lifecycle-preview,event/[id],events,garden-visual-qa,garden,gif-discovery,home,make-challenge-preview,onboarding,playful-reframe,profile}.tsx`, `src/components/{CouplyUI,GifRecommendationPanel,RepairMemorySuggestion,WhatHelpedBefore}.tsx`, `src/components/garden/{GardenExplorer,GardenProgressSection,PainterlyGardenRenderer,PainterlyTreeStructure}.tsx`, `src/context/UserIdentityContext.tsx`, `src/lib/{annoyance-reframe,garden-generator,home-activity,klipy-provider,use-garden-data,use-repair-workflow}.ts`, `src/lib/garden/{build-garden-world,explorable-memories,index,renderer-config,stage-contracts}.ts`, `tsconfig.json`, `supabase/config.toml`.
   - New (5): `src/components/RepairRadioGroup.tsx`, `src/components/RepairRadioGroup.web.tsx`, `src/hooks/useCoupleMembershipGuard.ts`, `src/lib/garden/new-growth-highlight.ts`, `src/lib/garden/use-garden-highlight-param.ts`.
2. **Database Migrations (39 total; 8 new untracked in working tree):**
   - `supabase/migrations/20261001000000` through `20261126230000` (31 committed) + `20261204100000` through `20261205004000` (8 new: GIF metadata, shared challenge RPC, Garden growth acks, future important dates, challenge memory ambiguity fix, D.1–D.3 security hardening).
3. **KLIPY Backend Edge Function (1 new directory):**
   - `supabase/functions/klipy-gif-proxy/index.ts`.
4. **Tests, Scripts & Repository CI Infrastructure:**
   - Modified (2): `scripts/test-garden-world.mjs`, `scripts/test-challenge-garden-lifecycle.mjs`.
   - New (7): `.github/workflows/ci.yml`, `.github/pull_request_template.md`, `.github/ISSUE_TEMPLATE/{bug,feature,refactor}.md`, `scripts/check-pnpm-config.cjs`, `scripts/dev-health-check.sh`.
5. **Handover & Database Audit Documentation (6 new files):**
   - `docs/database/g62-migration-security-reproducibility-audit.md`
   - `docs/handover/{git-branch-genealogy.md,branch-feature-inventory.md,git-integration-status.md,cross-branch-feature-traceability.md,selective-integration-plan.md,git-inventory.json}`.
6. **MUST REMAIN EXCLUDED FROM GIT COMMITS (Gitignored):**
   - Secrets & local env: `.env.local` (contains server-side `KLIPY_API_KEY`).
   - Build outputs & temporary/experimental artifacts: `dist/`, `test-results/` (including `test-results/snapshots/g62-working-tree-snapshot-20261205/` and `test-results/klipy-pilot/`), `/tmp/*`.
