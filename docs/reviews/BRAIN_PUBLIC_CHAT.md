# Public-data chat and compact thread memory — local review

## Scope

Local chat uses the restricted public readers for registered mother tongues, age groups, employment, average rents and rent quartiles, recorded crime counts, road accidents, arrivals, country-of-birth residents and published service contacts. Existing population and recorded-weather tools remain. It never receives raw-table privileges or arbitrary SQL execution.

The planner uses topic-specific schemas: a language/country/room selection cannot be omitted or replaced with an empty value. It receives the latest question, recent context and explicit validated selections. One bounded clarification audit checks whether selections were already supplied. Public service contacts are distinguished from private app accounts.

## Compact memory

Each thread retains one evolving context record: a local-model summary of at most 900 characters plus up to two exact selections. Each tool retains its own actual data period. Recent exchanges remain available as context; a summary cannot guarantee lossless recall. The summary is untrusted conversation data, not evidence of facts or authorization.

Only the local Ollama provider generates summaries in this preview. It makes one bounded summary call after a verified answer, with a six-second ceiling. Failure preserves the verified answer and exact selections. No new paid provider summary path is enabled. The response currently waits for this bounded summary attempt, so it adds some latency; no invisible background database work is scheduled.

Temporary chats remain in browser memory. Device saving remains opt-in; the existing five-chat / twenty-message / thirty-day expiry policy applies. Trimming turns retains one current summary, including through instant greetings. Deleting a chat deletes its stored summary. No conversation or summary is written to Neon.

## Data and UI honesty

Missing or withheld figures are not zero. Missing source timestamps stay missing rather than becoming 1970. Missing results retain selections for subsequent questions. Headings and cited figures use the selected dataset period. Mother tongue is not fluency, recorded offences are not convictions or predictions, and arrivals differ from residents by birth country.

Services search published titles within stated geographical coverage. It shows a bounded sample (two services, one channel each), discloses additional results and links official sources. A matching service may have channels outside the selected municipality: coverage does not imply every office is nearby. Opening-hour details currently link to published schedules and exceptions rather than claiming live opening status. No complete semantic service search or universal question coverage is claimed.

## Verification

The sequential local-model evaluation contains 15-turn conversations in English, Finnish, Swedish and Russian, including topic changes, language/year/place follow-ups, room-type changes, source dates and private-account refusals. Final results are recorded in artifacts/brain-public-conversations.json. Separate deterministic tests cover null/zero/suppression, memory validation/expiry/trimming and unsafe fields. API checks use local captured email and assert the runtime provider is Ollama before asking questions.

This is a local draft: no merge, production grants, deployment or paid calls. Browser interaction review remains with the owner.


## Final local evidence

- Complete unit suite: 218 passed. Typecheck and repository-wide lint passed. Documentation check passed (110 Markdown files).
- Public-data conversation suite: 60 turns, initially 59 passed; the one Swedish relative-city failure was corrected and the entire 15-turn Swedish conversation passed on retest. The original full report is `artifacts/brain-public-conversations-full.json`; targeted report is `artifacts/brain-public-conversations.json` (the final refusal was confirmed in runner output; older runner wrote its artifact before that final turn).
- Existing population/weather suite: 48 turns, initially 45 passed. After fixes, the complete English and Finnish conversations passed 24/24; Swedish and Russian passed 24/24 in the preceding full run. Reports: `artifacts/brain-long-conversation-review.json` and `artifacts/brain-long-conversation-review-en-fi.json`.
- Focused meaning/historical-rain checks: 8/8 across all four languages. Unambiguous reviewed definition requests skip tool planning; numerical or mixed requests are not replaced with definitions.
- Actual authenticated app API: 8 question/follow-up requests across four languages passed, including memory handoff, sources and the reported Urdu count. Four localized pages returned 200. Runtime was asserted to be local Ollama/qwen3.5:4b. Invalid private-table memory was rejected with HTTP 400.
- Restricted local PostgreSQL checks: 28 dataset samples matched; 27 underlying tables denied; seven views readable and not writable; contacts verified in four languages.

These are targeted retests after failures, not a claim that every suite was rerun in full after every final change. Browser interaction and a production/Worker build are still release checks before any merge or deployment. No production readiness claim is made.

National-only population, broad language-group and regional birth-country datasets are audited/readable through the restricted catalogue but do not yet have their own conversational routing contracts. This local chat batch covers the named municipality tools and public service contacts; it is not arbitrary access to every dataset dimension.

## 17 October 2026 — healthcare navigation routing correction

The reported injury-help question was refused because personal advice was not distinguished from public service navigation. Clarified the model instructions: finding published care contacts is supported; diagnosis and medication dosing are not. A broad healthcare term initially returned school/student contacts, so the planner now uses the specific joint-emergency-department term for injury-help directory requests and avoids unrelated secondary searches. This is contact discovery, not triage or a statement that emergency treatment is required.

