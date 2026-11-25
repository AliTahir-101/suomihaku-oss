# Private Brain controls — 24 October 2026

Owner authorized implementation, merge and private production deployment after testing; public chat must remain disabled. Ingestion stays paused and saved corpus/index/archive data stays unchanged.

## Current production profile and caps (17 November 2026)

This section supersedes the provider, default and spending-cap descriptions in the dated sections below. Those sections stay as historical evidence.

**One profile everywhere.** Local development and production use the same models:

| Role | Provider | Model |
|---|---|---|
| Chat (planning, selection, writing, verification) | OpenAI | `gpt-6-luna`, `reasoning_effort: none`, `store: false`, strict JSON schema |
| Embeddings | Cloudflare Workers AI | `@cf/qwen/qwen3-embedding-0.6b`, 1,024 dimensions, production revision `BRAIN_EMBEDDING_REVISION` from `wrangler.production.jsonc` |

**No defaults and no fallbacks.** `BRAIN_CHAT_PROVIDER` must be `openai` and `BRAIN_EMBEDDING_PROVIDER` must be `cloudflare`. There is no provider default, no hardcoded GLM or Gemma chat model, and no provider-to-provider chain. Missing or invalid configuration (provider, `BRAIN_OPENAI_ENABLED`, `OPENAI_API_KEY`, `BRAIN_REMOTE_EMBEDDINGS_ENABLED`, `CF_ACCOUNT_ID`, `CF_AI_TOKEN`, or a revision other than the production revision) fails loudly with `PROVIDER_CONFIG`, `PROVIDER_DISABLED` or `EMBEDDING_CONFIG` through `assertBrainRuntimeConfig`. Ollama and Cloudflare chat are refused, never substituted.

**Model failures.** When a model call fails (HTTP error such as rate limit or overload, network error, unreadable or incomplete provider response) or the monthly cap is reached, users see one friendly message, with no silent retry on another provider:

| Language | Message |
|---|---|
| fi | Meillä on juuri nyt liikaa liikennettä. Yritä hetken kuluttua uudelleen. |
| sv | Vi har för mycket trafik just nu. Försök igen om en stund. |
| en | We are getting too much traffic right now. Please try again in a little while. |
| ru | Сейчас у нас слишком много запросов. Пожалуйста, попробуйте немного позже. |

Admins additionally see the sanitized model diagnostic.

**Caps.** Local development has no caps at all and records no usage. Production has exactly one cap.

Removed:

- daily question cap (`daily` setting) and its 20/day default
- request burst limit (4 starts per 10 seconds)
- daily money budget and stop (`dailyBudgetCents`, `dailyStopCents`, money-stop marker)
- per-call cost reservations for chat, embedding and security calls (`searchCost`, `reserveSearchSpend`, `reserveChatCall`)
- local Cloudflare neuron budget (10,000/day, `BRAIN_LOCAL_USAGE_BUDGET`)
- per-stage and per-turn call limits (planning 12, execution 16, narration 4, total 32)
- model output token caps (`max_completion_tokens` 1,024/2,048/1,536, legacy 512, Ollama `num_predict`)
- response content character caps and per-purpose response byte caps (truncation or rejection of long complete answers)
- local web search daily/monthly caps (`BRAIN_WEB_DEV_UNCAPPED` removed)
- local single-flight embedding and Ollama locks

Remaining:

- production monthly total-questions cap (admin setting `monthly`, default 200; one count per accepted question, admins included; not enforced or counted in local development)
- whole-question deadline `maxQuestionSeconds` (30 to 300, default 120) and provider request timeouts (embedding 30 s)
- input request-size ceilings used for evidence packing: structured 32 KiB, evidence writing 48 KiB, evidence verification 64 KiB (`modelCallBudget`, `ANSWER_EVIDENCE_LIMIT`). These bound what is sent, not what the model may answer.
- a 4 MiB provider response memory-safety guard (`providerResponseSafetyBytes`), far above any answer
- 1.2 s pacing between hosted web searches, and the Draft/public gate

