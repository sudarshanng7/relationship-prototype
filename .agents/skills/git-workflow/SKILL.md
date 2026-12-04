---
name: git-workflow
description: >-
  Mandatory Git branching, micro-atomic commit discipline, Conventional Commits,
  hunk-level staging, pre-PR history audits, and GitHub CLI (gh) PR/issue
  status lifecycle (status:in-progress -> status:in-review).
---

# Git Workflow & Micro-Atomic Commit Standards

## 1. Branching Model

1. **Activate `.githooks` once per clone**: `git config core.hooksPath .githooks`.
2. **Sync integration branch before starting** (use `dev` if enabled on `origin`, otherwise `main` — never commit directly to `main` or `dev`):
   ```bash
   git fetch origin
   git checkout -b <type>/<scope>-<slug> origin/dev   # or origin/main if dev is not yet created
   ```
   Allowed `<type>`: `feat`, `fix`, `refactor`, `test`, `docs`, `perf`, `build`, `ci`, `chore`.
3. **PR & Merge Rules**:
   - Open PRs targeting the agreed base branch (`--base dev` once `dev` is active, otherwise `--base main`), with Conventional Commit PR titles (`<type>(<scope>): <summary>`).
   - Final merge into `main` is strictly reserved for the human repository owner.

## 2. Micro-Atomic Commit Discipline

- **One logical unit per commit**: 1 hook/helper/function, 1 type contract, 1 component slice, 1 SQL migration, 1 test block, or 1 doc update.
- **Forbidden**: Whole-file hand-authored mega-commits, mixed concerns (code + tests + docs + formatting in one commit), or vague messages (`fix: stuff`).
- **Sole whole-file exception**: Untouched automated outputs (`generate-repo-index.mjs`, schema snapshots) isolated in their own `chore(<scope>): ...` commit.

## 3. GitHub Issue Lifecycle (`gh`)

| Stage | Labels | Action |
| :--- | :--- | :--- |
| **1. Planned** | *(open issue)* | Tracked in GitHub Issues. |
| **2. Active** | `status:in-progress` + `agent:<gemini\|codex>` | Claimed on GitHub and recorded in `.agents/COORDINATION.md`. |
| **3. In Review** | `status:in-review` | Verified PR opened (`Closes #<id>`). |
| **4. Released** | *(auto-closed)* | Owner merges into `main`. |

## 4. Pre-PR Audit Checklist

Run `git log --oneline --stat origin/<base>..HEAD` and verify:
1. Every commit is Conventional + micro-atomic.
2. `pnpm run ci:check` passes (`check:config`, `lint`, `typecheck`, `test`, `index:check`, `agents:check`).
3. If `supabase/migrations/` changed, relevant SQL/Python acceptance tests in `tests/sql/` & `tests/test_ros03c_acceptance.py` pass.
