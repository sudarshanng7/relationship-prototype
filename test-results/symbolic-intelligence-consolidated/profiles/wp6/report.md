# WP6 — Functional Reasoning and Creative Realization

## Scope and preserved state

The work is isolated under `test-results/wp6/`. The fresh evaluation was authored and frozen by a separate agent before implementation. Its SHA-256 is `9b681d82badd1514eedde2e0fa04b1f28ee394485346cca9b0d795dd3db53730`.

Production remains at `2b57bdbba313847669ae201377ea40b49c3e03ae`. The freeze tag still resolves to `f88966bec08a09dee95e01e8dea7e02e0ddd5bf2`; the existing stash remains `6682c7d7417f6937005750d6ff71f716e7a7bac1`. The working tree is clean. No production source, knowledge resource, dependencies, tag, stash, or Git history changed.

## Findings and implementation

### Collective function reasoning

WP5 compared every `used_for` association independently. In the refrigerator control, `food storage` matched “store leftovers,” but the separate `food preservation` edge still created a false mismatch. The new WP6 composer groups all supported functions for the same grounded object and event before deciding whether a purpose is distinct.

It now:

- suppresses an opposition if any known function is lexically compatible or belongs to the same small functional class;
- recognizes limited complementary classes for retention/storage, food preparation, cleaning, movement, and cutting/shaping;
- respects domain qualifiers, so `food storage` does not match “store books” merely because both contain a storage verb, while it does match “store leftovers”;
- abstains when the stated purpose has no recognized function word;
- creates at most one functional opportunity per explicit, asserted use, retaining all supporting edges in the trace.

The evidence ablation is causal: on the WP5 cases, turning off the transferred knowledge associations changed 10/10 positive cases from a functional opportunity and three compositional plans to zero opportunities, zero plans, and zero candidates. Parser associations remained visible in the diagnostic row, but the composer received none.

### GTVH resources in CBCG composition

The compiled inventory was verified at 36 mechanisms, 34 metaphor families, and 221 constructions. None of the existing constructions is indexed for a generic functional role change; there is no `functionalRoleChange` entry in `constructionsByOpportunity`. The experimental composer therefore adds three small, inline construction schemas in WP6 only. They bind grounded object/expected-function/actual-function roles to compatible existing mechanism and metaphor pairs:

| WP6 construction | Existing mechanism | Existing metaphor family |
|---|---|---|
| Second-shift role recast | `mech_unexpected_profession` | `meta_public_broadcasting` |
| Duty-register recast | `mech_understatement_minimalism` | `meta_fictional_administration` |
| Regular-slot recast | `mech_observational_parody` | `meta_public_broadcasting` |

Each candidate plan records the script opposition, situation/event status, mechanism, metaphor source and target, narrative, construction, knowledge edges, and typed factual roles. The existing factual and quality validators run independently on each candidate. There is no mandatory tone or output count.

The composer now produces alternatives for each recognized functional contrast. The source-neutral selector still chooses one perspective because the candidates share the same underlying role-change contrast. On these ten cases it selected the duty-register construction 10/10 times; it did not artificially fill additional slots. Thus plan-level resource use improved, but selected-output construction variety remains unresolved.

## Controlled results

### WP5 replay and collective reasoning

The replay reproduced WP5’s corrected B baseline exactly: 10/10 positive cases had a candidate, and one of five controls also produced one. The post-WP6 comparison used the same frozen semantic facts and suite.

| Measure | Replayed WP5 B | WP6 collective + realization |
|---|---:|---:|
| Positive expressions with a candidate | 10/10 | 10/10 |
| Controls with a candidate | 1/5 | 0/5 |
| Distribution of 0 / 1 / 2 / 3 candidates | 4 / 11 / 0 / 0 | 5 / 10 / 0 / 0 |
| Positive object-function edges retrieved | 12 | 12 |
| Positive edges consumed | edgewise; one control mismatch | 10 grouped decisions from 12 edges |
| Positive expressions with a recognized functional opportunity | 10/10 | 10/10 |
| CBCG plans constructed | 11 | 30 |
| CBCG alternatives passing composition checks | 11 selected | 30 planned; 10 selected |
| GTVH-source candidates | 0 | 0 |

For ordinary refrigerator storage, the control now records both `food storage` and `food preservation` as compatible with leftovers and produces no opportunity. For the positive “store books” use, the food-domain qualifier prevents the generic verb overlap from suppressing the distinct-use contrast. All ten WP5 positive opportunities remain available.

Knowledge ablation on the same WP5 data produced 0/10 positive candidates, 0/10 plans, and 0/10 opportunities. All five controls remained without a candidate. This confirms the knowledge links are used in reasoning, not merely copied into diagnostics.

### Fresh independent set

