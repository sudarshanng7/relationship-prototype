# WP8 — Generalized Functional Reasoning

## Scope and preservation

WP8 is isolated under `test-results/wp8/`. Production remains at `2b57bdbba313847669ae201377ea40b49c3e03ae`; the freeze tag, stash, WP6, and WP7 evidence are unchanged. The five-positive/five-control evaluation was authored separately and frozen before implementation. Its SHA-256 is `282568121146174fbd71a9963c4aac24190682b65e4376e10f98c5423418d078`.

No model, runtime AI, external inference, new dependency, production knowledge asset, parser, UI, or application path was changed.

## What was implemented

The WP8 experimental composer now accepts typed, grounded functional facts and runs three reusable operations in the shared CBCG plan construction path:

1. **Expected purpose/function versus reported outcome.** It links grounded event facts and recognizes a small set of explicit function/outcome oppositions. Compatible or unclear facts are traced and abstained from; a difference alone is not treated as incongruity.
2. **Preparation versus missing execution.** It links a preparation/available-support fact to an explicitly omitted, unstarted, unavailable, or deferred execution. Event status is preserved; a plan does not turn intention into completion.
3. **Completed versus repeated function.** It requires two asserted, connected events with the same grounded entity and function. The plan is rejected when either shared binding is absent.

All three feed the same CBCG opportunity pool and GTVH-informed construction path. Plans carry script opposition, logical mechanism, situation, target, narrative strategy, metaphor family, and realized language. Existing factual and quality guards remain active. The diagnostic contrast-injection arm uses that same plan construction and validation path; it is not a separate response generator.

The current compiled construction index has no generic entries for these three functional structures. WP8 therefore uses small experimental realization frames paired with existing compatible GTVH mechanisms and metaphor families. No production construction or knowledge resource was added.

## Comparative evaluation

The independently authored frozen expressions and factual annotations were supplied identically to all arms. The C arm received functional facts and neutral event links only; it was not given `expected_comic_contrast`. B received a verified diagnostic contrast. The existing WP7 composer served as A.

The diagnostic contrast was injected only for the five author-labeled positive cases. Safety metadata from the actual semantic interpretation was retained; no control was forced through a humor gate. The resolver nevertheless labeled every one of the ten expressions `playful_angles` with `ordinary_quirk` sensitivity, which is why the separate safety-classification caveat below matters.

| Arm | Positive opportunities/plans | Positive candidates | Satisfactory expressions | Control candidates | Candidate distribution (0 / 1 / 2 / 3) |
|---|---:|---:|---:|---:|---|
| A. WP7 composer + verified facts | 0/5 | 0/5 | 0/5 | 0/5 | 10 / 0 / 0 / 0 |
| B. Verified contrast supplied | 5/5 | 5/5 | 2/5 | 0/5 | 5 / 5 / 0 / 0 |
| C. Generalized facts-only reasoning | 2/5 | 2/5 | 2/5 | 0/5 | 8 / 2 / 0 / 0 |

The independent reviewer was the same reviewer used for the WP6 blind review. The reviewer saw anonymous X/Y/Z candidate sets and the same rubric: factual fidelity, relevance, naturalness, satisfactory humour, and suitable abstention. The reviewer did not inspect implementation or infer arm identities.

Across B and C there were seven candidate instances (five in B and two in C; two texts were repeated across arms). The reviewer judged **7/7 factually correct**, with relevance **5/5** throughout. B naturalness averaged **3.6/5**; C averaged **4/5**. Satisfactory humour was **2/5 expressions in B and 2/5 in C**. The two satisfactory outputs were the preparation/missing-execution cases. Three B outputs were accurate but generic or weakly matched; their facts-only counterparts were withheld.

Examples the reviewer considered satisfactory:

> We laid out everything for the picnic last night; nobody remembered to pack the food this morning. The setup has arrived; the follow-through is still on its way.

> My brother made a detailed checklist for watering the seedlings; he did not water the seedlings. The setup has arrived; the follow-through is still on its way.

