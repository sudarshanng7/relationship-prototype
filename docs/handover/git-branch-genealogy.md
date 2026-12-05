# Git Branch Genealogy — `sudarshanng7/relationship-prototype`

**Authoritative Integration Candidate:** `feature/annoyance-gif-partner-lifecycle`  
**Committed `HEAD`:** `06bd64fa73ab7ae9d9afc937a02f44f6c2754e1e` (2026-12-04 00:17:25 +0100)  
**Frozen Local Functional Baseline:** `G.6.2` (uncommitted working tree atop `06bd64f`: 33 modified, 10 untracked)  
**Audit Date:** 2026-12-05 (post `git fetch --all --tags`, read-only, no pruning)  
**GitHub Repository:** https://github.com/sudarshanng7/relationship-prototype

---

## 1. Repository Reference Inventory Summary

| Reference Category | Count | Notes |
|---|---:|---|
| Local branches (`refs/heads/*`) | **21** | Includes `main` (at `8d54809`), `current` (at `8d54809`), `TestBranch`, checkpoints, features, fixes, release, develop, experiment |
| Remote `origin` branches (`refs/remotes/origin/*`, excl. `HEAD`) | **31** | Includes `origin/main` (at `f0dab9b`, 92 commits ahead of local `main`) |
| Local `bundle` remote refs (`refs/remotes/bundle/*`) | **5** | Historical Garden bundle snapshots (`purple-garden-completion` through `unique-growth`) |
| **Unique logical branches** | **37** | Union of local, `origin`, and `bundle` refs |
| Annotated tags (`refs/tags/*`) | **2** | `pg-intelligence-v1.2-mvp-freeze` (`f88966b`), `pg-annoyance-gif-mvp-checkpoint-v1` (`73185b5`) |
| Direct ancestors of committed `HEAD` (`06bd64f`) | **27** | Entire Product/MVP lineage from `f544b1e` → `8d54809` → `TestBranch` → `06bd64f` |
| Divergent from committed `HEAD` (`06bd64f`) | **10** | 9 branches on `origin/main` ROS-03B/03C/CI lineage + 1 superseded Garden side-checkpoint (`dd4c1a0`) |
| Local-vs-Origin tip divergences | **1** | `main`: local `8d54809` vs. `origin/main` `f0dab9b` (+92 commits on remote) |

> [!NOTE]
> **Verified vs. Inferred Ancestry:** Git does not store original branch-creation metadata. All parent-child relationships in this document are **verified cryptographically** via `git merge-base --is-ancestor` and topological DAG traversal. Where multiple branches share an identical commit tip (e.g., `feature/weekly-reflection-integration`, `fix/weekly-reflection-security-hardening`, and `integration/mvp-customer-journey` at `29b7f49`), their sequential naming order is noted as **inferred** while their shared tip SHA is **verified**.

---

## 2. Complete Mermaid Git Genealogy Diagram

