# Branch Feature Development Inventory — `sudarshanng7/relationship-prototype`

**Authoritative Integration Candidate:** `feature/annoyance-gif-partner-lifecycle` (`06bd64f` + G.6.2 working tree)  
**GitHub Base URL:** https://github.com/sudarshanng7/relationship-prototype

---

## 1. Shared Foundation (Root → `8d54809`)

### `origin/feature/ros-01-privacy-audit` (`d2ec3a8`, 2026-10-13)
- **Features/Work:** Initial Expo/React Native scaffold (`f544b1e`), privacy audit documentation (`docs(security): document ROS-01 privacy audit results`).
- **Migrations:** None.

### `origin/feature/ros-02-supabase-migrations` (`68ae3b8`, 2026-10-14)
- **Features/Work:** Initial Supabase migration baseline (`11 files changed, +1823/-4`).
- **Migrations:** `20261001000000_initial_schema.sql` (`profiles`, `couples`, `couple_members`, `couple_invites`, `relationship_events`, `health_check`).

### `origin/feature/ros-03-relationship-event-model` (`40f2d55`, 2026-10-16) → `current` / local `main` (`8d54809`, PR #4)
- **Features/Work:** Mine/Ours relationship event model, private reflections table separation, atomic moment save RPC, secure visibility transitions.
- **Migrations:** `20261013210000_secure_couple_invite_acceptance.sql`, `20261014154911_separate_private_reflections.sql`, `20261014155951_create_moment_save_function.sql`, `20261014193712_restrict_private_reflection_updates.sql`, `20261014204124_secure_event_visibility_transitions.sql`.

---

## 2. Lineage A — Product / MVP Development (`TestBranch` → `HEAD` `06bd64f`)

### `TestBranch` (`34a7ecf`, 2026-11-11)
- **Features Introduced:** Onboarding flow, partner/couple profiles, important dates, couple tasks, repair workflow (`submit_repair_response`, `complete_repair_reconnection`), initial Living Garden growth (`41 files, +32252/-1656`).
- **Migrations (5):** `20261110150712_create_couple_tasks.sql`, `20261110163642_*_user_partner_profiles.sql`, `20261110163732_*_couple_profiles_and_important_dates.sql`, `20261111115327_create_relationship_event_repair_workflow.sql`, `20261111120442_fix_private_reflection_author_policies.sql`.

### Purple Garden Foundation Series (`81bfb3a` → `def605e`, 2026-11-15 to 2026-11-16)
- **`checkpoint/purple-garden-completion` & `bundle/purple-garden-completion` (`81bfb3a`)**: Early 2.5D Garden lifecycle foundation, attention states, home activity receipts (`52 files, +35696/-1582`). Migrations: `20261113182708_create_relationship_event_attention_states.sql`, `20261113205152_create_home_activity_receipts.sql`.
- **`bundle/garden-aesthetic` (`fb8eec4`)**: Softened Garden growth presentation.
- **`bundle/branching-foliage` (`7144c9c`)**: Progressive branching foliage reveal.
- **`bundle/mvp-three-stage-journey` (`999396b`)**: Bounded MVP visual ceiling to three-stage oak journey (Acorn → Shoot → Seedling).
- **`bundle/unique-growth` (`0314a23`)**: Deterministic couple-unique memory diversification and foundation progress clarity.
- **`checkpoint/purple-garden-after-d392c08` (`dd4c1a0`, DIVERGENT side-checkpoint)**: Intermediate post-verification checkpoint off `d392c08` — **superseded** by `checkpoint/purple-garden-mvp-foundation-final` (`def605e`).
- **`checkpoint/purple-garden-mvp-foundation-final` (`def605e`)**: Frozen Garden foundation reference (`17 files, +3688/-593`), truthful growth & precise exploration, `scripts/test-garden-world.mjs`.

### Repair Memory, Branding, Home & Weekly Reflections (`ce1d7cf` → `29b7f49`, 2026-11-16 to 2026-11-20)
- **`feature/next-development` (`ce1d7cf`)**: Private repair memory guidance (`20261116155443_create_friction_moment_relations.sql`).
- **`feature/purple-garden-branding` (`3214c95`)**: Brand identity assets, app icons, splash/mascots, asset permission normalization.
- **`feature/repair-memory-mvp-integration` (`5d686b0`)**: End-to-end Repair Memory MVP UI integration (`8 files, +1602/-124`).
- **`fix/repair-memory-category-matching` (`164c990`)**: Same-category constraint trigger (`20261117035659_enforce_repair_memory_same_category.sql`) PLUS backported ROS-03B perspective migrations (`20261016100826` through `20261020180334`, 8 migrations).
- **`fix/home-activity-receipt-and-reflection` (`b2ca371`)**: Preserved Home reflection access and cleared opened activity receipts cleanly.
- **`feature/persistent-personal-and-couple-images` (`86c7dda`)**: Persistent personal cover & couple avatar images (`20261120142831_persist_personal_and_couple_images.sql`).
- **`fix/space-count-consistency-and-origin-navigation` (`2fed673`)**: Aligned Mine/Ours space counts and preserved event origin navigation.
- **`feature/weekly-reflection-integration` / `fix/weekly-reflection-security-hardening` / `integration/mvp-customer-journey` (`29b7f49`)**: Weekly reflections (`20261120172425_create_weekly_reflections.sql`) and privilege hardening (`20261120182706_harden_weekly_reflection_privileges.sql`).

