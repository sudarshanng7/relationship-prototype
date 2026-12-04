---
name: Feature Request
about: Propose a new feature or clean port from a TestBranch prototype
title: 'feat(<scope>): '
labels: enhancement
assignees: ''
---

## Problem & Goal
<!-- Describe the user/couple need and how it fits the Relationship OS core lifecycle. -->

## Scope & Architecture Fit
- **Target Layer(s)**: <!-- `src/app/`, `src/components/` (`rn-paper`), `src/hooks/`, `src/lib/` (`ts-supabase`), `supabase/migrations/` -->
- **Reference Branch / Spec** (if porting from `TestBranch`): <!-- branch or commit SHA, if any -->

## Privacy & Product Guardrails
- Does this touch Mine vs. Ours visibility, perspectives, or repair states? <!-- Yes/No + details -->
- Does this require a new Supabase migration or RLS change? <!-- Yes/No -->
- Confirm no relationship-health scores or conflict gamification are introduced.

## Acceptance Criteria
- [ ] Behavior implemented cleanly per `.agents/skills/engineering-standards/SKILL.md`
- [ ] Unit/harness tests added in `tests/*.test.cjs` (and SQL/Python tests if touching migrations)
- [ ] `pnpm run ci:check` and `pnpm run test:acceptance:static` pass
- [ ] `REPO_INDEX.md` and `ROADMAP.md` updated if applicable

## Agent Claim (Optional)
- Add `status:in-progress` + `agent:gemini` or `agent:codex` and record owned paths in `.agents/COORDINATION.md` before starting.
