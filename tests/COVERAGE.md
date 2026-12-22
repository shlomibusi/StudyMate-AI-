# Coverage and test verification

## Local verification (Node 24)

The offline unit/integration suite was run from the main branch before and after
the additions, using PGlite and mocked external services. No paid AI calls,
production test accounts or real user records are involved in these runs.

| Metric | Before | After |
| --- | ---: | ---: |
| Unit/integration tests passed | 82 | 95 |
| Failed or skipped unit/integration tests | 0 | 0 |
| Server lines | 81.09% | 100.00% |
| Server branches | 83.25% | 88.77% |
| Server functions | 78.65% | 91.26% |
| Local load scenarios passed | — | 2 |

The 100% figure applies to server lines only, not branches, function coverage,
client code, real-world reliability or security guarantees. CI has regression
floors of 100% server lines, 85% branches, 85% functions and 73% client
executed-character coverage. These are minimums, not a claim that every
behavior is tested.

The prior successful GitHub Actions run (50862235366) recorded 73.03% client
character coverage; it predates these changes. Browser installation was blocked
in the local execution environment, so the new browser tests and client
coverage need verification by the PR's GitHub Actions run.

Browser PDF tests now validate the application's actual HTML print document on
all supported browser engines; Chromium additionally generates and parses a PDF.
Native operating-system save dialogs remain a manual check. The math adapter
test uses a deterministic renderer stub, not the actual CDN renderer.

Run the offline checks with:
```sh
npm ci
npm run test:coverage
npm run test:load
npx playwright install --with-deps chromium firefox webkit
npm run test:client-coverage
npm run test:e2e
npm run test:cross-browser
```

The workflow also offers an explicit read-only production smoke check through
manual dispatch. Authenticated live tests require a verified dedicated synthetic
test user and explicit opt-in. Live Gemini evaluation requires separate
authorization and a confirmed free-tier configuration. Neither was run locally.

## Client/server directory migration

The same offline tests were rerun after moving the application source to
`client/` and `server/`: 95/95 tests passed, 2/2 local load tests passed,
server line coverage remained 100%, branch coverage 88.77%, and function
coverage 91.26%. A clean client build produced the same 29 files with matching
SHA-256 checksums before and after the directory migration. Browser and live
deployment verification are separate from these local checks.

## Expanded resilience and independent reference acceptance

Verified locally on Node 24 after the client/server migration:

| Metric | Previous | Expanded |
| --- | ---: | ---: |
| Unit/integration tests passed | 95 | 127 |
| Failed/skipped offline tests | 0 | 0 |
| Server line coverage | 100.00% | 100.00% |
| Server branch coverage | 88.77% | 90.53% |
| Server function coverage | 91.26% | 94.12% |
| Bounded local load scenarios passed | 2 | 2 |

The client build succeeded. The existing browser matrix must be rerun in CI
for this revision. A read-only production smoke against the configured Netlify
URL also passed (published UI, schema health response, anonymous session and
unauthenticated API rejection). This does not exercise authenticated storage,
email or live Gemini.

The expanded suite adds offline AI failure/recovery and independent rubric
checks. The real-Gemini reference runner was discovered and its consent gate
verified; actual generation was **not run** without a privately configured
free-tier key. The authenticated live suite was discovered by Playwright but
was **not run** without a verified dedicated empty account. Physical-device
and real-email procedures are recorded separately as not tested until performed.

### Follow-up: automatic recovery from Gemini overload

All 138 unit/integration tests passed locally, with no failures or skips.
Server coverage: 100.00% lines, 91.58% branches, 95.28% functions.
Both local load scenarios and the client build passed. Eleven additional
automated tests exercise fallback, increasing delays, Retry-After,
authorization errors, stale models and bounded retry budgets. The new behavior
was verified with controlled simulated provider errors, not a live Gemini
outage or an authenticated production account.

### Explicit model matrix and independent factual review

A local offline rerun on Node 24 passed **148/148** unit/integration tests,
with no failures or skips. Server coverage: 100.00% lines, 91.83%–92.06% branches across two local reruns
and 95.28% functions. Both local load scenarios and the client build passed.
The new tests exercise the outbound model allowlist, budget and hard stop after
real-provider quota/credential errors (using fake transport), independent
closed-world checks, human review completeness, and actual server wiring
through a simulated primary 503 and synthetic fallback provider response.
Production application code is unchanged.

The optional live reference profiles and matrix still require the owner's
private free-tier key and verified exact model IDs. Running without consent
skips the live suite. No real provider requests were made during this revision;
factual review and actual outage observation remain unverified. The offline
checks never assert that a real 503 occurred or that every AI claim is correct.
