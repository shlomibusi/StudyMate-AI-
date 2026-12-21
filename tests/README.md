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
