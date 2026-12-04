---
name: Bug Report
about: Report a bug, regression, or privacy/access issue
title: 'fix(<scope>): '
labels: bug
assignees: ''
---

## Summary
<!-- Concise description of the bug. -->

## Steps to Reproduce
1.
2.
3.

## Expected vs. Actual Behavior
- **Expected**:
- **Actual**:

## Privacy / Security / RLS Impact
- Could this expose private partner data, bypass RLS/RPC guards, or break account isolation? <!-- Yes/No + details -->

## Environment
- Platform: <!-- iOS / Android / Web / Local Supabase -->
- Branch / Commit:

## Verification Criteria
- [ ] Regression test added in `tests/*.test.cjs` (or `tests/sql/` for DB/RLS bugs)
- [ ] `pnpm run ci:check` and `pnpm run test:acceptance:static` pass