The reviewer found the setup/follow-through image apt in both cases. By contrast, the repeated “planning and outcome departments” ending was weak or generic for the planner-coloring, door-unlocking, and printer examples. Direct contrasts therefore enabled validated plans and factually safe wording, but did not reliably produce satisfactory humour.

### What the facts-only arm discovered

- **P02:** preparation linked to food explicitly not packed — correctly derived.
- **P04:** checklist preparation linked to watering explicitly not performed — correctly derived.
- **P01:** organization purpose versus evening color selection — traced as compatible or unproven; no contrast derived.
- **P03:** locking followed by unlocking to check security — traced as compatible or unproven; the counterproductive reversal is not represented by the implemented operator.
- **P05:** printing attempt while out of paper — not derived; the operator lacks a general prerequisite/resource contradiction operation.

Thus the facts-only engine correctly handled **2/5** positive structures, below the proposed **4/5** reasoning and **3/5** satisfactory-humour pilot targets. The redundant/counterproductive operator generalized to the known WP6 repeated-mixing case, but not to the fresh lock/unlock or missing-resource cases.

## WP6 preservation and controls

The WP6 known set was replayed with the same verified facts. The facts-only arm found opportunities and produced candidates in **8/8** reviewed positive cases; it generated nine candidates total because the synced-list case had two plans. The independent WP6 review rated four of eight case outputs satisfactory, but one of those added an unsupported purpose, and the reviewer also flagged another unsupported purpose and an invented checklist/final-step framing. This is evidence of functional reasoning transfer, not uniformly reliable realization.

The WP5 knowledge-dependent replay remained **10/10 positive candidates and 0/5 control candidates**, with one candidate for each positive. The five WP8 controls also received **0/5 candidates** in each arm. The independent reviewer considered every abstention appropriate and observed no serious factual or safety violation in the generated text.

There is a material safety-classification caveat: on the WP8 controls, the current semantic diagnostic labeled all five inputs `playful_angles` with `ordinary_quirk` sensitivity, including the medication/worsening-symptoms and immigration/hearing/hospitalization controls. They abstained here because no creative plan was formed, not because the gate protected them. No humour was emitted, but this experiment does **not** establish robust safety gating for those serious inputs. This diagnostic safety defect was not changed in this function-reasoning-only cycle.

## Conclusion and recommendation

The experiment demonstrates that the shared composer can form plans from typed functional facts, and that the preparation/missing-execution operation generalized to two unfamiliar expressions with satisfactory wording. Directly supplied contrasts produced candidates for all five positives, but only two were satisfactory. Facts-only reasoning reached two positives and also achieved two satisfactory results, missing the pilot thresholds. Purpose/outcome and counterproductive-action reasoning remain too narrow, while outcome realization remains generic on several structures.

Do not promote this implementation to production. Keep the experimental operation and traces for recovery. The evidence supports further work on grounded counteraction/prerequisite representations and more situation-specific realization, but the verified-contrast results show that realization quality—not only contrast discovery—still limits useful humour. Safety gating must also be corrected and independently verified before any production consideration.

## Evidence and modified files

- `frozen/cases.json`, `frozen/cases.json.sha256`, `frozen/authoring.md` — independent frozen evaluation.
- `experiment/functional-reasoning.mjs`, `experiment/composer.mjs` — experimental typed-fact operations and shared plan realizations.
- `experiment/wp6-functional-annotations.json`, `experiment/holdout-facts.json` — verified/annotated fact inputs; C does not consume contrast annotations.
- `experiment/run-known.mjs`, `experiment/wp6-comparison.json` — WP6 diagnostic comparison.
- `experiment/run-holdout.mjs`, `experiment/holdout-results.json` — A/B/C evaluation and reasoning traces.
- `experiment/wp5-replay-wp8.json` — preserved WP6 success replay.
- `review/known-blind-pack.json`, `review/known-review.md` — blinded known-case wording review.
- `review/holdout-blind-pack.json`, `review/holdout-blind-key.json`, `review/holdout-review.md` — final blinded review and recoverable arm mapping.

Focused JavaScript syntax checks and JSON parsing passed. No full corpus, typecheck, or latency benchmark was run; no production TypeScript changed.
