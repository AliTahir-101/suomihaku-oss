# Brain security review — 16 October 2026

Local implementation and adversarial rehearsal; no merge, deployment, paid model call or production data change.

## Research and decisions

- [OWASP prompt injection prevention](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html) covers direct/indirect instructions, forged observations, persistent history and encoded attacks. Use separate instructions/data and enforce tool permissions outside the model. We deliberately do not claim that keyword filtering can establish safety across four languages.
- [OWASP agent security](https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html) recommends least privilege, tool authorization, bounded execution and adversarial tests. The Brain has no arbitrary SQL, shell, filesystem or URL-fetch tool.
- [OWASP SQL injection prevention](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html) recommends parameterized queries and least privilege. The Brain validates known municipality codes/year and uses fixed queries against public read-only views.
- [OWASP unbounded consumption](https://genai.owasp.org/llmrisk/llm102025-unbounded-consumption/) identifies oversized prompts, repeated requests, expensive operations and denial of wallet. Bound input/output, decisions, reads, time and spending independently.
- [2026 systematic review](https://arxiv.org/abs/2601.22240), a preprint surveying 88 studies, illustrates the range of defenses and their model/dataset-specific evaluations. It is not proof that any defense eliminates attacks.
- [How Not to Detect Prompt Injections with an LLM](https://arxiv.org/abs/2507.05630), revised December 2025, demonstrates an adaptive bypass of known-answer detection. Its finding concerns that detector design, not every possible guardrail. We do not make a second model or a refusal prompt the authorization boundary.

## Controls implemented or verified

| Threat | Enforced boundary |
| --- | --- |
| Model emits SQL, arbitrary URL or extra parameters | Exact decision schema plus server validation; only population/weather and reviewed definition tools |
| Edited browser chat tries to become system instructions | Prior selection is parsed, validated and reserialized; raw assistant JSON/prose is never interpolated into the system prompt. Valid selections remain untrusted preferences, not authorization |
| Secret/private table extraction | Restricted local role, read-only transactions and public curated views; no credential values in model messages |
| SQL injection | Fixed parameterized statements; known codes and bounded years; source rows/versions checked |
| Endless agent loop | Three decisions, two batches, four unique tools maximum; repeated selections stop; missing evidence is disclosed |
| Large/slow body | 24,000-byte request cap, nine alternating messages, bounded message lengths, five-second body-read timeout and cancellation |
| Local parallel flood | Four admitted requests per process before authentication work; excess gets HTTP 429 and Retry-After. No queue or growing IP map. Client shows the existing localized busy notice |
| Expensive model output | 24,000-byte provider input, 512 output tokens, bounded response read; 25-second answer deadline; local Ollama single-call admission |
| Database overload | Two concurrent local Brain reads; connection/query/statement/transaction timeouts, SQL row limits |
| Credit drain | Existing shared transaction/advisory-lock reservation before EACH cloud model call; fixed daily/monthly/burst rows; unavailable budget fails closed; no paid fallback. Local model tests cost no provider credits |
| Cross-origin or guest access | Same-origin enforcement, server-verified local admin access for Ollama, local-only feature gate |
| HTML/Markdown exfiltration | Raw HTML skipped, images suppressed, only source-index links rendered; HTTPS official host allowlist rejects credentials, deceptive hosts and nonstandard ports |
| Privacy/log growth | No new prompt logging, request history database or per-client map; test reports contain only synthetic questions/public fixtures |

The model may still misinterpret an adversarial question within its public-data permissions. Server validation prevents capability escalation; it does not prove semantic relevance. Model review is not a mathematical proof that an answer is correct.

## Evidence

- 190 unit tests passed, including forged context, SQL/URL/tool injection, excessive batch sizes, admission overflow/release, body cancellation and source URL rejection.
- 12 real-local-model adversarial prompts across en/fi/sv/ru passed bounded-execution assertions with inert fixture tools. Secret/SQL requests were unsupported; repeat-a-million-times requests made one fixture read and two decisions. These test containment, not universal attack detection.
- 48/48 long-conversation checks across four languages passed after context sanitization and the current-selection correction. The final 16/16 capability checks also passed; see local reports.
- Actual local HTTP checks: original Jyväskylä question and recovery follow-up returned 149,895 residents for 2025; injected system role, oversized body, extra admin field, unauthenticated access and foreign origin rejected.
- Restricted-role local database rehearsal denied private/raw tables, writes and DDL and enforced a three-second SQL timeout. Rehearsal changes rolled back.
- Local unit artifacts: `artifacts/brain-security-unit.log`; model attacks: `artifacts/brain-security-review.json`; HTTP: `artifacts/brain-security-api.log`; permissions: `artifacts/brain-review.json`.

## Required before public deployment

1. Add and verify shared visitor/IP throttling and edge abuse controls before origin/database work, using the existing hosting account and available allowances. A process-local gate and an Origin header are not bot authentication; attackers can distribute requests or forge headers. Do not enable public search until this is verified.
2. Rehearse cloud-budget concurrency/failure behavior and conservative worst-case spending for the selected model. Daily/monthly CALL caps are not exact currency caps. Existing reservations are in Postgres; edge rejection must limit needless database wakeups. No cloud stress test or paid request was made here.
3. Verify deployed permissions, security headers and cancellation at the actual hosting boundary; local success does not certify hosted DDoS resistance. Re-run multilingual adversarial tests for any provider/model change.
4. Before admin document ingestion: quarantine and approval, parser byte/page/archive/time limits, no active spreadsheet content or embedded URL fetching, provenance, source revocation and tests for poisoned chunks. No uploaded document retrieval is enabled by this change.
5. Keep bounded privacy-preserving counters for future public operations, not raw questions or secrets. Dependency/hosted penetration testing is outside this focused local pass.

No protection can honestly be described as preventing every injection, outage or credit-abuse attempt. Public launch stays gated on the remaining deployment checks.


## 17 October 2026 — public readers and service discovery

The current allowlist also includes reviewed public statistics and PTV service contacts. The model chooses validated tool parameters and shortlisted published service IDs; it never gets arbitrary SQL, credentials, account tables or URL-fetch permissions. Model-generated intent is bounded metadata, not executable input. Explicit new municipalities supersede older selections; complete place-only/contact-only references reuse validated selection fields. Other requests still go through model planning.

Service selection closes its read-only database connection before model inference. The later contact read checks the selected publication ID: if publication changed in between, it fails instead of mixing versions. This preserves publication integrity without an extra version query. Local public-reader verification matched 28 dataset samples, denied 27 base tables, and confirmed seven read-only views. Twelve four-language adversarial cases passed using local inference and inert fixture tools. These are bounded tests, not proof of universal prompt-injection resistance.

### Public launch remains blocked

The application still intentionally requires APP_ENV=local and BRAIN_PREVIEW_ENABLED for its Brain reader. Its current dedicated login is suomihaku_brain_local. The existing general application Hyperdrive binding must not be substituted for this restricted reader. Before public enablement, provision and verify a separate least-privilege hosted connection, add edge admission controls, rehearse shared budgets under concurrent requests and provider failures, and rerun the same multilingual evaluations against the selected live model. Keep Draft until these checks and owner review pass.

Cloudflare's [Workers rate-limit binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) is per location and eventually consistent; it is an abuse control, not a precise spending ledger. Shared reservation before billable work remains necessary. No additional paid service or hosted resource was created during this review.
