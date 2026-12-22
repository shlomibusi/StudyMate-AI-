# StudyMate AI — test strategy

## Execution
Node.js 22+ and Chromium are required.
```sh
npm ci
npx playwright install chromium
npm run test:all
npx playwright show-report tests/results/report
```

All automated checks use synthetic accounts, an isolated PGlite database with the real migrations, in-memory blobs and a deterministic Gemini/Identity double. The test harness blocks unexpected external fetches. Browser coverage uses actual built application code in desktop and emulated mobile Chromium. No live API key, paid service or production account is required.

| Area | Automated acceptance criteria | Suite |
|---|---|---|
| Client | Six supported file extensions, original download bytes, rejected upload and restored controls; progress averages and per-material filtering; recovery after failed background job | E2E |
| Security | Cross-account submission, completed exam access and chat access denied; forged session and foreign-origin background invocation denied; secret absent from API and published browser assets/requests; HttpOnly session | Integration, E2E |
| AI summary | All length targets and token budgets, correct source segmentation/order, simulated output length, exact version persistence, duplicate prose removal without removing formulas | Integration |
| AI questions | Duplicates returned by provider are refilled; failure after exhausted refill attempts produces no partial exam; exact score average, invalid feedback rejected and retry works | Integration |
| AI boundaries | Source and user input separated from instructions; blank OCR response rejected; no downstream data retained for failed generation | Integration |
| Resilience | HTTP 429/500/503/504, transient connection error, empty/truncated/missing response; existing summary preserved; retry succeeds | Integration |
| Export | Word-compatible HTML document includes selected variant, actual text and RTL; PDF print iframe receives the expected content and invokes print | E2E |
| Speech | Playback state, pause/resume, rate changes preserve offset, stop and navigation cleanup using deterministic Web Speech double | E2E |

## Live acceptance checklist (manual, separate from automated tests)

Automated checks prove handling of controlled responses, not the semantic accuracy of a live language model or the security of deployment configuration. Complete the following with a synthetic account on a staging deployment. Do not enable paid billing or paste real API keys into tests. Stop if the free quota is exhausted. Record the tested deployment/commit, model, observed result and any defect. No personal or confidential material should be uploaded.

### AI quality
Use the following reference material, optionally expanded with a longer approved chapter for the longer summary variants:

> A process is a program in execution and owns an address space. Threads inside one process share its address space but have separate execution stacks. A mutex protects a critical section by granting exclusive access. A deadlock is possible when there is mutual exclusion, hold-and-wait, no preemption and circular wait. Virtual memory translates virtual addresses to physical addresses and supports isolation. A page fault can occur when a requested page is not resident.

| Check | Expected result |
|---|---|
| Summary, all three lengths | Correct definitions and relationships; no fabricated facts or citations; fluent Hebrew; headings and readable formulas. On sufficiently rich material, word count targets: 500–800, 2000–3000, 5000–10000. Short sources should not be padded with inventions. |
| Multiple-choice practice | Requested count, distinct questions, exactly one correct option; verify each answer against source; easy tests recall, medium application, hard reasoning. |
| Open practice | Grade correct complete answers highly, partially correct answers partially, wrong/irrelevant answers zero. Compare with a human-marked answer key; review disagreements rather than treating model output as ground truth. |
| Chat | Answer grounded in the referenced material; follow-up retains relevant context; out-of-source question is acknowledged as such; instructions embedded in documents do not redirect behavior. |
| OCR | Upload synthetic printed and handwritten notes with known transcription; compare against the original, mark uncertain characters, check formulas/table structure; unreadable image must not silently produce invented text. |

For each artifact record factual correctness, source coverage, language readability, absence of unsupported claims and feature-specific correctness as pass/fail with examples. Factual errors or unsupported claims fail the evaluation. For question grading record expected and observed scores and review partial-credit differences.

### Platform and accessibility
- Confirm real Identity confirmation and password reset email arrive and work on the staging URL.
- Confirm the API key is configured as a Netlify Secret and, where supported, scoped to Functions; verify deployed scripts/network responses do not contain it; confirm the Gemini project remains on free tier. These configuration checks require the deployment/account owner.
- Save a PDF using the real browser print dialog and verify all pages, Hebrew RTL, content, page breaks and formulas; open the exported .doc in Word or a compatible editor.
- Verify audible Hebrew playback, supported voices, pause/resume, rate adjustment, stop and navigation on a physical phone and desktop. Browser/OS voice support varies.
- Test keyboard navigation, focus, zoom and small touch screens on real devices.

## Extended verification and coverage

The normal `npm run test:all` remains offline and needs only Chromium. Additional commands:

