# Relationship OS

An Expo / React Native application for couples, with independent perspectives
and private-by-default personal repair reports. Routes live in `src/app/`.

## Toolchain and dependency policy

Use **Node.js 22.23.2** (recorded in `.node-version`) and **pnpm 12.5.1**
(recorded in `package.json#packageManager`). These are the validated project
baseline, not a claim that every other Node version is incompatible. Provision
these tools separately; validation commands must not download or repair them.
The pinned Node baseline satisfies the current React Native and Supabase engines.

Use only `pnpm-lock.yaml` for dependencies. Do not generate an npm or Yarn
lockfile. The lockfile remains in its existing v9 format with its reviewed
resolutions and integrity hashes.

`pnpm-workspace.yaml` explicitly denies `unrs-resolver`'s postinstall script.
Its platform binding is supplied by the locked optional dependencies; retain
optional dependencies. The script is a fallback installer, not a required compile
step on the validated Linux x64/glibc environment. Missing or broken bindings
must fail validation and receive separate investigation, not automatic build
approval. This policy does not prevent loading the prebuilt native binding.
No dependency build script is approved. Unreviewed builds fail under
`strictDepBuilds: true`.

`verifyDepsBeforeRun: error` prevents implicit dependency repair on `pnpm run` or
`pnpm exec`. `pmOnFail: ignore` disables pnpm 12's own tool-pin resolution and
lockfile writes; Corepack still reads `packageManager`, and the configuration
check independently requires the exact running Node/pnpm versions. Do not skip
that check when provisioning CI or validating an unfamiliar checkout.

## Set up local development

Use the [local development runbook](docs/engineering/local-development.md) to
provision a fresh isolated database and apply all **30 unchanged migrations**.
It uses Docker Desktop with WSL, pinned vendor images, PostgreSQL 17.11, and
certificate-verified TLS. The application connects locally through GoTrue,
PostgREST, and Kong. Keep the Realtime publication empty.

Install application dependencies in the intended checkout with the pinned tools
and `pnpm install --frozen-lockfile`. Review any new dependency build requirement
before proceeding. The historical offline CI proposal remains outside active
workflows. [Offline CI proposal](docs/events/ros-03c-review/proposals/ROS-03C-offline-ci.yml)

The [development baseline acceptance record](docs/engineering/development-baseline.md)
describes the local evidence and the remaining integration gates. This baseline
does not authorize hosted deployment. Migration 31 is outside its scope.

## Safe local Expo profile

If the checkout contains a historical staging `.env`, leave it unchanged.
Use the explicit local profile. The client validates the target before creating
Supabase or loading a stored session. It accepts only HTTP loopback URLs with
an explicit port and rejects hosted targets and secret or service-role keys.

After the runbook verifies a **new disposable local Supabase instance**, use
its actual API origin and the publishable key from its private work directory:

```sh
set +x
ROS_LOCAL_SUPABASE_URL='http://127.0.0.1:<verified API port>' \
ROS_LOCAL_SUPABASE_PUBLISHABLE_KEY="$(cat /path/to/disposable/<project>/step109b2b/publishable-key)" \
node scripts/start-local.cjs
```

The launcher validates both inputs, clears inherited Supabase variables, disables
dotenv loading, and runs `pnpm exec expo start --localhost` with
`EXPO_OFFLINE=1`. pnpm dependency verification remains enabled. Use only a
publishable key from the verified instance. The launcher supports browser and
loopback development. Physical devices and emulator host addresses require
separate configuration review.

Focused isolation checks make no SDK/network calls:

```sh
pnpm exec node --test --experimental-test-isolation=none --test-reporter=spec tests/local-supabase-target.test.cjs
```

## Protected screen refresh

Moments (including Mine and Ours), My Contributions and Event Detail verify
access on focus, on return to the foreground and on manual refresh. The client
uses authenticated database reads through PostgREST. These screens work without
a Realtime service or database publication.

While a screen is focused and the app is active, the next verification is
scheduled 25 seconds from the start of the last successful verification. A
verification has a five-second deadline. A snapshot expires 30 seconds from
the start of the verification that produced it. An access error, missing
membership, a browser offline event or leaving the active screen invalidates
the displayed snapshot. A failed check can retry after 25 seconds while active.
Account changes discard the old screen state and pending results.

This is bounded revalidation while the client can process events. Previously
displayed content can remain visible until the next check or expiry. PostgreSQL
RLS and guarded RPCs continue to enforce permissions on each database operation.

## Static acceptance source inventory

