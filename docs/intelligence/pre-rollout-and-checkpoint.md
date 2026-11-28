# Pre-rollout verification and Git checkpoint

## Shipping decision

- Keep automatic free-text humour behind a release gate. Use reviewed preset perspectives only where independently approved and retain private neutral continuation, clarification and respectful reflection for free text. Verify the gate covers edits, regeneration and exception recovery. The freeze does not implement a feature gate.
- Resolve the screen's status-less exception fallback before enabling automatic free-text humour. Force generation errors on ordinary and sensitive inputs and verify text, outcome and presentation. Also block plans that reverse polarity, invent completed actions or present pending events as observed.
- Clear release-scope lint failures in the Playful Reframe screen. The freeze check found a state update inside an effect and seven unescaped JSX entities. The intelligence modules had no lint errors in the same run. Typecheck passed.
- Run the focused protections and inspect both outcomes and visible copy. Keep raw free text, factual graphs, provenance and private notes out of logs, network inference, partner payloads and shared content. Verify the explicit share boundary using two authorized test accounts and synthetic text.
- Validate private entry, preset and free-text submission, rendering and tone choice, regeneration, edit and stale result invalidation, clarification, neutral and safety continuation, persistence and the chosen share path.
- Run the shipping build on native **Android and iOS**, recording build identifier, OS, device model, and physical device versus emulator or simulator. Test cold start, offline operation, memory, first and repeated generation latency, rapid edits, keyboard/input recovery and the private/shared flow. A native JS export or browser run provides bundle evidence only. Signed build, device and privacy acceptance require their own evidence.
- Keep full-scope intelligence acceptance separate from completing the other MVP features. See the [frozen measurements](frozen-mvp.md) and [future thresholds](constraint-based-roadmap.md).

## Reproduction

Run from the repository root with the existing dependencies. Use local synthetic cases only.

```sh
PG_KNOWLEDGE_OUTPUT_ROOT=/tmp/pg-freeze-repro python3 scripts/knowledge/compile_knowledge.py
NODE_NO_WARNINGS=1 node scripts/knowledge/audit-symbolic-inventory.mjs test-results/pg-maturity freeze /tmp/pg-freeze-repro/knowledge/compiled/runtime_knowledge_bundle.json
NODE_NO_WARNINGS=1 node scripts/knowledge/test-production-gtvh-routing.mjs
NODE_NO_WARNINGS=1 node scripts/knowledge/test-production-gtvh-routing.mjs --controls-only
node --test scripts/test-reframe-privacy-flow.mjs
pnpm exec tsc --noEmit
pnpm exec eslint src/app/playful-reframe.tsx src/lib/reframe-generator.ts src/lib/semantic-parser.ts src/lib/knowledge-resolver.ts src/lib/pg-hkb-composer.ts src/lib/reframe-quality-guard.ts src/lib/gtvh
```

Use the recorded full-scope replay for this freeze. Its 650 outcome, text, semantics and provenance records matched the previous run. If reproducing it, run `node scripts/knowledge/eval-symbolic-maturity.mjs run test-results/pg-maturity reasoning-replay`. Use the controlled evaluation README under `test-results/pg-reasoning/` to reproduce the development-only comparisons.

The freeze reran 325 controls, 12 extra safety probes, the 83 eligible display regression, privacy, and the grammar, predicate, semantic-routing and behavioural suites. Direct exception-helper checks confirmed that it returns the same protected, clarification and neutral wording as the main entry point for representative inputs. The screen still discards the typed outcome in its exception handler.

Offline Expo exports produced Android and iOS Hermes bundles. Both source maps contain the authoritative screen, resolver, parser, planner and compiled knowledge. Neither map contains the development runners, manually supplied annotations, benchmark corpora or external experiment sources. See `test-results/pg-maturity/freeze-mobile-bundles.json`. This verifies the inspected export graphs. Native runtime verification remains open.

## Local evidence archive

The verified archive is `.local-evidence/pg-intelligence-v1.2-mvp-freeze.tar.gz` at the repository root. It is Git-ignored and contains the evaluation records, controlled runner and annotations, the frozen corpus inputs, and `test-results/pg-maturity/freeze-evidence.sha256`. The adjacent archive checksum verifies the compressed file. Back up both files together.

From the repository root, verify the archive and unpack into a fresh inspection directory.

```sh
sha256sum -c .local-evidence/pg-intelligence-v1.2-mvp-freeze.tar.gz.sha256
evidence_dir=$(mktemp -d)
tar -xzf .local-evidence/pg-intelligence-v1.2-mvp-freeze.tar.gz -C "$evidence_dir"
(cd "$evidence_dir" && sha256sum -c test-results/pg-maturity/freeze-evidence.sha256)
```

To rerun the evaluators, use the tagged source tree with the archive's two `test-results` subdirectories available under that tree. Restore them into an empty results location to preserve any newer local evidence.

## Checkpoint readiness

The freeze was prepared on `develop/post-alpha-feedback-v0.1.2`, with `HEAD` at `91691a1` and successful implementation work in the working tree. The worktree also contains pre-existing edits and untracked files. A commit, tag or push requires explicit authorization.

1. Record `git status --short --branch`, run `git diff --check`, and confirm `git merge-base --is-ancestor 91691a1 HEAD`. Review staged, unstaged and untracked changes before preparing an explicit staging list.
2. Preserve the approved implementation, input knowledge, generated runtime counterparts, tests, frozen synthetic development corpus and the handover. Review historical results edits separately. Avoid staging with a blanket command.
3. Verify the local evidence archive and retain a separate backup. Keep external experiment directories, private data, credentials, native builds and source maps outside the checkpoint.
4. After approval, stage the reviewed paths, inspect `git diff --cached --stat` and `git diff --cached --check`, and make a local freeze checkpoint. Record its hash and the evidence archive location. Request separate authorization before any push or deployment.
