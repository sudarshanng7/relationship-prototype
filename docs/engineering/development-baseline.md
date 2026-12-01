# ROS-03C development baseline acceptance

Review base `c1a0334fa87b1072a0ad5aa90f8caf4ced8446b3`. The development scope
is a fresh local 30-migration database and the accepted secure-refresh client.
Migration 31 belongs to a separate change. Hosted deployment and release
acceptance require separate review and authorization.

## Evidence reviewed

| Step | Evidence |
| --- | --- |
| 108B and 109A | b1 installed all 30 unchanged migrations in order, through version `20261116190000`. The migration-30 statement and ACL contracts, 82 Auth versions, verified TLS and application RLS passed. The committed client baseline passed 833 JavaScript and 80 Python tests, TypeScript, ESLint and local-target checks. |
| 109B.2C-R1 and R2 | Twelve live browser scenarios passed on b1 without Realtime. They covered two-account creation and join, isolation of Mine items and private reflections, explicit partner sharing, independent contributions, account changes, network recovery and live membership revocation. |
| 109C.1 | A separate c1 database independently installed the same 30 migrations and matched b1's RLS, ownership and critical RPC grants. Its 82 Auth versions, empty publication and initially empty user and fixture inventories were verified. |
| 109C.2-R1 | c1's final standalone HBA parsed with zero `trust` rules. TLS/SCRAM service access succeeded and sockets, plaintext TCP, wrong passwords and unauthorized roles were denied. The isolated GoTrue, PostgREST and loopback Kong stack passed health, JWT and key checks. Two genuine synthetic accounts passed shared access, Mine and private-reflection denial, and both anonymous RPC denials. Postflight verified unchanged ledgers and authorization. |
| 110A | The proposed staged source passed 823 JavaScript and 80 Python tests, TypeScript, the Expo ESLint input scope using the locked ESLint binary, pnpm policy and resolver checks, 34 local-target isolation tests and both static migration source modes. The 30 sources and three pinned manifests remained byte-for-byte identical. |

The receipts approved for this review remain in their local acceptance evidence
directories. Generated credentials, signing keys, certificates, session state,
database volumes and fixture payloads are excluded from this package.

The [local development runbook](local-development.md) composes the checked
bootstrap, migration, standalone HBA, service and smoke stages. b1 and c1 passed
their scoped live trials. The corrected combined command has yet to run end to
end on a third fresh instance. The runtime checks depend on the pinned WSL,
Docker, CLI, PostgreSQL and vendor image contracts.

## Secure refresh

The accepted client uses authenticated REST under RLS, with relationship
membership checked on both sides of the protected reads. Focus and foreground
transitions trigger verification. An active screen schedules verification after
25 seconds, with a five-second verification deadline and a 30-second freshness
budget measured from the start of the successful verification. Account changes,
loss of focus, offline events on the web and failed verification close access to
the displayed snapshot. A retired request cannot publish into a newer access
generation. Repair summaries require authorized, explicitly shared information,
and views of personal contributions retain author scope.

Database authorization applies on each request. The client clears already
displayed content on bounded revalidation while it can process events. The b1
Moments revocation run cleared content about 24.6 seconds after the committed
membership deletion, and an older successful response did not restore it.
Browser suspension can delay timers. Live revocation was observed on Moments.
The client regression suite covers additional protected-screen transitions.

The 833-to-823 reconciliation retained 791 exact test titles. The 42 original
channel-specific or mixed titles removed or reworded were replaced by 32
REST-only or revalidation regressions. Realtime subscription, recovery,
notification-coalescing and teardown assertions retired with the subscribers.
Membership loss, account switching, stale responses, privacy filtering,
background behavior, read-only refresh and request limits retain coverage.
No additional tests were removed when staging the accepted candidate.

## Gates before merging

- Review the onboarding scripts and the staged proposal. The historical
  stage-29 source checker and acceptance evidence retain their original scope.
- Verify repository branch protection, rulesets, required reviews and checks,
  and enabled merge methods for `main`.
- Verify GitHub Apps, repository and organization webhooks, and any deployment
  provider projects that watch `main` or the two ROS-03C branches.
- In Supabase, verify the linked repository, configured production branch,
  Deploy to production and automatic branching settings for every linked hosted
  project. Confirm explicitly that the planned Git changes cannot initiate
  unapproved hosted work.