```mermaid
flowchart TD
  R0["Root f544b1e -> d2ec3a8\norigin/feature/ros-01-privacy-audit"]
  R1["68ae3b8\norigin/feature/ros-02-supabase-migrations"]
  R2["40f2d55\norigin/feature/ros-03-relationship-event-model"]
  M0["8d54809 (PR #4)\nlocal main & current\n[MAJOR SPLIT POINT]"]

  R0 --> R1 --> R2 --> M0

  %% Lineage A: Product / MVP Lineage (TestBranch -> current HEAD)
  TB["34a7ecf\nTestBranch (local+origin)"]
  PG1["81bfb3a\ncheckpoint/purple-garden-completion\n& bundle/purple-garden-completion"]
  PG2["fb8eec4\nbundle/garden-aesthetic"]
  PG3["7144c9c\nbundle/branching-foliage"]
  PG4["999396b\nbundle/mvp-three-stage-journey"]
  PG5["0314a23\nbundle/unique-growth"]
  PGD["dd4c1a0\ncheckpoint/purple-garden-after-d392c08\n(side checkpoint, superseded)"]
  PGF["def605e\ncheckpoint/purple-garden-mvp-foundation-final"]
  ND["ce1d7cf\nfeature/next-development"]
  BR["3214c95\nfeature/purple-garden-branding"]
  RM1["5d686b0\nfeature/repair-memory-mvp-integration"]
  RM2["164c990\nfix/repair-memory-category-matching"]
  HM["b2ca371\nfix/home-activity-receipt-and-reflection"]
  IMG["86c7dda\nfeature/persistent-personal-and-couple-images"]
  SPC["2fed673\nfix/space-count-consistency-and-origin-navigation"]
  WR["29b7f49\nfeature/weekly-reflection-integration\nfix/weekly-reflection-security-hardening\nintegration/mvp-customer-journey"]
  REL["c201aa6\nrelease/android-alpha-v0.1.0"]
  STB["7dfbae1\nfix/mobile-alpha-stability-v0.1.1"]
  DEV["2b57bdb\ndevelop/post-alpha-feedback-v0.1.2\n(tag: pg-intelligence-v1.2-mvp-freeze)"]
  HEAD["06bd64f\nexperiment/symbolic-intelligence-consolidation\nfeature/annoyance-gif-partner-lifecycle [HEAD]\n(tag: pg-annoyance-gif-mvp-checkpoint-v1)"]
  WT["Working Tree (uncommitted G.5e..G.6.2)\n33 modified, 10 untracked"]

  M0 --> TB --> PG1 --> PG2 --> PG3 --> PG4 --> PG5
  PG5 --> PGD
  PG5 --> PGF --> ND --> BR --> RM1 --> RM2 --> HM --> IMG --> SPC --> WR --> REL --> STB --> DEV --> HEAD --> WT

  %% Lineage B: Remote origin/main (ROS-03B -> ROS-03C -> CI/Governance)
  R3B["35ca8af\norigin/feature/ros-03b-independent-perspectives"]
  RFE["f4154ea (PR #5)\norigin/feature/ros-frontend-integration"]
  RLOC["4eb6407\norigin/feature/ros03c-local-dev-readiness"]
  RUI["aa1c4e2\norigin/integration/ros03c-testbranch-ui"]
  R3C["2c062f5\norigin/feature/ros-03c-independent-repair-states\norigin/integration/ros03c-v0-acceptance"]
  AG["01d9930\norigin/chore/agents-skills-setup"]
  HK["b7e9cbc (PR #8)\norigin/chore/housekeeping-ci-templates-roadmap"]
  OM["f0dab9b (PR #9)\norigin/main"]

  M0 --> R3B --> RFE
  RFE --> RLOC --> R3C
  RFE --> RUI --> R3C
  R3C --> AG --> HK --> OM
```

---

## 3. Complete Branch Genealogy Table (All 37 Branches)

