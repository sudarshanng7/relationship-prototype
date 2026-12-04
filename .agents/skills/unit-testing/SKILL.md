---
name: unit-testing
description: >-
  Writes, audits, and executes unit, harness, accessibility, and SQL/Python
  acceptance tests for relationship-prototype (node:test *.test.cjs, custom
  screen harnesses, tests/sql/*, and optional future Jest/Vitest migration).
---

# Unit & Acceptance Testing Playbook (`relationship-prototype`)

## 1. Current Test Layers

1. **JS/TS Unit & Presentation Harness Tests (`tests/*.test.cjs`)**:
   - Uses Node's built-in `node:test` + `node:assert/strict` with harnesses in `tests/helpers/`.
   - Run: `pnpm test` (`node --test tests/*.test.cjs`).
2. **Browser Accessibility Check**:
   - `tests/browser/repair-accessibility.cjs` — verify roles, labels, and contrast/keyboard semantics on UI changes.
3. **Supabase SQL & Python Acceptance / Concurrency Tests**:
   - `tests/test_ros03c_acceptance.py` and `tests/sql/` — run whenever touching `supabase/migrations/`, RLS policies, or event/repair state transitions.

## 2. What Every Test Suite Must Cover
- Happy paths & default arguments/props.
- State transitions (loading, empty, success, error, retry, independent perspectives/privacy boundaries).
- Boundary & edge cases (empty lists, null/undefined, malformed inputs, concurrent updates).
- Deterministic fakes/harnesses — never hit production Supabase in unit tests.

## 3. Optional Upgrade Path (If Adding Jest/Vitest + Storybook Later)
- When component complexity warrants full RN component rendering or Storybook stories, introduce `@testing-library/react-native` + Vitest/Jest alongside existing `node:test` suites without breaking `pnpm test`.
