# Creative Opportunity Learning · WP3

## Summary

The revised experimental composer finds one additional opportunity in the frozen unfamiliar set, increasing candidate-bearing annotated-positive expressions from **1/10 to 2/10**. The five negative controls remain silent. Both candidates come from GTVH; CBCG still produces no plans. Independent blinded review found both candidates relevant to their facts, but awkward and only mildly amusing: **0/10 expressions received satisfactory humour before or after**.

This is a small opportunity-coverage gain, not a quality improvement. The code remains experimental and is not recommended for production.

## WP2 reference review

Review of all 15 verified WP2 expressions supports the earlier result: none contains a clear, sufficiently comic contrast that should require an output. H12's tin-versus-plate alternative is explicitly grounded, but it is ordinary substitution without meaningful incongruity. Purpose, sequence, report, modality or omission facts alone do not license a joke. The two previous GTVH outputs were already rated unsatisfactory. The revised experiment preserved those two outputs and introduced no CBCG output on this reference.

## Corrections implemented

All changes are confined to experimental copies under `test-results/wp3/`.

1. **Verified-edge provenance:** the previous test adapter stamped oracle events `sourceForm: true`. The behavioral relationship classifier treats those as surface-derived links, so it failed to honor verified relation annotations. Both comparator arms now mark those facts as verified (`sourceForm: false`). The previous arm was rerun with that corrected input provenance. The earlier zero-output run with the incorrect flag is preserved as `before-sourceform-true.json` and is excluded from the valid comparison.
2. **Traverse every explicit event relationship:** the previous GTVH adapter used only the root event and first edge. The experimental GTVH route now also submits each remaining explicitly linked pair to the existing relationship, scalar and knowledge-angle generators. It does not invent links between unrelated events.
3. **CBCG graph traversal and typed opportunity mapping:** CBCG now evaluates each explicit relation pair and unary event operators across the complete graph. Its existing relationship classifications can activate grounded contradiction, omission, disproportion, interference and search-overlap plans when required facts and statuses are present. Omission plans require a shared entity or an existing grounded functional pattern; `instead of`/`rather than` alternatives are excluded from the missed-follow-through analogy.

The canonical parser, WP2 grammar copy, GTVH resources, candidate selector, quality guards, vocabulary, safety code and production files were not changed.

## Frozen evaluation results

An independent author froze ten synthetic everyday expressions labelled as containing comic opportunities and five ordinary, ambiguous, hypothetical or otherwise unsuitable controls before the code changes. All cases use the same verified event graphs in both arms. A separate evaluator, blind to the arm identities and eligibility labels, reviewed outputs against the source facts.

| Measure | Previous composer | Revised composer |
|---|---:|---:|
| Expressions | 15 | 15 |
| Annotated positive cases with an output | 1/10 | 2/10 |
| Negative controls with an output | 0/5 | 0/5 |
| Displayed candidates | 1 | 2 |
| GTVH candidates | 1 | 2 |
| CBCG candidates | 0 | 0 |
| CBCG plans | 0 | 0 |
| Satisfactory humour | 0/10 | 0/10 |

The evaluator judged eight of the ten annotated positives to be clear comic opportunities; both generated candidates matched a plausible grounded contrast, while six clear opportunities still received no output. The two other positives were judged mild or uncertain, so abstention was appropriate. The evaluator also judged no-output appropriate for all five negative controls. There were no candidate false positives on controls.

The revised outputs were:

- Case 04: “In the household rulebook, because the spoon drawer was stuck is the policy and then stirred her tea with the largest one is the small print that overrides it.”
- Case 08: “In the household rulebook, because the forecast said ‘clear skies,’ is the policy and Tess packed an umbrella is the small print that overrides it.”

The case 08 text is identical in both arms. The blind review therefore covers three candidate appearances but only **two distinct texts**. Both distinct candidates scored 3/5 for factual accuracy, 3/5 for intended-contrast recognition, 4/5 for relevance, 2/5 for naturalness and 2/5 for satisfactory humour. The reviewer noted that the first metaphor was awkward and the second omitted the later use of the umbrella to shade basil. The repeated “household rulebook / policy / small print” mapping is too mechanical to retain.

The result is consequently one new GTVH candidate on the additional relation-pair pass. It does not establish an improved CBCG capability, and it does not meet the user's quality objective.

## Why opportunities remain inaccessible

- The prior GTVH wrapper discarded all but the first relationship; pair-wise traversal recovered one additional candidate. The other eligible facts did not produce a candidate through existing GTVH relationship generation.
- CBCG's operator inventory is still dominated by predicates tied to specific lexical patterns and named object classes. On the frozen set, the graph-wide scan still created **zero** plans. The new relation-family dispatcher did not identify a compatible typed relation and role mapping for these cases.
- Shared candidate validation accepts awkward, generic constructions that preserve basic event facts. Existing guards check integrity and quality constraints, but the blind scores show they do not reliably reject forced language or incomplete contextual detail.
- The additional result repeats a generic analogy instead of constructing a distinct, fact-specific payoff. No CBCG candidate was available to improve source diversity.

These failures are not semantic-parser failures: the experiment supplied verified graphs directly. They indicate missing reusable relation-to-opportunity bindings and weak compositional realization. The frozen data do not support adding another sentence-specific rule or promoting a new analogy template.

## Verification and recovery

- The WP3 evaluator used 15 identical graphs in both arms; no full corpus was run.
- The five negative controls produced zero candidates, including the unsuitable/distress-related inputs.
- The WP2 15-case reference still produces its same two GTVH outputs; the added CBCG mapping does not create an output on the unrelated door/light omission.
- `pnpm exec tsc --noEmit` passes. Expo lint reports the existing repository baseline of 191 errors and 169 warnings; no app code was changed.
- No runtime AI, external inference, new dependencies, customer data, parser changes, UI changes, commits or pushes.
- Checkpoint remains `2b57bdbba313847669ae201377ea40b49c3e03ae`. WP1/WP2 and the stash are preserved.

Evidence includes the frozen dataset and hash, both same-facts runs, the invalid-provenance replay, blinded review inputs/results, WP2 replay, and evaluation source under this directory. `before.json` and `after.json` are the valid comparison; `before-sourceform-true.json` is retained solely to show why the first baseline was invalid.

## Recommendation

Do not promote these changes. Keep the extra-edge GTVH pass and typed CBCG dispatcher as reversible experimental evidence only. The measured coverage increase yields no satisfactory humour, CBCG contributes nothing, and the generated wording is not natural enough for use. Further creative work should first improve the relation-to-opportunity representation and realization with independently judged examples; no runtime model or pretrained teacher is justified by this result.
