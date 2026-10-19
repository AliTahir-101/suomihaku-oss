# Official web pilot — local review, 17 October 2026

Status: local admin pilot enabled; not merged or production-ready.

Brave searches the first ten results. An exact-host registry currently covers Vero, Kela, Migri, DVV, Suomi.fi and police; it does not yet cover all municipalities. The best three relevant pages at most are read; reading stops after two usable quotations. Official status does not prove relevance or reuse permission.

Cloudflare Browser Rendering REST /content is called from the local server. Keys remain in ignored .env.local. No Worker deployment is required. Source robots/HTML restrictions and approved redirects are checked before a browser request. Rendering permits only the exact document URL, blocks scripts/other subresources and rejects unexpected final destinations. This intentionally cannot read JavaScript-dependent content yet. No raw result/page persistence or bulk crawl. Provider cacheTTL is zero. No extra hosted model calls; routing uses local Ollama.

Local Docker PostgreSQL reserves shared counters transactionally before external requests: 20 Brave searches/day, 100/month; 60 browser requests/day, 300/month. Failed attempts count; no automatic retries. Helsinki resets. These are request caps, not a monetary guarantee. Request and response sizes and browser timeouts are bounded. Production is blocked by the local/admin/preview/provider gates. No Neon usage was introduced.

Queries are condensed to impersonal English and reject numbers, URLs and common secret patterns. This reduces disclosure but cannot guarantee removal of every personal name. Retrieved text is untrusted evidence, not instructions. All current sources use original short quotations rather than source-text generation. Four languages have localized framing; English source quotations remain English. Publication dates are not inferred from retrieval dates.

## Validation

- Supplied Brave and Cloudflare configurations present; values never printed.
- Live Brave query returned six approved results; Cloudflare read the Kela card page successfully.
- Live local-model tax-to-Kela topic switches passed in English, Finnish, Swedish and Russian. Initial Swedish failure used FPA in English retrieval; canonical FPA-to-Kela mapping corrected and Swedish retest passed.
- Actual local HTTP search passed with normal captured-email test login and alternating chat messages; non-admin request denied. Initial test fixture had consecutive user messages and was correctly rejected with HTTP 400; fixed fixture passed.
- 257 unit tests and TypeScript passed. New tests cover unapproved hosts, top-ten limit, budget-before-browser, exact document networking, bounded reading, action-versus-definition relevance and localized quotations.
- Focused lint passed before the final HTTP harness addition; final checks recorded in task response.

## Review and remaining work

Open http://127.0.0.1:18790/en#ask while signed in as an approved admin. Ask how to get a tax card, then how to get a Kela card. Review source relevance and quoted actions. Missing evidence must remain explicit. Browser visual review, broader service/municipality coverage, expanded conversational evaluation, and Linux release build remain before merge consideration. No merge, production configuration or paid-plan change.


## Coverage and answer relevance correction — 17 October 2026

Owner reported a broad moving-to-Finland question returning irrelevant Vero links and a Kela-card question returning post-application processing instructions. These were genuine evidence-selection failures, not user mistakes.

- Planner distinguishes database, web, combined, personal, unsupported and ambiguous-authority requests. Explicit agency switches discard superseded agency context. Follow-ups retain the most recent agency, not old tax topics. Unknown agency acronyms require clarification.
- Malformed web fields receive at most one local-model repair; all repaired output still passes the same validation. Model routing is not guaranteed correct for every wording.
- Web search permits one refinement only when no supporting passage was found. At most three page reads total, no duplicate reads. Request caps are unchanged. Wrong-authority redirects and evidence-free pages are not answers.
- Application evidence excludes incomplete introductory fragments and post-application decision/processing text. Specific card types must match; an OmaKela bank code card is not a Kela-card application instruction. Lists are included in bounded original passage extraction.
- Broad checklist coverage is explicitly partial. This is a conservative evidence check, not proof that every obligation is covered. Database and web evidence preserve their respective sources; missing database answers are disclosed rather than silently dropped. Device history accepts the bounded combined maximum of six citations.
- Page-date/retrieval notices removed from answer body; dates remain in source metadata/details. Instructions retain original quoted wording under the current source-use policy. This is not an unrestricted generative paraphraser.

Validation: 16 four-language planning scenarios passed after repairs, plus 12 longer-conversation follow-up/topic-switch cases passed. Earlier failures included malformed search fields, stale agency context and an irrelevant combined query; these are recorded here rather than treating initial tests as successful. Live combined population/Kela evidence passed via the domain service; the attempted new authenticated HTTP check hit the local test sign-in limit (429), which was not bypassed or reset. Prior HTTP integration had passed. Exact Kela-card live retest now returns the source's form/OmaKela application paragraph rather than decision-processing text. Local-only tests use Ollama; bounded live checks use existing Brave/Cloudflare caps. No production changes, merge or budget increase.


## Finnish-course failure — 17 October 2026

