---
name: Architecture / Modularization Refactor
about: Decouple frontend/backend, adopt rn-paper or ts-supabase, or enforce SOLID boundaries
title: 'refactor(<scope>): '
labels: enhancement
assignees: ''
---

## Motivation
<!-- Which coupling, layering, or maintainability issue is this refactor solving? -->

## Target Boundaries
- **Current state**: <!-- e.g., route directly imports `supabase` client -->
- **Target state**: <!-- e.g., thin route -> hook view-model -> injected service interface (`ts-supabase` adapter) -->
- **Owned paths** (for `.agents/COORDINATION.md`):

## Invariants That Must Not Change
- [ ] Approved product behavior and privacy/visibility semantics remain identical
- [ ] Existing RLS, RPC, and trigger protections remain untouched (or separately verified)
- [ ] All existing `node:test` suites (`tests/*.test.cjs`) and static acceptance tests remain green

## Verification
- [ ] TSDoc/JSDoc added to new/modified exported symbols
- [ ] `pnpm run ci:check` and `pnpm run test:acceptance:static` pass
