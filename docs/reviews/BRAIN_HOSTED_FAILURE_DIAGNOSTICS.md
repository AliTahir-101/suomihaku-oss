# Hosted answer failure investigation — 4 November 2026

The hosted baseline and private Agent returned `error/request` without an answer. The exact cause remains unresolved. This change adds a small, admin-only diagnostic to the existing terminal error; it is not an answer-quality fix or approval to promote the Agent.

## Established evidence

The three admitted hosted requests consumed exactly the security reservation plus the first OpenAI municipality-resolution reservation: each Finnish request237+2200microUSD, and the English TTOL request237+2198microUSD. Production counters are3 questions and7309microUSD reserved. These are reservations, not invoices. The security stage and first model reservation were reached, assuming no unrelated concurrent requests. These totals alone cannot prove successful dispatch or locate the terminal exception precisely.

The existing local key passed a minimal structured generation at18:21UTC. A separate, judge-reviewed exact-request diagnostic then replayed only the frozen13,707-byte first OpenAI request locally, with a new immutable one-call reservation. At18:38:52UTC it returned200 after2,407ms, with finish_reason=stop, valid schema/place validation and an empty municipality selection. Usage was4177 input/10 output tokens. The same request's next planner construction with verified saved coverage is10,837bytes, below the24,000-byte limit. The deployed credential's identity and the hosted response remain unverified.

