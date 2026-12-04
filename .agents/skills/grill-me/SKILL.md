---
name: grill-me
description: >-
  Deep, structured architectural interview skill. Walks systematically through
  every branch of the design tree (problem/scope, Expo/RN navigation, Supabase
  schema/RLS, state/offline, failure modes/privacy, mobile UX/a11y, testing)
  asking one thorough question at a time — and ALWAYS briefly explaining all
  options (what each does + pros/cons) first.
---

# Deep `/grill-me` Architectural Interview Playbook

Use this skill whenever the user invokes `/grill-me` or asks to stress-test or design a feature before implementation.

## Core Rules
1. **Walk All Relevant Branches** (do not stop after 2–3 surface questions):
   1. Problem, Personas & Non-Goals
   2. Expo 57 / Expo Router / `@expo/ui` Stack & Navigation Fit
   3. Module Boundaries (`src/app`, `src/components`, `src/hooks`, `src/lib`, `src/types`)
   4. Supabase Schema, Migrations, RLS & Independent Perspective / Privacy Invariants
   5. State, Offline Behavior & Concurrency
   6. Edge Cases, Failure Modes & Security
   7. Mobile UX, iOS/Android/Web Parity & Accessibility
   8. Testing Strategy (`node:test`, SQL/Python acceptance, browser a11y) & Phased Delivery
2. **Explore First**: Read `REPO_INDEX.md` and `docs/` first — never ask what the codebase already answers.
3. **One Question at a Time** with **Mandatory Option Breakdown**:
   - Directly before asking, list 3–4 crisp options (1–2 lines each): **Option 1 (Recommended)** + pros/trade-off/why, followed by **Options 2–4** + pros/trade-offs.
4. **Exit Condition**: Only author the plan/design doc once all active branches have clear decisions (or the user asks to wrap up).
