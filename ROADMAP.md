# Relationship OS — Roadmap (`ROADMAP.md`)

> Living milestone tracker for `sudarshanng7/relationship-prototype`.
> Read alongside [AGENTS.md](AGENTS.md), [REPO_INDEX.md](REPO_INDEX.md), [.agents/COORDINATION.md](.agents/COORDINATION.md), and [docs/engineering/development-baseline.md](docs/engineering/development-baseline.md).

## Guiding Guardrails (Non-Negotiable)

- **Do not merge `TestBranch` wholesale.** Prototype features built off `TestBranch` must be re-integrated cleanly onto `main`'s hardened ROS-03C RLS/RPC foundation in small, reviewable PRs.
- **No remote branch cleanup without explicit owner approval.** All remote branches remain preserved as reference until the owner explicitly authorizes pruning/archiving.
- **Architecture baseline**: Follow [.agents/skills/engineering-standards/SKILL.md](.agents/skills/engineering-standards/SKILL.md) — thin `src/app/` route shells, decoupled service interfaces, strict TypeScript, TSDoc on exported symbols, and full `node:test` + static/SQL acceptance coverage.
- **Product privacy & dignity**: Independent partner perspectives, private-by-default personal repair states, explicit sharing, zero relationship-health scores, zero conflict gamification, and zero therapist-like authority.

---

## Track 0 — Repository Housekeeping & Governance

- [x] Multi-agent governance (`AGENTS.md`, `GEMINI.md`, `.codex/config.toml`, `.gemini/settings.json`, `.agents/COORDINATION.md`, 11 shared skills, git hooks, `REPO_INDEX.md`, starter CI) — merged in PR #8.
- [x] Add offline ROS-03C static Python acceptance checks (`test:acceptance:static`) to CI and `package.json`.
- [x] Add GitHub PR & Issue templates (`.github/pull_request_template.md`, `.github/ISSUE_TEMPLATE/`).
- [x] Document scripts, `.githooks` activation, and multi-agent workflow in `README.md`.
- [ ] *(Owner action)* Enable GitHub branch protection / ruleset on `main` requiring `verify` CI check + PR review.
- [ ] *(Owner decision)* Decide whether to create a persistent `dev` integration branch or standardize on `main`-only PRs.
- [ ] *(Owner-gated — deferred)* Audit and prune/archive stale remote branches once features are accounted for.

---

## Track 1 — Architecture Modernization, Decoupling & Modularization

### 1A. Backend Decoupling (`ts-supabase` Evaluation & Service Layer)
Current state on `main`: **8 of 10 route screens** in `src/app/` (`index.tsx`, `onboarding.tsx`, `home.tsx`, `events.tsx`, `event/[id].tsx`, `record-moment.tsx`, `my-contributions.tsx`, `profile.tsx`) and **2 components** (`EventRepairSection.tsx`, `AccountSessionBoundary.tsx`) directly import or reference `supabase`.

- [ ] Evaluate integrating `ts-supabase` as a decoupled backend client/adapter layer (check Expo 57 / RN 0.86 / TypeScript 6 / `pnpm` supply-chain policy compatibility).
- [ ] Define immutable domain types and typed error contracts in `src/types/` (separating domain models from raw PostgREST row shapes).
- [ ] Extract domain repository/service interfaces in `src/lib/` (auth/session, couple membership, moments/events, perspectives, repair states) using Dependency Inversion so hooks and `tests/*.test.cjs` harnesses inject services rather than concrete Supabase clients.
- [ ] Refactor `src/app/*` routes and `src/components/*` to consume view-model hooks (`src/hooks/`) instead of calling Supabase directly, keeping all 823+ `node:test` suites green.

### 1B. UI System (`rn-paper` from `mono-magic`) & Starter Cleanup
- [ ] Evaluate and bring in `rn-paper` (from `mono-magic`) as a dependency for all subsequent UI screens and re-integrated features.
- [ ] Establish theme tokens and accessible primitives wrapping `rn-paper` (preserving `accessibilityRole`, `accessibilityLabel`, and `accessibilityState` invariants).
- [ ] Audit and remove unused Expo starter template leftovers (`scripts/reset-project.js`, `src/app/explore.tsx`, `src/components/animated-icon.*`, `src/components/hint-row.tsx`, `src/components/web-badge.tsx`, `src/components/ui/collapsible.tsx`, `src/components/app-tabs.*`, `src/components/external-link.tsx`).

### 1C. Database & Release Readiness Gates
- [ ] Complete remaining ROS-03C runtime/DB acceptance gaps tracked in [docs/engineering/development-baseline.md](docs/engineering/development-baseline.md) before authorizing any migration 31+ or hosted deployment.

---

## Track 2 — `TestBranch` Feature Re-Integration Roadmap