Local Ollama review: eight navigation/follow-up turns across en/fi/sv/ru passed; Jyväskylä resolves to the published Sairaala Nova service, and Tampere honestly reports no matching contact under this term. A diagnosis/dosage request remains unsupported. The actual running app passed the exact question both fresh and after the previous refusal. Typecheck and scoped lint passed. Scripts: brain-healthcare-navigation-review.ts and brain-healthcare-api-review.ts; local evidence: artifacts/brain-healthcare-navigation-review.log.

Limitation: this is a planner correction with a narrower search term, not complete semantic healthcare retrieval or universal city coverage. No production deployment, paid calls or merge.


## 17 October 2026 — general service discovery and follow-ups

Supersedes the narrow injury-term correction above. Service routing now accepts up to three bounded Finnish search terms, with reviewed vocabulary aliases for common service names in the supported languages. Searches use declared municipality, region, wellbeing-county and national coverage. A bounded shortlist includes source descriptions and audience conditions; the local model selects a matching published service ID, never SQL or an invented contact. Empty matches are explicit and are not claims that a service does not exist.

At most 12 candidates (plus a SQL overflow sentinel) are reviewed per search. Short descriptions are capped; contacts retain existing SQL limits. Connections close before model selection and reopen only for the bounded contact read. Six local candidate reads took 67–84 ms including connection setup; this is not a production Neon billing measurement. No additional service, database migration, paid provider or scheduled task was introduced.

Actual HTTP testing exposed duplicate overlapping search terms creating two competing memory selections. Redundant same-place substring searches are now removed; different service terms or places remain distinct. Complete contact-only references reuse a validated public selection and reread current contacts. Other phrasings and topic changes still use model planning. Unknown/private/malformed memory never expands permissions. Website-only channels link their published details rather than claiming no contact information.

The local fixture email sign-in counter was reset with explicit owner approval and reset again under that same authorization when final API verification reached the fixture limit. Authentication tests use the normal captured-email flow; no database session-token extraction. Production and other rate buckets were not reset.

Validation evidence for this batch is in `artifacts/brain-service-discovery-review.log`, `artifacts/brain-service-boundaries-review.log`, `artifacts/brain-service-api-review.log`, and the corresponding unit/typecheck/lint final logs. Final counts are recorded below after the last run. Earlier failed runs informed the fixes; they are not counted as passes.

Limitations: this is bounded service discovery, not exhaustive search, triage, live opening status, eligibility verification or a nearest-office guarantee. Provider text may fall back to its published language. Model output remains fallible. Local owner review and release-build checks are still required before merge. GraphQL was considered but adds an API layer rather than solving intent/relevance; retain controlled retrieval/read tools for this phase.


### Expanded release review

The planner now states a bounded intent before choosing tools. It uses the runtime date rather than assuming its training cutoff is today. Explicit city changes replace prior selections, while additive comparisons remain additive even after an unsuccessful answer. Complete place-only references retain the existing topic; ambiguous requests still need clarification. A publication-version check prevents service selection and contact data from different refreshes being combined. Repeated limited-results notices are shown once.

Local validation: 20 varied service/topic-change questions, 32 service scenarios, 12 service boundaries and 12 bounded adversarial cases passed across en/fi/sv/ru. The complete public-data conversation run passed 60/60. The subsequent 48-turn population/weather regression initially failed two linked English turns: 2025 was misclassified as future, then the additive comparison lost its original city. Runtime-date context and comparison-intent preservation were corrected; the full regression rerun is recorded in the final log. The earlier service/public passes precede that final narrowly scoped context correction; they are not presented as a full rerun of every case after every edit.

Shared allowance checks passed in a disposable local database: concurrent reservations respect caps, monthly limits take precedence, settings changes do not reset usage, and Draft rejects public access. No provider requests are made by this budget rehearsal. The final unit suite passed 234 tests. The local public-data audit again matched 28 dataset samples, denied 27 base tables and confirmed seven read-only views.

This is still local Draft. Public release requires a separate restricted hosted Brain connection, edge admission controls, actual hosted budget/cancellation checks, evaluation with the chosen live model, and owner review. Local performance/accuracy cannot certify the different production model. The normal application database connection must not replace the restricted Brain role. No automatic production activation is authorized by a passing build.


Final rerun: 48/48 long population/weather conversation turns passed across all four languages after the runtime-date/comparison fix. Actual authenticated app API: eight service/contact requests passed across all four languages with Ollama/qwen3.5:4b verified at runtime. Repository integration, typecheck and lint passed. Unit suite: 234/234. The only subsequent answer formatting change consolidates duplicate truncation notices and has its own regression test. Final logs: artifacts/brain-long-conversation-final.log, brain-service-api-final.log, brain-service-integration-final.log, brain-service-unit-final.log, brain-service-typecheck-final.log and brain-service-lint-final.log.


Linux release build: npm run build:worker completed successfully under Docker (Next.js compilation and OpenNext Worker bundling). Existing middleware-convention deprecation warning remains; no framework migration was made in this change. All four local localized pages returned HTTP 200. Documentation check passed for 110 files; runtime dependency audit reported zero known vulnerabilities. Browser interaction review remains with the owner; HTTP checks are not a claim of fresh visual/browser coverage. The build used fixture/fake settings and excluded environment files; nothing was deployed.