Production configuration has admin chat enabled, public chat disabled, OpenAI enabled and the expected secret binding names present; secret values were not retrieved. The failing POST invocations were not retained by the existing10% log sampling. Schema-correct existing-log searches found only an unrelated GET200. Missing sampled records do not prove that no error was logged. See [Cloudflare sampling documentation](https://developers.cloudflare.com/workers/observability/logs/workers-logs/#head-based-sampling).

The resolver's strict object/array schema has no identified unsupported composition keyword. The current [OpenAI Structured Outputs contract](https://developers.openai.com/api/docs/guides/structured-outputs) and the exact successful local call support this narrow conclusion; neither proves the hosted credential or full pipeline is healthy.

Two distinct direct diagnostics each consumed a new USD0.01 reservation; neither marker nor an earlier failed hosted slot was reset. Shared allocated/reserved total is USD18.35454 of20, leaving USD1.64546. Every previous hold and failed result remains preserved. No production key, model, code, preparation, corpus or public-chat setting was changed in this investigation. Migri remains paused.

## Live Cloudflare capture

At the owner's request, a read-only live Cloudflare tail was established through the API and the installed WebSocket protocol. Its actual open event and a non-billable GET health-check event were verified. The earlier JSON-mode CLI's silence had been misinterpreted: installed Wrangler prints no connection banner in JSON mode, and sampling-rate1 is an invalid CLI value. Those earlier attempts do not establish a Cloudflare access or connection outage.

After a fresh standard preparedRead and all34 envelope hashes passed, the judge approved one untouched Finnish TTOL baseline case. The second bounded listener was open19:04:26–19:07:26UTC; the browser submitted only `fi-ttol-initial:A` at19:04:54UTC and returned `error/request` after3,682ms. Request-ID timings show admission, screening, database connection, catalogue read and model reservation succeeded. The first model-provider phase failed after209ms, followed by planning failure. The same retained stream contains PREPARED_STAGE_FAILED at plan and PROVIDER; these two code records lack their own request ID, so their association relies on the captured ordering/window. The listener did not retain per-invocation grouping.

Known normal PROVIDER throw paths include a non-success/bodyless provider response or missing/nonstring/oversized content in a completed response. The trace does not establish the HTTP status, bad credentials, provider outage or full answer quality. The diagnostic patch below supplies that missing status/phase without capturing the raw provider body.

New starts were disabled again at19:05:35UTC. Authenticated readiness confirms publicEnabled=false, savedLive=false, liveAllowed=false and5/26 slots consumed. No B case or retry ran. The task-owned live-tail resource was closed and both bounded capture artifacts are preserved. Final production counters are5 questions/12150microUSD reserved, compared with3/7309 earlier. The submitted case's exact offline reservation is2436microUSD, leaving2405microUSD and one admitted question unattributed to this test. Do not assign that residual to a particular actor, reset it or treat reservations as invoices.

## Proposed diagnostic behavior

An exception from the existing structured model pipeline records six primitive fields: provider, phase, failure classification, HTTP status, finish reason and refusal-present boolean. Every string comes from a fixed enum; HTTP status is bounded or null. It records no prompt, model content, raw provider error, exception message, header, URL, key or account identifier.

The request-local profile associates the sanitized record with the identical thrown Error. A handled earlier failure cannot attach stale diagnostics to an unrelated later exception or another request. The route revalidates the record and includes it only when its existing server-established identity is an admin. Nonadmin errors retain the exact generic frame. The existing private Agent carries this bounded terminal transparently; no new endpoint or UI is introduced.

Reservations, screening, aborts, parser/schema checks, output/input limits, single-dispatch behavior, existing timing wrappers and the local runtime's finally/release behavior remain. The original exception is rethrown; there is no retry, fallback, new provider or repair. A classification of network means dispatch rejected before a Response; it does not prove an upstream network outage. HTTP401 would establish authorization rejection, not identify which credential or project setting caused it.

## Validation and release boundary

The full offline suite passes905 server tests and23 DOM tests, with2 existing opt-in PostgreSQL tests skipped. Focused tests exercise hostile secret-bearing fake responses, HTTP rejections, network/abort, provider/model JSON, incomplete/refused output, schema failure, observer failure, nonadmin suppression, request/error isolation, unchanged limits and single dispatch. Typecheck passes; lint has zero errors and the same two generated-file warnings. The independent judge reran56 focused tests and found no blocking privacy or execution-behavior issue.

The production-only candidate consists of five source files and two new unit-test files, plus the already reviewed preparation-pointer synchronization in production configuration and its existing regression test. Those last two changes each replace only the old preparation ID with the currently active2d8c28fd3e4cdb5f5c34fff0; they prevent a later source deployment from reverting the approved metadata recovery. No new preparation is created. There is no private Agent source, package, lockfile or migration change. The extra private-Agent transport regression belongs to the pilot branch only.

Linux validation of an isolated snapshot of main plus the seven core files passes740 server tests,23 DOM tests, lint, TypeScript and the OpenNext build. The two pointer changes were applied only afterward;12 provider/pointer tests and production-config Wrangler dry-run packaging then passed. All nine final file hashes match the reviewed candidate. No dependency installation, network, database or provider access occurred in the container; approximately760MB of disk growth left5.52GB free, with the owner reserve enforced and no cleanup.

Validation reuses an existing dependency volume, whose shared package versions match main; it is not a fresh installation of main's lockfile. The source snapshot is pinned to main ccead1fe4d7fcebeb6be0af5618158043480b178. The live Worker version API exposes no Git commit annotation, so this report does not claim that commit's exact identity with the deployed bundle.

No merge, deployment or further hosted request is authorized by this report. After owner review, release only the diagnostic patch, retain both public-chat-off controls, and use at most one newly reviewed unused case from the existing roster with its existing accounting, deadlines and stop rules. Do not repeat a consumed slot or resume the full comparison. Inspect the safe diagnostic, stop new starts and have the judge review the evidence before any corrective production change or quality claim.

Local evidence is preserved in `artifacts/hosted-failure-investigation-20261104`, `artifacts/hosted-pipeline-static-20261104` and the chat's `code-review/agent-pilot-judge` directory. The frozen wire request hash is `8e7db60bf0ee8f60845f1c378ae047b37b7e76d8bd24a2b1be4fbb562fac0a9f`. The independent review is `ADMIN_FAILURE_DIAGNOSTICS_OFFLINE_REVIEW_20261104.json`. The hosted quality gate remains NO-GO/unreviewable.
