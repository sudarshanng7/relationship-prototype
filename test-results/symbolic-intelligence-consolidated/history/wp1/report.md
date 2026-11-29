# WP1 · Teacher-assisted symbolic language understanding

**The version-blinded 15-case evaluation improved from 1/15 to 2/15 complete semantic representations.** Predicates, participant roles and directed relationships also improved, but the gains remained modest and neither version produced satisfactory humour on these inputs. Retain the grammar as an experimental adapter.

The existing checkpoint remains `2b57bdbba313847669ae201377ea40b49c3e03ae`. The freeze tag still peels to `1472ab279bb8e441ea0a3114300195af4a993495`. All edits are in the ignored `test-results/wp1/` directory. The prior experiment, stash, production code and all category and family resources were preserved. The experimental CBCG and selection modules are byte-identical to the previous versions.

## Linguistic teaching and development

The earlier independent 65-family review found 44 cases with no usable semantic representation. Its trace and existing oracle labels supplied the recurring failure structures below. WP1 reused its annotations before drafting new examples. No previous holdout expression was repurposed as a grammar rule or a lookup entry.

| Structure | Evidence from the previous independent review | Induced operation |
|---|---|---|
| Fronted subordinate clauses and time adjuncts | F04 hearing result, F07 prior corkscrew action, F31 introductory finiteness and F49 simultaneous folding and singing | Parse the main and dependent finite clauses separately, retain the literal connective and its direction, and attach bounded temporal adjuncts outside the nominal argument. |
| Copular or passive state and named affected entity | F10 unpacked item versus sleeve state, F18 retained empty container and F61 accumulated empty cups | Scan an overt nominal subject followed by a finite auxiliary. Separate patient from agent and keep a missing passive agent unknown. Do not promote an instrument or location to the actor. |
| Aspect, coordination and reported event scope | F03 timestamp outside a claim, F13 placement before failed recollection, F27 different actor on the omitted check and F32 perfect departure versus a continuing alarm | Distinguish the auxiliary chain from the lexical head. Split only when there is usable evidence for both clauses. Keep unsupported quoted conjunctions inside the reported content. |
| Purpose, attempt and completion | F24 equipment prepared before cooking, F55 scheduled departure before packing, F59 observed attempt to pack | Represent the matrix action separately from its complement. Record intended, attempted, requested, omitted or unconfirmed status without asserting completion. |

The [20 teacher proposals](teacher-proposals.json) cover synthetic variations in actors, objects, tense, voice, temporal order, and participant and relational scope. The teaching set includes minimal pairs for active/passive placement, did/did not/might have moved, purpose versus actual coordination, and actual action versus attempt. It also includes an ambiguous nonclause and an NP coordination counterexample. These proposed annotations are tested against grounded slots, not fed into the runtime. I checked the proposed interpretations against the texts and retained source status distinctions. For example, a mat “still spread” supplies an observed extended state, without evidence of a new act or its agent.

One refinement was learned from the teaching cases. The existing index sometimes knew a base, such as carry, while missing the exact inflection carried. The parser now checks reliable base variants against existing indexed or canonical evidence, uses a compact grammatical carrier set and bounded irregular mappings, and can identify a progressive head after an overt auxiliary even when the inflected form is absent. The teacher set's fully matched expected slots went from **1/20 to 20/20**. This is a tuned structural development score, not independent accuracy.

The main implementation is `grammar.mjs`. It proposes a compatible canonical event graph over exact source spans. It uses subject boundaries, indexed predicate evidence, auxiliaries, resumptive subjects for finite coordination, and shallow local argument attachment. Three safeguards emerged from counterexamples:

- NP conjunction does not create a second asserted event. In “He put the comb and the scissors beside the mirror,” the preceding runtime had treated “mirror” as an action. The grammatical projection keeps one event with two coordinated objects and one location.
- A shared source span is not enough to override a richer existing interpretation. The initial adapter dropped an acoustic degree, a measured embedded choice and a full-shelf state in three controlled cases. The final adoption rule preserves the existing contract where the clauses and commitments match and the new analysis adds no grounded role.
- A grounded independent matrix event cannot disappear into an infinitive's object. In the herbs example, wilting remains an asserted observation and watering remains omitted. A separate requester and addressee stay distinct in object-control constructions. Conditional antecedents and modal consequences are never treated as completed actions.

There is no external model, runtime LLM, generated vocabulary database or additional dependency. The grammar is local and deterministic. It uses the existing archived engine as its comparator and supplies the same shared contract to the two existing consumers when applicable.

## Independent frozen 15

