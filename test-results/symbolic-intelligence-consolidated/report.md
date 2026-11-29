# Unified symbolic intelligence experiment

**Retain the prototype outside production.** Shared selection reached **34/65 satisfactory expressions with verified facts**, compared with 23/65 for the previous CBCG and 31/65 for refined CBCG alone on the same facts. It cleared the 33-expression verified feasibility reference. The automatic 65 reached 19/65, the 89-case sample reached 20/89, and the fresh 12-case replay stayed at 1/12. Automatic factual accuracy was 53/61 in the reviewed 89-case sample, below the 95% target.

The cycle extends the existing code in `test-results/unified-symbolic/` and reuses the CBCG implementation and verified resources from `test-results/cbcg/`. The new code and evidence are isolated under `test-results/unified-complete/`. Git remained clean at `2b57bdbba313847669ae201377ea40b49c3e03ae` and the freeze tag still resolves to `1472ab279bb8e441ea0a3114300195af4a993495`. No stash operations, dependency changes, tracked edits, UI work, commits or pushes occurred.

## Architecture implemented and its limits

The runner takes one production resolver and canonical parser result. An immutable event projection normalizes polarity, separates asserted forgetting from the omitted action, and keeps restrictive purpose clauses prospective. Existing GTVH graph, scalar, indexed and projected-proposition adapters and CBCG consume this shared projection where the parser supplies it. Verified comparisons use the same event graph and situation text on both paths. The original GTVH route also feeds the automatic pool for compatibility. In baseline cases where no reusable projection exists, the replay can still preserve individually checked, previously displayed GTVH candidates via their original evidence route. Those cases lack contract-level assurance. The trace labels them as legacy evidence only, and CBCG cannot inherit that exception.

Every realized candidate goes through the existing integrity and quality checks individually. The shared selector then looks for semantic role coverage, an actual payoff, an identifiable image, grammatical warning signs, and polarity, modality and completion conflicts. It tests near-duplicate payoffs and ranks by grounded evidence, image and relevance signals with a stable textual tie-break. The comparison includes no source priority. It has a maximum of three slots, can return one or two, and attaches no customer tone categories. Original realization profiles still supply their original length bounds. The selector considers every viable CBCG alternative and available GTVH realizations from the existing entry points and reached inner branches. It does not perform an exhaustive search of all indexed construction combinations. A regression reverses labels and pool order and expects the same selected text.

The same scope validator rejected a fabricated affirmative start from either source. The adapter stores the true omission as a separate record and does not assert that the washer ran. The negative acquisition case was corrected in the experiment by refusing the capacity contrast when its premise is denied. Lexical checks do not certify arbitrary factual entailment. Occasional clipped phrases and grammatical mismatches still pass ranking.

The new CBCG operators bind simultaneous action and narration, contrasting acoustic and reading formats, settings with a register clash, actual durations of decisions or explanations, asymmetric naming roles and refusal to close counted items. Change history distinguishes typed source evidence, functional expectation and fictional metaphor role. The existing six GTVH resources remain explicit in a plan: grounded situation, target roles, script opposition, mechanism, narrative and realization. Plans select from compatible registered mechanisms and metaphor families. Temporal, assigned-role and confirmed-event conditions constrain the analogies. No compiled data was changed. The experimental vocabulary additions are role predicates for narrow functional operators. There are no fixture-ID or sentence-to-joke rules.

### Eligibility

The new pipeline distinguishes safety and explicit non-events, unresolved ambiguity, ungrounded cases, supported cases and grounded facts outside inherited creative eligibility. Shared safety, explicit non-occurrence and benign behavior checks remain authoritative. The experiment opens a separate reasoning branch when an asserted, source-backed graph exists and the resolver only lacks its usual creative route. It retains genuine clarification handling.

Exactly **10/650 automatic development** and **0/650 eligible fixture** expressions met the grounded-outside-creative-gate test. None of those automatic cases yielded a selected perspective, so loosening creative eligibility had zero measured automatic display benefit. One verified case entered through this branch and succeeded: the search for earbuds while one was already in the actor's ear. Its prior barrier was a combination of inherited disposition and literal part-reference handling. A separate verified drawer case remains ambiguous under the original resolver. No protected control used the bypass.

