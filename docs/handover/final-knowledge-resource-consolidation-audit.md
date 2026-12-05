# FINAL.KB — Production Knowledge and Experimental Resource Consolidation Audit

- **Date**: 2026-12-05
- **Branch**: `feature/annoyance-gif-partner-lifecycle`
- **Verified Commit**: `1f89e74374c5e579163e7ddd13e42a0bcb80c8b1`
- **Audit Mode**: Strictly Read-Only (zero code edits, zero file deletions, zero knowledge regeneration, zero commits/pushes/tags)
- **Overall Verdict**: **PRODUCTION ISOLATION VERIFIED — READY FOR FINAL FREEZE** (optional non-blocking hygiene recommendations noted for post-freeze or pre-EAS native phase).

---

## 1. Authoritative Production Intelligence Pipeline

Static import-graph tracing from all Annoyance & GIF user-journey entry points (`src/app/playful-reframe.tsx`, `src/app/gif-discovery.tsx`, `src/app/make-challenge-preview.tsx`, `src/app/challenge-lifecycle-preview.tsx`, `src/components/GifRecommendationPanel.tsx`) proves the exact active runtime architecture:

### 1.1 Actively Invoked Production Chain (17 `src/lib/` Modules)
1. **Safety & Sensitivity Gate (Always Runs First)**:
   - `src/app/playful-reframe.tsx` → `assessGifDiscoverySafety` (`src/lib/gif-discovery.ts`) → `src/lib/knowledge-resolver.ts` → `src/lib/knowledge-graph-service.ts`, `src/lib/semantic-normalizer.ts`, `src/lib/semantic-parser.ts`, and compiled bundle `src/lib/compiled-knowledge-data.ts` (`1.1 MB`).
   - Protected/serious/sensitive inputs bypass playful GIF recommendations and route to calm reflection/safety guidance.
2. **Symbolic GIF Recommendation & Matching Pipeline**:
   - `src/components/GifRecommendationPanel.tsx` → `src/lib/gif-recommendations/runtime.mjs` → `gif-recommendation-plan.mjs` → `direct-retriever.mjs`, `compiled-lookup.mjs`, `compiled-knowledge-data.mjs` (`2.8 MB`), `raw-intelligence.mjs`, `lightweight-gif-planner.mjs`, `gif-search-planner-core.mjs`, and `gif-search-phrase-refiner.mjs`.
   - Generates short, privacy-safe search keyword phrases (never transmitting raw relationship narratives).
3. **Live GIF Retrieval & Partner Challenge Persistence**:
   - `src/lib/klipy-provider.ts` → authenticated `supabase/functions/klipy-gif-proxy/index.ts` (`verify_jwt: true`, server-only `KLIPY_API_KEY`, short-keyword `400` guard, max `5` recommendations / `12` manual results).
   - `src/lib/annoyance-reframe.ts` → Supabase RPCs (`save_annoyance_reframe`, `get_active_partner_annoyance_challenges`, `respond_to_annoyance_challenge`, `complete_annoyance_challenge`, `get_challenge_memories`).

### 1.2 Preserved Frozen Symbolic Text-Humor Engine (12 `src/lib/` Modules — Dormant in Current UI)
- `src/lib/reframe-generator.ts`, `src/lib/reframe-quality-guard.ts`, `src/lib/gtvh/{factual_contract_types,relationship-experiment,symbolic_gtvh_generator,systemic_semantic_parser}.ts`, `src/lib/pg-hkb-composer.ts`, `src/lib/humor-strategies.ts`, `src/lib/tone-composer.ts`, `src/lib/semantic-classifier.ts`, `src/lib/semantic-topics.ts`, `src/lib/situation-interpreter.ts`.
- **Finding**: **Zero files under `src/app/`, `src/components/`, `src/context/`, or `src/hooks/` currently import these 12 modules.** Following the pivot to the GIF-driven Annoyance MVP (`pg-annoyance-gif-mvp-checkpoint-v1`), `playful-reframe.tsx` invokes `assessGifDiscoverySafety` + `GifRecommendationPanel` directly. These 12 modules remain preserved as the frozen v1.2 symbolic text-humor baseline exercised by `scripts/knowledge/test-production-gtvh-routing.mjs` and `eval-symbolic-mvp-gate-a.mjs`.

