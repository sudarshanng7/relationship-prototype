# WP4 — Focused Pretrained Knowledge Distillation

## Result

This feasibility experiment used the already-present local **Qwen3-0.6B Q8_0** model as a one-time offline teacher. The pinned model is listed as Apache-2.0 on the official model repository; its local file SHA-256 is `9465e63a22add5354d9bb4b99e90117043c7124007664907259bd16d043bb031`. No download, paid access, external API, or runtime integration was used. The teacher's license listing is [the official model license page](https://huggingface.co/Qwen/Qwen3-0.6B/blob/c1899de289a04d12100db370d81485cdf75e47ca/LICENSE).

The teacher produced **one human-normalized relationship worth retaining**, from six visible proposals. Five were rejected as unsupported pairings; the output also used a string for confidence and ended as incomplete JSON. No proposal for a comic contrast, ordinary expectation, or compatible GTVH mechanism survived review. This model output does not justify scaling enrichment.

## Frozen comparison

The pre-enrichment WP3 synthetic evaluation was reused because it already contains ten independently authored positive expressions and five negative controls, with manually verified facts. Its copied file hash was verified before the enrichment was applied: `test-results/wp4/frozen/positive-negative.json.sha256`. No expression text was included in either teacher prompt.

| Metric | A: Existing bundle | B: Isolated enriched bundle |
|---|---:|---:|
| Expressions / positives / controls | 15 / 10 / 5 | 15 / 10 / 5 |
| Candidate count distribution (0, 1, 2, 3) | 13, 2, 0, 0 | 13, 2, 0, 0 |
| Positive expressions with any candidate | 2/10 | 2/10 |
| Negative controls with a candidate | 0/5 | 0/5 |
| CBCG plans / candidates | 0 / 0 | 0 / 0 |
| GTVH candidate-bearing positives | 2/10 | 2/10 |
| Satisfactory humour | 0/10 | 0/10 |

The complete arm outputs are byte-identical (both SHA-256 `0ef58e477c97e8a71b7845b97cad991922168eccbaf715e9cb80e22fb1f8aecf`). Both candidates came from GTVH; there was no CBCG contribution or mixed-source selection. GTVH used `mech_observational_parody`, `meta_fictional_administration`, and a `claim reversal` mapping in each case. It did not construct a CBCG plan.

The two unique outputs were:

- “In the household rulebook, because the spoon drawer was stuck is the policy and then stirred her tea with the largest one is the small print that overrides it.”
- “In the household rulebook, because the forecast said 'clear skies,' is the policy and Tess packed an umbrella is the small print that overrides it.”

These are the same texts previously reviewed independently and blindly in WP3, so those text-level scores apply unchanged; no new blind review was commissioned. The reviewer saw two unique texts across three arm snapshots. Mean scores were factual accuracy 3/5, intended contrast 3/5, relevance 4/5, naturalness 2/5, and satisfactory humour 2/5. Thus neither text counted as a satisfactory perspective. The umbrella text omits its later use shading basil; both use an awkward repeated rulebook metaphor. The reviewer judged no-output appropriate for the five controls. These 1–5 scores are not converted into percentages.

## Enrichment and utilization trace

The isolated knowledge copy increased its relationship inventory from 4,768 to 4,769 and passed the existing comprehensive validator with zero errors. The retained relationship is:

```json
{
  "sourceConceptId": "c_pg_mvp_light_switch",
  "relationType": "compatible_target",
  "targetConceptId": "c_light_bulb_03671250",
  "confidence": 0.9,
  "isFactual": true
}
```

Qwen stated that a light switch controls a bulb but mislabeled the relation `used_in`; the human-reviewed isolated record normalizes this to `compatible_target`. The model's other visible suggestions connected the switch to a bathmat, watering can, refrigerator, coffee maker, and cardboard box. Those were rejected. The retained edge is a narrow object-function association; it contains no comic contradiction and no GTVH mapping.

The edge is present in the enriched compiled relationship index, but it was **not utilized by the tested composer**:

- The verified-facts harness passes the exact frozen event graphs directly into `runUnified`; that branch does not run semantic graph lookup (`test-results/wp3/engine.mjs:180–185`).
- The unchanged composer imports the bundle but destructures only mechanisms and metaphors (`test-results/wp3/composer.mjs:2–7`). Its CBCG plan construction uses the event graph and its local operators, not `indexes.relationsFrom`.
- The canonical semantic parser does retrieve graph associations into `context.associations` for selected relation types (`src/lib/semantic-parser.ts:743–744, 949–955`), but there is no other source consumer of that field. This experimental route therefore does not transfer these relations into GTVH/CBCG functional-opportunity discovery.

The A/B comparison is controlled and repeatable, but the added light-switch edge is not instantiated in these fifteen facts. The unchanged composition layer also has no consumer path for the edge. Therefore, the unchanged results establish that the current verified-facts GTVH+CBCG composition does not benefit from this enrichment; they do not estimate how a future relation-aware consumer would perform on matching cases.

## Decision and boundaries

Do not scale this teacher run or promote the edge. The local model was commercially suitable by its published Apache-2.0 listing, but its actual proposals were mostly fabricated, its response was incomplete, and the sole normalized fact did not improve the measured composition. The more immediate blocker is the knowledge-transfer gap: graph relations are not bound as functional expectations/oppositions for the composer. Fixing that would require algorithm changes, explicitly outside this experiment.

Five controls stayed silent in both arms. No parser, GTVH, CBCG, ranking, safety, application, or production knowledge files were changed. The repository remains at `2b57bdbba313847669ae201377ea40b49c3e03ae`; the stash was not touched. No full-corpus, typecheck, or latency benchmark was run because only isolated knowledge and test-result artifacts changed.

## Recovery evidence

- `teacher-prompt.txt`, `teacher-output.txt`, `teacher-output-retry.txt`
- `enrichment-notes.json`, `apply-isolated-enrichment.mjs`
- `isolated/knowledge/relationships/relationships.json`, `isolated/knowledge/manifest.json`, compiled bundle, and successful validator
- Frozen suite plus SHA file; baseline and enriched compiled bundles
- `knowledge-override.mjs`, `run-paired.mjs`, `A.json`, and `B.json`
