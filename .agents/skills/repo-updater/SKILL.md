---
name: repo-updater
description: >-
  Synchronizes repository documentation and indexes after completing any task:
  regenerates REPO_INDEX.md, verifies Gemini/Codex config parity, and updates
  README.md and ROADMAP.md.
---

# Repository Updater & Post-Task Sync Playbook

Run at the end of every feature, bugfix, or refactor before opening a PR:
1. `pnpm run index:sync && pnpm run index:check`
2. `pnpm run agents:check`
3. Update `README.md` / `ROADMAP.md` if routes, scripts, or milestones changed.
4. Commit sync changes as `docs(repo): sync REPO_INDEX and documentation`.