### 1.3 Verified Absence of Runtime LLMs & Rejected Experimental Models
- **Zero** imports or references to Qwen3, BGE, SetFit, ERG/ACE, ONNX, Safetensors, OpenAI, Anthropic, or Gemini anywhere in `src/` or `package.json` runtime `dependencies`.
- **`supabase/functions/generate-lighter-angles/` (`12 KB`)**: Confirmed **ZERO** references anywhere in `src/` (`ZERO_REFS_IN_SRC`); legacy Edge Function outside the MVP path.

---

## 2. Knowledge-Base Completeness & Reproducibility Audit

Both compiled runtime bundles and all source authoring directories in `knowledge/` remain intact and match the frozen baseline (`docs/intelligence/frozen-mvp.md`):

| Knowledge Dimension | Frozen Baseline Target | `compiled-knowledge-data.ts` (`1.1 MB`) | `gif-recommendations/compiled-knowledge-data.mjs` (`2.8 MB`) | Status |
|---|---:|---:|---:|---|
| Categories (15 prioritized + 9 non-prioritized) | 24 | *(via `mvp-coverage`)* | **24** | **INTACT** |
| Situation Families (47 priority + 18 remaining) | 65 | *(via `mvp-coverage`)* | **65** (65 answer-bearing mappings, 43 shared records) | **INTACT** |
| Concepts / Word Senses | 11,708 / 11,229 | **11,708 / 11,229** | **11,708 / 11,229** | **EXACT MATCH** |
| Indexed Lexical Forms | 25,434 | **25,434** | **25,434** (30,823 search-ready phrases) | **EXACT MATCH** |
| Relationships | 4,768 | **4,768** | **4,768** | **EXACT MATCH** |
| Semantic Frames / Modifiers / Contexts / Emotions | 40 / 11 / 13 / 11 | **40 / 11 / 13 / 11** | **40 / 11 / 13 / 11** | **EXACT MATCH** |
| Humour Mechanisms / Metaphor Families / Constructions | 36 / 34 / 221 | **36 / 34 / 221** | **36 / 34 / 221** | **EXACT MATCH** |
| VerbNet Classes / Verbs | 8 / 755 | **8 / 755** | **8 / 755** | **EXACT MATCH** |

- **All 9 non-prioritized categories** remain preserved in `knowledge/mvp-coverage/categories.json` (`24` categories), `supported-situations.json` (`65` situations), and `compiled-knowledge-data.mjs`.
- **Compiler & Reproducibility**: `scripts/knowledge/compile_knowledge.py` compiles `knowledge/{concepts,lexical,relationships,semantic-frames,humor,domains,ontology,modifiers,emotions,contexts,behaviors,sensitivity}` into `src/lib/compiled-knowledge-data.ts` (and `knowledge/compiled/`). `compiled-knowledge-data.mjs` records `sourceFingerprint: ad132f552b97e7d67f64ee738f9a03b5e77c330802ff9b945350495f2b7258d1`. Neither bundle was regenerated or modified.

---

## 3. Historical Experimental Implementations Audit

