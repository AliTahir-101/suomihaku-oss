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

## Live development LLM

Use `npm run check:llm-parity` to check each actual serialized LLM request purpose without loading credentials or making a provider call. `npm run dev:ai` starts the local server with the production model: OpenAI `gpt-6-luna`, temperature 0, reasoning effort `none`, `store:false` and strict JSON schema. The model was verified against active production on 11 November 2026. The owner-authorized capacity candidate uses 1,024 output tokens for selection/planning, 2,048 for writing and 1,536 for verification, with respective serialized request ceilings of 32, 48 and 64 KiB. These capacity changes are not deployment-verified until this revision is released; production previously used 512 tokens and 24,000 request bytes. The check reports this distinction. Refresh the reviewed profile after a production model change; do not upgrade only the development model.

The explicit live profile enforces that signature and the server-owned purpose before every local model request, keeps public chat off and uses the validated local database. Startup requires an existing local OpenAI key; the configuration-only check does not load or test credentials. Existing keys stay in the normal local environment; no credentials or production data are copied. Normal unit fixtures remain offline. Label their results as regression checks rather than live answer-quality evidence. Live test adapters must forward the purpose through preflight, dispatch, response parsing and durable reservation; old frozen test helpers must not be reused with the new profile. Reprice fresh bounded test allocations from the actual purpose budgets, retaining all prior reservations and unknown-delivery holds.

Matching the LLM alone does not certify the complete production route, prompts, corpus or runtime. The local criteria pilot currently has different activation conditions from the prepared production path. Feature acceptance still needs the reviewed production-route comparison and its accounting, source and citation checks.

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
