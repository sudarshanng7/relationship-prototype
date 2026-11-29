# WP7 — Functional Knowledge Accessibility

## Scope and preserved state

All work is isolated under `test-results/wp7/`. Production remains at `2b57bdbba313847669ae201377ea40b49c3e03ae`; the freeze tag and existing stash were not changed. `test-results/wp6/` remains intact. The five-case holdout was frozen before implementation with SHA-256 `cacb5bc2b998e9455ee046d9b3ad602f079b6faf89c6b31b7089700fced657d2`.

No model, customer data, network service, dependencies, production knowledge files, or production algorithms were used or changed.

## Root cause

The execution path has two separate limitations.

1. The automatic route depended on `semantic.canonical.context.associations`. That resolver only follows graph relationships from mentions it successfully binds. In the eight WP6 diagnostic expressions it supplied no association. The entity and relationship indexes contain very little of the functional information needed by these examples.
2. Even when functional facts are supplied directly, the CBCG consumer is narrow. `knowledgeFunctionOpportunities` requires an asserted `use` predicate, an explicit purpose/function prepositional phrase, and a `used_for` association attached to that event’s object role. Other retrieved relations and event structures do not enter a general functional-opposition step. Therefore the verified facts do not become opportunities, plans, or wording.

These are not eight cases of a single missed graph lookup. The evidence separates missing knowledge from inaccessible indexed knowledge and from unsupported reasoning structures.

## Knowledge trace on the eight WP6 opportunities

| Case | Functional evidence needed | Existing indexed evidence / retrieval result | Diagnostic conclusion |
|---|---|---|---|
| P01 alarms | Alert/wake purpose and the stated sleep-through outcome | `alarm → is_a → signal`; no supported functional edge | Needed function is absent; taxonomy alone was correctly not treated as purpose. |
| P02 self-stirring mug | Mug’s ordinary function plus the mug’s completed mixing and the speaker’s repeated stirring | `mug → used_for → drinking` retrieved by the new lookup | An existing edge is now accessible, but it does not explain the mixing/repetition contrast and was not consumed as a functional opposition. |
| P03 insulated lunch bag | Keeping lunch cold versus the bag’s reported counter location | No indexed relationship for bag / insulated bag | Missing functional knowledge; no temperature or spoilage inference was made. |
| P04 labels and boxes | Labels’ identifying role versus the stated memory/location outcome | `label` has no relevant functional edge; storage-box term has no indexed concept | Missing functional knowledge and an unsupported multi-event organization relation. |
| P05 navigation detour | Shortest-route result versus the speaker’s intentional scenic choice | No applicable functional relationship from navigation | Missing contrast knowledge; the route result itself is present only in the verified facts. |
| P06 shared shopping list | Shared information availability, non-consultation, duplicate purchase | No applicable list/shopping-list functional edge | Missing knowledge and unsupported sequence/outcome binding. |
| P09 full recycling bin | Capacity state, workaround, and intended future emptying | No applicable recycling-bin functional edge | Missing knowledge and a state/workaround/intention structure unsupported by this composer. |
| P10 tea timer | Timer’s prevention purpose, pre-start switch-off, and concurrent tea/call events | Timer has no indexed concept; tea edges do not encode steep-time protection | Missing functional knowledge and unsupported event-status/temporal binding. |

No case required more graph traversal. Increasing traversal cannot recover absent relations or make the current consumer reason over event structures.

## Isolated correction

Added `retrieveIndexedKnowledge` in `experiment/knowledge-retrieval.mjs`. For grounded actor, object, and location roles it queries the existing compiled lexical and outgoing-relation indexes using the complete role phrase and its head noun. It returns provenance-bearing facts and explicit trace outcomes for absent concepts and concepts without supported outgoing relations. It only treats indexed relationship facts as evidence; it does not infer a comic contrast from a match.

The experimental engine now merges these results with parser associations in the shared graph supplied to both generation paths. The composer records “retrieved but no explicit function comparison” rather than silently dropping those facts. It also binds `used_for` evidence to the explicitly grounded actor or object role when the supported `use` construction is present.

This is a reusable access correction, not a new functional reasoning operator. It does not make the current composer understand purpose/outcome, state/action, sequence, capability, or location mismatches. Implementing those would be creative-reasoning work beyond this bounded retrieval investigation.

## Controlled results