> **Branch Ancestry Audit**: 18 remote branches descend from `origin/TestBranch` (diverging from `main` at `8d54809`), forming a chronological 73-commit progression up to `06bd64f` (`origin/feature/annoyance-gif-partner-lifecycle` & `origin/experiment/symbolic-intelligence-consolidation`, tag `pg-annoyance-gif-mvp-checkpoint-v1`), plus 1 side checkpoint commit `dd4c1a0` on `origin/checkpoint/purple-garden-after-d392c08`.
>
> **Re-integration rule**: Every phase below will be re-built cleanly on `main` after Track 1A/1B foundations are in place — using `rn-paper`, decoupled `ts-supabase`/service interfaces, and verified RLS/RPC protections.

### Phase A — Core UX, Spaces, Home Rhythm & Navigation
*Reference branches*: `origin/TestBranch` (`34a7ecf`), `origin/fix/home-activity-receipt-and-reflection` (`b2ca371`), `origin/fix/space-count-consistency-and-origin-navigation` (`2fed673`)

- [ ] Personalized "My Rhythm" home screen, "What matters now" states, and shared activity attention / seen receipts (without backlog accumulation).
- [ ] Private vs. shared spaces navigation, space count consistency, and origin-preserving event navigation.
- [ ] Partner identity & app entry personalization, workspace / "Our Space" navigation, and second-partner activation journey (`docs` + UX).

### Phase B — Purple Garden Visual Identity & Profile Media
*Reference branches*: `origin/TestBranch`, `origin/feature/purple-garden-branding` (`3214c95`), `origin/feature/persistent-personal-and-couple-images` (`86c7dda`)

- [ ] Purple Garden visual identity, themes, and organized appearance settings (built on `rn-paper` theme tokens).
- [ ] Partner & relationship profile details.
- [ ] Persistent personal and couple images (requires storage bucket + RLS/privacy review before porting).

### Phase C — Living Garden & Chronological Story Playback
*Reference branches*: `origin/TestBranch`, `origin/checkpoint/purple-garden-completion` (`81bfb3a`), `origin/checkpoint/purple-garden-after-d392c08` (`dd4c1a0`), `origin/checkpoint/purple-garden-mvp-foundation-final` (`def605e`)

- [ ] Shared living garden foundation, layered world visuals, and bounded exploration.
- [ ] Three-stage oak journey, progressive branching foliage, 100-unit truthful growth & downward progress recalculation.
- [ ] Chronological garden story playback & memory foliage.
- [ ] *Guardrail review*: Ensure garden metaphors never turn into relationship-health scores or conflict gamification.

### Phase D — Repair Memory & Private Weekly Reflection
*Reference branches*: `origin/feature/next-development` (`ce1d7cf`), `origin/feature/repair-memory-mvp-integration` (`5d686b0`), `origin/fix/repair-memory-category-matching` (`164c990`), `origin/feature/weekly-reflection-integration` (`29b7f49`), `origin/fix/weekly-reflection-security-hardening` (`29b7f49`), `origin/integration/mvp-customer-journey` (`29b7f49`)

- [ ] Private repair memory guidance & repair memory MVP integration with strict category matching (aligned with ROS-03C independent repair states).
- [ ] Evening check-in & private weekly reflection flow with hardened RLS/privilege boundaries (port security hardening from `29b7f49` and verify against ROS-03C privacy invariants).

### Phase E — Shared Lists, Playful Reframes & Tiny Challenges
*Reference branches*: `origin/TestBranch`, `origin/develop/post-alpha-feedback-v0.1.2` (`81ac599`, `312c9b8`)

- [ ] Real-time / bounded-refresh couple shared lists & tasks.
- [ ] Playful reframe flows and tiny challenge invitations (recipient preview, shared memories, rewards/bloom — reviewed against non-gamification guardrails).

### Phase F — Bounded Symbolic Intelligence & Annoyance GIF Partner Lifecycle
*Reference branches & tags*: `origin/develop/post-alpha-feedback-v0.1.2` (`2b57bdb`, tag `pg-intelligence-v1.2-mvp-freeze`), `origin/experiment/symbolic-intelligence-consolidation` (`06bd64f`), `origin/feature/annoyance-gif-partner-lifecycle` (`06bd64f`, tag `pg-annoyance-gif-mvp-checkpoint-v1`)

- [ ] Purple Garden bounded symbolic intelligence engine (v1.0 → v1.2 category-optimized baseline + evaluation records).
- [ ] Annoyance GIF MVP, knowledge base, experimental recovery/challenge UX, and partner persistence lifecycle (requires privacy/RLS review before DB persistence).

### Phase G — Mobile Alpha Readiness & Notifications
*Reference branches*: `origin/release/android-alpha-v0.1.0` (`c201aa6`), `origin/fix/mobile-alpha-stability-v0.1.1` (`7dfbae1`)

- [ ] Expo EAS project configuration, Android/iOS preview builds, and bundled asset verification.
- [ ] Mobile usability polish, legacy custom category compatibility, and push notifications / Firebase services configuration (with explicit privacy review so notifications never leak private content).