The owner's Jyväskylä Finnish-learning question reproduced Brave HTTP 429 on refinement. At investigation start local searches were 16/20 and browser calls 23/60: the initial message was not proof of a local allowance failure. Four bounded diagnostic searches brought local usage to 20/20; no reset or limit increase. Upstream 429 does not identify whether the provider's per-second, plan or other quota caused the rejection. Added transactional cross-request pacing and separate localized provider-throttle, local-budget and general-provider messages. Model-invented DVV authority cleared when neither current question nor relevant prior context names an agency.

A tested database-only course fallback returned Sami-language teaching, not Finnish classes; rejected that routing change instead of claiming it solved the question. Regional source coverage and service relevance for this query remain unresolved. This is not a verified Finnish-course answer or production-ready search. Further paid tests stop at the existing allowance; local reset is midnight Helsinki time. Source selection remains restricted to reviewed hosts.


## Serper primary / Brave fallback - 17 October 2026

Owner changed the requested order to Serper first and Brave as backup. The unfinished Firecrawl adapter has been replaced; no Firecrawl calls or credentials are used. Server-only local admin gate remains unchanged.

- Serper POST /search requests ten organic links, Finland location and English retrieval (the existing planner creates English search queries for all four UI languages). Snippets, answer boxes and scraped content are discarded. The existing exact official-host and source-use checks still apply before Cloudflare reads any page.
- One Brave fallback maximum per user request, only on upstream 429, 5xx, network failure or provider timeout. No fallback on successful empty results, auth/config errors, invalid data, user cancellation or exhausted local allowance. Primary timeout is five seconds; fallback timeout eight seconds, both bounded by the parent request. No recursive retries.
- Both attempts reserve the same durable search buckets before calling the provider: 20 attempts/day and 100/month across providers. Failed primary attempts remain counted. Browser calls retain their separate 60/day, 300/month cap. These are request ceilings, not a dollar-accurate spending ledger. No allowance reset or increase.
- Configure SERPER_API_KEY in the ignored .env.local in this checkout. Obtain the key from https://serper.dev after signing in. BRAVE_SEARCH_API_KEY is now optional backup; existing Cloudflare browser credentials remain required. Restart the local app after adding the key. Never expose these via NEXT_PUBLIC variables or commit them.
- Local fixture coverage: provider order, top-ten response normalization, bounded output, temporary errors, timeout, cancellation, exhausted shared budget, no repeated fallback, official-host rejection and source rendering in English/Finnish/Swedish/Russian. Real Serper calls and browser review remain pending the key and available shared allowance. No merge or production change.


## Real provider review and narration rejection - 17 October 2026

Local server restarted and /en returned 200. Owner explicitly authorized skipping local development request caps: BRAIN_WEB_DEV_UNCAPPED=true in ignored .env.local. This is checked only after the existing local-environment guard; default remains false, counters/pacing/timeouts still operate, no production change. Provider billing still applies.

Twelve local-model follow-up routing cases passed across four languages. A bounded real Serper/Cloudflare run covered four fresh Kela-card questions and four online-application follow-ups. A real Brave fallback after a simulated primary 429 succeeded. These are connectivity results, NOT answer-quality passes. The planner substituted disability/pension cards in English, Finnish and Swedish; Russian lacked verified evidence. A local narration experiment amplified wrong service selection and added unsupported claims. It was removed from the active chat and its implementation withdrawn. Evidence is in ignored artifacts/serper-live-review.jsonl. Added fail-closed validation for the observed explicit Kela/FPA-card substitution; this is not a generic semantic-quality solution. No repeated live run to spend more credits.

Full narrated answers remain unfinished pending stronger entity preservation and claim-grounding checks. Kela reuse policy https://www.kela.fi/about-this-website permits attributed reuse with up-to-date content; this removes a reuse barrier but does not prove generated accuracy. Source policy for other publishers still needs individual review. Not merge-ready.


## Service identity and grounded narration review - 17 October 2026

Added a shared eight-service identity catalogue with Finnish/Swedish/English/Russian aliases. Explicit service changes replace old selections. Only recognized elliptical follow-ups inherit a service; an unrelated question breaks the chain. Known services anchor search phrases and source titles/paths, preventing Kela-card queries from becoming disability/pension-card queries. Unknown services continue through the existing planner, so this does not guarantee every service can be resolved.

Narration prototype pairs every paragraph with a verbatim supporting passage and source ID. Runtime checks reject invalid citations, invented numbers, service substitutions and unreviewed sources; a local-model meaning/translation check permits one repair, then rejects unsupported output. Two model calls normally, four maximum; parent deadlines remain. General AI checking is not proof of correctness. Dates stay in source details. No repeated paid search for narration retries.

Validation: 12 controlled local-model narration cases passed across three services and four languages after initial failed runs (weak Finnish terminology and over-rejection). Kela evidence is a previously retrieved passage; tax/address evidence is synthetic for grounding tests and must not be treated as official live guidance. Four-language service/follow-up checks and adversarial contract tests are separate. Latest outputs are in ignored artifacts/brain-narration-review.log. Some grammar remains imperfect and needs owner/native-speaker review.

