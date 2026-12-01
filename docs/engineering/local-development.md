# Relationship OS local development setup

The reviewed source is integration commit `c1a0334fa87b1072a0ad5aa90f8caf4ced8446b3` with 30 migrations. Use a clean checkout that contains that commit. The helper also checks the pinned migration manifest and every migration byte. Keep runtime files outside the checkout. Use a new disposable project for each clean replay. Secure-refresh is required for application acceptance without Realtime. The candidate must be reviewed and included in the eventual development baseline before a fresh checkout can use this complete process for the app. This process is for internal local development. Hosted deployment has its own acceptance and authorization.

## Prerequisites

- Windows with WSL Linux x86-64, Docker Desktop WSL integration, and the intended local Engine available on `/var/run/docker.sock`. The current recipe checks the reviewed Engine 29.8.2 and API 1.56, Docker Desktop's `overlay2` store and Windows VHD storage layout. Different versions or platforms require verification of those assumptions.
- Python 3, OpenSSL, and PostgreSQL client tools 17.11 accessible at `/usr/lib/postgresql/17/bin/`. Use the verified Linux x64 Supabase CLI 2.120.0 binary, from the pinned package or equivalent reviewed distribution. The helper checks its SHA-256 `e4e5d910546d7eda3bc3c63affce09a12b9954a00685dce5236080cd45f43eda` before using its embedded bootstrap inputs. The pinned combined vendor bootstrap SQL hash is `3818add7d3e77c03b3aaa7d63f9c6ce169c3a2eed349d13628a7a3f53e99d5b1`.
- Reviewed cached linux/amd64 images. The helper checks these exact local image IDs, creates containers by ID, and passes `--pull=never`. Provisioning stops if an image is missing. Acquiring an image is a separate operation.

| Image | Local image ID (SHA-256) |
| --- | --- |
| `public.ecr.aws/supabase/postgres:17.11.0.004` | `c4be96218454e68421a29c712e1a83c7a9fe186208c725d8bb2ebb474e2042f2` |
| `public.ecr.aws/supabase/gotrue:v2.197.0` | `1181bff5ba4ce440013a63cef9f4cf13024c432d705c9b1fbc9e5b949e852f48` |
| `public.ecr.aws/supabase/postgrest:v16.4` | `1ad5f2ea5501150ec9c7953ae9bf04111ced39a53ca01fc0f08af6d0b7ba67be` |
| `kong:2.8.1` | `3cefb958bcd694597b65adc00053a762b1f9a6df3c6031af528d052d75a64e1a` |

- A canonical owner-only work parent (mode 0700), at least 2 GiB free in WSL and on the Windows Docker storage path, and at least 2 GiB free below the Docker VHD limit. Review consumption if the new database volume reaches 1 GiB. This is a threshold checked by the recipe.
- For Expo, use Node.js 22.23.2 and pnpm 12.5.1. In the clean app checkout run `node scripts/check-pnpm-config.cjs` before an approved `pnpm install --frozen-lockfile`. Use `--offline` if approved packages are already cached. Keep workspace metadata inside that checkout. Do not copy another checkout's node_modules metadata.

## Provision one new local project

Run the [setup helper](../../scripts/local-dev/localdev.py) from the root of
the clean checkout. Its Python modules use the standard library. The included
SQL checks are pinned, read-only catalog predicates. Set the values in this Bash example to canonical paths on your machine, a brand-new short project name, and candidate high ports. Inspect the intended Docker daemon in Docker Desktop and compare its ID before running the preflight. This example does not reserve the ports.

```bash
docker --host unix:///var/run/docker.sock info --format '{{.ID}} {{.OperatingSystem}} {{.DockerRootDir}} {{.Driver}}'
args=(
  --repo /path/to/clean/relationship-os
  --cli /path/to/verified/supabase
  --work-parent /path/to/owner-only/disposable
  --project ros03c-dev-developer01
  --db-port 57625
  --api-port 57626
  --daemon-id '<reviewed Docker Engine ID>'
)
python3 -B scripts/local-dev/localdev.py preflight "${args[@]}"
```