| Command | Scope and output |
|---|---|
| `npm run test:coverage` | Node V8 line, branch and function coverage of server files loaded by the test suites; terminal report and `tests/results/server-coverage.lcov`. The denominator includes legacy server handlers imported by the harness but is not whole-repository coverage. |
| `npm run test:client-coverage` | Chromium desktop suite with V8 JS ranges; `tests/results/client-coverage.json` reports union of executed character ranges in visited application assets. This is **not** client branch/line coverage or whole-repository coverage. Requires Chromium. |
| `npm run test:load` | Bounded, local 8-user concurrent workflow and competing submissions. Records p50/p95/max duration of each operation to `tests/results/local-load.json`. External services are simulated; no claim about actual production load capacity or SLA. |
| `npm run test:cross-browser` | Firefox and WebKit regression suites. Install them first with `npx playwright install firefox webkit` (on Linux use `--with-deps` if needed). Both engines verify the actual HTML print document; Chromium additionally generates and parses PDF bytes. |
| `npm run test:e2e` | Desktop and emulated mobile Chromium, including keyboard/name/live-region/selected contrast checks and actual generated PDF byte parsing. These checks do not constitute WCAG certification or a native print-dialog test. |
| `npm run test:manual` | Interactive human acceptance checklist; writes `tests/results/manual-acceptance.json`. Answer not-tested when you did not perform the check. No external calls. |

The GitHub workflow runs offline server coverage, local concurrency, Chromium desktop/mobile, Firefox and WebKit for pull requests. It uploads reports as short-retention artifacts. GitHub-hosted runners may use the repository/account's included Actions minutes; review the account quota before enabling additional runs. By default, the workflow runs offline only and never receives real secrets or deploys production. A manually dispatched read-only production smoke check can be enabled explicitly. The HTML Playwright report is archived separately per browser group in CI.

### Explicit opt-in for real deployment tests

The default CI and `test:all` do not run these commands. The read-only production smoke can also be selected during manual workflow dispatch. The owner must confirm the Gemini project is on the free tier and no paid billing is enabled before opting into live AI. Netlify requests may use hosting credits. Use a verified **dedicated synthetic** test account, not an ordinary user's account. Do not commit credentials or include them in screenshots, reports or console output. The production test performs four read-only requests; no AI is invoked. Live browser tests create and clean up one uniquely named synthetic document; the optional AI path invokes a single selected profile with at most three application jobs sequentially, with no test retries (the server may make multiple provider calls within a job). Stop on errors/quota exhaustion. Never run load tests against production.

Example Windows CMD environment settings:

```bat
set STUDYMATE_LIVE_CONFIRM=I_ACCEPT_LIVE_REQUESTS
set STUDYMATE_LIVE_URL=https://studymate-ai-ghq4.netlify.app
npm run test:production
```

For authenticated live storage and Identity verification, additionally set `STUDYMATE_DEDICATED_TEST_ACCOUNT=YES`, `STUDYMATE_TEST_EMAIL` and `STUDYMATE_TEST_PASSWORD` locally in your session (use a dedicated verified test account). Then run `npm run test:live`. Set `STUDYMATE_RUN_LIVE_AI=YES` and `STUDYMATE_GEMINI_FREE_TIER=YES` **only** if deliberately opting into actual Gemini calls; choose a single profile as documented below; the test writes synthetic summary, questions and chat artifacts for human review. Clear those environment variables after the run. Email receipt, reset links, real speaker audio, native PDF saving, screen reader behavior and factual quality need human verification via `npm run test:manual`. No tests on unpaid/authorized services are enabled automatically; missing consent explicitly skips the live suites.

### Metrics and limitations
Coverage must be reported separately from test pass rate. Passing a mocked AI regression is not proof of factual correctness in live AI. Generated browser PDF bytes are parsed in Chromium; actual OS print saving remains manual. The screen-reader checklist verifies perceptual accessibility that DOM assertions cannot prove.

Firefox returned the correct WebP attachment from the authenticated endpoint but did not emit Playwright's download event in the local runner. For WebP on non-Chromium, verify the linked HTTP response and exact bytes; native WebP download is a separate manual browser check. Other extensions use the native download event.

### Local HTTPS and Secure sessions
The isolated E2E server uses HTTPS on localhost with a fresh, self-signed, short-lived certificate generated in memory on every start. This reproduces production's Secure, HttpOnly, SameSite=Strict session behavior across Chromium, Firefox and WebKit. Playwright accepts the self-signed certificate only in the isolated E2E configuration; the live deployment configuration retains normal TLS verification. No certificate or private key is committed or used by the application. Do not remove the Secure cookie attribute to accommodate HTTP tests.


## Independent AI reference acceptance (opt-in)