`python3 -B scripts/ros03c_acceptance.py --json` verifies repository sources
without connecting to a database, executing SQL, importing concurrency runners,
or changing files. It accepts exactly the frozen historical 29-migration source
inventory, or that same prefix plus the reviewed migration 30. The latter requires
the independently SHA-256-pinned
[stage-30 source manifest](docs/events/ros-03c-review/ROS-03C-stage30-migration-manifest.json).
Missing, extra, nested, reordered or modified migrations are rejected. Updating
migration bytes and their manifest hashes together does not bypass the separately
reviewed trust anchor. A remaining stage-30 manifest prevents a missing migration
30 from silently downgrading the checkout to source inventory 29.

Repository source inventory and planned database acceptance are separate fields.
A repository with 30 verified source migrations can still describe a database
acceptance plan for stage 29. `--stage` supports only stages 22–29; it neither
changes the source inventory nor selects or connects to a database. The default
remains stage 29, and `--stage 30` is unsupported.

Static source verification does **not** prove database deployment. Output retains
`database_acceptance: NOT_EXECUTED`, `database_deployment: NOT_VERIFIED`,
`release_acceptance: BLOCKED`, and every existing evidence gap. Historical SQL
resources, function fingerprints, exact stage-29 ledger checks, target identity,
isolation approvals, and fixture guards remain unchanged. The local original-29
database plus reviewed ACL bootstrap remains a historical stage-29 environment.
Use the separate fresh-instance runbook for local stage-30 replay. Never
fabricate history, bypass a guard, or reuse a consumed acceptance journal.

Offline compatibility checks:

```sh
python3 -B -m unittest discover -s tests -p 'test_ros03c_acceptance.py' -v
python3 -B scripts/ros03c_acceptance.py --json
python3 -B scripts/ros03c_acceptance.py --stage 29 --json
git diff --check
```

## Offline validation with existing dependencies

Run these in a checkout with its own verified frozen dependencies. They require
no backend or database:

```sh
node scripts/check-pnpm-config.cjs
node --test --experimental-test-isolation=none --test-reporter=spec tests/*.test.cjs
python3 -B -m unittest discover -s tests -p 'test_*.py'
pnpm exec tsc --noEmit
EXPO_NO_DOTENV=1 EXPO_OFFLINE=1 EXPO_NO_TELEMETRY=1 CI=1 pnpm exec expo lint --no-cache
git diff --check
```

On the proposed Linux x64/glibc CI platform, also run:

```sh
node scripts/check-resolver-binding.cjs
```

That check loads the prebuilt binary directly and never invokes a fallback
installer. Other platforms need their own clean-install and native-binding
validation. If a Windows shim cannot be launched directly, set
`PNPM_CONFIG_CHECK_BIN` to the already-installed native pnpm executable. The
configuration check invokes only version and project-specific config reads,
blocks Corepack network/auto-pinning and does not require application dependencies.

Expo normally generates ignored `expo-env.d.ts`. A temporary offline copy may
supply only its standard `/// <reference types="expo/types" />` reference for
TypeScript; do not commit generated types or run package installation to get them.

These checks exercise mocked frontend/privacy workflows, not PostgreSQL or native
UI integration. Database validation requires separate authorization and verified
runtime/storage isolation. Finding 5's runtime-preservation incident remains
unresolved; no existing development stack should be reused or inspected as a
shortcut. See the current [engineering handoff](docs/engineering/ROS-03C-handoff.md)
and the [Finding 12 report](docs/events/ros-03c-review/ROS-03C-finding12-implementation.md).

## Scripts, Git Hooks & Multi-Agent Workflow

Activate the repository's git hooks once per local clone (blocks accidental direct commits to `main`/`dev`, enforces Conventional Commits, and auto-pushes feature branches):

```sh
git config core.hooksPath .githooks
```

Key `package.json` verification scripts:

- `pnpm run lint` — ESLint 9 flat config (`expo lint`)
- `pnpm run typecheck` — strict TypeScript check (`tsc --noEmit`)
- `pnpm test` — Node unit & harness test suite (`node --test tests/*.test.cjs`)
- `pnpm run test:acceptance:static` — offline ROS-03C manifest & Python unit tests
- `pnpm run index:sync` / `pnpm run index:check` — regenerate or verify [REPO_INDEX.md](REPO_INDEX.md)
- `pnpm run agents:check` — verify Gemini, Codex, Claude, and shared `.agents/skills/` parity
- `pnpm run ci:check` — full local pre-PR verification gate

Project rules, shared agent skills, coordination ledger, and feature/architecture plans live in:

- [AGENTS.md](AGENTS.md) — product guardrails, Expo rules, and multi-agent workflow
- [REPO_INDEX.md](REPO_INDEX.md) — auto-generated index of routes, modules, migrations, tests, and skills
- [ROADMAP.md](ROADMAP.md) — architecture decoupling (`ts-supabase`, `rn-paper`) and `TestBranch` re-integration plan
- [.agents/COORDINATION.md](.agents/COORDINATION.md) — active multi-agent claim ledger