| Experiment | Location & Size | Git Tracking | Runtime Involvement | Consolidation Decision |
|---|---|---|---|---|
| **BGE / SetFit (`BertModel` 384-dim)** | `checkpoints/checkpoint-130/` (**382 MB**: `model.safetensors` 127 MB, `optimizer.pt` 254 MB, `tokenizer.json`) | **UNTRACKED** (not in `.gitignore`) | **None** | Rejected for runtime; must be excluded from future EAS builds via `.easignore` (and `.gitignore`). |
| **ERG / ACE / PyDelphin** | Tracked: `test-results/erg-15-category-rollout-recovery.tar.gz` (**33 MB**, SHA-256 verified, MIT-licensed); Local ignored: `test-results/erg-15-category-rollout/` (39 MB) | **TRACKED** (tarball) | **None** | Diagnostic only (`FINAL-EXPERIMENTAL-RECOVERY.md` records acceptance targets unmet). Zero useful features omitted. |
| **Functional & Reference-Guided Semantic Reasoning** | Tracked: `functional-intelligence-scaling-pilot-recovery.tar.gz` (**783 KB**), `reference-guided-semantic-foundation-recovery.tar.gz` (**185 KB**) | **TRACKED** | **None** | Historical recovery evidence only; accepted improvements already frozen into `knowledge/` & `src/lib/`. |
| **Qwen3 & Series Evaluation Logs** | Ignored local `test-results/{tone-feasibility,pg-series*,pg-maturity,pg-reasoning,numerical-*}` (~400+ MB local) | **IGNORED** (local only) | **None** | Zero Qwen3 weights or runtime code in repo; local evidence only. |
| **Consolidated Symbolic Baseline Archive** | Tracked: `test-results/symbolic-intelligence-consolidated/` (**48 MB**, 316 files incl. `BASELINE-SOURCE.tar.gz`) | **TRACKED** | **None** | Historical freeze audit trail; zero runtime coupling. |
| **Alternative GIF Matching & KLIPY Pilot** | Tracked: `pg-matcher-review.zip` (**2.7 MB**), `test-results/pg-final-gif-recommendations/` (4 files); Ignored: `test-results/klipy-pilot/` | **TRACKED** (zip + 4 files) | **None** | Accepted GIF matching consolidated into `src/lib/gif-recommendations/*`; local KLIPY pilot superseded by `supabase/functions/klipy-gif-proxy/`. |

- **Archive Secret & Privacy Scan**: Automated scan across all tracked text files in `test-results/` returned **0** credential/secret hits (`KLIPY_API_KEY`, `sb_secret_`, JWTs, `EXPO_PUBLIC_KLIPY_API_KEY=`). `FINAL-EXPERIMENTAL-RECOVERY.md` confirms synthetic-only expressions and zero private user data.

---

## 4. Repository Resource Classification (Categories A–E)

| Category | Resource Path(s) | Disk Size | Git Status | Runtime / Build Reference |
|---|---|---:|---|---|
| **A — Required Production Runtime** | `src/lib/{annoyance-reframe,compiled-knowledge-data,gif-discovery,klipy-provider,knowledge-graph-service,knowledge-resolver,semantic-normalizer,semantic-parser}.ts`, `src/lib/{gif-search-phrase-refiner,gif-search-planner-core,lightweight-gif-planner}.mjs`, `src/lib/gif-recommendations/*`, `supabase/functions/klipy-gif-proxy/index.ts`, `assets/` (`18 MB`) | ~22 MB | Tracked | Directly bundled into Web & Android Hermes `.hbc` or deployed as Edge Function. |
| **B — Required Build-Time / Knowledge-Generation Dependency** | `knowledge/{concepts,lexical,mvp-coverage,relationships,compiled,humor,semantic-frames,domains,ontology,modifiers,emotions,contexts,behaviors,sensitivity,licenses,manifest.json,PROVENANCE.md}` (~15 MB), `scripts/knowledge/{compile_knowledge.py,enrich_*.py,rebuild_*.py,acquire.mjs,validate.mjs}` | ~15.4 MB | Tracked | Required to audit, verify attribution/licenses, or deterministically recompile `compiled-knowledge-data.ts` if reopened. |
| **C — Useful Evaluation, Testing or Development Resource** | `src/lib/{reframe-generator,reframe-quality-guard,pg-hkb-composer,humor-strategies,tone-composer,semantic-classifier,semantic-topics,situation-interpreter}.ts`, `src/lib/gtvh/*`, `knowledge/benchmarks/` (`1.1 MB`), `knowledge/sources/` (`79 MB` raw upstream WordNet/VerbNet/Tatoeba), `scripts/knowledge/{test-*.mjs,eval-*.mjs,audit-*.mjs,verify_*.mjs}`, `devDependencies` (`nearley`, `@microsoft/recognizers-text-number*`) | ~81 MB | Tracked | Exercised by `test-production-gtvh-routing.mjs` and `eval-symbolic-mvp-gate-a.mjs`; not imported by production screens. |
| **D — Historical Recovery Evidence Only** | Tracked `test-results/` (`329` files, **81 MB**: `symbolic-intelligence-consolidated/` `48 MB`, `erg-15-category-rollout-recovery.tar.gz` `33 MB`, `functional-intelligence-scaling-pilot-recovery.tar.gz` `783 KB`, `reference-guided-semantic-foundation-recovery.tar.gz` `185 KB`, `FINAL-EXPERIMENTAL-RECOVERY*`, `pg-final-gif-recommendations/`); Ignored local `test-results/*` (~551 MB additional local artifacts) | 81 MB tracked / 632 MB local | Mixed (329 tracked, rest ignored) | Zero runtime or build reference; preserved strictly for experimental recovery & provenance. |
| **E — Redundant, Obsolete or Unintentionally Retained** | `checkpoints/checkpoint-130/` (**382 MB** untracked BGE/SetFit PyTorch checkpoint — **not in `.gitignore`**); `pg-matcher-review.zip` (**2.7 MB** tracked at repo root); `supabase/functions/generate-lighter-angles/` (**12 KB** unused legacy Edge Function); ignored `test-results/klipy-pilot/` (superseded pilot server) | 384.7 MB | Untracked (`checkpoints/`) / Tracked (`pg-matcher-review.zip`, `generate-lighter-angles/`) | Zero runtime or build references; `checkpoints/` poses an EAS upload hazard if unignored. |