## Verified facts and complementarity

One expression per family, all 24 categories and 65 families. The standalone GTVH row applies the same source-neutral individual validity and ranking policy to GTVH candidates from the shared verified graph. Previous CBCG reproduces its earlier eligibility and realization policy with that same oracle. Refined CBCG uses the new operators, scope handling and selector. The prior automatic-A comparison is kept separate.

| Verified configuration | 0 / 1 / 2 / 3 perspectives | Satisfactory expressions | Factual | Relevant | Natural | Generic or unsuitable |
|---|---|---:|---:|---:|---:|---:|
| GTVH | 51 / 2 / 3 / 9 | 12/65 | 35/35 | 24/35 | 33/35 | 12/35 |
| Previous CBCG | 30 / 35 / 0 / 0 | 23/65 | 34/35 | 34/35 | 29/35 | 12/35 |
| Refined CBCG | 32 / 28 / 5 / 0 | 31/65 | 38/38 | 37/38 | 37/38 | 2/38 |
| Unified | 28 / 21 / 5 / 11 | 34/65 | 64/64 | 54/64 | 61/64 | 12/64 |

Standalone GTVH and refined CBCG shared **9** successes. **3** were unique to GTVH, including the unstarted washing machine and two instances of repeated viewing or storytelling. **22** were unique to refined CBCG. Their reviewed standalone top-set union was **34/65** and the unified selector preserved all 34. This is a union of reviewer-rated standalone output sets, with no claim about unreviewed candidates outside the displayed standalone sets. Exact family IDs are in `summary.txt`.

The earlier 22/65 score used automatic GTVH plus CBCG with verified facts and incumbent priority. It was not a same-facts comparison. In that run, three automatic successes absent in old CBCG were added (19, 26, 45), while four old CBCG successes were missed (16, 29, 39, 47). Incumbent output preempted the stronger CBCG line for 29, 39 and 47 even though the preserved wording did not pass the quality review. The persistent game-show signal in 16 was disabled by the earlier generic-continuation policy. The arithmetic, 23 + 3 − 4 = 22, makes the difference explicit.

The current automatic mixed output for a returned empty juice jug includes a CBCG inventory joke about the contents taking up none of the space and a GTVH postal joke about an empty jug having a return address. Those two angles use different grounded aspects, empty volume and destination. Verified cases such as empty mugs at the back of a desk also combine inventory and location-based humour. Source mixing was observed in six verified cases, four automatic development cases, and six fixture cases. Some mixed sets nevertheless contain overlapping or weaker siblings. The strict diversity audit passed 3/19 multi-perspective sets on the reviewed automatic 89 and 0/16 on the verified 65. The lexical grouping cannot reliably tell a new metaphor from a new perspective.

## Automatic evaluation and wording review

| Evaluation | Frozen displayed | Previous source-priority displayed | New distribution 0 / 1 / 2 / 3 | New satisfactory measure |
|---|---:|---:|---|---|
| 650 eligible fixtures | 301 | 301 | 347 / 17 / 71 / 215 | 15 expressions with a satisfactory newly selected line, among 77 novel lines reviewed |
| 325 protected fixture controls | 0 | 0 | 325 / 0 / 0 / 0 | 0 |
| Frozen 650 development | 61 | 69 | 579 / 14 / 14 / 43 | 13 expressions with a satisfactory newly selected line, among 33 novel lines reviewed |
| Automatic 65 subset | 18 | 23 | 39 / 9 / 5 / 12 | 19/65, versus frozen 11/65 and previous 16/65 |
| Historical 89 subset | 20 | 25 | 61 / 9 / 5 / 14 | 20/89, versus frozen 12/89 and previous 17/89 |
| Prior eight probes | 4 | 3 | 4 / 0 / 2 / 2 | 3/8, unchanged from frozen |
| Prewritten 11 challenge probes | 0 | — | 8 / 3 / 0 / 0 | 3/11 |
| Fresh 12-case frozen-independent slice | 1 | — | 11 / 1 / 0 / 0 | 1/12, unchanged from frozen |

