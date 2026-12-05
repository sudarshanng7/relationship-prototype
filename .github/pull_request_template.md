## Summary
<!-- Briefly describe what changed and why. -->

## Linked Issue
- Closes #<!-- issue number, or N/A -->

## Purple Garden Privacy, Security & Architecture Guardrails
- [ ] No private reflection or raw annoyance text leaked through shared payloads, telemetry, KLIPY search queries, or external requests.
- [ ] No provider secrets (`KLIPY_API_KEY`) exposed in `EXPO_PUBLIC_*` variables, client bundles, or Git.
- [ ] Preserves existing SQL RLS, `SECURITY DEFINER` `search_path`, and `authenticated`-scoped RPC privileges (no UI-only authorization).
- [ ] Preserves accepted Living Garden lifecycle, Repair workflow, Repair Memory, and Annoyance/KLIPY challenge flows.
- [ ] Preserves frozen symbolic intelligence baseline (`docs/intelligence/frozen-mvp.md`) unless explicitly authorized.

## Verification
- [ ] `node scripts/check-pnpm-config.cjs`
- [ ] `NODE_OPTIONS=--max-old-space-size=4096 npx tsc --noEmit` (0 errors)
- [ ] `node --experimental-loader ./scripts/ts-resolver.mjs --test scripts/test-garden-world.mjs scripts/test-challenge-garden-lifecycle.mjs` (176/176 pass)
- [ ] `npx eslint --quiet` on all modified production files
- [ ] Isolated database replay verified (only if `supabase/migrations/` changed): [ ] Passed / [ ] N/A
- [ ] `git diff --check`