### Android Alpha Releases & Symbolic Intelligence (`c201aa6` → `06bd64f`, 2026-11-20 to 2026-12-04)
- **`release/android-alpha-v0.1.0` (`c201aa6`)**: First Android alpha build fixes, bundled image extension corrections.
- **`fix/mobile-alpha-stability-v0.1.1` (`7dfbae1`)**: Shared/private RLS fix (`20261122145230`), mobile alpha stability batch (`20261122174000_mobile_alpha_stability_batch2.sql` — `annoyance_reframes`, `annoyance_private_notes`, push tokens, 8-arg `create_relationship_moment`), Firebase config for Android preview builds.
- **`develop/post-alpha-feedback-v0.1.2` (`2b57bdb`, tag `pg-intelligence-v1.2-mvp-freeze`)**: Challenge completion & memories (`20261124213000`), rewards & outcomes (`20261124222000`), partner challenge ambiguity fix (`20261126230000`), frozen symbolic intelligence v1.2 evaluation records & knowledge base (`193 files`).
- **`experiment/symbolic-intelligence-consolidation` & `feature/annoyance-gif-partner-lifecycle` (`06bd64f`, tag `pg-annoyance-gif-mvp-checkpoint-v1`)**: Annoyance GIF MVP, PG-HKB knowledge base, challenge preview UX, experimental KLIPY pilot server (`352 files`).

### Uncommitted Working Tree atop `06bd64f` (G.5e → G.6.2)
- **Features/Fixes:** Complete 8-stage realistic oak lifecycle with configurable MVP ceiling & parallel ecology (`G.5e`–`G.5f.5`), automatic independent new-growth discovery (`G.5g.1`), future important-date Garden eligibility (`G.5g.2`), multi-viewport Garden acceptance (`G.5g.3`), real KLIPY Edge Function proxy (`GIF.1` — `supabase/functions/klipy-gif-proxy/index.ts`), end-to-end real-GIF partner lifecycle (`GIF.2`), 0-error project-wide TypeScript stabilization (`G.6.1`/`G.6.1b`), and local dev health check (`scripts/dev-health-check.sh`).
- **Migrations (5):** `20261204100000_add_gif_metadata_to_annoyance_reframes.sql`, `20261204101500_add_get_shared_annoyance_challenge_by_id.sql`, `20261204194500_create_garden_growth_acknowledgements.sql`, `20261204220000_enable_future_important_date_garden_growth.sql`, `20261204235500_fix_get_challenge_memories_ambiguous_columns.sql`.

---

## 3. Lineage B — Remote `origin/main` (ROS-03B → ROS-03C → CI/Governance, Divergent from `8d54809`)

- **`origin/feature/ros-03b-independent-perspectives` (`35ca8af`, 2026-10-20)**: Independent partner perspectives DB foundation (`20261016100826`–`20261020180334`) & UI. *(DB migrations already equivalently present on Lineage A via `164c990`.)*
- **`origin/feature/ros-frontend-integration` (`f4154ea`, PR #5, 2026-10-23)**: Phase 1 redesigned Home, Moments, Record Moment, bottom navigation.
- **`origin/feature/ros03c-local-dev-readiness` (`4eb6407`, 2026-11-17)**: Isolated local Supabase profile, 16 ROS-03C security & individual repair-state migrations (`20261023090000_ros03c_*` through `20261116190000_ros03c_revoke_anon_execute_on_couple_rpcs.sql`), private author-owned contributions view, revocation write guards, reproducible pnpm checks.
- **`origin/integration/ros03c-testbranch-ui` (`aa1c4e2`, 2026-11-11)**: Integrated TestBranch visual design onto ROS-03C backend, keyboard-accessible repair radio groups, stale-access privacy revalidation.
- **`origin/feature/ros-03c-independent-repair-states` & `origin/integration/ros03c-v0-acceptance` (`2c062f5`, 2026-12-01)**: Merged ROS-03C local readiness + UI, bounded secure refresh for private views, Python acceptance test suite, 30-migration local setup guide.
- **`origin/chore/agents-skills-setup` (`01d9930`, PR #8, 2026-12-04)**: `.agents/skills` (11 shared skills), Gemini/Codex governance configs, `REPO_INDEX.md` generator, GitHub Actions starter verification workflow.
- **`origin/chore/housekeeping-ci-templates-roadmap` (`b7e9cbc`, PR #9, 2026-12-04) → `origin/main` (`f0dab9b`, 2026-12-04)**: GitHub PR/issue templates with privacy checklists, static ROS-03C Python acceptance CI, and `docs/roadmap` documenting architecture decoupling and `TestBranch` re-integration.
