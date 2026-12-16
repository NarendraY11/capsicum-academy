# Online-only launch path — Capsicum Academy

Owner decision 2026-12-16: fresh public start, no legacy user or farm migration, no offline persistence or synchronization. Preserve complete academic content and science HOLD. Dedicated project ybvahrmdkyhofytiwtvn only. Do not deploy or touch Heading380.

## Verified live database
Migration 20261216143437_capsicum_public_online_head applied to the dedicated Supabase project, new public.cap_public_head with one row per account, owner RLS, column-level grants, bounded payload, revision and request identity trigger. Rolled-back SQL role tests using two existing test identities passed owner read/insert/update, foreign read/update/insert rejection, stale CAS, revision gap, malformed/oversize rejection, anonymous JWT/role denial and delete denial. New table zero rows after rollback. Existing accounts and prior cloud tables untouched. Security advisor still reports leaked-password protection disabled. Full hosted Auth/API testing is separate.

## Build
node launch/build.cjs generates dist-online, not a synthetic UI. Reuses tested named async writer conversions and existing app validators. Source files unchanged. A fresh online guard in output rejects unsupported writes and never reads old browser data. No service worker, offline queue, SQLite, legacy cloud sync or archive in launch output. Learning content stays static, and account records live in Supabase. User data held in memory until acknowledged; disconnected edits are unsaved and may be lost on tab close; optional private draft export. Account access token in memory, refresh in secure HttpOnly cookie. Supabase Auth signup/recovery uses PKCE; server requires exact host, same origin, confirmed nonanonymous account, and CAP_ONLINE_ENABLED=true. This environment flag has not been set. CAS saves use owner JWT only, no privileged key, compare request identity and exact readback. Full server-side semantic validation is not claimed; application validators run in browser and database enforces ownership, shape, bounds and revision. Scientific approvals remain independent of user data. Old unconverted/import paths are held. Browser-only preferences are not authoritative user records.

## Mandatory launch gates
- Build and mocked real-browser acceptance; inspect actual logs, no weakened tests.
- Complete remaining actual writer/UI acceptance and review wording that still says local save; verify no user data persistence in legacy browser stores.
- Review hosted Auth settings, public registration, email confirmation, rate limits, recovery redirect and actual email delivery. Built-in Supabase SMTP is team-only and unsuitable for public signup. Configure a verified free custom sender or another reviewed auth provider; don't disable confirmation to bypass.
- Real two-account HTTPS authentication/REST and concurrent request tests; logout and recovery on actual origin. No credentials in repo or chat.
- Final output config, reproducible dependency lock, hosting plan eligibility, privacy and account deletion flow, exact commit release evidence. Existing deployed origin may have old active worker; select a clean launch origin or verified retirement before cutover. No old farm data import.
- Existing branch R2 and prior tests remain unchanged; obsolete offline/migration closure requirements need explicit scope replacement with online fresh-start isolation gates, not false CR27 pass.
No deployment until gates pass. No public signup settings changed.