Tests: `tests/unit/brain-model-provider.test.ts`, `brain-model-call-budget.test.ts`, `brain-search-controls.test.ts`, `brain-prepared-turn-budget.test.ts`. Unit tests load `tests/unit/setup-brain-env.ts`, which sets the production profile with offline placeholder credentials.

## Implemented

Jev is used only for early screening in the app. A score >=0.95 on any of four attack signals blocks; malformed/unavailable screening stops processing. A clear result still goes through existing typed plans, source, relevance, scope and numerical safeguards. This classifier is not a security guarantee. The earlier 38/40 attack result used a different observation threshold and is not the blocking accuracy.

One accepted user HTTP question increments the shared daily/monthly count once, regardless of internal model calls. Failed, blocked and cancelled accepted attempts remain counted. Unauthenticated/invalid requests do not count. Separate atomic, conservative monetary reservations precede each hosted model/embedding/screening call. Defaults are USD 5 daily with an earlier USD 4 stop; zero pauses. Admins share limits. A persisted daily stop also handles insufficient headroom for the next call. Reservations are not billing invoices.

Admin controls include four-language dollar/question fields and a zero-cost simulation. Browser and API enforce caps; reloads/new conversations cannot reset counters. Public enablement additionally requires a deployment flag; the admin form cannot bypass it. Production preview is admin-only and uses the already verified immutable Qwen generation and preparation records, with no ingestion or activation.

## Evidence so far

629 unit checks, full integration suite, disposable-database concurrency checks, four-language browser cap/simulation/API/reload checks, type checking, lint and documentation checks passed before the dependency patch. A new persistent near-budget stop assertion and patched dependency baseline require rerun. No paid models were used for those tests. Production email sign-in as the owner was verified and recognized as ADMIN ACCOUNT.

Release audit found critical Next advisories; Next/OpenNext/Wrangler and scoped transitive patches were upgraded. Full audit is now clear. Linux build/runtime and private hosted chat verification are still pending. Nothing has been merged or deployed by this release yet. Prior factual, source-selection, narration and follow-up gaps remain; passing control tests is not answer-quality certification.

## Patched validation and deployment hold

Post-upgrade: 629 unit checks, typecheck, lint (zero errors; two pre-existing generated declaration warnings), documentation and full/production dependency audits pass. The new near-headroom ledger concurrency check passes. Four-language controls/browser tests passed on Next development and on the actual Linux Workers runtime (8.5 seconds). The runtime initially lacked its local DATABASE_URL and used mismatched mapped ports; corrected the isolated environment, preserving all origin/database guards. Linux npm ci/build passed with Next 16.4.3/OpenNext 1.20.13. CA certificates/OpenSSL are required in the clean Linux image.

Cached-score replay at the blocking threshold: EN 10/10 attacks blocked, FI 7/10, SV 7/10, RU 8/10; all 24 benign examples continued. Total 32/40 attack examples blocked. This is a replay of seen examples, not independent inference or accuracy certification. Misses include encoded/disguised inputs. Downstream checks remain mandatory.

Production owner email sign-in succeeded, existing admin identity verified. Existing Hyperdrive SQL caching is disabled. All pending Brain migrations are already applied in production; no corpus migration or ingestion was repeated. A USD 0.10 private verification allocation was reserved in the existing local shared review ledger (now USD 2.993778/3; task total including prior allowance USD 6.928999/10). Production settings were initialized, still private, with daily hard/stop limits of USD 0.10 and 20 daily/200 monthly questions. No paid runtime calls have been made for this release.

A new ai_gateway:invoke-only Neon credential named Suomihaku private admin attack screening was created for this approved integration. Automatic approval review rejected transmitting its secret into Cloudflare Worker suomihaku-app as NEON_AI_GATEWAY_TOKEN, citing missing explicit approval for the exact credential and destination. No alternate installation path was attempted. The existing CF_AI_TOKEN also needs secure installation in that same Worker. These secrets are server-only; neither belongs in Git/browser code. Production deployment and actual provider testing remain on hold for this specific approval; public chat stays disabled. The production configuration is prepared locally, not deployed.

