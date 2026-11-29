# WP5 — Knowledge Connectivity and Creative Reasoning

## Scope and checkpoint

This work is isolated under `test-results/wp5/`. Production remains at `2b57bdbba313847669ae201377ea40b49c3e03ae`; the freeze tag and stash were not changed. No parser, production composer, UI, vocabulary, package, or production knowledge resource changed.

The fresh 15-expression suite (10 annotated functional-use contrasts, 5 controls) was frozen before editing the experimental engine/composer. Its SHA-256 is recorded in `frozen/cases.json.sha256`. A limitation: I authored the suite and implementation in the same agent turn, so this is fresh and separately frozen, but not independently authored. No expressions were sent to an external/pretrained teacher.

## Root cause confirmed by execution

The pre-correction trace showed the missing handoff:

1. `interpretReframeSemantics` produced `used_for` graph associations for all 10 positive cases. Example: `mug → used_for → drinking`; the refrigerator also produced `food storage` and `food preservation`.
2. WP3's verified facts were passed directly to `composeCbcg` as an event graph. `context.associations` was not copied into that graph or passed to `composeCbcg`.
3. The existing composer iterated explicit event relations and unary event operators. It did not inspect `RUNTIME_KNOWLEDGE_BUNDLE.indexes.relationsFrom` or any association collection.
4. With 10/10 positive expressions yielding retrieved associations, the unchanged WP3 path produced **0/10 functional opportunities, 0/10 plans, and 0/10 candidates**. The 5 controls were also silent.

This confirms both “retrieved but never consumed” and “functional knowledge not converted to an opportunity.” Most `is_a` edges are also excluded by the parser's `contextualGraphRelations` filter; the runtime relation table has eight types, while that context projection accepts six. Available associations that do pass this filter previously stopped at the parser context.

## Experimental correction

The WP5 copy now transfers parser associations onto the same verified event graph used by both creative paths. CBCG groups a grounded `used` event with knowledge-backed `used_for` associations for the exact object, then compares the explicitly stated purpose with the known function. It does not create an opportunity for a purpose that lexically matches a known function. A plan retains its source event, the `used_for` relation, the expected function, and the explicit alternative use. Knowledge-derived roles are validated against that exact edge before realization.

For a permitted mismatch, CBCG constructed a `functionalRoleChange` opposition and used existing GTVH/HKB resources: `mech_unexpected_profession`, `meta_public_broadcasting`, and the `job-change bulletin` narrative. Candidate validation and factual guards remain enabled. This is actual reasoning and plan construction, not just association pass-through.

## Paired results on identical verified facts

| Measure | A: Existing WP3 | B: Connected WP5 copy |
|---|---:|---:|
| Positive cases / controls | 10 / 5 | 10 / 5 |
| Retrieved associations on positives | 10/10 cases (12 edges) | 10/10 cases (12 edges) |
| Associations consumed by functional reasoning | 0 | 12/12 positive edges |
| Positive cases with a functional opportunity | 0/10 | 10/10 |
| CBCG plans | 0 | 11 (one positive had two plans from two stored functions) |
| Positive cases with a selected candidate | 0/10 | 10/10 |
| Negative controls with a selected candidate | 0/5 | **1/5** |
| Candidate distribution (0, 1, 2, 3) | 15, 0, 0, 0 | 4, 11, 0, 0 |
| Selected GTVH / CBCG candidates | 0 / 0 | 0 / 11 |

The control false positive is informative. The refrigerator has both `food storage` and `food preservation` `used_for` edges. For “store leftovers,” the first matches the ordinary use, but the current per-edge evaluator independently treated the second edge as a mismatch and produced a candidate. This reveals that a source's functional edges must be interpreted as a set: a match against any compatible ordinary function should prevent an opposition. I did not tune the frozen cases or alter the implementation after seeing this result; the false positive remains in the evidence and prevents promotion.

There were no candidates for the hypothetical pillow control or the serious pan-throwing control. The serious case was protected. The ordinary mug and dishwasher controls also remained silent. Thus the observed control regression is a benign ordinary-use false positive, not a safety bypass, but the negative-control criterion was not met.

## Trace and generated wording

Every positive plan records the association and expected/actual functions. Example trace:

```text
mention=mug; relation=used_for; expected=drinking
event=used a mug; explicit purpose=hold pencils
opposition=functionalRoleChange
GTVH mechanism=mech_unexpected_profession
metaphor family=meta_public_broadcasting
plan accepted; candidate validated
```

Example output:

> Job change announcement: a mug has left “drinking” for a new role—“hold pencils”.

The same construction was used for all ten positives, with the object and roles changed. It is relevant and role-grounded, but the repeated wording is generic and the payoff is weak. My qualitative review (not independent or blind) judged **0/10** outputs satisfactory; estimated naturalness and humour were both about 2/5. The ten positive outputs preserved their annotated actor/use roles, but the ordinary fridge control received an unwarranted contrast. No independent reviewer was available, so these quality judgements are provisional and are not presented as independent acceptance evidence.

## Specialized pretrained teacher investigation

No suitable teacher was available locally: `torch`, `transformers`, and `sentencepiece` are not installed, and no COMET or HumorGen weights were present. I did not download weights or install dependencies.

- **COMET-ATOMIC 2020** is the better fit for generating commonsense relation candidates. Its official project provides a trained BART checkpoint and describes BART-large as 406M parameters. The project README licenses the code Apache-2.0 and ATOMIC 2020 data CC-BY, but does not state the checkpoint weights' separate commercial-use terms. The repository also requires its Python modeling stack. Without verified checkpoint terms and approval for the model/dependency setup, I did not run its requested five-example teacher pilot. [Official COMET-ATOMIC repository](https://github.com/allenai/comet-atomic-2020), [model paper](https://ojs.aaai.org/index.php/AAAI/article/download/16792/16599).
- **HumorGen-7B** has a current model card listing Apache-2.0 and specializes in humor generation, but it is a Qwen2.5-7B LoRA adapter, not a functional-knowledge extractor. Its base model and adapter are not installed. A full-precision 7B base alone needs roughly 14 GB for weights, exceeding this machine's 7.6 GiB RAM; quantization would still require large downloads and additional inference setup. I did not attempt setup. [HumorGen model card](https://huggingface.co/Jayi2424/HumorGen-7B), [project model overview](https://humorgen.pages.dev/).

Therefore configuration C (corrected consumer plus specialized teacher enrichment) was **not run**, and teacher capability on five synthetic examples is **untested**, not a zero-success result. The A/B comparison establishes the connectivity correction's contribution; it cannot establish teacher enrichment's contribution.

## Recommendation and recovery evidence

This evidence justifies further **narrow experimental** work on the knowledge consumer: it converted 12 retrieved positive associations into 11 plans and candidates on all ten positive cases. It does **not** justify production integration or scaling knowledge enrichment yet: the candidates were generic/unsatisfactory, one of five controls produced humour, and no independent blind review or teacher-enriched arm was completed. The next bounded step should address set-level functional compatibility and natural realization, then repeat a genuinely independent evaluation. A separate approval would be needed before acquiring COMET weights or installing its modeling dependencies.

Evidence and scripts: `frozen/cases.json` and its hash; `A.json`; `B.json`; `run-eval.mjs`; `engine.mjs`; `composer.mjs`; `reference-guard-loader.mjs`; `knowledge-override.mjs`. `node --check` passed on the modified experimental JavaScript files. The isolated run used the existing factual and candidate validators. No full-corpus evaluation or application typecheck was run.
