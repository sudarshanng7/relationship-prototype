# WP2 · Semantic-to-creative transfer

## Result

The paired 15-expression experiment did **not** show a satisfactory-humour gain from verified facts. Automatic parsing displayed one candidate; supplying verified facts displayed two. A blinded evaluator judged all three generated candidates unsatisfactory (automatic 0/1, verified 0/2). The extra output is availability, not intelligence quality.

The main bottleneck in this sample is creative opportunity recognition and realization after factual grounding. Four automatic cases had no valid factual contract; among the other eleven, ten stopped with `no creative contrast`. With all 15 reviewed fact graphs supplied, thirteen still stopped at `no creative contrast`. Only three candidates were generated across both paths, all from GTVH; CBCG supplied no candidate. Candidate ranking was not the limiting stage because no expression produced competing valid candidates.

One reusable grammar correction repairs WP1's known phrasal-verb error. In the thermostat example, `cool down` is now represented as an unconfirmed embedded predicate with no object, instead of `cool` taking `down` as its direct object. The fix preserves output wording and controls. It did not improve the independently authored fresh set: zero of six had a complete semantic graph before or after, and a further unseen phrasal case had no graph on either version. The correction is therefore an experimental repair for the demonstrated pattern, not evidence of broad semantic generalization.

## Paired 15-case comparison

The expressions and annotations are the independently authored WP1 frozen set. The same expressions, factual contract, composer, integrity validator, quality guard and reviewer criteria were used in both arms. The verified-facts arm uses the annotations in `oracle.mjs`; it bypasses only inherited ambiguity/creative eligibility for a positively grounded, non-protected oracle graph. It does not bypass protected handling, candidate integrity or quality validation. This is an offline diagnostic adapter, not a production path.

| Measure | Automatic facts | Verified facts |
|---|---:|---:|
| Inputs | 15 | 15 |
| Usable factual graphs | 11/15 | 15/15 supplied |
| Complete semantic representations (WP1 rubric) | 2/15 | 15/15 oracle contracts |
| Displayed at least one candidate | 1/15 | 2/15 |
| Candidate count | 1 | 2 |
| Satisfactory humour | **0/15** | **0/15** |
| Core event preserved without a factual contradiction | 1/1 | 2/2 |
| Candidate source | GTVH: 1 | GTVH: 2; CBCG: 0 |
| `no creative contrast` | 10 | 13 |

The verified facts repaired semantic incompleteness by design. They did not unlock a broader creative capability: the additional candidate was an unrelated generic “encore” framing, and the alternate H12 candidate still used a generic episode metaphor. The separate evaluator reviewed all three candidate texts: all three preserved the core event without a direct factual contradiction, but none was both funny and sufficiently relevant/natural. Its review notes flagged unsupported entertainment framing and weak links between the metaphor and source contrast. The evaluator was separate from implementation; the same agent authored and scored the fresh semantic set.

Actual generated examples:

- Automatic H12: “She put the biscuits in a tin instead of putting them on a plate. Imagine an awards ceremony for the surprise replacement.”
- Verified H12: “She put the biscuits in a tin instead of putting them on a plate. The setup made it into the episode. The follow-through is still on the cutting-room floor.”
- Verified H03: “Tonight's unlikely encore: The remote was under a cushion all evening. The programme might run a little long.”

The source-neutral selector chose one valid candidate in each generated set; it had no alternative valid candidates to rank. The output defects therefore originate in opportunity/payoff construction, not candidate displacement or semantic deduplication.

## Structural diagnosis

1. **Semantic extraction:** WP1's automatic graph was complete in only 2/15 reviewed cases; H01, H05, H06 and H11 failed factual-contract validation entirely. The other valid graphs were often partial. Verified contracts remove that input bottleneck for the comparison.
2. **Functional relationship binding:** purpose, timing and omitted alternatives were represented in the oracle graphs, but most did not form a supported comic contrast. The ordinary purpose of fetching beans or reaching a shelf is not, by itself, a disproportion. The tin-versus-plate substitution is an explicit alternative but its treatment remains too generic.
3. **Creative opportunity discovery:** 13/15 verified cases reached `no creative contrast`; neither functional operators nor available GTVH mechanisms identified a worthwhile, grounded comic premise for them. This is preferable to fabricating annoyance or exaggerating routine actions.
4. **Composition/realization:** the three generated payoffs relied on generic television/awards framing. The reviewer judged 0/3 satisfactory. The current data do not justify a new reusable joke template or a broader operator.
5. **Candidate validation/selection:** every displayed candidate passed the existing guards, but generic quality remained. There were no competing valid candidates, so the selector was not the cause.

