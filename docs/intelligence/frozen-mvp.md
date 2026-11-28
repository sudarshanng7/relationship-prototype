# Frozen symbolic intelligence baseline

Further intelligence development is paused. Continue the remaining Purple Garden MVP features. Reopening the algorithm requires product-owner authorization and available development resources. The freeze is a development checkpoint. Release approval depends on the separate [pre-rollout checklist](pre-rollout-and-checkpoint.md).

## Production architecture

1. [The Playful Reframe screen](../../src/app/playful-reframe.tsx) sends the selected preset or private free text to `generateLighterAnglesHybrid` in [reframe-generator.ts](../../src/lib/reframe-generator.ts), with `local_only` and no engine override. The authoritative default runs locally. The Supabase-shaped client parameter is unused for generation.
2. `interpretReframeSemantics` runs the [knowledge resolver](../../src/lib/knowledge-resolver.ts), with mandatory safety and sensitivity handling before the [canonical semantic parser](../../src/lib/semantic-parser.ts). Ordinary supported grammar can produce structured facts even when the resolver cannot choose a humour opportunity. The canonical graph carries event nodes, explicit evidence, references, execution and polarity, directed relationships, contextual associations and uncertainty. [The factual contract](../../src/lib/gtvh/factual_contract_types.ts) and [semantic projection](../../src/lib/gtvh/systemic_semantic_parser.ts) expose these facts downstream.
3. [The relationship planner](../../src/lib/gtvh/relationship-experiment.ts) is imported by the production generator despite its filename. Graph planning, compatible factual GTVH composition, scalar composition and compiled creative retrieval are part of the authoritative path. Candidate integrity and [quality validation](../../src/lib/reframe-quality-guard.ts) precede any displayable angles. PG-HKB contributes knowledge; the generic PG-HKB composer is outside the default generation path. Explicit `legacy_rollback` exists for comparison and shares the resolver gate.
4. The outcome describes playful angles, clarification, unavailable humour or respectful reflection. A failed plan continues neutrally. The route's exception handler calls the same authoritative local composer through `generateLocalSemanticAngles`, then stores the text with a null outcome. A render-time free-text fallback also obtains angles without an outcome. When the outcome is absent the UI can present protected or clarification wording as selectable tones. Both helpers use the authoritative local route.
5. Keep raw text, extracted facts, and detailed provenance private. Persist and route only the existing privacy-safe metadata or user-authorized shared content. Exercise the private and shared paths separately during rollout checks.

The runtime imports `src/lib/compiled-knowledge-data.ts`. The source tree retains 24 categories, 65 families, 11,708 concepts, 25,434 indexed lexical forms, 4,768 relationships, 40 frames, 36 mechanisms, 34 metaphor families and 221 constructions, including three reflection-only entries. Structural inventory and successful realization are separate measures. Compilation reproduces the checked-in bundle once its timestamp is excluded.

Development harnesses live under `scripts/knowledge/` and ignored local `test-results/`. The manually supplied facts, controlled analogy code, frozen verification corpora and external experiment directory have no production entry point. The local reproduction and mobile bundle verification procedure is in the [rollout checklist](pre-rollout-and-checkpoint.md). Preserve the original authoring and licensing records in [knowledge provenance](../../knowledge/PROVENANCE.md).

## Measured capability

| Measure | Frozen result |
|---|---:|
| Displayed humour, entire frozen development corpus | 61/650 |
| Complete semantic understanding, paired qualitative review | 31/89 |
| Factual and polarity accuracy, paired qualitative review | 77/89 |
| Satisfactory humour, paired qualitative review | 4/89 |
| Relevance / naturalness / diversity, reviewed displayed sets | 11 / 16 / 8 of 20 |
| Generic or unsuitable, reviewed displayed sets | 9/20 |
| Focused display regression / contextual development regression | 71/83 and 24/24 |
| Historical controls / additional safety probes | 325/325 and 12/12 in both engine modes for the probes |
| Observed external inference calls | 0 |
| Desktop Node p95 | 3.88 ms in the previous full-scope run; replay 27.42 ms during concurrent checks |

The reviewed sample covers all 24 categories and 65 families. It is a development sample rather than an independent acceptance evaluation. Withheld eligible humour fails the satisfactory-humour metric. Native timing is unmeasured. Eligibility, category matches and provenance are diagnostic signals.

The complete corpus and the 89-case review are in ignored local `test-results/pg-maturity/` under `generalization-after*`, `generalization-qualitative-and-clusters.json` and `reasoning-replay*`. The controlled 65-family run and actual output are in `test-results/pg-reasoning/`. Automatic production, verified facts, facts with functional relations, and development-only analogy transforms yielded 4, 4, 7 and 1 satisfactory sets respectively. Annotations were supplied only to the controlled conditions.

## Known limitations

The engine can miss or misbind roles, modifiers, and events in ordinary clauses. A grounded event does not establish understanding of its functional relationship. The full run showed 114 withheld cases without a grounded root and 443 withheld cases without a supported creative contrast at retrieval. Diagnostic stages can overlap.

The controlled experiment exposed validation gaps for event status and role preservation. The composer framed forgetting to start a washer as a second mission that had launched. An isolated analogy described twenty minutes of talking that already occurred as still pending. Existing validation accepted those oracle-driven candidates. These examples demonstrate guard limitations and are separate from automatic production results. Keep automatic free-text humour gated until semantic fidelity, scope, and safety can be validated on the shipping path.

See the [future algorithm roadmap](constraint-based-roadmap.md) for the deferred work.
