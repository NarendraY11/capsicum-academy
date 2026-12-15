# R5 extension: exact migration preview and repeat-safe draft submission

R5 extends this same lab (path retained for compatibility). Prepared payload is read from the verified journal, and approval is disabled when the live fixture differs or is unavailable. An explicit request ID binds draft, rebase and rollback retries to the original reviewed operation. Retrying that request ID returns the existing result; conflicting reuse is rejected. A deliberately new request can create another draft. No new storage namespace or production write path. Pending edits not yet submitted still require explicit saving; before-unload is best effort. Browser acceptance must run in an authorized local browser; no policy workaround.

# R4 protected storage browser lab — synthetic only

R4 adds a **separate loopback browser interface** to the unchanged R3 Python/SQLite storage reference engine. It does not modify the 203 R3 files, the normal application, R2 write hold, original cache, cloud configuration, scientific registers or HOLD restrictions. No actual farm data is supported; no file upload, arbitrary-path API, production data import, cloud bridge, service worker, or deployment.

## Run on a supported local computer

Use Linux (tested; Python 3.10+ with standard library SQLite and POSIX file locking). From the extracted R4 candidate root:

```sh
python3 r4-lab/server.py
```

Open the private local URL printed by the process in a supported browser. The listener binds only `127.0.0.1` on a dynamically chosen port. The launch URL contains a per-process random access token in the fragment. Keep it private; it is not a shared URL. The server requires the exact Host, Origin, token and bounded JSON for all API requests; no CORS authorization or arbitrary static paths. It never serves the rest of the application. No third-party dependencies or internet connection are needed to run the lab. This is a local synthetic tool, not a hardened multi-user or remotely hosted service. Do not expose the port, proxy it or deploy it.

The normal Capsicum Academy remains write-held. Use only the generated synthetic fixture and values beginning `synthetic-`. The lab is intentionally restricted to the R3 three-record fixture contract; it cannot migrate arbitrary farm backups.

## Workflow

1. Prepare migration; review the source digest and observed legacy snapshot. Approve the exact prepared digest. If the fixture changes, migration is rejected; abort the pending migration and prepare again. The old fixture is not replaced.
2. Edit a synthetic legacy note or structured-record note. Save a durable draft, then explicitly review its target and commit. Refresh detects a newer head without silently changing an unsaved edit's original base. A stale commit is refused and the draft remains. Review/rebase creates a separate draft. The API also supports atomic combined operations (tested); the editor offers one operation per draft.
3. Preview an earlier revision and approve rollback. This appends a new revision and retains history and drafts.
4. Create a recovery copy. SQLite snapshot and checksum manifest are saved locally under the generated R3 lab. Recover into a separate selectable lab, preserving the original. An unreadable legacy fixture is explicitly labeled last verified copy only. No atomic snapshot with the separate legacy fixture is asserted.
5. The legacy simulator changes only the generated old fixture. Observe divergence without automatic merge. This simulator and R3's original old HTML writer-fragment tests are not actual mixed-version browser coexistence tests.

Unsaved form input remains in the open page on an error; leaving the page before explicit draft saving can lose it. A before-unload warning is best-effort, not durability. Saved drafts survive reload and server restart. To resume, retain the session ID printed by the server (not a file path), stop the process, and run `python3 r4-lab/server.py --resume SESSION_ID`. Open its new private URL; old token invalidated. A private file lease prevents simultaneous servers on one generated session. Keep the generated temporary directories if you want to retain your lab; operating system temp cleanup can remove them. No real browser storage is accessed. Recovery snapshots are in private generated directories; they are not production-restorable backups.

## Acceptance limitations

R4 uses actual local HTTP + SQLite, including two independent clients and a separate DOM-model execution of actual UI handlers. Full Chromium navigation in the execution environment is blocked by administrator policy. No policy bypass attempted. Actual browser rendering, reload, multiple tabs, browser-origin migration, offline upgrades, physical device accessibility and independent release acceptance remain unverified. R4 does not enable production writes or solve the original same-origin legacy-writer problem. F45-01 remains OPEN for production. All frozen Revision 1.2 and phase-specific gates remain in force.