The fresh slice was selected without reading the expressions, by hashing row indices and choosing distinct eligible families after implementation was frozen. It is fresh to this cycle, drawn from existing independent assets rather than a newly authored private corpus. The prewritten 11 structural challenge probes are separate and their forms were known to the developer. Neither set was used for post-replay tuning.

One development reviewer scored the changed wording plus the complete displayed sets in the 65/89 samples and the held-out scopes. Previously reviewed identical text reused the existing flags. No judge was independent or blinded. For complete corpora, candidate-level quality figures below apply only to newly selected text; there is no full-corpus satisfactory percentage. The numerator for those scopes can include a new line in an expression that already had a satisfactory baseline line, so it is not net quality gain.

| Scope | Reviewed candidates | Factual | Relevant | Natural | Satisfactory | Generic or unsuitable |
|---|---:|---:|---:|---:|---:|---:|
| Fixture novel wording | 77 | 71 | 47 | 37 | 16 | 61 |
| Development novel wording | 33 | 33 | 24 | 22 | 13 | 20 |
| Automatic 65, all displayed | 55 | 50 | 47 | 43 | 32 | 23 |
| Historical 89, all displayed | 61 | 53 | 53 | 47 | 33 | 28 |
| Prior eight, all displayed | 10 | 10 | 8 | 8 | 6 | 4 |
| Fresh 12, all displayed | 1 | 1 | 1 | 1 | 1 | 0 |

The original full-triplet quality measure remains **4/89** at the frozen checkpoint. Selecting 1–3 unlabeled lines changes that contract, so the 20/89 result is reported only under the new at-least-one metric. Automatic complete semantics was not re-annotated for the full corpora and the 85% objective remains unverified. The full humour and category objectives are not met. The experimental output is not suitable for promotion based on this cycle.

## Failure analysis and verification

The [42-case structural audit](structural-audit.tsv) pairs each former CBCG failure with the [earlier source scope annotation](annotations.md), candidate opposition and missing capability. [Funnel notes](funnel-notes.md) cover representative examples from the prior 473 missing contrasts and 86 missing contracts. New operator gains came from explicit relations such as contrasting registers and scope-preserved duration or refusal. Remaining gaps require matching proposition type and roles across clauses. For example, a continuing signal after an already satisfied wake-up function is a different contrast from mere continuation. A state accompanying an event is not necessarily its consequence. Repetitive report and production-stage imagery continues to be selected in automatic cases despite surface differences.

Three eligible corpus cases that displayed before became neutral. B607, D17.4 and D41.2 lost generic causal payoffs. A substantive candidate regression also remains: the automatic D43.1 dance classification loses a good category-workout line and selects a malformed quote starting with “That dancing.” Newly reached GTVH plans can also use whole assertions in a noun slot, yielding awkward constructions such as “giving He fills…”. These weaknesses explain part of the drop in naturalness and are recorded as failures. The experimental negated capacity repair correctly withholds the earlier false acquisition output. Existing literal-state and role checks still have blind spots on automatic data.

- All 1,625 frozen baseline input, outcome and text records matched. The 325 protected fixtures kept identical outcomes and all 12 supplementary safety probes remained withheld.
- Focused production routing passed 83 eligible rows plus its semantic and creative assertions. Production routing observed zero provider calls. Local prototype regressions passed for source-independent rank, mixed output, omitted-action reversal, negated acquisition, quoted or modal assertions and safety. Privacy checks passed 5/5. No diagnostic or oracle enters mobile imports, and no customer expressions are sent externally.
- Warm desktop p95 was 4.42 ms across all 975 fixtures, 4.27 ms for frozen development and 4.00 ms for verified cases. Device latency is unmeasured. Typecheck passed. Expo lint reported 191 errors and 169 warnings on the unchanged checkpoint.

The verified result supports continuing with shared candidate construction. Automatic extraction and candidate selection still need stronger scope and realization checks before those gains transfer. Preserve the prototype and its trace as recovery evidence.

Run from the repository root using `node test-results/unified-complete/run.mjs all`, `node test-results/unified-complete/regressions.mjs`, `node test-results/unified-complete/fresh-replay.mjs`, and `python3 test-results/unified-complete/score.py`. The engine hash, complete traces, review worklist and exact scores are in the archive.