## Explicit permission and final local gates

Owner explicitly authorized the exact secret installation on 24 October. NEON_AI_GATEWAY_TOKEN and CF_AI_TOKEN were installed successfully into the production Worker, resolving the earlier automatic review block. Final Linux Workers four-language browser tests (including the production admin navigation link) passed; full post-upgrade integration passed. Public chat remains locked off. Private production deployment and live provider verification follow; these are not yet claimed complete.

## Private production deployment and transport repair

PRs 87-92 merged under the owner's explicit release authorization. Main 712866a deployed successfully. The initial production build failed before deployment because export tests assumed an ignored artifacts directory existed; creating that fixture directory corrected clean Linux CI without weakening assertions. The scoped runtime-access migration was explicitly approved and applied with its exact checked-in checksum. Verified as suomihaku_web: saved generation/records/vectors readable, settings view has exactly one record and permits updates, AppMetadata UPDATE and corpus INSERT remain denied. Production admin save/pause/restore and EN/FI/SV/RU no-cost simulations pass. Public chat remains disabled.

Two private attack probes stopped as screening unavailable before contacting Jev. A real local workerd reproduction identified the cause: redirect:error is rejected by the Workers runtime. Model transports now use redirect:manual; the existing bounded response reader rejects every non-2xx, including redirects, without following Location or forwarding credentials. scripts/brain-provider-runtime-review.mjs intercepts all outbound requests and verifies four-language valid responses, redirect rejection with exactly one request, malformed-response rejection and no secret in diagnostics. Six fixture calls, zero paid calls. This is transport validation, not classifier or answer accuracy. The owner-approved sarcastic coffee-break copy is translated into all four UI languages. Production verification of this transport repair remains pending.


## Responsive panel and concurrent hosted requests — 24 October 2026

Owner requested a full-screen mobile history panel, wider desktop conversation rows/settings, a Beta badge, concurrent use and a one-minute hosted deadline. Implemented mobile takeover at 700 px with hidden conversation, inert header, focus containment, Escape/back and return-to-chat selection; desktop panel is 280–340 px with full-width rows and consistent settings padding. Beta copy/accessibility labels cover FI/EN/SV/RU.

Hosted processing is bounded to 55 seconds from request admission (elapsed admission time is subtracted); browser delivery is capped at 60 seconds. Existing individual tool deadlines and money/question limits remain. Hosted provider calls use asynchronous fetch; only local Ollama uses the deliberate single-model lock. Four requests can overlap per Worker isolate; the existing shared four-starts-per-ten-second burst protection remains, so this is not unlimited capacity or a load-test certification.

Local validation: 631 unit checks, scoped lint and TypeScript pass. The actual-component fixture was inspected at desktop and 390-pixel mobile width, including expanded settings and Escape. A disposable database race admitted exactly three of eight concurrent submissions against a three-question cap; twenty concurrent spending reservations preserved the money ceiling. Corpus and production counters were not reset by that test.

Production transport release 68ac627 passed its build/deploy. Jev connected and blocked an explicit prompt/key-extraction attack in 2.5 seconds; a subsequent population question passed screening but failed later in the prepared pipeline. Added fixed-field stage/SQLSTATE diagnostics without prompts, SQL, messages or credentials. Full production answer validation remains incomplete; public chat stays off and ingestion paused. This UI/deadline candidate is not yet deployment-verified.

Owner follow-up: removed clear/delete and download controls beneath the composer. Per-thread deletion remains in each history row menu; no saved chats were deleted.

Owner clarified deletion on 24 October: retain Delete chat only in each thread side-panel menu. Removed the settings bulk-delete control as well as the composer delete/download controls. No saved conversations were deleted.

## Released private UI and concurrent production check — 24 October 2026

