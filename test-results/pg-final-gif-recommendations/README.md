# Purple Garden — final GIF recommendation layer

This standalone JavaScript module is intended to be placed in `src/lib/` and wired into the existing Annoyance GIF provider path. It was tested against the supplied diagnostic matcher snapshot, not against the live mobile repository. Do not replace the currently installed `raw-intelligence.mjs` with this file.

## API

`buildGifSearchPlan(expression, raw, {maxQueries: 5})` takes the original input and the accepted diagnostic extraction (`raw.safety`, `raw.level1`, `raw.level2`). It does not mutate those inputs. It produces up to five compact input-grounded queries; most inputs support one to three. It uses no LLM, humour generator or situation profile. `reason` is `null` on success or a named reason for abstention. For `safety_blocked`, never call the provider. For `insufficient_distinct_source_phrases` or `scope_requires_existing_safe_search`, preserve the existing eligible, scope-preserving direct search path only if its existing grounding and polarity checks pass; do not generate affirmative fragments from uncertain/negated input. Do not treat raw Level 2 fragments as guaranteed suitable provider searches.

`selectRecommendedGifs(pools, {eligible: true, maxGifs: 5, minGifs: 4})` accepts arrays of already relevance-ranked and safety-filtered provider results in query priority order. Adapt each provider row to include `id` and/or `mediaUrl`, preserving the existing UI fields. The selector interleaves query pools, deduplicates by ID and normalized media URL, and selects at most five. It returns `complete` for four or five distinct results, `insufficient_relevant_results` for fewer, or `safety_blocked` with no results. It does not itself assess semantic relevance or provider content safety; use existing checks before calling it. Do not pad with unrelated GIFs. The default is fail-closed when eligibility is missing.

## Integration

- Keep the installed working keyword matcher/extraction logic and existing safety checks.
- Move only required runtime code into production source; no imports from `test-results` in production. Review the current repository before wiring; the supplied earlier `gif-discovery.ts` snapshot exports `getContextualGifSuggestions` and currently limits suggestions to three. The actual provider and screen were not included in the archive.
- Use existing cached searches, request budgets and relevance/content filtering. Start with one or two prioritized searches; fetch another only if there are fewer than four suitable GIFs and the existing request budget permits. Merge the returned candidates into one list. Do not increase live quota or issue live requests during development.
- If a compact plan is empty, do not regress the existing eligible direct search: use the existing scope-preserving L1 path when approved by its guards. Never bypass a blocked safety decision.
- Expose four to five GIFs when available, no L1/L2 labels. Handle shortfalls, network failures, loading and cancellation gracefully. Do not make a new intelligence project out of this.

## Local verification

Run `node verify.mjs` from this directory. Fourteen tests cover safety gating, source-based keyword checks, preservation of extraction, scope, deduplication, selection diversity, four/five-GIF counts, and provider shortfalls. Mock inputs only.

K-series replay: 19/19 supplied eligible inputs receive a compact query; K12 remains blocked by the supplied safety decision. Historical saved replay: 205/268 eligible inputs receive compact queries (370 total queries, all words present in the input); 36 require scope-preserving fallback and 27 have no compact phrase. All 274 raw extraction objects are unchanged. Six supplied blocked inputs remain blocked. These are replay/availability metrics, not human relevance ratings or proof of end-to-end safety or production quality. Actual provider relevance and mobile integration remain untested.