Check the output for the named daemon and project, both ports, cached images and storage.
The helper uses a private migration workspace and its own loopback services.
The repository's historical `supabase/config.toml` is preserved. Use this same
helper throughout the setup and avoid `supabase start` or linked environments. The preflight checks Windows IPv4/IPv6 reservations, Windows connections and port proxies, WSL sockets and Docker port publications, plus existing names and project labels. Do not reuse a directory, volume or network, a protected port, or a Supabase linked project. After approval, run exactly one setup using the same parameters. Keep Python
assertions enabled. The consolidated command invokes the stages that passed
across the separate b1 and c1 trials. It has yet to be run end to end on another
fresh instance.

```bash
python3 -B scripts/local-dev/localdev.py setup "${args[@]}"
```

The helper repeats the preflight and then performs these phases in order:

1. Generate a fresh admin bootstrap password, JWT signing key, pgsodium root key, dedicated CA and PostgreSQL TLS keypair. Runtime files and evidence are restricted to the owner. The server certificate covers both `127.0.0.1` and the new project database DNS alias. The PostgreSQL process owns its private key at mode 0600. The certificate is valid for seven days.
2. Create the labelled bridge, named volume and database container. Only the PostgreSQL endpoint is published at this stage, on the selected IPv4 loopback port. Stage the three verified upstream bootstrap SQL templates and root-key material before starting the normal PostgreSQL entrypoint. Use the vendor HBA include for initial vendor initialization only. The overlay requires TLS/SCRAM for TCP from the start. Keep services stopped until the standalone HBA is installed and verified. Record the system identifier independently from `pg_controldata` and compare it over `verify-full` TLS. Require version 170011, TLS 1.2 or 1.3, at least 128-bit encryption, and rejection of an incorrect server name.
3. Attach an unexposed GoTrue bootstrap container to the same bridge. Supply its credentials and CA from owner-only files and run the pinned `gotrue migrate` command. Require process exit zero, 82 Auth ledger entries and no Auth users or application history. Preserve the stopped job as installation evidence.
4. Stage exactly 30 unchanged migration files in a private execution directory with seeds disabled and no role, dotenv, link or vault input. The reviewed CLI executes `db push --db-url` against the dedicated CA, loopback and exact system identifier. First run a read-only `--dry-run --skip-vault`; verify the ordered names, zero seeds/roles and unchanged schema. Then use `--yes --skip-vault` once. The CLI writes migration history during real execution. Verify the exact ordered ledger, version-30 recorded statement contract, unchanged Auth catalog, RLS and RPC fingerprint checks. Preserve migration 30's original version, TLS, predecessor and ACL guards.
5. Install the standalone project HBA using `hba_security.py` after the replay passes. Back up the original HBA and save the exact diff in `hba-hardening/` under the project directory. Keep the vendor file unchanged and remove its include from the effective configuration. Stage the new file and have PostgreSQL parse it using the explicit, existing bootstrap parser before reload. In the final HBA, reject Unix sockets, plaintext TCP, and replication. Require TLS/SCRAM for the host administrator at the project gateway and for GoTrue and PostgREST on the dedicated bridge. Limit the existing `supabase_admin` parser role to TCP loopback inside the verified database container. Its verifier reads the existing owner-only bootstrap password and uses the dedicated CA, `verify-full` and SCRAM channel binding. Require zero parser errors, zero effective `trust` rules, and explicit rejection of wrong passwords, unauthorized roles, plaintext TCP and unauthenticated sockets. A failed gate stops setup and permits only restoration of the saved scoped HBA if needed.
6. Create GoTrue (`auth serve`), PostgREST and Kong by their pinned image IDs. Use scoped SCRAM access from the new bridge, protected password files and `sslmode=verify-full` against the database DNS alias. Verify actual TLS role connections in `pg_stat_ssl`. Auth and REST have no host port; Kong publishes only the chosen API loopback port. Kong maps the new opaque publishable key to its local anonymous JWT, preserves a signed-in bearer, restricts CORS to the two browser loopback origins at 8081, and exposes only Auth and REST. GoTrue and PostgREST validate signatures. No Realtime service is installed and the publication has no members.
7. Verify health, signature rejection, both migration-30 anonymous denials and the application security contract. Create two new synthetic users through GoTrue, confirm distinct sessions, create and join one synthetic relationship and check that Partner B can read A's Ours event while A's Mine event and private reflection remain hidden. Fixtures stay inside this disposable project. Evidence records only status, counts and resource identities.

