---
name: engineering-standards
description: >-
  Enforces SOLID architecture, clean TypeScript/Expo 57/React Native 0.86 code,
  Supabase/SQL safety, mobile performance hygiene, TSDoc documentation gates,
  and unit/acceptance testing standards. Use before designing, implementing,
  or reviewing any screen, hook, component, or migration.
---

# Engineering Standards (`relationship-prototype`)

Use this skill as a **mandatory quality baseline** alongside the existing project rules in `AGENTS.md`.

## 1. Layering & SOLID Principles

1. **Single Responsibility (SRP)**:
   - `src/app/` (Expo Router routes): thin screen shells composing hooks and components.
   - `src/components/`: presentational UI (`@expo/ui`, RN primitives, `global.css`); no direct Supabase queries inside leaf components.
   - `src/hooks/`: UI state, view-models, and lifecycle orchestration.
   - `src/lib/`: Supabase clients, domain services, and pure helpers.
   - `src/types/` & `src/constants/`: immutable domain types, error codes, and named constants.
   - `supabase/migrations/`: append-only, idempotent SQL migrations with RLS policies.
2. **Open/Closed & Dependency Inversion**:
   - Inject Supabase clients / service interfaces into hooks and harnesses so `tests/*.test.cjs` run deterministically without live network calls.
3. **Immutability & Strict TypeScript**:
   - `"strict": true`, zero `any` (use `unknown` + narrowing or generics).
   - Prefer `readonly` interfaces and `ReadonlyArray<T>`; never mutate arguments or state arrays in place.
4. **Explicit Typed Errors**:
   - Return structured error results at Supabase/service boundaries instead of swallowing errors or leaking raw PostgREST/Auth error objects to UI components.
5. **Mobile Performance & Accessibility**:
   - Use `FlatList` with stable `keyExtractor` for dynamic lists; clean up subscriptions/timers in `useEffect`.
   - Set `accessibilityRole`, `accessibilityLabel`, and `accessibilityState` on all interactive controls (verified by `tests/browser/repair-accessibility.cjs`).
6. **Zero Hardcoded Secrets**:
   - Load keys/URLs strictly via `.env` / `EXPO_PUBLIC_*` (never commit secrets).

## 2. Documentation & Testing Gates

- Document every exported TS/TSX symbol with TSDoc/JSDoc (`code-doc-generator`).
- Every behavior change ships with `node:test` tests in `tests/*.test.cjs` (and SQL/Python acceptance tests in `tests/sql/` when touching `supabase/migrations/`).
