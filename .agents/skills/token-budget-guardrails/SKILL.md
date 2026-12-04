---
name: token-budget-guardrails
description: >-
  Enforces token-budget, rate-limit, and tool-call guardrails for multi-agent and
  subagent tasks. Mandates index-first discovery via REPO_INDEX.md, scoped searches,
  disjoint file ownership, and 12-tool-call checkpoints.
---

# Token Budget & Rate-Limit Guardrails

## 1. Index-First Discovery (Zero Full-Repo Scans)
1. **Read `REPO_INDEX.md` FIRST** (1 tool call).
2. **FORBIDDEN**: `find .`, `ls -R`, `tree`, or repo-wide `rg`/`grep`. Scope searches to exact folders (`src/hooks`, `src/lib`, `tests`, `supabase/migrations`).
3. **Slice-Read Only**: Avoid reading entire files `>200` lines when only a specific symbol/section is needed; never re-read an unchanged file in the same session.
4. **Refresh `REPO_INDEX.md` Once at the End**: Never inside parallel workers.

## 2. Multi-Agent Discipline
- Check `.agents/COORDINATION.md` before starting; never edit files owned by another active agent claim.
- **Zero Survey Explorers**: Rely on `REPO_INDEX.md` and deterministic checks (`pnpm run ci:check`).
- **Model Tiering**:
  - High-reasoning tier: Architecture, Supabase RLS/concurrency, complex debugging.
  - Balanced tier: Feature screens, hooks, services.
  - Fast tier: Unit tests, TSDoc, README/index sync, lint fixes.
- **Hard `<=12`-tool-call / subtask checkpoint**: Check `git status -sb` and push clean atomic commits.
