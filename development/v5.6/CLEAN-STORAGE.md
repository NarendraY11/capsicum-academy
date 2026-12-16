# Build 04 clean-start storage — synthetic integration lab

## Baseline and scope
Parent 15b5ddf68f06f8119fdb8b0a7880292827794efb, existing Build 04 and R5 acceptance 49698480677 PASS; historical and same-origin HOLD acceptance 49698480693 PASS. All four historical write-enabled suites pass on the unchanged historical fixture. Original candidate write-enabled operations remain blocked; CR27 remains open. No production or preview deployment, cloud activity or actual farm record access.

The owner states that no real farm records or users exist. Accordingly, this lab models a fresh authority rather than migrating an old browser store. It creates only the existing R3 generated fixture, initializes it through the existing checked genesis transaction, and exposes a small clean-start adapter. No arbitrary import or old browser-storage read. The old generated fixture is not a live app source. Existing R3 engine, R4/R5 gateway and application remain byte-identical.

## Simplified model
- Separate ephemeral loopback origin, private generated session, SQLite authority. No localStorage/IndexedDB in the new UI, no service worker, no cloud.
- Single Save creates an existing durable reviewed draft and commits it using existing revision/hash checks. Draft and commit are intentionally two transactions; interruption between them leaves a recoverable draft.
- Exact request retry is idempotent. Stale saves retain a draft and do not advance head. No implicit rebase. Refresh/review before a new save; finish an existing reviewed draft explicitly if its base is still current.
- Recovery uses existing R3 backup verification and opens a distinct workspace; original remains available. Recovered edits do not affect original.
- Gateway inherits exact Host/Origin/token checks, bounded JSON, allowlisted assets and restrictive CSP. No import, migration, observation or legacy-write endpoint exposed by the adapter.
- Lab accepts four generated synthetic note fields only. This is a small proof of the clean-start transaction workflow, not a replacement for the full application storage schema, calculators or UI. No new production authority or cutover. No content changes or scientific recommendation changes.

## Run
Linux, Python 3.12+ for the test archive filter, standard SQLite, no server dependencies.
```sh
python3 r4-lab/clean_storage.py
```
Private generated URL only. Keep the session ID if resuming via --resume. This session type cannot resume arbitrary R4 sessions. Existing lab temp paths are not permanent backups. No actual data entry or hosting.

## Acceptance
New independent suite covers fresh genesis, one-save revision, conflicting replay, stale write, retained durable draft, interruption between draft/commit, restart, exact retry, independent recovery, input and gateway rejection, real Chromium tabs/reload/lost reply, actual historical page writers on their separate origin and restart. Original tests and R2 remain untouched and continue to run. Workflow executes in a network namespace with loopback only after pinned dependency setup. Pass is necessary but not sufficient for production integration. A future full schema, app adapter and separate origin/cutover would need independent acceptance; never label synthetic notes or lab tests as complete production write-enabled compatibility. No release or CR27 closure from this lab alone.