Success is `independent_setup_pass` in the project evidence file. The database, Auth bootstrap, bridge and volume identities appear there along with the live service IDs and published ports. The migration and service phases have their own journals. The standalone HBA step records the exact diff and authentication checks separately. If a phase fails, stop and retain the evidence. Keep the failed environment for diagnosis. Do not retry setup over a partial project or insert ledger rows manually.

## Start the local app

Use this reviewed secure-refresh checkout with its own frozen dependencies. Verify that port 8081 is available or belongs to the intended app; the gateway allows only the reviewed browser origins at 8081. Do not restart or redirect an already running developer app. After confirming the successful evidence and exact loopback gateway address, load only the publishable key from the new project's `step109b2b/publishable-key` file:

```bash
set +x
ROS_LOCAL_SUPABASE_URL='http://127.0.0.1:<verified API port>' \
ROS_LOCAL_SUPABASE_PUBLISHABLE_KEY="$(cat /path/to/disposable/<project>/step109b2b/publishable-key)" \
node scripts/start-local.cjs
```

Run the command from the intended app checkout. The launcher clears inherited Supabase variables, disables dotenv, requires a loopback URL and a publishable key, and starts Expo offline on localhost. Use separate browser profiles if testing multiple accounts. Hosted credentials and service-role keys are never app inputs.

## Preserve, stop, restart and clean up

Keep the project directory if another phase will reuse it. Before any lifecycle operation, use the exact full IDs from the success evidence. Inspect those IDs, the bridge ID and the volume. Match project labels, names, actual loopback ports, mounts, image identity, and network membership. Use the same Docker socket and compare the daemon ID. Confirm exclusive ownership of the disposable project.

- To preserve the environment and free its ports, stop its exact Kong ID, then its REST and Auth IDs, then PostgreSQL. Use `docker --host unix:///var/run/docker.sock container stop <full ID>` on each reviewed ID. Leave the Auth bootstrap job exited.
- To restart, verify both ports are still free and the CA/server certificate has not expired. Start the same PostgreSQL container ID. Recheck on-disk and TLS system identity, the migration ledger and publication. Start Auth, REST and Kong by their recorded IDs, then repeat health and TLS checks using the existing publishable key. Preserve the volume and staged credentials. Expired certificates or any identity drift require a reviewed recovery or a separate fresh project.
- For approved deletion, save sanitized evidence, stop the exact project containers, and recheck all IDs and mount relationships. Remove only those five containers by full ID with `docker ... container rm <full ID>`. Verify the bridge has no endpoints and the exact named volume has no container references. Then remove only that bridge by ID and that named volume by name with the original project labels and creation identity. Finally retire the owner-only project directory and its secrets through the agreed local credential-disposal method. Avoid removal by prefix, volume pruning, system pruning, and database resets. This trial leaves the successful project running.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Port preflight fails | Check both Windows and WSL listeners, Windows reserved ranges and Docker publications. Select different candidates before starting anything. |
| PostgreSQL startup exits | Preserve the failed resource and journal. Verify TLS key ownership/mode, staged vendor SQL, pgsodium root key and the initial vendor HBA include. After hardening, verify the standalone HBA and authenticated TCP parser. The reviewed wrapper uses umask 022 for the vendor entrypoint after protecting staged secrets. |
| TLS fails | Check the dedicated CA, expiry, SAN, and Docker DNS alias. Verify server identity with `verify-full`; inspect `pg_stat_ssl` for the expected backend. |
| Migration 30 rejects | Check PostgreSQL 17.11, TLS protocol and cipher bits, exact 29-version predecessor, function identities, and ACLs. Preserve the pending/failed ledger. |
| Auth bootstrap or persistent Auth fails | Check one-shot exit status, vendor migrations, TLS/SCRAM role connections, and the serve-only invocation. Keep raw logs private. |
| Gateway returns 401/403 | Check the loopback origin and the key from this project, then confirm normal local login and signed-JWT forwarding. Preserve anonymous denials for restricted routes. |
| pnpm refuses verification | Use the pinned binaries and a legitimate frozen installation in the intended checkout. Keep verification and the dependency-integrity policy enabled. |
| App expects Realtime | Verify the reviewed secure-refresh source is present. Keep the private tables out of the publication. |
