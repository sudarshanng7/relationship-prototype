# Symbolic intelligence recovery snapshot

This is an isolated, reproducible research snapshot. It does not change the production path. The main executable profile is the completed unified GTVH + CBCG prototype from `unified-complete`; `profiles/wp8` preserves the later functional-reasoning experiment as a separate, oracle-facts profile. They are deliberately not represented as one full-scope integrated engine: WP8 was not wired to automatic parsing, and its safety classification has a known defect.

## Checkpoint and inventory

- Source checkpoint: `2b57bdbba313847669ae201377ea40b49c3e03ae` (`develop/post-alpha-feedback-v0.1.2`).
- Freeze tag `pg-intelligence-v1.2-mvp-freeze`: `f88966bec08a09dee95e01e8dea7e02e0ddd5bf2`.
- The original stash was left untouched.
- Knowledge inventory verified from the checkpoint: 24 categories, 65 situation families, 11,708 concepts, 4,768 relationships, 40 frames, 36 mechanisms, 34 metaphor families, and 221 constructions.

The main profile retains the source-neutral shared GTVH/CBCG candidate pool, individual factual and quality validation, semantic candidate ranking/deduplication, and flexible zero-to-three output. GTVH and CBCG can both contribute; no source priority, required tone allocation, or filler candidate is imposed. WP8 adds typed functional contrast derivation and shared GTVH-informed CBCG constructions, but remains a feasibility profile until its automatic safety and parser path can be independently verified.

## Replay

From the repository root, with the pinned checkpoint source and Node.js 24:

```sh
node test-results/symbolic-intelligence-consolidated/run.mjs all
node test-results/symbolic-intelligence-consolidated/regressions.mjs
node test-results/symbolic-intelligence-consolidated/fresh-replay.mjs
python3 test-results/symbolic-intelligence-consolidated/score.py
node test-results/symbolic-intelligence-consolidated/profiles/wp8/experiment/run-known.mjs
node test-results/symbolic-intelligence-consolidated/profiles/wp8/experiment/run-holdout.mjs
```

`run.mjs all` replays 975 fixture rows (650 eligible, 325 controls), the separate 650-case development corpus, the paired 65-case set, 12 safety probes, eight prior probes, and 11 challenge cases. The 89-case review is scored separately from its preserved human review records. WP8 replay inputs and its copied WP6 source dependency are under `profiles/`; no unarchived experiment folder is needed for those runs. Both profiles use the checkpoint's tracked `src/` and `knowledge/` assets. The recovery archive also contains a Git archive of that exact tracked checkpoint.

Output availability is not a quality score. `score.py` applies only the preserved human review labels to text that was reviewed; unreviewed rows are not automatically deemed satisfactory. The full fixture and development corpora have output counts but no complete human quality review.

## Profile boundaries and exclusions

- Main full-scope profile: the `unified-complete` engine, copied here at the same module hashes and replayed byte-identically apart from timings.
- WP8 functional profile: its own frozen verified-facts cases, traces and reports. It does not claim automatic full-corpus integration.
- WP1–WP3, WP5, WP7 and earlier evidence are retained under `history/`; WP6 is copied under `profiles/wp6/`; WP8 under `profiles/wp8/`.
- The unsuccessful pretrained-model enrichment is excluded from executable profiles. WP4's report is retained only to document the negative result; no weights or teacher output are used.
- Numerical/tone experiments are not incorporated. Their existing evidence archives and checksums are copied to `history/early-evidence/`.

## Limitations that remain material

1. WP8's semantic gate labeled all five serious/negative holdout controls as playful ordinary quirks. Those five abstained only because the composer found no plan. This is not evidence of a sound safety gate.
2. Functional knowledge availability from automatic parsing remains poor. WP7 showed almost no relevant indexed relations for unfamiliar cases; WP8's facts-only operations relied on manually verified functional facts and narrow explicit contrast handling.
3. WP8 found facts-only opportunities/plans/candidates on 2/5 positive holdout expressions. The contrast-injection diagnostic made candidates on 5/5, but only 2/5 expressions were judged satisfactory. WP6/WP8 realization repeatedly used one generic setup/follow-through construction.
4. The main full-corpus profile has low satisfactory rates on reviewed samples, weak multi-perspective diversity, ranking regressions, and known awkward/clipped wording. Its 89-case review was not independent or blinded.
5. Independent generalization is unproven: the fresh 12-case review was 1/12 satisfactory; WP8's holdout is small and not a full automatic evaluation.
6. The experimental profile does not meet MVP acceptance objectives and must not be integrated into production without a new, safety-first evaluation.

## Recovery and integrity

`RECOVERY.md` contains archive extraction steps, tracked-checkpoint preparation commands, and archive layout. `MANIFEST.sha256` covers every file in this snapshot except itself. `BASELINE-SOURCE.tar.gz` is the tracked source tree at the frozen checkpoint, without Git metadata, stash contents, or ignored experimental files. Verify the archive-level sidecar before extraction.

The experimental branch is prepared separately with these files staged but uncommitted. No production files, tag, stash, or previous evidence were altered.