| # | Branch | Availability | Verified Closest Ancestor(s) | Merge Base w/ `HEAD` | First Specific Commit | Latest SHA & Date | vs `HEAD` (`+ahead/-behind`) | Status |
|---:|---|---|---|---|---|---|---:|---|
| 1 | `feature/ros-01-privacy-audit` | origin | *(root)* | `d2ec3a8` | `f544b1e` | [`d2ec3a8`](https://github.com/sudarshanng7/relationship-prototype/commit/d2ec3a8) (2026-10-13) | `+0/-85` | Ancestor |
| 2 | `feature/ros-02-supabase-migrations` | origin | `feature/ros-01-privacy-audit` | `68ae3b8` | `7a46329` | [`68ae3b8`](https://github.com/sudarshanng7/relationship-prototype/commit/68ae3b8) (2026-10-14) | `+0/-81` | Ancestor |
| 3 | `feature/ros-03-relationship-event-model` | origin | `feature/ros-02-supabase-migrations` | `40f2d55` | `7c6267c` | [`40f2d55`](https://github.com/sudarshanng7/relationship-prototype/commit/40f2d55) (2026-10-16) | `+0/-75` | Ancestor |
| 4 | `current` | local | `feature/ros-03-relationship-event-model` | `8d54809` | `4f5e70d` | [`8d54809`](https://github.com/sudarshanng7/relationship-prototype/commit/8d54809) (2026-10-16) | `+0/-73` | Ancestor (local `main` alias) |
| 5 | `TestBranch` | local + origin | `current` (`8d54809`) | `34a7ecf` | `3144ac3` | [`34a7ecf`](https://github.com/sudarshanng7/relationship-prototype/commit/34a7ecf) (2026-11-11) | `+0/-46` | Ancestor (Lineage A root) |
| 6 | `checkpoint/purple-garden-completion` | local + origin | `TestBranch` | `81bfb3a` | `16d8e96` | [`81bfb3a`](https://github.com/sudarshanng7/relationship-prototype/commit/81bfb3a) (2026-11-15) | `+0/-38` | Ancestor |
| 7 | `bundle/purple-garden-completion` | bundle | `TestBranch` | `81bfb3a` | `16d8e96` | `81bfb3a` (2026-11-15) | `+0/-38` | Ancestor (same SHA as #6) |
| 8 | `bundle/garden-aesthetic` | bundle | `checkpoint/purple-garden-completion` | `fb8eec4` | `fb8eec4` | `fb8eec4` (2026-11-15) | `+0/-37` | Ancestor |
| 9 | `bundle/branching-foliage` | bundle | `bundle/garden-aesthetic` | `7144c9c` | `7144c9c` | `7144c9c` (2026-11-15) | `+0/-36` | Ancestor |
| 10 | `bundle/mvp-three-stage-journey` | bundle | `bundle/branching-foliage` | `999396b` | `999396b` | `999396b` (2026-11-15) | `+0/-35` | Ancestor |
| 11 | `bundle/unique-growth` | bundle | `bundle/mvp-three-stage-journey` | `0314a23` | `433a30a` | `0314a23` (2026-11-15) | `+0/-33` | Ancestor |
| 12 | `checkpoint/purple-garden-after-d392c08` | local + origin | `bundle/unique-growth` (`d392c08`) | `d392c08` | `d392c08` | [`dd4c1a0`](https://github.com/sudarshanng7/relationship-prototype/commit/dd4c1a0) (2026-11-15) | `+1/-32` | **Divergent** (superseded by `def605e`) |
| 13 | `checkpoint/purple-garden-mvp-foundation-final` | local + origin | `bundle/unique-growth` (`d392c08`) | `def605e` | `d392c08` | [`def605e`](https://github.com/sudarshanng7/relationship-prototype/commit/def605e) (2026-11-16) | `+0/-30` | Ancestor (frozen Garden ref) |
| 14 | `feature/next-development` | local + origin | `checkpoint/purple-garden-mvp-foundation-final` | `ce1d7cf` | `39e2e6d` | [`ce1d7cf`](https://github.com/sudarshanng7/relationship-prototype/commit/ce1d7cf) (2026-11-16) | `+0/-28` | Ancestor |
| 15 | `feature/purple-garden-branding` | local + origin | `feature/next-development` | `3214c95` | `cd58479` | [`3214c95`](https://github.com/sudarshanng7/relationship-prototype/commit/3214c95) (2026-11-17) | `+0/-26` | Ancestor |
| 16 | `feature/repair-memory-mvp-integration` | local + origin | `feature/purple-garden-branding` | `5d686b0` | `5d686b0` | [`5d686b0`](https://github.com/sudarshanng7/relationship-prototype/commit/5d686b0) (2026-11-17) | `+0/-25` | Ancestor |
| 17 | `fix/repair-memory-category-matching` | local + origin | `feature/repair-memory-mvp-integration` | `164c990` | `88f2459` | [`164c990`](https://github.com/sudarshanng7/relationship-prototype/commit/164c990) (2026-11-17) | `+0/-23` | Ancestor |
| 18 | `fix/home-activity-receipt-and-reflection` | local + origin | `fix/repair-memory-category-matching` | `b2ca371` | `b2ca371` | [`b2ca371`](https://github.com/sudarshanng7/relationship-prototype/commit/b2ca371) (2026-11-20) | `+0/-22` | Ancestor |
| 19 | `feature/persistent-personal-and-couple-images` | local + origin | `fix/home-activity-receipt-and-reflection` | `86c7dda` | `86c7dda` | [`86c7dda`](https://github.com/sudarshanng7/relationship-prototype/commit/86c7dda) (2026-11-20) | `+0/-21` | Ancestor |
| 20 | `fix/space-count-consistency-and-origin-navigation` | local + origin | `feature/persistent-personal-and-couple-images` | `2fed673` | `2fed673` | [`2fed673`](https://github.com/sudarshanng7/relationship-prototype/commit/2fed673) (2026-11-20) | `+0/-20` | Ancestor |
| 21 | `feature/weekly-reflection-integration` | local + origin | `fix/space-count-consistency-and-origin-navigation` | `29b7f49` | `157e08f` | [`29b7f49`](https://github.com/sudarshanng7/relationship-prototype/commit/29b7f49) (2026-11-20) | `+0/-18` | Ancestor (same SHA as #22–#23) |
| 22 | `fix/weekly-reflection-security-hardening` | local + origin | `fix/space-count-consistency-and-origin-navigation` | `29b7f49` | `157e08f` | [`29b7f49`](https://github.com/sudarshanng7/relationship-prototype/commit/29b7f49) (2026-11-20) | `+0/-18` | Ancestor |
| 23 | `integration/mvp-customer-journey` | local + origin | `fix/space-count-consistency-and-origin-navigation` | `29b7f49` | `157e08f` | [`29b7f49`](https://github.com/sudarshanng7/relationship-prototype/commit/29b7f49) (2026-11-20) | `+0/-18` | Ancestor |
| 24 | `release/android-alpha-v0.1.0` | local + origin | `integration/mvp-customer-journey` | `c201aa6` | `3a27a82` | [`c201aa6`](https://github.com/sudarshanng7/relationship-prototype/commit/c201aa6) (2026-11-20) | `+0/-14` | Ancestor |
| 25 | `fix/mobile-alpha-stability-v0.1.1` | local + origin | `release/android-alpha-v0.1.0` | `7dfbae1` | `6f41b58` | [`7dfbae1`](https://github.com/sudarshanng7/relationship-prototype/commit/7dfbae1) (2026-11-22) | `+0/-11` | Ancestor |
| 26 | `develop/post-alpha-feedback-v0.1.2` | local + origin | `fix/mobile-alpha-stability-v0.1.1` | `2b57bdb` | `125e0ef` | [`2b57bdb`](https://github.com/sudarshanng7/relationship-prototype/commit/2b57bdb) (2026-11-29) | `+0/-2` | Ancestor |
| 27 | `experiment/symbolic-intelligence-consolidation` | local + origin | `develop/post-alpha-feedback-v0.1.2` | `06bd64f` | `5ffa9e6` | [`06bd64f`](https://github.com/sudarshanng7/relationship-prototype/commit/06bd64f) (2026-12-04) | `+0/-0` | Same tip as `HEAD` |
| 28 | `feature/annoyance-gif-partner-lifecycle` | local + origin | `develop/post-alpha-feedback-v0.1.2` | `06bd64f` | `5ffa9e6` | [`06bd64f`](https://github.com/sudarshanng7/relationship-prototype/commit/06bd64f) (2026-12-04) | `+0/-0` | **Current `HEAD`** (+ G.6.2 WT) |
| 29 | `feature/ros-03b-independent-perspectives` | origin | `current` (`8d54809`) | `8d54809` | `81563c4` | [`35ca8af`](https://github.com/sudarshanng7/relationship-prototype/commit/35ca8af) (2026-10-20) | `+5/-73` | **Divergent** (Lineage B) |
| 30 | `feature/ros-frontend-integration` | origin | `feature/ros-03b-independent-perspectives` | `8d54809` | `d951f60` | [`f4154ea`](https://github.com/sudarshanng7/relationship-prototype/commit/f4154ea) (2026-10-23) | `+12/-73` | **Divergent** (Lineage B) |
| 31 | `feature/ros03c-local-dev-readiness` | origin | `feature/ros-frontend-integration` | `8d54809` | *(via ROS-03C)* | [`4eb6407`](https://github.com/sudarshanng7/relationship-prototype/commit/4eb6407) (2026-11-17) | `+59/-73` | **Divergent** (Lineage B) |
| 32 | `integration/ros03c-testbranch-ui` | origin | `feature/ros-frontend-integration` | `8d54809` | *(via ROS-03C)* | [`aa1c4e2`](https://github.com/sudarshanng7/relationship-prototype/commit/aa1c4e2) (2026-11-11) | `+68/-73` | **Divergent** (Lineage B) |
| 33 | `feature/ros-03c-independent-repair-states` | origin | `ros03c-local-dev-readiness` + `ros03c-testbranch-ui` | `8d54809` | `bcd55c2` | [`2c062f5`](https://github.com/sudarshanng7/relationship-prototype/commit/2c062f5) (2026-12-01) | `+76/-73` | **Divergent** (Lineage B) |
| 34 | `integration/ros03c-v0-acceptance` | origin | `ros03c-local-dev-readiness` + `ros03c-testbranch-ui` | `8d54809` | `bcd55c2` | [`2c062f5`](https://github.com/sudarshanng7/relationship-prototype/commit/2c062f5) (2026-12-01) | `+76/-73` | **Divergent** (same SHA as #33) |
| 35 | `chore/agents-skills-setup` | origin | `feature/ros-03c-independent-repair-states` | `8d54809` | `be19052` | [`01d9930`](https://github.com/sudarshanng7/relationship-prototype/commit/01d9930) (2026-12-04) | `+86/-73` | **Divergent** (Lineage B, PR #8) |
| 36 | `chore/housekeeping-ci-templates-roadmap` | origin | `chore/agents-skills-setup` | `8d54809` | `779f78e` | [`b7e9cbc`](https://github.com/sudarshanng7/relationship-prototype/commit/b7e9cbc) (2026-12-04) | `+91/-73` | **Divergent** (Lineage B, PR #9) |
| 37 | `main` | local (`8d54809`) / origin (`f0dab9b`) | `chore/housekeeping-ci-templates-roadmap` (origin) | `8d54809` | `f0dab9b` | [`f0dab9b`](https://github.com/sudarshanng7/relationship-prototype/commit/f0dab9b) (2026-12-04) | `+92/-73` | **Divergent** (`origin/main`) |

---

## 4. Tags & Reflog Notes

| Tag | Tag SHA | Target Commit | Ancestor of `HEAD` | Purpose |
|---|---|---|---|---|
| `pg-intelligence-v1.2-mvp-freeze` | `f88966b` | `2b57bdb` | Yes | Purple Garden v1.2 symbolic MVP intelligence freeze |
| `pg-annoyance-gif-mvp-checkpoint-v1` | `73185b5` | `06bd64f` | Yes (`HEAD`) | Annoyance GIF MVP checkpoint before DB-backed partner challenge integration |

- **Local Reflog:** Confirms clean checkout to `feature/annoyance-gif-partner-lifecycle` at `06bd64f` with zero subsequent destructive resets, rebases, or force-pushes; all G.5e–G.6.2 work sits preserved in the working tree.

---

## 5. Machine-Readable Inventory Pointer

The sanitized machine-readable JSON inventory (`counts`, `branches`, `tags`, `workingTreeCounts`) is preserved in the repository at [docs/handover/git-inventory.json](file:///home/kaivlya/projects/relationship-prototype/docs/handover/git-inventory.json).
