# Build 04 regression remediation — restricted candidate
Pinned parent: dda07fe3a2275c9cd3cfcfb69a8dce9712eb3866
Historical fixture: 3340c75f498ce5ea60452a9bf662ac1ddef314d1

The four workflow #262 failures are incompatible expectations of write-enabled behavior under the explicit R2 HOLD. Original workflow, tests, R2, service worker, config, scientific materials, and the 35-blob transfer manifest remain byte-identical. The existing remediation package contributes the cloud guard and the exact same-origin test (blob 42ec3d842295360d15729134abffc92276085ab9). No test is removed or changed to accept a weaker outcome.

The additional workflow executes the original four test files byte-for-byte on a disposable historical checkout, and the restricted candidate test separately; both run with loopback-only network namespaces. The existing operations and Build 04 workflows remain mandatory and unchanged. Historical passes cannot count as candidate passes. Candidate failures remain release blockers. A passing same-origin test shows only that the new candidate cannot overwrite the old writer while HOLD is active, not that a noncooperating old tab is fenced, not that write-enabled coexistence is safe, and not CR27 closure. No real farm data, hosted cloud activity, production writes, deployments or syllabus changes are authorized.

## Workflow follow-up — actual run evidence

- 49565015814: focused regressions passed; original Build 04/R5 browser runs skipped after Microsoft Ubuntu apt mirror HTTP 403. Retry unchanged pinned tooling, never suppress a final installation failure.
- 49565016008: original candidate core and navigation passed; four original write-enabled browser gates still fail under R2. No assertion changes or gate removal.
- 49565016347: historical pages, offline persistence, and two-browser mocked cloud passed. Historical automatic sync timed out because Chromium reported offline in the isolated network namespace. Provide an internal-only veth pair with no default route, require actual navigator.onLine before executing the same tests, retain zero external egress.
- Candidate same-origin test passed all assertions preceding worker lifecycle check; failure at transient registration state lacks diagnostic evidence. Preserve all previous checks and strengthen worker observation with CDP lifecycle events, actual script content agreement, mandatory attempted install and redundant state, zero activation/controller events/cache/cloud access. A generic network failure is not a pass. Original R2 and original browser tests remain unchanged.
- Release remains HOLD. Historical success does not close candidate failures or CR27. No content or production deployment changes.
