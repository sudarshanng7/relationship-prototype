# QA.1a — Native Mobile Build Readiness and Android Integration Candidate

- **Date**: 2026-12-05
- **Repository**: `sudarshanng7/relationship-prototype`
- **Authoritative Branch**: `feature/annoyance-gif-partner-lifecycle`
- **Integration Checkpoint**: `pg-integration-candidate-v1` (commit `ad194969f6a2927ffd049445b05baf12eebc9dbb`)
- **Target Remote Supabase Project**: `relationship-prototype-dev` (`taxxvpkgzyevrhbytlqi`, `39/39` migrations, both Edge Functions `ACTIVE`)
- **EAS Project**: `kaivlya1993s-team/purple-garden-alpha` (`projectId: 6fe9f272-713b-46f1-957d-51f6bb0fd0f7`)
- **Android Build Readiness Status**: **READY AFTER 2 PRE-BUILD SAFEGUARDS** (add `.easignore` to exclude `382 MB` untracked `checkpoints/` model weights + confirm `versionCode: 3` bump before spending EAS cloud build credits)
- **iOS Build Readiness Status**: **NOT READY / NOT VERIFIED** (missing `ios.bundleIdentifier`, `ios.infoPlist` usage descriptions, and Apple Developer signing credentials; zero historical iOS builds)

---

## 1. Historical Android Alpha Release Lineage

Inspected via Git history (`app.json`, `eas.json`, `app.config.js`) and EAS Build history (`npx eas-cli@27.11.0 build:list --platform android`).

| Release | Branch / Commit | EAS Build ID | Status | `version` | `versionCode` | Package ID | Build Profile | Duration | APK Size | Notes |
|---|---|---|---|---|---:|---|---|---|---|---|
| **v0.1.0 (attempt 1)** | `2c47408` | `fdc0e2e9-1b4f-4fbe-b293-b508de732a37` | `ERRORED` | `0.1.0` | `1` | `com.purplegarden.alpha` | `preview` (APK) | 7m 54s | — | `EAS_BUILD_UNKNOWN_GRADLE_ERROR` caused by misnamed image extension |
| **v0.1.0** | `release/android-alpha-v0.1.0` (`c201aa6`) | `a9c5d2df-12f1-405c-bb83-eec545355351` | `FINISHED` | `0.1.0` | `1` | `com.purplegarden.alpha` | `preview` (APK) | 20m 41s | Expired | Fixed bundled image extensions; first successful internal APK |
| **v0.1.1** | `fix/mobile-alpha-stability-v0.1.1` (`7dfbae1`) | `ee27909a-4d67-4964-ac56-4f05dc2b5234` | `FINISHED` | `0.1.1` | `2` | `com.purplegarden.alpha` | `preview` (APK) | 18m 45s | **119.27 MB** (`125,063,166` B) | Added `softwareKeyboardLayoutMode: "resize"`, `expo-notifications` plugin, and `GOOGLE_SERVICES_JSON` via `app.config.js` |
| **v0.1.2** | `develop/post-alpha-feedback-v0.1.2` | *None* | *Not built on EAS* | `0.1.1` | `2` | `com.purplegarden.alpha` | — | — | — | Never bumped `version`/`versionCode` or submitted to EAS Build |

### Established Successful Build Procedure & Identity
- **App Name / Slug**: `Purple Garden Alpha` / `purple-garden-alpha`
- **Android Package Identity**: `com.purplegarden.alpha` (must be preserved for signing/upgrade continuity)
- **Signing Configuration**: EAS-managed Android keystore under `kaivlya1993s-team/purple-garden-alpha` (`distribution: "internal"`, `buildType: "apk"`)
- **Versioning Strategy**: `eas.json` uses `"appVersionSource": "local"` (manual `version` and `android.versionCode` in `app.json`)
- **Established Command**: `npx eas-cli@27.11.0 build --platform android --profile preview` (using EAS `preview` environment)
- **CNG Status**: Neither `android/` nor `ios/` exists in the repository (pure Continuous Native Generation via Expo prebuild on EAS)

---

## 2. Native Build Readiness Verification

