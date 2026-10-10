# Tests and review gates

## Required evidence

At each milestone: changed files/behavior; commands run with result; fixtures/live services used; redacted DB target; screenshots if UI changed; known failures; migrations; cost and external-call impact. Use the review template.
Never claim checks not run. Old repo's 645 unit/47 integration/28 frontend counts do not apply to this new repository.

The isolated compatibility suite passed 11 checks on Node, local Linux Workers and hosted Workers. That does not satisfy feature or production gates. See [the report](CLOUDFLARE_COMPATIBILITY.md). M1 additionally requires Linux Worker build/preview and dependency-advisory review.

## Layers

Unit: parser normalization, unit/date/missing-value logic, policy, state transitions and output validation.
Integration with real disposable Postgres: migrations, constraints, publication transactions, retries, revisions, ownership, concurrent budgets/slots and cache invalidation.
Browser: visible user journey, keyboard/mobile, correct data labels, request stages, cancel/retry and accessible errors.
Source acceptance: independently compare selected real provider values/card fields to database/API/UI. Parser-vs-parser self-comparison is not sufficient.
Deployment acceptance at M6: actual Cloudflare Workers runtime, Neon connection/pooling, OAuth/email, webhook raw-body handling and job execution.
Evaluation: fixed multilingual question set and human citation/entailment review; separate fake provider regression from model quality.

## Data correctness matrix

- Same input twice: no duplicate records or extra embedding charges.
- Older period corrected: new published version reflects correction.
- Partial pagination/network failure: no partial dataset or cursor skip.
- Source deletion/archive: public results removed correctly.
- Missing/suppressed/zero: distinct at source, storage and UI.
- Dimension reordering: same coordinate remains same observation.
- Unit/schema change: quarantine or explicit reviewed migration, never silent reinterpretation.
- Failed refresh: last good data retained with unchanged successful timestamp.
- Concurrent import: lease/transaction prevents inconsistent publication.
- Cached chart/answer: version change invalidates dependent data.

## Security and cost matrix

Cross-business access denied; roles server-enforced; no fixture auth in production; expired/reused links denied; safe redirects.
Malicious source text cannot instruct tools; SSRF host/IP/redirect protections; model cannot access private tables.
Concurrent processes cannot overspend budget or overpublish slots. Coordinator failure denies paid work.
Uncertain provider timeout remains conservatively accounted. Currency conversion explicit.
Webhook duplicate/reorder/crash/retry and stale reconciliation tested.

## Load

Start with mocked providers and local fixtures. Test cached pages, repeated questions, distinct questions, cold DB, exhausted budget and upstream failures separately. Record concurrency, admission/rejection rate, latency percentiles, DB connections, external-call count and reservations.
Set measured capacity limits; do not promise thousands of generated answers based on platform autoscaling. Live load needs a bounded spend allowance and provider/hosting permission; do not load-test Vercel without its required authorization.

## Review handoff

Mark milestone implemented-awaiting-review until the independent review is complete. Fix blocking findings before advancing. UI polish does not compensate for incorrect source values; a green build does not prove production-ready auth/billing.
