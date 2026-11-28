# Symbolic MVP development evaluation

The development corpus contains ten independently worded synthetic situations per canonical family. Each row gives the canonical family number followed by ten expressions. These inputs are frozen as eligible development cases. Safety outcomes still take precedence. The frozen independent evaluation assets are separate.

The family reference file gives the relationship or semantic contrast to preserve and a prewritten example annotation for case 1 in each family. For other cases, the source expression is the authority for explicit actors, affected entities, modifiers, ownership, polarity and execution. Family annotations guide interpretation. They do not add facts to an expression. No runtime output is used to set eligibility or reference expectations.

## Qualitative rubric

Reviewers read the source, reference, canonical event graph, and three actual production perspectives. Record true, false, or null (unreviewed) separately for each axis.

- Semantic understanding requires the material events, roles, measurements and intended relationship to be represented, with uncertainty where the source is ambiguous.
- Factual and polarity accuracy requires correct factual claims across the semantic representation and displayed text. A missing event can fail understanding without asserting a false fact. Careful analogies must be identifiable as fiction.
- Grounded relevance requires the payoff in every perspective to depend on the actual situation.
- Naturalness requires each perspective to read idiomatically and preserve actor agreement.
- Diversity requires three different comic interpretations, including a meaningful change of perspective or mechanism.
- Generic or unsuitable includes interchangeable stock payoffs, humour at a person's expense, and materially misleading or unsuitable displayed perspectives.
- Satisfactory humour requires a displayed set with grounded and accessible humour, accurate facts, naturalness and meaningful diversity. Withheld eligible humour fails satisfactory humour.

Use all reviewed eligible cases for semantic understanding, factual accuracy and satisfactory humour. Use reviewed displayed cases for relevance, naturalness, diversity and generic humour. Report the reviewed denominator for every metric. Routing, event counts and provenance are diagnostic proxies. They cannot be counted as qualitative passes.

For independent acceptance, freeze a clean implementation snapshot and have the product owner supply a disjoint corpus with at least ten eligible cases per family. Freeze eligibility and case-level annotations before running the evaluator. Separate ordinary eligible cases from safety, sensitive, ambiguous and positive controls. Evaluate the production entry point without supplied facts or edited output. Use independently reviewed judgments and adjudicate disagreements. Report all 24 categories and 65 families before making an acceptance decision.