The comparison therefore does not support spending on an offline pretrained linguistic teacher: verified facts increased display by one but satisfactory humour remained 0/15. Existing symbolic functional reasoning and opportunity quality are the next creative bottlenecks. An offline teacher may still help annotate language, but a pretrained model is not justified by this evidence and was not downloaded or queried.

## Implemented experiment: generalized particle binding

Only the WP2 copy of `grammar.mjs` changed. A shared `separateParticle` operation binds particles from the existing bounded particle inventory to the verb in fixed order (`cool down`), separable order (`cool the room down`), and before an adjunct (`cool the room down with a fan`). It preserves the object, complement/location, embedded unconfirmed status, and negation. The grammar overlay explicitly prefers this well-formed particle repair over the old graph when the old graph had incorrectly attached the particle to the object.

Focused checks passed for:

- `go to cool down` → embedded `cool down`, no direct object, unconfirmed purpose.
- `go to cool the room down` → embedded `cool down`, object `the room`, unconfirmed purpose.
- `cool the room down with a fan` → predicate `cool down`, object `the room`, instrument complement `with a fan`.
- `put the book down beside the lamp` → predicate `put down`, object `the book`, location retained.
- `did not turn the heater down` → predicate `turn down`, object retained, polarity and event status remain negated.

The known controlled D17.1 representation is repaired. No candidate wording changed in the 65 controlled expressions. One unfamiliar verb/particle held-out case authored before its first run still produces no factual graph in either WP1 or WP2. That case is a lexical/recognition failure at the contract boundary; role binding cannot be assessed because no structure is emitted. The WP2 change should not be promoted as a general phrasal-verb solution.

## Fresh checks and regressions

The independent six-case set was hash-frozen before running it. The separate author/reviewer authored the cases and annotations, did not inspect the implementation, and compared WP1 with WP2 after the code was frozen. Results were identical:

- Complete intended semantic matches: 0/6 before, 0/6 after.
- Candidates: 0/6 in both; candidate factuality and humour are not scorable.
- Two contrast cases had no usable graph. Other cases showed partial actor/event grounding but lost completion, temporal, modality or event-role information. One assigned a bus an internal partner role. Two risk-facing cases lost reported uncertainty or the distinction between a test result and its explanation.
- The additional novel particle case had no graph before or after; all expected semantic dimensions score 0/1 in both snapshots.

The controlled replay used the same 414 focused rows (65 controlled, 12 known expressions, and 337 protections): 38/65 displayed before and after, all 65 controlled wordings unchanged, and only D17.1's graph changed. All 337 protected outcomes matched and no candidate was emitted. The targeted particle counterexamples passed, including negation preservation. No 650-case full benchmark was run.

## Verification and boundaries

- Repository HEAD remains `2b57bdbba313847669ae201377ea40b49c3e03ae`; the worktree is clean. The WP1 experimental source checksums still pass. The existing stash was neither read for content nor changed.
- TypeScript check: `pnpm exec tsc --noEmit` passed.
- Expo lint: unchanged repository baseline, **191 errors and 169 warnings**; no application source files were modified.
- Safety/protection replay: 337/337 outcomes preserved, zero displays. No private/customer data or external inference was used. Privacy-specific probes were not rerun in this focused cycle.
- No numerical thresholds, composer, ranking module, safety code, production files, dependencies, UI, commits or pushes changed. Desktop latency was not separately measured; this is a test-only grammar change.

## Evidence files

`automatic-before/after.json` and `verified-before/after.json` hold the paired traces. `fresh-blind.json` and `particle-blind.json` remain frozen with SHA-256 sidecars; `fresh-before/after.json` and `particle-before/after.json` preserve their replays. `composition-blind-review.json` contains arm-blinded candidate text. `focused-regressions.json`, `particle-cases.json`, `compare.mjs`, `regressions.mjs`, and this report preserve the implementation and checks. The prior reference `test-results/semantic-generalization/` and WP1 artifacts remain intact.

## Recommendation

Do not integrate WP2 into production. Retain the phrasal-particle repair only in the reversible experiment because it corrects a known structural factual error with no focused regressions. The automatic/verified comparison does not support a humour-quality claim or an external pretrained teacher. The next useful development should address factually grounded functional-opportunity selection and non-generic payoff realization, but only against a dataset with independently verified, genuinely contrastive examples; this cycle provides no safe candidate template to promote.
