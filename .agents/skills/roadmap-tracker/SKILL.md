---
name: roadmap-tracker
description: >-
  Reads, plans, validates, and updates milestone progress in ROADMAP.md (or
  docs/ milestone trackers). Use when choosing the next task or marking
  deliverables complete.
---

# Roadmap Tracker Workflow

1. Read `ROADMAP.md` (if present), `docs/`, and `.agents/COORDINATION.md` to pick the next unblocked, unclaimed task.
2. Never mark an item `- [x]` until `pnpm run ci:check` passes and docs/migrations are verified.
3. Update checkboxes and phase status, then run `repo-updater`.