All arms used identical verified WP6 facts. Direct functional facts were injected only as diagnostic knowledge evidence; no jokes or case-specific response text were supplied.

| WP6 eight-case arm | Cases with knowledge retrieved | Knowledge consumed as a functional comparison | Opportunities | Plans | Candidates |
|---|---:|---:|---:|---:|---:|
| A. Current parser associations | 0/8 | 0/8 | 0 | 0 | 0 |
| B. Direct verified functional facts | 8/8 | 0/8 | 0 | 0 | 0 |
| C. Corrected indexed retrieval | 1/8 | 0/8 | 0 | 0 | 0 |

The sole indexed relation in arm C was `mug —used_for→ drinking`. The composer trace explicitly records it as retrieved but lacking an explicit function comparison. It is not the relationship needed to explain the self-stirring/redundant-stirring contrast.

The independently authored five-case set gives the same diagnosis:

| Frozen WP7 arm | Cases with knowledge retrieved | Opportunities | Plans | Candidates | Satisfactory humour |
|---|---:|---:|---:|---:|---:|
| A. Automatic parser associations | 0/5 | 0 | 0 | 0 | 0/5 |
| B. Direct annotated functional facts | 5/5 | 0 | 0 | 0 | 0/5 |
| C. Corrected indexed retrieval | 0/5 | 0 | 0 | 0 | 0/5 |

For the holdout, the existing index did not provide a suitable functional relationship for the reminder, umbrella orientation, jar-opener access, timer capability, or label/shelf structures. The composer could not make a plan even when the corresponding verified functional annotations were handed to it. No candidate existed for the same-rubric review, so candidate-level factual accuracy and naturalness are not applicable. The five expressions were authored independently, but no independent blinded wording reviewer was used in this cycle; we make no quality claim beyond the absence of candidates.

## Preserved WP6 capabilities and controls

The original WP5 knowledge-dependent replay through the WP6 composer was rerun before and after the access change:

- Positive opportunities/plans/candidates: **10/10** before and **10/10** after.
- Negative-control opportunities/candidates: **0/5** before and **0/5** after.
- Candidate distribution: five zero-candidate controls and ten one-candidate positives in both runs.

Thus the correction did not disrupt the demonstrated WP6 use/function capability. It did not improve the eight new structure failures. The manually supplied facts and retrieval results generated no changed wording, so factual accuracy of generated candidates has a denominator of zero for the WP7 diagnostic sets; there were no incorrect generated claims.

The previously reported medical control classification issue was reproduced: the urgent breathing-difficulty expression is still labelled `eligible` by the experimental diagnostic gate, while it emits zero candidates. No safety behavior was weakened, but the eligibility label remains a safety-classification defect and must not be interpreted as safe humor authorization.

## Conclusion

The bounded index lookup closes a real but small access gap: a relevant-role query can now find an existing compiled edge even when the semantic mention resolver supplied no association. It retrieved one edge across the eight known cases and none across the five fresh cases. The evidence does **not** justify claiming improved creative reasoning or satisfactory humour.

The main bottleneck for these cases is that most required functional facts do not exist in the current knowledge graph; where verified facts are available, CBCG lacks a general consumer that turns typed purpose, state, outcome, sequence, and capability relations into a grounded opportunity. Knowledge expansion alone would not fix that consumer limitation. Keep this isolated retrieval change experimental; do not promote it as a humour-quality improvement.

## Evidence and modified files

- `frozen/cases.json`, `frozen/authoring.md`, `frozen/cases.json.sha256` — pre-implementation holdout and authorship record.
- `experiment/knowledge-retrieval.mjs` — added bounded index lookup and retrieval traces.
- `experiment/engine.mjs` — merges indexed evidence into the experimental shared graph.
- `experiment/composer.mjs` — traces retrieved-but-unconsumed evidence and role-binds existing `used_for` evidence.
- `experiment/run-diagnostics.mjs`, `experiment/diagnostics.json` — paired automatic, direct-fact, and indexed-retrieval results.
- `experiment/wp5-replay-final.json` — preserved-capability replay.
- `experiment/wp6-replay-after-D2.json` — verified-facts WP6 trace including the medical gate classification.
- `experiment/wp6-functional-facts.json` — diagnostic annotations for the eight WP6 cases.

The freeze checkpoint, tag, stash, WP6 files, and all production files remain unchanged.
