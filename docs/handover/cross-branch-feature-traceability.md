# Cross-Branch Feature Traceability Matrix — `sudarshanng7/relationship-prototype`

**Comparison Target:** Current working tree on `feature/annoyance-gif-partner-lifecycle` (`06bd64f` + G.5e–G.6.2 baseline)  
**Durable Snapshot Verified:** `test-results/snapshots/g62-working-tree-snapshot-20261205/` (`46 files`, `SHA256SUMS.txt` verified `OK`)  
**Machine-Readable Inventory:** [docs/handover/git-inventory.json](file:///home/kaivlya/projects/relationship-prototype/docs/handover/git-inventory.json)

---

## 1. Lineage A — All 28 Product/MVP Branches (vs. Current Working Tree)

| # | Branch (Tip SHA) | Intended Feature(s) | Current Implementation Location | DB / Backend Dependencies | Status vs. Working Tree | Verification Evidence |
|---:|---|---|---|---|---|---|
| 1 | `feature/ros-01-privacy-audit` (`d2ec3a8`) | App scaffold & ROS-01 privacy principles | `src/app/`, `docs/` | None | **Retained** (Cat A) | Baseline docs & RLS |
| 2 | `feature/ros-02-supabase-migrations` (`68ae3b8`) | Core Supabase schema | `supabase/migrations/20261001000000_*` | `profiles`, `couples`, `couple_members`, `couple_invites`, `relationship_events` | **Retained** (Cat A) | G.6.2 36-migration replay |
| 3 | `feature/ros-03-relationship-event-model` (`40f2d55`) | Mine/Ours visibility, private reflections, invite acceptance | `src/app/record-moment.tsx`, `src/app/event/[id].tsx`, `src/app/events.tsx` | `event_private_reflections`, `create_relationship_moment`, `set_moment_visibility`, `accept_couple_invite` | **Retained & Improved** (Cat A) | G.6.2 replay + E2E |
| 4 | `current` (`8d54809`) | PR #4 merge point (local `main` alias) | Same as #3 | Same as #3 | **Retained** (Cat A) | Ancestor of `HEAD` |
| 5 | `TestBranch` (`34a7ecf`) | Onboarding, partner/couple profiles, important dates, couple tasks, repair workflow, initial Garden | `src/app/onboarding.tsx`, `profile.tsx`, `shared-list.tsx`, `event/[id].tsx`, `garden.tsx` | `couple_tasks`, `user_partner_profiles`, `couple_profiles`, `couple_important_dates`, `relationship_event_repair_*` | **Retained & Improved** (Cat A) | R.1, G.5g.2, G.6.2 |
| 6–11 | `checkpoint/purple-garden-completion` (`81bfb3a`), `bundle/purple-garden-completion` (`81bfb3a`), `bundle/garden-aesthetic` (`fb8eec4`), `bundle/branching-foliage` (`7144c9c`), `bundle/mvp-three-stage-journey` (`999396b`), `bundle/unique-growth` (`0314a23`) | Early 2.5D Garden lifecycle, attention states, Home receipts, branching foliage, 3-stage MVP ceiling, unique couple growth | `src/lib/garden/*`, `src/components/garden/*`, `src/app/garden.tsx`, `src/lib/home-activity.ts` | `relationship_event_attention_states`, `home_activity_receipts` | **Retained & Improved** (Cat A) | `test-garden-world.mjs` (158/158) + G.5f.5 |
| 12 | `checkpoint/purple-garden-after-d392c08` (`dd4c1a0`) | Intermediate post-verification Garden checkpoint | Superseded by `def605e` and G.5e–G.5g.3 | None unique | **Superseded** (Cat B) | Diff vs `def605e` confirmed |
| 13 | `checkpoint/purple-garden-mvp-foundation-final` (`def605e`) | Frozen Garden foundation reference | `src/lib/garden/*`, `src/components/garden/*` | Same + G.5g.1/G.5g.2 extensions | **Retained & Improved** (Cat A) | G.5e–G.5g.3 acceptance |
| 14 | `feature/next-development` (`ce1d7cf`) | Private repair memory guidance | `src/lib/repair-memory.ts`, `src/app/event/[id].tsx` | `friction_moment_relations`, `friction_repair_memory_suppressions` | **Retained** (Cat A) | `test-repair-memory.mjs` |
| 15 | `feature/purple-garden-branding` (`3214c95`) | Brand icons, mascots, splash, normalized assets | `assets/`, `app.json` | None | **Retained** (Cat A) | Exported in `dist/` |
| 16 | `feature/repair-memory-mvp-integration` (`5d686b0`) | Repair Memory MVP UI integration | `src/app/event/[id].tsx`, `src/lib/repair-memory.ts` | Same as #14 | **Retained** (Cat A) | Live UI + R.1 |
| 17 | `fix/repair-memory-category-matching` (`164c990`) | Strict same-category repair memory constraint + backported ROS-03B DB migrations | `supabase/migrations/20261117035659_*` & `20261016*`–`20261020*` | `event_perspectives` (DB only), category trigger | **Retained** (Cat A) | G.6.2 replay |
| 18 | `fix/home-activity-receipt-and-reflection` (`b2ca371`) | Home reflection access & cleared opened activity | `src/app/home.tsx`, `src/lib/home-activity.ts` | `home_activity_receipts` | **Retained** (Cat A) | Live Home verification |
| 19 | `feature/persistent-personal-and-couple-images` (`86c7dda`) | Persistent personal cover & couple avatar uploads | `src/lib/profile-media.ts`, `src/app/home.tsx`, `src/app/profile.tsx` | `20261120142831_*`, Storage policies | **Retained** (Cat A) | Live Home screenshot |
| 20 | `fix/space-count-consistency-and-origin-navigation` (`2fed673`) | Mine/Ours counts & origin-preserving navigation | `src/lib/spaces-summary.ts`, `src/app/events.tsx`, `src/app/event/[id].tsx` | `relationship_events`, `event_private_reflections` | **Retained** (Cat A) | `test-space-counts-and-navigation.mjs` |
| 21–23 | `feature/weekly-reflection-integration`, `fix/weekly-reflection-security-hardening`, `integration/mvp-customer-journey` (`29b7f49`) | Weekly reflections & privilege hardening | `src/app/weekly-reflection.tsx`, `src/lib/weekly-reflection.ts` | `weekly_reflections`, `weekly_reflections_validate` | **Retained** (Cat A) | `test-weekly-reflection.mjs` |
| 24 | `release/android-alpha-v0.1.0` (`c201aa6`) | Android alpha bundling & image extension fixes | `assets/`, `app.json` | None | **Retained** (Cat A) | Expo export PASS |
| 25 | `fix/mobile-alpha-stability-v0.1.1` (`7dfbae1`) | Annoyance reframes, private notes, push tokens, 8-arg moment save, Firebase Android config | `src/lib/annoyance-reframe.ts`, `src/lib/notifications.ts`, `src/app/settings.tsx` | `annoyance_reframes`, `annoyance_private_notes`, `user_device_push_tokens` | **Retained & Improved** (Cat A) | GIF.2 + G.6.2 |
| 26 | `develop/post-alpha-feedback-v0.1.2` (`2b57bdb`, tag `pg-intelligence-v1.2-mvp-freeze`) | Challenge completion/memories/rewards, frozen symbolic intelligence v1.2 | `src/lib/reframe-generator.ts`, `knowledge/`, `src/app/challenge-lifecycle-preview.tsx` | `challenge_memories`, `complete_annoyance_challenge`, `resolve_challenge_outcome` | **Retained & Improved** (Cat A) | GIF.2 + G.6.1b |
| 27–28 | `experiment/symbolic-intelligence-consolidation` & `feature/annoyance-gif-partner-lifecycle` (`06bd64f` + G.6.2 WT) | Annoyance GIF MVP, live KLIPY Edge Function proxy, full oak lifecycle, Garden auto-discovery, future important dates, 0-error TS | `supabase/functions/klipy-gif-proxy/`, `src/lib/klipy-provider.ts`, `src/components/GifRecommendationPanel.tsx`, `src/app/gif-discovery.tsx`, `src/lib/garden/*` | Migrations `20261204100000`–`20261204235500` | **Authoritative Baseline** (Cat A) | GIF.1, GIF.2, G.6.1b, G.6.2 (176/176 PASS) |

---

## 2. Lineage B — All 9 Divergent `origin/main` Branches (vs. Current Working Tree)

| # | Branch (Tip SHA) | Intended Feature(s) | Status vs. Working Tree | Category | Notes |
|---:|---|---|---|---|---|
| 29 | `origin/feature/ros-03b-independent-perspectives` (`35ca8af`) | ROS-03B DB schema (`event_perspectives`) + Independent Partner Perspectives UI (`0451c37`) | **DB Retained; UI Missing** | **B (DB) / C (UI)** | DB migrations exist in Lineage A (`164c990`); `src/` has 0 references to `event_perspectives` / `submit_event_perspective` |
| 30 | `origin/feature/ros-frontend-integration` (`f4154ea`) | Phase 1 redesigned Home, Moments, Record Moment, bottom nav | **Superseded** by TestBranch/MVP UI | **B** | Lineage A has full Purple Garden MVP UI |
| 31 | `origin/feature/ros03c-local-dev-readiness` (`4eb6407`) | (a) ROS-03C `event_repair_states` model; (b) Private author-owned contributions view (`27ad9d1`); (c) Security migrations (`revoke_anon_execute`, deletion/visibility/write guards); (d) `scripts/local-dev/` + `check-pnpm-config.cjs` | **Mixed**: (a) Incompatible; (b) Missing; (c) Security improvements to adapt; (d) Useful tooling | **F / C / D / E** | See Selective Integration Plan |
| 32 | `origin/integration/ros03c-testbranch-ui` (`aa1c4e2`) | Privacy revalidation on open event/moments (`aa1c4e2`, `c876c0b`), keyboard-accessible repair radio groups (`0c880da`), perspective error hardening (`14444cb`) | **Missing** on Lineage A | **D (privacy/a11y) / C (perspectives)** | High-value, clean to adapt without ROS-03C DB model |
| 33–34 | `origin/feature/ros-03c-independent-repair-states` & `origin/integration/ros03c-v0-acceptance` (`2c062f5`) | Bounded secure refresh for private views (`9bf2360`), ROS-03C Python acceptance suite | **Missing** (refresh) / **Incompatible** (ROS-03C repair tests) | **D / F** | Adapt bounded refresh; exclude ROS-03C repair-state tests |
| 35 | `origin/chore/agents-skills-setup` (`01d9930`, PR #8) | `.github/workflows/ci.yml`, `.agents/skills/*`, `REPO_INDEX.md` generator | **Missing** on Lineage A | **E** | Cleanly adaptable to Lineage A verification suite |
| 36 | `origin/chore/housekeeping-ci-templates-roadmap` (`b7e9cbc`, PR #9) | `.github/pull_request_template.md`, `.github/ISSUE_TEMPLATE/*`, README verification docs | **Missing** on Lineage A | **E** | Directly reusable with zero code conflicts |
| 37 | `origin/main` (`f0dab9b`) | Merge of PR #9 (cumulation of #29–#36) | **Divergent** (+92/-73 vs `HEAD`) | **C / D / E / F** | Do NOT merge wholesale; selectively recover C/D/E only |

---

## 3. GIT.2b.2 Addendum — Category D.4 / D.5 Recovery & Category C Assessments (2026-12-05)

### Category D.4 & D.5 Recovery Completed
- **Recovered Commits:** `aa1c4e2`, `c876c0b`, `9bf2360` (D.4 client membership-loss privacy safeguards) and `0c880da` (D.5 accessible repair radio groups).
- **New / Modified Files:**
  - `src/hooks/useCoupleMembershipGuard.ts` (new bounded foreground membership revalidation hook: `AppState`, web `focus`/`online`/`visibilitychange`, 25 s foreground interval)
  - `src/components/RepairRadioGroup.tsx` & `src/components/RepairRadioGroup.web.tsx` (new, recovered from `0c880da`)
  - `src/context/UserIdentityContext.tsx`, `src/app/events.tsx`, `src/app/event/[id].tsx`, `src/app/challenge-lifecycle-preview.tsx`, `src/components/CouplyUI.tsx`
- **Live Verification Evidence (`http://localhost:8081`):**
  - Membership revoked while `/event/[id]` is open → focus revalidation immediately clears stale shared event data (`"This shared moment is no longer available."`).
  - Unauthorized deep-link `/challenge-lifecycle-preview?id=<foreign-uuid>` → displays `"CHALLENGE UNAVAILABLE"` without exposing partner data.
  - Fresh login after membership loss → Home renders uncoupled state cleanly; authorized personal data preserved.
  - Project-wide `tsc --noEmit`: **0 errors**; Regression suites: **176 / 176 PASS**; QA baseline intact (`reframes=8, memories=1, events=1, garden_ack=2`).

### Category C.1 Assessment — Independent Partner Perspectives (`0451c37`, `14444cb`)
- **Historical Capability:** Allowed each partner on a shared (`ours`) moment to submit, edit, or withdraw an independent free-text "perspective" (`event_perspectives`), suspended automatically if visibility transitioned back to `mine`.
- **Current Lineage A Equivalent:** Our current MVP already provides: (1) shared moment context (`shared_topic`), (2) strictly private reflections (`event_private_reflections`, author-only), (3) structured independent arrival & settlement repair responses (`relationship_event_repair_responses`), and (4) mutual readiness & takeaway completion (`relationship_event_repair_outcomes`).
- **What Is Genuinely Missing:** A **shared, free-text "how I experienced this moment" statement** from the non-creator partner alongside the structured repair responses.
- **Recommendation:** **Defer post-MVP (do not recover now).** Adding a separate free-text perspective composer on `/event/[id]` alongside private reflections and structured repair responses risks duplicating cognitive load in the MVP repair loop; the 8 DB migrations remain cleanly installed and hardened (D.3) if the product owner later chooses to enable it.

### Category C.2 Assessment — "My Contributions" (`27ad9d1`, `d4897f9`)
- **Historical Capability:** A dedicated `/my-contributions` screen querying `event_perspectives` and `event_repair_states` strictly by `author_id = auth.uid()` without reading parent event metadata, allowing users to review their own authored contributions even if the parent event was made private or membership was revoked.
- **Current Lineage A Equivalent:** Our `Mine` space in `src/app/events.tsx` already displays author-owned private reflections and personal moments, and preserves access to `mineReflections` even after couple membership is revoked.
- **Protected vs. Accessible After Leaving a Couple:**
  - *Accessible to author:* Own `event_private_reflections`, own `annoyance_private_notes`, own `profiles` / personal cover.
  - *Must remain protected:* Partner's shared events, partner's reflections, couple images, shared Garden, and partner's challenge memories.
- **Recommendation:** **Do NOT add a separate `/my-contributions` navigation destination.** If post-departure history of a user's own authored repair responses (`relationship_event_repair_responses` where `user_id = auth.uid()`) is desired later, fold it as an optional section inside the existing **Mine** tab (`src/app/events.tsx?scope=mine`) rather than adding a new route.