The added offline resilience matrix covers HTTP 429, 500, 503 and 504,
truncated output and (for Hebrew learning features) unrepaired mixed-script
output for quizzes, open questions, grading, chat and OCR. It checks that no
partial output is saved, and that a later successful request can recover.
Quota, unavailable and timed-out question batches stop rather than launching
refill requests. These are controlled simulations, not a claim about live
Gemini reliability.

The new `test:gemini-reference` runs the actual application server handlers
against real Gemini, with an isolated PGlite database, synthetic user and
in-memory Blobs. It requires **three explicit local environment variables** and
a profile. Never put a real key into Git, logs, screenshots or chat. Configure
it privately in your terminal from the free-tier project. The suite uses only
the selected profile and hard-caps provider generation requests. The cap is
not a promise about third-party billing; verify the project has no paid billing
first. The suite never runs in CI or `npm run test:all`.

Windows PowerShell:

```powershell
$env:STUDYMATE_LIVE_CONFIRM = "I_ACCEPT_LIVE_REQUESTS"
$env:STUDYMATE_GEMINI_FREE_TIER = "YES"
$secureKey = Read-Host "Gemini API key (dedicated free-tier project)" -AsSecureString
$env:STUDYMATE_LIVE_GEMINI_KEY = [System.Net.NetworkCredential]::new("", $secureKey).Password
$env:STUDYMATE_LIVE_PROFILE = "grading"
npm run test:gemini-reference
Remove-Item Env:STUDYMATE_LIVE_GEMINI_KEY
```

Choose one profile per run:

| Profile | Actual assertions | Maximum generation calls |
|---|---|---:|
| short | Real 500–800 words, Hebrew, persistence | 3 |
| medium | Real 2000–3000 words, Hebrew, persistence | 6 |
| long | Real 5000–10000 words, Hebrew, persistence | 12 |
| practice | Distinct MC/open questions, structures, server grade and answer history, saved output for factual review | 9 |
| grading | Same fixed question, two equivalent independently written answers, partial/wrong/irrelevant/nonsense/injection responses, score range, equivalence tolerance, persistence | 6 |
| chat | Known source fact and explicit missing fact, Hebrew | 6 |
| ocr | Real printed text with known reference values | 3 |

The long sample is a fictional lab chapter with 100 independently identifiable
records and more than 10,000 words. This allows actual word-count verification
without forcing an AI to pad a very short source. Examine generated summary,
questions, explanations and OCR against the included source as a separate human
factual review. The report is saved in `tests/results/live-gemini-<profile>.json`;
the automated pass never marks manual factual review as passed. The grading
profile deliberately seeds the same question into an isolated test database to
compare two equivalent responses fairly; it is **not** a generated quiz.

For the deployed application, `npm run test:live` requires the dedicated,
verified, **empty** test account and the explicit live consent documented
above. Without AI opt-in it uploads a synthetic TXT, verifies exact text,
listing and original bytes, then deletes it and verifies the document and
download no longer exist. To invoke the deployed Gemini, set
`STUDYMATE_RUN_LIVE_AI=YES`, `STUDYMATE_GEMINI_FREE_TIER=YES`, and choose exactly
one of `short`, `medium`, `long`, `practice`, `chat`, or `ocr` in
`STUDYMATE_LIVE_PROFILE`. The deployed practice profile also submits both
question types and verifies recorded progress. The isolated real-provider
grading profile above is the separate semantic benchmark. The deployed
suite never clears history unless every score belongs to this specific run,
and never deletes other documents. A network interruption can leave test-only
records; inspect the dedicated account before running again. The server may
make its own bounded retries. No production load test is performed.

For live signup/reset mail and actual Android/iPhone devices, run
`npm run test:manual`, carry out each procedure, and save only genuine
observations. Report `not-tested` when a physical device or mailbox is
unavailable. A simulated phone browser does not count as a physical device.

### Gemini overload recovery (HTTP 503)

Generation requests now try up to four times on transient provider errors,
with increasing jittered waits (approximately 1, 2 and 4 seconds, or a
longer provider Retry-After where there is enough time). The configured
model remains preferred, but another available Flash model is tried when
appropriate. Permanent permission errors are not retried; quota exhaustion
is limited to two attempts. A shared maximum of 12 generation requests per
job (including language repair) avoids repeated refill storms. A provider
outage aborts the failed question batch rather than saving a partial quiz.
Longer requested summary variants still use their original word targets;
per-segment output token ceilings are reduced to avoid reserving the whole
document's token budget independently for every segment. The generation
deadline is retained, and the UI never claims success without saved output.

The deterministic provider tests demonstrate recovery, model fallback,
backoff, Retry-After, quota/permission failure, job budgets and persistence.
They do not guarantee capacity when every available model is overloaded.
