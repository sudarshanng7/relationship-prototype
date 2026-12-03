# Final experimental recovery checkpoint (staged proposal)

**Base:** `5ffa9e627467af461c8910f8f4cbb549bde57465`  
**Current branch:** `experiment/symbolic-intelligence-consolidation`  
**Freeze tag:** `pg-intelligence-v1.2-mvp-freeze` → `1472ab279bb8e441ea0a3114300195af4a993495`  
**UI stash:** `stash@{0}` remains unchanged.

This checkpoint preserves experimental intelligence work after the base commit without changing production sources. The content below is staged for review only; it has not been committed or pushed.

## Proposed staged files

| File | Size | SHA-256 | Contents |
|---|---:|---|---|
| `erg-15-category-rollout-recovery.tar.gz` | 33,745,463 bytes | `770e54e79cd2d3c2b601e8dfdd491a39ce91c90773066a45d1ed45c346481f3e` | Direct ERG/ACE/PyDelphin pipeline, frozen 60-case evaluation and reviews, reports, safety/functional bridges, and the exact unified symbolic implementation profile required by the runner. Includes compressed ERG image, ACE executable + license, and PyDelphin wheel. |
| `functional-intelligence-scaling-pilot-recovery.tar.gz` | 783,157 bytes | `60ce07844bfee335d42c29bd8e9360e2f72ebee0306fa6ff3e97827d63fe2586` | Functional knowledge scaling pilot, evaluation data, results, and implementation evidence. |
| `reference-guided-semantic-foundation-recovery.tar.gz` | 184,698 bytes | `7726bacbd2a956f41fcbf28999118817f063a2c0b335ebd054a7f56f839eec8d` | Reference-guided semantic experiment, grammar analysis, evaluation and recovery documentation. |
| `final-experimental-recovery/licenses/ERG-2025-MIT-LICENSE.txt` | 1,135 bytes | recorded in `FINAL-EXPERIMENTAL-RECOVERY-SHA256SUMS` | ERG 2025 MIT notice required alongside its compiled image. |
| `FINAL-EXPERIMENTAL-RECOVERY-SHA256SUMS` | small | self-check file | Hashes for staged archives, their sidecars, this index, and the ERG license notice. |
| Three matching `.tar.gz.sha256` sidecars | 119, 133, and 132 bytes | verified | Per-archive integrity checks. |

Total archive payload: **34,713,318 bytes (about 33.1 MiB)**. The complete proposed staged set, including sidecars, index, license notice, and checksum manifest, is **34,721,345 bytes (about 33.1 MiB)**.

## Why some existing archives are not staged separately

- The base commit already tracks the consolidated symbolic intelligence snapshot and its 316-file evidence tree; its tracked manifest verifies. The separate 32 MB `symbolic-intelligence-consolidated-recovery.tar.gz` also verifies, but would duplicate the parent checkpoint.
- The existing `unified-symbolic-implementation-recovery.tar.gz` verifies and contains 133 files. A file-by-file SHA-256 comparison confirmed that all 133 files are identical to the unified implementation embedded in the staged ERG archive. It is therefore preserved locally but not staged again.
- The functional pilot archive is not in the base checkpoint or ERG archive, so it is staged.
- The reference-guided foundation was not present in the base or ERG archive, so a compact, checksummed recovery archive was created and is staged.

The earlier proposal at `test-results/erg-15-category-rollout/CHECKPOINT-PROPOSAL.md` was reviewed. This file supersedes its narrower contents list and uses the separate pilot and reference-foundation archives above.

## Recovery procedure

1. Check out the base commit stated above.
2. Verify all staged hashes using `sha256sum -c test-results/FINAL-EXPERIMENTAL-RECOVERY-SHA256SUMS`.
3. Extract the three recovery archives from the repository root; their paths restore under `test-results/`.
4. Follow `test-results/erg-15-category-rollout/README.md` to set `PG_ERG_DAT`, `PG_ACE`, and a development-only PyDelphin `PYTHONPATH`, then reproduce the ACE parse and A/B/C/D evaluation.
5. Each preserved experiment includes its own original manifests and recovery instructions. The ERG experiment remains diagnostic; its report records that the acceptance targets were not met.

## Contents and licensing audit

- No credentials, `.env` files, customer/private relationship data, caches, `node_modules`, or unrelated application files are included. All evaluation expressions are synthetic.
- No external neural model weights or unused ACE POS-tagger HMM are included. The only parser resources are the compressed ERG 2025 image, ACE 0.9.34 executable, and PyDelphin 1.11.0 wheel required to replay the experiment. The 279 MB expanded ERG image and ACE source distribution are excluded.
- ERG 2025, ACE, and PyDelphin are MIT-licensed. The ERG license notice is included alongside the archive; ACE's LICENSE is inside the archive, and the PyDelphin wheel carries its LICENSE. Official license references: [ERG 2025 LICENSE](https://github.com/delph-in/erg/blob/2025/LICENSE), [ACE](https://sweaglesw.org/linguistics/ace/), [PyDelphin](https://pydelphin.readthedocs.io/en/latest/).
- ERG uses symbolic HPSG/MRS processing. ACE top-parse selection uses the compiled grammar's statistical ranking configuration; this local development use does not authorize an application/runtime dependency.

## GitHub checkpoint proposal

After approval, create `experiment/erg-driven-symbolic-intelligence` from the base commit, commit only the staged recovery files with message `archive ERG-driven symbolic intelligence experiment`, then push that experimental branch. Do not merge it into the application development branch. No branch creation, commit, or push has occurred.