A separate evaluation agent authored and hashed all 15 expressions and proposed semantic annotations before implementation. The development agent did not read the expressions before the engine freeze or use reviewer findings for tuning. The evaluator reviewed randomized X/Y versions without access to the key. The author and reviewer were the same separate agent, not two independent adjudicators. The final controlled-regression fixes left the holdout graphs, outcomes and wording identical to the version actually reviewed. The scoring script checks this exact equality aside from timings.

| Measure | Previous experiment | WP1 |
|---|---:|---:|
| Complete semantic representation | 1/15 | **2/15** |
| Correct predicate extraction | 4/15 | **6/15** |
| Correct actor and object binding | 2/15 | **4/15** |
| Correct modifier attachment | 3/12 | **4/12** |
| Correct relationship or scope | 6/12 | **8/12** |
| Factually faithful representation | 4/15 | **6/15** |
| Displayed at least one perspective | 1/15 | 1/15 |
| Satisfactory humour | 0/15 | 0/15 |

Three rows did not have applicable modifier or relationship dimensions in the rubric for those measures. Factual fidelity here scores the **semantic graph**, with absent required facts in an empty graph counted as a failure. The only displayed candidate on each side was factually faithful as text, but a generic payoff. No factual candidate-rate inference is supported by a denominator of one.

The clearest new complete representation was **“He went into the pantry to fetch a tin of beans.”** WP1 grounded actual movement into the pantry and a separate same-actor fetching purpose. It did not assert that the beans were retrieved. Two other improvements remained partial. **“She said that the jug had slipped off the shelf”** now has an attributed report without asserting the slip, but the internal roles and path remain opaque. **“The remote was under a cushion all evening”** now has the correct locative state and unspecified placer, but “all evening” remains fused with the spatial object instead of duration.

See [the frozen inputs](holdout.json), [independent blinded review](holdout-review.json), [review rubric](holdout-rubric.md) and [decoded exact scores](metrics.json).

## Focused regression results

The 414-row replay included the previous controlled 65, the 12 known natural-language checks, 325 fixture controls and 12 supplementary safety probes. It did not repeat either full 650-case corpus. Every displayed output matched the previous experiment byte for byte, including the 38 displayed controlled sets and ten known sets. By unchanged wording, prior satisfactory counts remain 34/65 and 9/12 respectively.

Only three controlled graphs changed. The soak report gained a separate actual basin state and elapsed-time attachment, although its coreference is still unresolved. The dishwasher story still asserts the forgetting and keeps starting omitted. The thermostat/window example now adds an unconfirmed cooling purpose, but mis-binds the particle down as a direct object. Strictly re-reviewing just those three graphs against the prior controlled rubric reduces complete semantics from **50/65 to 49/65**. This is a real role regression, despite unchanged wording. [Controlled graph review](controlled-semantic-review.tsv) records it explicitly.

The teaching examples produced two new empty-flask inventory lines with the same playful mechanism. They preserve content and placement and distinguish passive and active wording. Their presence is a development result, not a measured downstream humour gain.

The counterexample suite passed its scope, polarity, coordination, attribution and ordering checks. Both copied structural regression suites passed. All 337 existing protected outcomes matched, with zero displays. Existing controls-only routing also passed all 325 controls and 12 supplementary safety probes, with zero provider calls. Privacy passed 5/5 and typecheck passed. Expo lint ran and reported the unchanged checkpoint's 191 errors and 169 warnings.

Desktop p95 was **16.45 ms before and 15.55 ms after** in the final 15-case replays. This is a small sample. The focused corrected run measured 8.29 ms p95 for the controlled set. The earlier focused run overlapped local checks, so its timing is unsuitable for a paired speed claim. No device or full-corpus latency measurement was repeated.

## Recommendation and recovery

Retain the adapter as a verified diagnostic. It demonstrates a small amount of independent semantic transfer, especially separating purpose from completion, while falling short of material generalization. Broader language coverage is unresolved in nominal finite structures without overt auxiliaries, clause-internal modifiers, multi-event discourse and fully structured reported content. A defective new particle attachment also remains in one previously complete controlled case. The evidence does not support integration or a claim of improved humour.

The archive includes the authored proposals and checks, frozen holdout and blind key, both engine traces, the before/after guard refinements, checksums, review and logs. Run from the repository root:

```sh
node test-results/wp1/teacher-probe.mjs after
node test-results/wp1/counterexamples.mjs
node test-results/wp1/evaluate.mjs after focused
node test-results/wp1/evaluate.mjs after holdout
python3 test-results/wp1/score.py
```

The report script compares the final holdout replay with the version independently reviewed. The before runner uses the preserved `test-results/semantic-generalization/` engine.