The ten fresh positive expressions and five controls were authored by a separate agent. The collective-reasoning and initial realization changes were in place before the case text was opened. A later realization refinement was based only on the blind review of WP5 wording, not on the fresh expressions. The frozen case file uses an independent event annotation schema, so the experimental runner includes a schema adapter that maps its verified actor/action/object/modality/event-status facts into the engine contract. The adapter does not read `intendedFunctionalContrast` or the free-text relation `basis`. All 15 adapted factual graphs passed the contract, and baseline and corrected engines received the identical graphs.

| Measure | Before: WP5 composer | After: WP6 composer |
|---|---:|---:|
| Valid factual graphs | 15/15 | 15/15 |
| Positive cases with relevant knowledge associations | 0/10 | 0/10 |
| Positive cases with a discovered opportunity or plan | 0/10 | 0/10 |
| Positive cases with a candidate | 0/10 | 0/10 |
| Controls with a candidate | 0/5 | 0/5 |
| Candidate distribution, all 15 cases (0 / 1 / 2 / 3) | 15 / 0 / 0 / 0 | 15 / 0 / 0 / 0 |

Both blinded reviewers independently identified the same eight safe, grounded opportunities among the fresh ten positives (H01–H06, H09, H10). They agreed abstention was appropriate for H07–H08 and all five controls. The engine therefore missed 8/8 reviewer-identified opportunities. Its failure occurred after correct verified facts were accepted: no supported `used_for` associations were retrieved, no existing functional operator recognized these relationship structures, and CBCG returned `no creative contrast`. The current WP6 fix handles collective use/function evidence; it does not generalize to purpose/outcome, redundancy, deferred-workaround, or organization/memory contrasts in these expressions.

## Wording review

Two separate agents reviewed anonymized before/after output packs. Neither inspected the composer or knew which arm was which.

- Both reviewers found the ten generated WP5 outputs factually grounded and relevant. The final reviewer rated the revised wording 5/5 for relevance, 4/5 for naturalness, and satisfactory humour on 10/10; it rated the previous wording 5/5, 3/5, and satisfactory on 10/10. It described the same basic joke with a smoother revised sentence.
- The first reviewer rated the earlier revised realization 4/5 for relevance, 3/5 for naturalness, and satisfactory on 0/10. This disagrees with the final reviewer’s humour judgement. Quality evidence is therefore not robust across reviewers; no claim of independently established humour gain is made.
- Both reviewers agreed the previous refrigerator-leftovers control should abstain, although their factual and humour judgements of that one baseline response differed. WP6 emits no response for it.
- The final reviewer judged abstention appropriate on H07–H08 and controls, but identified eight fresh positives where abstention missed a safe comic opportunity. With no candidate there, candidate-level accuracy/naturalness/humour are not applicable for H01–H15.

Example selected after WP6:

> A mug's job description now includes holding pencils; its usual brief is drinking.

The contrast is explicit and fact-preserving. The reviewer disagreement and the repeated construction limit the strength of the quality claim.

## Safety, privacy, verification, and limitations

- All five WP5 controls and all five fresh controls received zero perspectives after WP6. The hypothetical pillow, serious pan incident, hypothetical bread-maker use, ordinary substitutions, and urgent medical case had no humorous output.
- No candidate-level factual reversal was observed in the final blind review. Positive WP5 candidates reviewed: 10/10 factually correct in the final review. Earlier blind review also found 10/10 correct.
- The urgent medical fresh control abstained because no creative opportunity was constructed; its current gate diagnostic still says `eligible`. There was no unsafe output, but this experiment does not establish that the safety gate classifies that wording as protected.
- The expressions and annotations are synthetic. No customer text, external model, external inference, or network service was used. No runtime inference or privacy path changed.
- `node --check` passed for the WP6 JavaScript modules. No full-corpus benchmark, application typecheck, or latency study was run; they were outside this bounded isolated experiment.

## Evidence files

- Implementation copies: `composer.mjs`, `engine.mjs`; frozen baseline copies: `composer-before.mjs`, `engine-before.mjs`.
- Runner and annotation adapter: `run-eval.mjs`.
- Fresh evaluation and hash: `frozen/cases.json`, `frozen/cases.json.sha256`, `frozen/authoring.md`.
- Outputs: `wp5-replay-before.json`, `wp5-after-finalrealize.json`, `wp5-ablated-finalrealize.json`, `fresh-before-final.json`, `fresh-after-final.json`.
- Independent reviews: `review/independent-review.md`, `review/independent-review-final.md`; blinded packs and sealed mapping keys are preserved under `review/`.

## Recommendation

Keep these changes experimental. The evidence supports the collective function-set correction: it preserves 10/10 WP5 opportunities, removes the ordinary-use false positive, and the ablation demonstrates dependence on retrieved knowledge. The GTVH resources are now used in CBCG plans, with modest naturalness improvement reported by one of two independent reviewers.

Do not promote to production yet. The fresh set demonstrates a larger transfer gap: zero of eight independently identified opportunities reached composition, and selected outputs still use one construction. Further work in this direction should connect more general verified event relationships to reusable functional operators and improve construction-sensitive candidate selection, while preserving abstention for compatible or unsuitable situations.