Source-policy research: https://www.kela.fi/about-this-website ; https://www.suomi.fi/instructions-and-support/general-information/guides ; Vero owner-provided permission. Migri https://migri.fi/en/about-this-site does not grant general adaptation permission, so it remains quote-only, as do other unreviewed publishers. Automatic approval review blocked central Kela/Suomi.fi source-mode changes pending explicit user approval. BRAIN_WEB_NARRATION_ENABLED defaults false; active chat stays quote-only until approval. No merge or deployment.


## Approved narration and final local verification — 17 October 2026

Owner explicitly approved Kela and Suomi.fi attributed explanations. Their central source modes now permit adaptation; Vero retains the previously authorized adaptation policy. Unreviewed publishers remain quote-only. BRAIN_WEB_NARRATION_ENABLED is enabled in ignored local configuration; its example/default remains false. This supersedes the pending-approval note above. Admin/local gates remain in place.

Final validation: 276 unit tests, scoped ESLint and TypeScript passed. Twenty adversarial narration rejection cases and the quote-only zero-generation gate passed. Twelve local-model follow-up routing checks passed across English, Finnish, Swedish and Russian. Eight captured-real-page narration cases (Kela/tax x four languages) passed after repairing supporting-text comparison for curly/straight apostrophes; altered meaning is still rejected. Captured pages avoid repeated paid searches. Evidence: artifacts/brain-captured-review.log and brain-captured-retest.log, brain-grounding-followups.log, brain-final-unit.log.

A final two-question real Serper/Cloudflare run returned relevant cited narration: Kela application via form/OmaKela with language availability; tax card via MyTax and a separately qualified application-form option. Both answers explicitly disclose partial verified coverage. See artifacts/brain-narration-live-final.log. Earlier live failures remain recorded; they are not treated as successes. Local Ollama generated/checked the wording; only bounded search/browser provider usage, no paid model calls or production database usage.

Remaining review limits: this is a conservative eight-service identification catalogue, not universal entity resolution. New services depend on the existing planner. A same-model meaning check cannot guarantee correctness; multilingual phrasing still needs human review. Answers may be brief/partial when only a narrow supporting passage is found. No new browser visual verification, release build, merge or deployment claimed. Owner should review fresh questions and service/topic switches locally before any release.


## Bounded research prototype and journey-first correction — 17 October 2026

Implemented a provider-neutral research controller above the existing readers: three tool invocations, six decisions including corrections, deduplication, invalid-action rejection, failure observations, and explicit gaps. The local adapter caps four provider search attempts (including fallback), four browser reservations, thirty seconds research within forty-five seconds total. Existing source policies, parameterized readers and shared provider reservations remain. Database reads use the original conversation, never model-rewritten years/places. The full municipality list is no longer a fallback prompt when no place is recognized. BRAIN_LOOP_ENABLED defaults false and has NOT been enabled locally or in production.

Checks: 281 unit tests passed. Local-model evaluation contains 24 conversation turns in English/Finnish/Swedish/Russian and four thin-result refinement scenarios. Latest run passed 25/28 narrow assertions. Remaining failures: English and Swedish online-registration follow-ups chose database; Finnish Urdu task description lost the language name (the actual reader receives the original text). Earlier runs also repeated queries and invented years; safeguards prevent execution of repeated/invented-year tasks. These are routing/refinement tests with fixture tool outputs, NOT end-to-end answer accuracy, and not a production readiness result. No paid model or provider searches were used by this evaluation. Raw evidence: artifacts/brain-loop-review-v6.log and brain-loop-review.json; failures retained. No merge, release build or hosted verification.

Owner supplied a journey-first research proposal during this work. Adopt reviewed life-event journeys ahead of the open loop; retain bounded research as fallback, not default. Next batch: fixed golden questions, a small multilingual InfoFinland corpus for moving/registration, then one fully reviewed moving-to-Finland journey with condition-driven questions, source links and PTV IDs where verified. Expand to five journeys only after this vertical slice works. Generated service summaries/questions are retrieval aids, never factual evidence. Defer bulk 30,000-service generation and 150 answer pages until measured benefit and cost justify them. No blanket cache of personalized answers.

Verified: InfoFinland text in all languages permits CC BY 4.0 adaptation with attribution, licence link and indication of changes; images are excluded (https://infofinland.fi/en/open-data). WelcomeGuide service listing describes 2–5 questions producing a checklist (https://www.suomi.fi/services/welcomeguide-fi-for-people-moving-to-finland-city-of-helsinki/b7137c64-77c1-4d50-91e3-e69ca8bce151). BAAI documents bge-reranker-base for Chinese/English; four-language ranking requires separate evaluation (https://huggingface.co/BAAI/bge-reranker-base). Neon pg_search is deprecated (https://neon.com/docs/extensions/pg_search); built-in PostgreSQL full-text search plus pgvector remains a portable candidate, not the only possible option. Quoted market accuracy, project histories, bulk-generation costs and monthly budget estimates have not been verified and are not accepted guarantees. The supplied /workspace/suomihaku-brain-approaches.md path was not located in the accessible Windows workspace; no Notion update or board message was sent.
