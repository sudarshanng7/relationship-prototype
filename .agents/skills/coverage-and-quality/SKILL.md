---
name: coverage-and-quality
description: >-
  Runs and verifies static analysis (expo lint), TypeScript typechecking,
  pnpm config checks, Node unit/harness tests, and repository drift checks.
---

# Quality Gates Runbook

Run the full pre-PR verification gate:
```bash
pnpm run ci:check
```
Which executes:
1. `pnpm run check:config` — pnpm workspace policy check
2. `pnpm run lint` — ESLint 9 (`eslint-config-expo/flat`)
3. `pnpm run typecheck` — `tsc --noEmit` (`strict: true`)
4. `pnpm test` — `node --test tests/*.test.cjs`
5. `pnpm run index:check` — `REPO_INDEX.md` drift check
6. `pnpm run agents:check` — Gemini + Codex config & skill parity check