| Area | Status | Evidence |
|---|---|---|
| **Expo & React Native SDK** | **PASS** | `expo ~57.0.33`, `react-native 0.86.3`, `react 19.2.3`, `expo-router ~57.0.31`; `npx tsc --noEmit` = **0 errors**; `npx expo-doctor` = **19/21 passed** (only minor patch notices `57.0.33→57.0.34` and heuristic `app.config.js` warning — no breaking incompatibilities) |
| **Native Gesture & Animation Deps** | **PASS** | `react-native-gesture-handler ~2.32.0`, `react-native-reanimated 4.5.1`, `react-native-worklets 0.10.1`, `react-native-screens ~4.26.0`, `react-native-safe-area-context ~5.7.0`, `react-native-svg 15.15.4`, `expo-image ~57.0.5` — all resolved cleanly in Android Metro export (`1,918` modules) |
| **Keyboard Behavior** | **PASS** | `android.softwareKeyboardLayoutMode: "resize"` and `android.predictiveBackGestureEnabled: false` preserved in `app.json` |
| **Botanical & App Image Integrity** | **PASS** | Magic-byte vs extension audit across all **38 images** (`36 .png`, `2 .jpg`) in `assets/` found **0 mismatches** (eliminating the `v0.1.0` AAPT2 Gradle crash risk) |
| **Frozen Intelligence & Knowledge Packaging** | **PASS** | Zero runtime LLM dependencies in `package.json`. Runtime engine uses only compiled JS/TS artifacts (`src/lib/compiled-knowledge-data.ts` `1.1 MB` + `src/lib/gif-recommendations/compiled-knowledge-data.mjs` `2.8 MB`); the `95 MB` raw `knowledge/` folder is NOT imported by `src/` |
| **Android Hermes Bundle Audit** | **PASS** | Local `npx expo export --platform android` compiled `1,918` modules into `entry-*.hbc` (**10.20 MB**) + `47` assets (**15.07 MB**). Binary scan confirmed: `taxxvpkgzyevrhbytlqi.supabase.co` = **present**, `klipy-gif-proxy` = **present**, `127.0.0.1:54321` = **0**, `KLIPY_API_KEY` = **0**, `api.klipy.com` = **0**, `SUPABASE_SERVICE_ROLE` = **0** |
| **EAS `preview` Environment Variables** | **PASS** | Confirmed present on EAS `preview`: `EXPO_PUBLIC_SUPABASE_URL` (`https://taxxvpkgzyevrhbytlqi.supabase.co`), `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and secret file `GOOGLE_SERVICES_JSON`. `EXPO_PUBLIC_GIF_PROVIDER` is unset, which defaults to live `"klipy"` in `src/lib/klipy-provider.ts` |
| **EAS Upload Hygiene (`.easignore`)** | **BLOCKER** | **No `.easignore` exists.** Untracked `./checkpoints/` (**382 MB** of experimental PyTorch/safetensors model weights: `model.safetensors`, `optimizer.pt`, `scheduler.pt`), `./knowledge/` (**95 MB**), `./pg-matcher-review.zip` (**2.7 MB**), `./scratch/`, and `./docs/` (**3.9 MB**) are NOT in `.gitignore` and would be uploaded into the EAS build archive unless excluded by `.easignore` |
| **Version Code Upgrade Safety** | **WARNING** | `app.json` is still at `version: "0.1.1"` / `android.versionCode: 2` (identical to `v0.1.1` build `ee27909a`). Installing over an existing `v0.1.1` device install requires bumping `versionCode` to `3` (or uninstalling `v0.1.1` first) |

---

## 3. Android APK Availability & Build Path

- **Local Android Build Feasibility**: `ANDROID_HOME` is unset (no Android SDK/NDK installed in WSL), so local Gradle APK compilation is not available in this environment.
- **Established Build Path**: EAS Cloud Build (`npx eas-cli@27.11.0 build --platform android --profile preview`) under authenticated account `kaivlya1993` (`kaivlya1993s-team`).
- **APK Availability**: **NOT YET BUILT** — intentionally paused prior to consuming EAS cloud build credits (~19 min `NORMAL_PLUS` build) pending user approval to:
  1. Add a `.easignore` excluding `checkpoints/`, `knowledge/`, `test-results/`, `docs/`, `scratch/`, `pg-matcher-review.zip`, `dist/`, and `.env.local`.
  2. Decide whether to bump `app.json` to `version: "0.1.2"` (or `"0.2.0-rc.1"`) and `android.versionCode: 3` before triggering the EAS `preview` APK build.
  3. Authorize running `npx eas-cli@27.11.0 build --platform android --profile preview` (internal distribution APK only; no Google Play publication).

---

## 4. Application Footprint Analysis (Budget: ≤ 300 MB Installed)

| Component | Measured / Estimated Size | Basis |
|---|---|---|
| Packaged Android Hermes Bytecode (`.hbc`, includes compiled KB) | **10.20 MB** (measured) | `npx expo export --platform android` (`entry-*.hbc`) |
| Packaged Botanical + App + Font Assets (47 files) | **15.07 MB** (measured) | `assets/garden/painterly/*` (~10.4 MB) + `assets/images/*` (~2.8 MB) + `MaterialSymbols_400Regular.ttf` (~1.0 MB) + Expo Router icons |
| Total JS + Asset Payload (`expo export --platform android`) | **25.27 MB** (measured) | Exact exported directory size |
| Historical `v0.1.1` Universal Preview APK (download size) | **119.27 MB** (measured) | `HEAD` on EAS artifact `ee27909a` (`125,063,166` bytes; bundles all 4 Android ABIs) |
| **Estimated Integration Candidate Preview APK (download size)** | **~132–136 MB** (estimated) | `v0.1.1` baseline (`119.3 MB`) + ~13–15 MB new botanical assets & compiled GIF knowledge |
| **Estimated Installed Footprint (single-ABI `arm64-v8a` device)** | **~150–220 MB** (estimated) | Android extracts only 1 native ABI + dex/OAT + Hermes `.hbc` + assets — **well under the 300 MB maximum installed budget** |
| **Actual Installed Application Footprint on Device** | **NOT VERIFIED** | Requires installation on a physical Android device or emulator (`adb shell dumpsys package com.purplegarden.alpha` / Android App Info storage screen) |

> **Important Distinction**: Universal preview APKs include native `.so` libraries for all 4 ABIs (`arm64-v8a`, `armeabi-v7a`, `x86`, `x86_64`), inflating download size relative to a Play Store App Bundle (`.aab`), while installed size includes extracted single-ABI native libs + ART compiled code + runtime cache. Actual installed size must be recorded on device during QA.1b.

---

## 5. iOS Readiness Assessment

- **Historical EAS iOS Builds**: `0` (`eas build:list --platform ios` returned `[]`).
- **Physical iOS Verification**: **NOT VERIFIED** (no iOS build or physical iOS device test has been run).
- **Missing Requirements for Native iOS Acceptance**:
  1. Add `ios.bundleIdentifier` (e.g., `com.purplegarden.alpha`) and `ios.buildNumber` to `app.json`.
  2. Add required `ios.infoPlist` privacy usage descriptions (at minimum `NSPhotoLibraryUsageDescription` for `expo-image-picker`, plus camera description if used).
  3. Configure Apple Developer Program team credentials, Ad Hoc provisioning profile (or TestFlight), and APNs push key on EAS.
  4. Register physical iOS test device UDIDs (for internal Ad Hoc distribution) or distribute via TestFlight, then verify on physical iOS hardware.

---

## 6. Physical Android Device Testing Instructions (Post-APK Build)

Once the `.easignore` safeguard is in place and the EAS `preview` APK build finishes:

1. **Install APK**: Download the internal-testing APK from the EAS build URL onto a physical Android device (enable *Install unknown apps* if prompted). If `versionCode` remains `2`, uninstall `v0.1.1` first; if bumped to `3`, test in-place upgrade over `v0.1.1`.
2. **Record Footprint**:
   - Record exact APK download size (MB).
   - Open **Android Settings → Apps → Purple Garden Alpha → Storage** (or run `adb shell pm path com.purplegarden.alpha` and check App Size) and confirm **Installed App Size ≤ 300 MB**.
3. **Verify Core Native Flows against Remote `relationship-prototype-dev`**:
   - Sign in & verify session persistence across full app kill/relaunch.
   - Verify soft keyboard behavior (`resize`) on Moments, Repair, Annoyance Reframe, and Profile Important Dates.
   - Verify Playful Reframe local symbolic generation latency and live remote KLIPY GIF recommendations + manual GIF search (`static.klipy.com` animated rendering).
   - Verify Challenge sharing, partner acceptance, completion, challenge memory persistence, and Garden painterly botanical rendering + pan/zoom/tap gestures.
   - Verify push notification registration (`expo-notifications` + FCM) and shared-moment notification delivery.

---

## 7. Preserved Local Services

All three existing development server tasks remain running and verified (`HTTP 200`):
- Local preview: `http://localhost:8081/` (**UP**)
- Remote-connected preview: `http://localhost:8082/` (**UP**)
- Local KLIPY Edge Function: `http://127.0.0.1:54321/functions/v1/klipy-gif-proxy` (**UP**)