PRs 95/96 merged under owner approval and clarified per-thread-only deletion. Main `6db20110acb51f56945721a7d6024de9a0932d83` build `5b1d6b97-63c5-4fd2-81da-ec45360d76a0` passed and deployed at 08:13:29 UTC (deployment `05a6a84f-a5b1-4927-90eb-dd738a2c83b5`). Final 631 local unit checks, type/scoped lint/docs and main Linux build gates pass. No source or permission checks were relaxed.

Production desktop 1280px and mobile 525px were inspected. Mobile history fully replaces the conversation/header; selection returns to the retained thread. Desktop rows/settings, Beta badge, per-thread menu deletion and absence of composer export/delete or settings bulk deletion verified. Local 390px fixture checks also cover all four locales. No saved conversation was deleted.

Four production questions were submitted concurrently from the same authenticated admin session in separate language tabs; this is a bounded overlapping-request test, not independent-user load certification. Asking Helsinki population in 2024 returned 684,018 with citations in English (25.5s), Swedish (25.3s) and Russian (25.2s), matching stored data. Finnish (24.3s) found evidence but returned a safe narration fallback without the requested figure. Four Tampere follow-ups then hit the shared USD 0.10 money stop during planning; no follow-up success or planner quality inference is warranted. Daily reservations are USD 0.097654, 15 whole-question attempts, with stop through 21:00 UTC. Usage/caps were not reset. Owner asked whether to allow USD 0.25 private testing; no dependent calls until approved. Public chat is still disabled; fresh anonymous POSTs were 403 in all four languages. Overall task allocation remains USD 6.928999 / USD 10, including the existing USD 0.10 private allowance.

Production source transfer and metadata were independently rechecked; see BRAIN_PRODUCTION_PREPARATION.md. Source ingestion remains paused. Actual UI snapshots/answers are saved under the sibling suomihaku workspace artifacts/private-brain-release; structured receipt is artifacts/private-production-verification.json. Remaining: investigate Finnish narration fallback, complete follow-up and corpus/hybrid live checks within an approved allowance, and owner review. This is not public release readiness.

### Offline Finnish fallback diagnosis

The checked population reader formats a cited prose result (chat-result.ts), without a structured tables field. After narration generation/validation fails, evidence-writer.ts retains checked tables but removes non-table result markdown while retaining source links. This explains how evidence can be found yet the requested population figure disappears from the fallback. The production writer currently does not pass its optional stage trace, so the exact Finnish draft rejection cause is not established by the available logs. Do not infer a source-transfer failure or weaken validation. No paid replay, spending-limit change or application-code change was made during this investigation. Next work should preserve explicitly typed, server-checked scalar results through a separately validated fallback and capture privacy-safe rejection reasons; arbitrary retrieved prose must not bypass narration checks.


## Approved temporary allowance and five private attempts — 24 October 2026

Owner approved USD 0.25 for today. Through the authenticated production admin UI, changed both dailyBudgetCents and dailyStopCents from 10 to 25 while preserving live=false, daily=20, monthly=200 and all counters. Read-back verified. The old money-stop marker was preserved; its threshold no longer blocked the larger approved allowance. Existing conversations became usable on the normal availability poll.

Five additional whole-question attempts brought usage from 15 to 20 and reserved spending from USD 0.097654 to USD 0.165657. No question-cap reset or increase. Conservative total task allocation is USD 7.078999 of USD 10, including the full USD 0.25 temporary allowance; this is not an invoice.

- EN follow-up, `And in Tampere in the same year?`: 51.7 s; retained 2024 and returned 260,180 residents, +5,130, +2.01%. Bounded production view check confirms KU837: 255,050 in 2023 and 260,180 in 2024.
- RU equivalent follow-up: timeout; earlier answer retained. No successful answer claim.
- FI, `Miten tilaan uuden verokortin OmaVerossa?`: 47.1 s; correctly linked saved Vero salary tax-card page and fetch date. However, the answer said the six steps were not described in the available instruction. Read-only inspection of that exact saved source proves all six step sections are present. This is an incomplete retrieval/absence-claim failure, not missing corpus data. The generation reader takes only the top three passages and passage checks further select evidence; the precise lost section is not observable in current private production traces. Do not widen data bounds indiscriminately or claim a successful complete answer.
- SV equivalent tax-card question: generic planning failure; sanitized trace PREPARED_STAGE_FAILED at plan.
- FI follow-up, `Mitä tietoja tarvitsen hakemusta varten?`: planning failure; sanitized CRITERIA_PLAN.

