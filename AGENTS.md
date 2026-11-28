This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Purple Garden intelligence

- The Playful Reframe MVP offers optional, private perspectives on everyday relationship quirks. The production screen calls `generateLighterAnglesHybrid` in `src/lib/reframe-generator.ts`. Generation is local and symbolic for every invocation mode.
- `bindSituation` owns safety and eligibility. Reflection, clarification, and unavailable outcomes bypass humor composers. For eligible text, explicit canonical links feed the relationship planner. The existing factual GTVH composition handles other supported patterns. Both paths use candidate validation and can return neutral continuation. PG-HKB provides knowledge assets, and its generic generation is outside the default route. Legacy rollback is for comparison and shares the eligibility gate.
- The factual contract represents actors, actions and affected entities, polarity, quantities and timing, location and physical state, claims, triggers, consequences, outcomes, and event relationships. Copy source facts where available. Leave missing facts optional, and express inventions only as unmistakable metaphors. Rule-based extraction and lexical validation can miss context or introduce unsupported details. Review actual angles before making quality claims.
- Keep raw text, extracted facts, and full provenance out of telemetry, external requests, and partner-facing payloads. Future provider work requires explicit approval and a privacy review. Any provider would sit behind local safety and eligibility checks, use opt-in data handling, and pass the same factual and quality validation. The existing Edge Function is outside the MVP generation path.
- Work with the repo's pnpm lockfile. Install the existing dependencies with `pnpm install --frozen-lockfile` if needed, and use `pnpm exec expo start`. Use the Expo commands above for native dependency changes and run lint and typecheck before handover.
- Run `node scripts/knowledge/test-production-gtvh-routing.mjs` for production-path control and focused eligible checks. Resolve benchmark identifiers through `knowledge/mvp-coverage/categories.json` and `supported-situations.json`. The historical export's category names are placeholders. Score controls by outcome and actual output, and review eligible angles for factual fidelity, relevance, language, and perspective diversity. Use `--controls-only` to isolate protection checks. Run `node scripts/knowledge/eval-symbolic-mvp-gate-a.mjs` for the 24-case production sample. Gate A requires qualitative review of at least 18 satisfactory results. Full MVP acceptance follows Gate A and uses the product owner’s overall, category, factual, safety, and language criteria. Desktop Node p95 is a development metric with a 100 ms target. Device performance requires device measurement.
- Preserve dirty work and keep experimental assets and historical results intact. Obtain approval before commits, pushes, remote Supabase changes, and EAS deployments.

### Intelligence freeze

- Keep the current symbolic engine frozen while finishing MVP features. Start further algorithm work only after product-owner authorization. See [the frozen baseline](docs/intelligence/frozen-mvp.md), [pre-rollout checks](docs/intelligence/pre-rollout-and-checkpoint.md), and [the deferred algorithm roadmap](docs/intelligence/constraint-based-roadmap.md).
- Keep diagnostic runners, oracle annotations and controlled transformations outside mobile imports. Keep local evidence under ignored `test-results/` and archive it separately for a Git handover.