---

## 5. Production Bundle Isolation & Future EAS Exclusion Strategy

- **Verified Bundle Isolation**:
  - **Web Export (`/tmp/int3c-dist-remote`)**: `25` exported files (`7.8 MB` entry JS), `0` references to `checkpoints/`, `test-results/`, `knowledge/sources/`, `generate-lighter-angles`, `api.klipy.com`, or `KLIPY_API_KEY`.
  - **Android Hermes Export (`/tmp/qa1a-android-bundle`)**: `1,918` modules compiled to `10.20 MB` `.hbc` + `15.07 MB` assets (`47` files). Zero experimental models, zero raw `knowledge/` JSONs, zero `generate-lighter-angles` calls, zero secrets.
- **Surgical Future `.easignore` (Do NOT Blindly Exclude All of `knowledge/`)**:
  - When native EAS builds resume, create `.easignore` excluding:
    - `checkpoints/` (382 MB experimental model weights)
    - `test-results/` (632 MB local / 81 MB tracked recovery archives)
    - `knowledge/sources/` (79 MB raw upstream corpora) and `knowledge/benchmarks/` (1.1 MB)
    - `pg-matcher-review.zip`, `docs/`, `scratch/`, `dist/`, `.env.local`
  - **Retain** `knowledge/PROVENANCE.md`, `knowledge/licenses/`, `knowledge/manifest.json`, and `knowledge/mvp-coverage/` so licensing/attribution and coverage manifests remain verifiable alongside the app.

---

## 6. Recommended Minimal Cleanup & Final Freeze Readiness

1. **No Urgent Blockers for Final Freeze**: Production bundles are already 100% isolated from all experimental models, tracked `test-results/` archives, and `generate-lighter-angles`. All 24 categories, 65 families, and compiled knowledge counts match the frozen baseline.
2. **Recommended Minimal Pre-Native / Post-Freeze Hygiene (Optional, Requires Explicit Approval)**:
   - Add `checkpoints/` to `.gitignore` (and `.easignore` when native builds resume) so the `382 MB` untracked BGE/SetFit checkpoint can never be accidentally staged or uploaded to EAS.
   - Optionally move `checkpoints/` outside the workspace (e.g., to external archive storage) and remove tracked `pg-matcher-review.zip` (`2.7 MB`) only if you want a leaner repo root — **not required** to cut the final freeze tag.
   - Leave tracked `test-results/` recovery archives (`81 MB`) and the 12 dormant frozen symbolic text-humor files intact unless you explicitly want to archive them onto a separate branch later.
3. **Final Freeze Readiness**: **READY** — pending your independent terminal verification and authorization to create the final permanent freeze tag.
