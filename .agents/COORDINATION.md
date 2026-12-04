# Multi-Agent Coordination Ledger

> Live claim ledger shared by **Gemini / Antigravity (`agent:gemini`)**, **OpenAI Codex (`agent:codex`)**, and human contributors in `relationship-prototype`. Read this file and GitHub issue labels **before** starting any task.

## 1. Claim Protocol

1. **Claim on GitHub first.** Add `status:in-progress` **and** your agent label:
   - `agent:gemini`: Gemini / Antigravity sessions.
   - `agent:codex`: OpenAI Codex sessions.
2. **Record the claim below** (issue, feature/milestone, owned paths, branch prefix).
3. **Disjoint file ownership.** Never edit a path owned by another agent's active claim (especially `supabase/migrations/` or shared `src/types/`). Comment on the owning issue instead.
4. **Release on merge.** Swap `status:in-progress` for `status:in-review` when the PR is opened/merged to the integration branch, and move the row to *Released Claims*.

## 2. Standing Ownership

| Path | Owner | Notes |
| :--- | :--- | :--- |
| `.gemini/`, `GEMINI.md` | Gemini | Gemini settings, slash commands, specialist profiles, handovers. |
| `.codex/` | Codex | Codex project config (`config.toml`). |
| `.claude/`, `CLAUDE.md` | Existing | Preserve existing `expo@claude-plugins-official` setup. |
| `AGENTS.md`, `.agents/`, `scripts/ci/` | Shared | Coordinate edits via PR/issue to avoid conflicts. |

## 3. Active Claims

| Issue | Feature / Milestone | Agent | Owned Paths | Branch Prefix |
| :--- | :--- | :--- | :--- | :--- |
| *(none yet)* | — | — | — | — |

## 4. Released Claims

| Issue | Feature / Milestone | Agent | Merged PRs |
| :--- | :--- | :--- | :--- |
| *(none yet)* | — | — | — |
