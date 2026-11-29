# Recovery and Git checkpoint instructions

## Archive contents

- `BASELINE-SOURCE.tar.gz`: `git archive` of checkpoint `2b57bdbba313847669ae201377ea40b49c3e03ae`; includes tracked source, vocabulary, grammar, compiled knowledge, evaluation assets and docs. It excludes Git metadata and ignored experimental data.
- `test-results/symbolic-intelligence-consolidated/`: replayed full-scope unified profile, evaluation inputs/reviews, WP1–WP3/WP5/WP7 history, WP6/WP8 copied profiles, earlier evidence archives, results and this documentation.
- `MANIFEST.sha256`: SHA-256 for each recovery-tree file except the manifest.

The package contains synthetic development/evaluation expressions only. The archive is local and is not encrypted; its integrity is checked with SHA-256. No customer data or stash contents are included.

## Extract and replay

Extract the recovery archive into an empty directory. The archive contains `test-results/symbolic-intelligence-consolidated/`. Extract `BASELINE-SOURCE.tar.gz` into a new `recovery/source/`, then copy the extracted snapshot folder to `recovery/source/test-results/`. This places the snapshot beside the pinned `src/` and `knowledge/` checkpoint. Use Node.js 24 and Python 3; the runner uses only Node built-ins plus the checked-in source resources.

```sh
sha256sum -c test-results/symbolic-intelligence-consolidated-recovery.tar.gz.sha256
tar -xzf test-results/symbolic-intelligence-consolidated-recovery.tar.gz
mkdir -p recovery/source
tar -xzf test-results/symbolic-intelligence-consolidated/BASELINE-SOURCE.tar.gz -C recovery/source
mkdir -p recovery/source/test-results
cp -a test-results/symbolic-intelligence-consolidated recovery/source/test-results/
cd recovery/source
sha256sum -c test-results/symbolic-intelligence-consolidated/MANIFEST.sha256
node test-results/symbolic-intelligence-consolidated/run.mjs all
node test-results/symbolic-intelligence-consolidated/regressions.mjs
node test-results/symbolic-intelligence-consolidated/fresh-replay.mjs
python3 test-results/symbolic-intelligence-consolidated/score.py
node test-results/symbolic-intelligence-consolidated/profiles/wp8/experiment/run-known.mjs
node test-results/symbolic-intelligence-consolidated/profiles/wp8/experiment/run-holdout.mjs
```

The first tar extraction path depends on where the outer archive is extracted. If using another working directory, keep `BASELINE-SOURCE.tar.gz` beside the extracted `recovery/` folder or adjust that one path. Replay commands must run from `recovery/source`.

## Proposed experimental branch

The requested branch is `experiment/symbolic-intelligence-consolidation`. The proposal stages only `test-results/symbolic-intelligence-consolidated/` with force-add because `test-results/` is ignored. The branch and index are prepared, but no commit exists. Review with:

```sh
git status --short
git diff --cached --stat
git diff --cached --name-status
```

After explicit approval, the proposed commit command is:

```sh
git commit -m "archive consolidated symbolic intelligence experiment"
```

No push command is proposed. The default branch remains at the original checkpoint, and the original stash and freeze tag remain untouched.