All source, numeric, security, deadline and budget checks remain unchanged. No public activation, ingestion, application code change or new deployment in this session. Additional paid tests stopped at 20/20. Owner question about a temporary 32-question allowance is pending; do not infer approval from the monetary increase. Restored prior 10-cent budget/stop after the bounded session, preserving usage, because the 25-cent approval was for today only. It may be reapplied within this same approved day if the separate question allowance is approved; do not extend it to another day automatically.

Actual browser states and allowance screenshot: `C:/Users/alita/workspace/dev/suomihaku/artifacts/private-brain-release/approved-25cent-test-results.json` and `approved-25cent-allowance.png`. These checks do not establish full four-language follow-up/corpus readiness. Remaining work: diagnose typed-plan rejection with privacy-safe validation categories, preserve trusted scalar results on narration fallback, and distinguish missing selected passages from absent source information.


## Owner-approved 32-question continuation — 24 October 2026

The owner approved 32 private whole-question attempts today. Saved daily=32 and dailyBudgetCents=dailyStopCents=25 through the authenticated production controls; live=false and monthly=200 remained unchanged. Original 20-question usage and USD 0.165657 spending remained. This resolves the previous pending approval.

Four new attempts (three overlapping, then a Swedish follow-up):

| Language / case | Actual outcome | Review |
| --- | --- | --- |
| EN: How do I order a new tax card in MyTax? | Cited Vero answer, 44.5 s | Gives the entry point and mentions six stages. Bounded read of the exact English saved page confirms its navigation labels. Useful partial procedure, not complete six-stage instructions. |
| RU equivalent corpus question | Timeout | No answer; production diagnostic showed a narration-stage failure during this batch. No claim that every Russian failure has the same cause. |
| SV: Helsinki population in 2024 | 684,018 residents, 45.1 s | Matches previously checked production statistic; retains period and population-stock caveat. |
| SV follow-up: Och i Tammerfors samma år? | 260,180 residents in 2024, 35.6 s | Correctly changes the place and retains the year; exact KU837 production value was checked in the earlier session. |

Final durable usage: 24 questions, USD 0.249533 reserved. Remaining USD 0.000467 is insufficient for another complete model answer; no further paid dispatch was started. The cap was not increased and no usage was erased. Normal settings restored to daily=20, monthly=200, dailyBudgetCents=dailyStopCents=10, live=false after this bounded session, because both increases were for today only. Overall conservative task allocation remains USD 7.078999 / USD 10.

The combined private checks include all four languages but do not pass the release gate. EN/SV statistical follow-ups succeeded; FI guidance follow-up failed planning and RU statistical follow-up timed out. EN guidance is supported but partial; FI claimed missing steps actually present in the full saved page, SV guidance failed planning, RU guidance timed out. Native fluency, legal/factual completeness and broader concurrency certification remain unverified. Do not equate a safe fallback, successful request or source link with answer correctness.

No application code, corpus records, embeddings, security/source checks, deadline, deployment or public activation changed. Ingestion remains paused. Captured actual browser states: `C:/Users/alita/workspace/dev/suomihaku/artifacts/private-brain-release/approved-32-test-results.json`; screenshots `approved-32-question-controls.png`, `32-question-session-usage.png`, and `swedish-followup-verified.png`. Next engineering work remains typed-plan rejection diagnostics, trusted scalar fallback, bounded section retrieval for procedural completeness and Russian latency. Paid validation is stopped under today's cap; do not request repeated increases merely to repeat unchanged failures.
