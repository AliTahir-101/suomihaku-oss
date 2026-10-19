# Conversational search — local Draft review, 16 October 2026

## What is available

The homepage replaces its disabled search card for signed-in local admins. Ordinary visitors retain the existing homepage while Draft is selected. Administration → AI search controls Draft/Live and site-wide daily/monthly request caps. Live has been exercised locally and restored to Draft. The retired guided screen/API are removed; the read-only population/weather tools remain.

Gemma 4 (`@cf/google/gemma-4-26b-a4b-it`) interprets a question into one strictly validated tool selection. The tested tools retrieve published local data and deterministic localized answer text, rendered as Markdown with source links beside facts. This is **not** unrestricted general chat: supported scope is total population and recorded weather history for 1–4 municipalities and an explicit year. Missing details prompt clarification; unsupported topics are explained. No RAG, vector database, uploaded documents or model-written SQL.

The server rechecks Draft permission at admission and while reserving a request. Switching Draft stops new public requests; an already admitted request can finish. Admin-only, same-origin settings changes do not reset counters. The local environment guard still prevents deploying this preview as a functioning production search accidentally. Production requires a separate reviewed runtime/read-only binding and abuse-control rollout.

## Cost, calendar and data handling

- Default shared limits: 20 calls/day and 200/month. Admin maximums are 1,000 and 10,000; minimum 1. These are request caps, not an invoice balance. Each call is bounded to 24,000 UTF-8 request bytes and 512 output tokens. At the verified pricing ($0.10/M input, $0.30/M output), a conservative $0.01 reservation per admitted call exceeds the model-token bound. Default ceilings correspond to at most $0.20/day and $2/month on that conservative estimate, excluding existing hosting/database costs. Pricing must be reviewed before production.
- Three fixed PostgreSQL counter rows, serialized with a transaction lock. Concurrent calls cannot overrun the allowance. Failed/cancelled provider calls remain counted; no optimistic refunds or retries. No per-message database history and no background checks.
- Daily reset: next Helsinki midnight. Monthly reset: midnight on the 1st, Helsinki time. DST/year-boundary tests cover these rules. The monthly message takes precedence. A separate shared burst limit admits at most four calls per ten-second window. Per-visitor public abuse controls remain a production gate.
- Messages stay in tab-scoped sessionStorage for up to 24 hours, partitioned by local identity and language. Clear conversation clears the visible history. At most four recent exchanges are sent, and older pairs are dropped further when needed to meet the context-byte bound. Messages are untrusted reference context, never database authority.
- Only the required existing Cloudflare account/token settings were transferred into ignored local env with explicit owner authorization. No credential is returned to the browser. Requests use the fixed Cloudflare HTTPS API, reject redirects and have deadlines. Do not enter personal/sensitive information; question/context text goes to Cloudflare AI.
- Progress labels correspond to actual routing, retrieval and formatting stages. No simulated reasoning or fake percentages.

## Validation

- 137 unit tests passed, including Helsinki spring/autumn DST, year/month rollover, strict message/plan validation and setting bounds.
- Isolated local database rehearsal passed: concurrent cap enforcement, monthly precedence, unchanged usage after editing settings, public denial in Draft. Disposable test database removed after the run.
- First prompt trial misrouted simple questions. The prompt was corrected with clear task examples; the final four-language sample passed. Separate holdout checks passed for Turku/Oulu population, Jyväskylä weather, Swedish follow-up year and Russian missing detail. These small checks are not a broad accuracy benchmark.
- Desktop Chromium, mobile Chromium and iPhone-style WebKit passed all four languages: Draft/Live visibility, public API denial/limits, source links, session restore, follow-up context, coffee-break/busy text, overflow and accessibility. Most browser response variants are mocked to avoid repeated billable calls; WebKit additionally exercised a real authenticated Cloudflare → controlled local data → cited response for Helsinki/Tampere 2025.
- Lint, type checking, docs checks and isolated Linux OpenNext/Worker build passed; production-dependency audit reports zero vulnerabilities.
- All settings restored to Draft. No merge, deployment, production data change or new paid service.

## Review

Sign in locally, then open `http://127.0.0.1:18790/en#ask`. Controls: `http://127.0.0.1:18790/en/admin/brain`. Change locale using the header. Try “Compare Helsinki and Tampere population in 2025”, then “And in 2024?” or ask about recorded weather. Ordinary visitors retain today's homepage while Draft is selected.

Finnish/Swedish/Russian coffee-break wording is a working translation and still benefits from native-speaker editorial review. The board session in Notion was checked; it contains the English copy and points to a separate minutes file for FI/SV, rather than including those translations. The local translations remain clearly reviewable.

Run browser tests only with E2E_BRAIN_PREVIEW=true and a local E2E_BASE_URL. E2E_BRAIN_LIVE_SMOKE=true explicitly adds one real model call. Unit and ordinary browser runs do not silently call AI. Run budget rehearsal with `node --conditions=react-server --import tsx scripts/brain-search-review.ts`.

Provider reference: [Cloudflare Gemma model and pricing](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/).


## Search presentation review — 16 October 2026

The local Draft preview now uses a rounded search field submitted with Enter, a follow-up prompt, and the shared brand map with an orbiting magnifying glass during actual request stages. This is vector/CSS animation rather than a GIF: no image download, sharp at every size, and disabled under reduced-motion preferences. Stage labels describe operations, not hidden model reasoning.

Answers use four-language narrative templates around validated data, with paragraph citations and retained missing/preliminary/station coverage qualifications. No second model call is used for narration. Each new exchange records the question timestamp (displayed in Helsinki time) and measured browser request-to-result duration; historical exchanges without timing are not assigned fabricated values.

Validation: typecheck, lint, 137 unit tests passed; focused answer tests passed again after narrative changes. Four-language browser flows passed desktop Chromium, mobile Chromium and iPhone WebKit, including Enter submission, timestamps, session follow-ups, source links, limits and no horizontal overflow. Mobile runs also checked the processing logo and reduced-motion behavior. The initial mobile retries hit the local captured-email throttle; only local test email/client throttle buckets were cleared, then both mobile suites passed. AI budget counters were preserved. Browser answers were mocked; no new paid AI calls. Mobile screenshot reviewed. Draft restored after tests; no merge or production deployment.


### Instant greetings and conversation icons
Standalone greetings now return randomized, localized welcome or returning-conversation text directly in the browser. No fetch, AI allowance, or database request is needed. The API has the same greeting shortcut after its existing access/input checks for direct callers. Whole-message matching deliberately leaves greeting-plus-question messages on the normal tool route. Greeting exchanges retain normal session history and timings. Faceless speech-bubble and existing map/magnifier icons distinguish user and assistant without depicting people or animals.

Validation: typecheck passed; lint passed after fixing test promise annotations; both greeting unit tests passed (four languages, variation, history, and no accidental interception of real questions). Four-language desktop browser flow passed, asserting zero API calls for first and returning greetings and visible assistant icons. Draft restored, no paid AI requests or deployment.


### Conversation layout refinement
Per owner review, removed speaker avatars and visible speaker headings. Questions now use a shaded, right-aligned bubble; answers remain left-aligned with accessible speaker labels, sources and timing retained. The processing animation remains unchanged. Typecheck, scoped lint, diff whitespace check and the four-language iPhone WebKit flow passed, including alignment assertions and no horizontal overflow. Still local Draft; no merge or deployment.


### Message actions, local time and typography
Questions and answers each have a copy action and their own timestamp beneath the message. Time follows the browser timezone/locale with a forced 24-hour clock; full date/time is available on the timestamp title. Answer completion timestamps are recorded only for new answers (old missing times are not fabricated). Answer copies preserve Markdown and replace citation anchors with verified source URLs. Clipboard errors are announced rather than claiming success. Desktop controls reveal on hover/focus; touch controls stay visible, with 44px buttons and reserved layout space.

Question bubbles now have a stronger theme-aware tint and border. All conversation typography uses the native sans-serif stack, including headings; this is a similar clean style rather than a claim to use ChatGPT's exact font, and adds no font download.

Typecheck and scoped lint passed. Desktop and iPhone WebKit four-language flows passed with mocked clipboard writes, checking question/answer copying, portable source links, timestamps, keyboard focus and mobile overflow. The iPhone run used America/New_York to verify browser-local time rather than fixed Helsinki time. Local captured-email throttle cleared for the retry only; AI budgets unchanged. Still Draft, no paid calls, merge or deployment.


## Optional device history and focused workspace

The local AI preview starts with centered homepage copy and a single search field without an enclosing card. Source principles are collapsed behind a native accessible details/summary control; explore links remain. The first question opens a focused two-column workspace beneath the existing navigation. Mobile stacks a compact scrollable history panel above the conversation. Homepage marketing sections are hidden only while the workspace is active. Draft/public gating remains unchanged.

Chats are temporary in React memory by default. The explicit device-saving checkbox lives in Chat settings, with shared-device, provider and expiry disclosure. No chat data is stored in Neon. Saved chats are scoped to browser, identity and interface language, limited to five chats and ten exchanges (20 messages) each. Titles use the first question without AI calls. Only four recent exchanges enter the existing bounded model request. Expired chats are pruned when loaded/accessed; there is no promise of deletion while the browser is closed. Old automatic session history is removed without restoring it. Switching saving off removes device history and its preference while preserving the current in-memory conversation. Other tabs receive preference changes, and pending answers recheck saving before persistence. Delete-current/delete-all and JSON download are local operations. Invalid saved records are rejected and unknown fields stripped.

Validation: typecheck, scoped lint, expiry/malformed-record unit tests passed. Desktop and iPhone WebKit flows passed across fi/sv/en/ru, verifying temporary reload clears messages, explicit opt-in survives reload, title search, JSON download initiation, new chat, deletion and opt-out removal. No paid model calls; mocked AI/clipboard responses used. Still local Draft and unmerged.


### Footer layout
The shared shell now fills at least the dynamic viewport height, letting main content grow and pushing the footer to the bottom on short pages. The footer stays in normal flow on long pages rather than covering content. Search hides the large footer and explore strip, retaining the credit strip. Browser geometry checks passed on desktop and mobile for search, sign-in and About, verifying no bottom gap or content overlap. The admin browser flow also checks the credit strip bottom position. No deployment.


### Expanded workspace and lookup clarification
The workspace fills the viewport beneath the measured header, hides the footer/preview strip and prevents background scrolling. Close (or Escape) restores the landing view without discarding the conversation. Open chat in the search field reopens it. Header resizing is observed for mobile layouts.

A bounded live reproduction of “what is the population in jyvaskyla” returned INVALID_INPUT from tool-plan validation. Raw model output was not recorded; the precise invalid field is therefore unconfirmed. Missing year/place plans now become clarification, and rejected model input is presented as clarification instead of a generic provider error. Invalid database lookups remain blocked. Regression tests cover missing year/place and rejection of malformed years. A live retry reached the existing daily allowance, which was not raised or reset; end-to-end provider confirmation remains pending allowance reset. Local browser tests use fixtures, not billable calls.


### Coffee-break and control polish
New chat and selecting a conversation now clear both notice and icon state. Status content lives inside the expanded conversation, so closing cannot leak the coffee icon onto the homepage. Daily/monthly allowance notices replace the conversation display temporarily with a centered, larger message and cup; the existing conversation remains saved in memory. The scroll position starts at the top of the notice on small screens. Removed the duplicated visible composer label while retaining its accessible label. Strengthened the workspace title and centered/spaced the landing title. Chat settings now use a compact styled panel and a native checkbox styled as a switch; New chat and search controls have consistent rounded surfaces.

Regression coverage checks daily notice visibility, Close hiding it, reopening and New chat clearing the icon and text. Four-language browser fixtures avoid paid calls. Typecheck and scoped lint passed; desktop screenshot reviewed. Local test sign-in throttles were reset for the repeated browser runs only; AI allowance was unchanged.


### Compact chat navigation
Added a localized Temporary chat label below the workspace heading when device saving is off. The sidebar uses a compact centered New chat/search/collapse toolbar. Search opens a background-blended field and focuses it; collapsing the panel expands the conversation, with a reopen control beside the heading. Replaced the settings text chevron with a decorative SVG. Removed the redundant Back to homepage action; Close chat remains. Typecheck, scoped lint and whitespace checks passed. Browser regression now covers temporary label, sidebar collapse/reopen and the search toggle.


### Chat row actions
Inactive chat rows use the sidebar background; hover/focus and the selected row use the shared soft highlight. A horizontal SVG ellipsis disclosure replaces the delete cross, with Copy chat, inline Rename (100-character limit), and Delete. The action trigger appears on desktop hover/focus and remains visible for touch. Copy preserves source URLs; failures announce localized feedback. Renames are used for search/export and retained across messages and opt-in device reloads. All four languages have labels; no AI or database calls for these actions. Typecheck, scoped lint and device-storage unit tests passed. Browser coverage includes copying, renaming and restoring titles, current-row selection and menu deletion.

### Chat focus, multilingual welcomes and explicit reopening

The question field uses an inset accent focus indicator rather than an outside white outline. Greeting-only exchanges, including mixed Finnish, Swedish, English and Russian greetings, do not count as previous questions for returning greetings. Both browser and API greeting paths use the same classifier; real questions appended to greetings still reach the controlled tools.

Restoring optional device-saved chats restores their content without opening the workspace. Refreshing or returning to the homepage starts collapsed; Open chat restores access, and submitting a question still opens the workspace intentionally.

Validation: multilingual greeting unit tests, typecheck and scoped lint passed. The four-language iPhone WebKit browser flow passed, including saved-chat reload and navigation, explicit reopening, and focus styling. No paid AI calls or AI budget changes. Draft remains enabled; no merge or deployment.

The same four-language desktop browser flow also passed. Its first attempt hit the captured-email test-account throttle; only those local sign-in test buckets were cleared before the successful retry. AI allowances were untouched.

### Quieter chat chrome and usable thread actions

Chat scroll areas now use thin rounded thumbs, transparent tracks and no scrollbar arrow buttons where supported by the browser. The closed-page Ask heading uses muted color and lighter weight. Clear conversation and Download chat are rendered only in the open workspace.

The thread menu keeps its trigger in place rather than reflowing the title. Mobile sidebar expansion and an explicit scroll-to-actions keep actions reachable even when chat settings are expanded. Rename remains an inline labeled form with keyboard cancellation. No dependencies, API calls or database operations were added.

Typecheck and scoped lint passed. A stronger menu-in-viewport regression caught mobile clipping, which was fixed; the four-language iPhone WebKit flow subsequently passed. Changes remain local in Draft for review.

### Sidebar search focus and scrollbar spacing

The auto-focused chat search field now uses an inset accent underline instead of the global offset focus outline, with explicit width constraints. Sidebar icon keyboard outlines stay inside the buttons. Added spacing and stable scrollbar gutters beside conversation messages and sidebar chat rows. Scoped lint passed; four-language iPhone WebKit regressions passed. Initial browser attempts hit the local captured-email throttle; only local test sign-in buckets were cleared, leaving AI limits untouched. No paid calls, merge or deployment.

### Scrollbar spacing and back-to-top visibility

Increased conversation scrollbar padding to 1.5rem and chat-list padding to 1rem. Back to top now renders only when the document is scrollable and the user has scrolled more than 200px. Passive scroll and resize listeners plus a body ResizeObserver update visibility and are cleaned up on unmount. Typecheck, scoped lint and focused desktop/iPhone WebKit browser tests passed. Local only; no paid AI calls.

### Sidebar closed by default

The chat sidebar now starts collapsed on page load. Existing clickable open/close controls have localized tooltips and expanded-state accessibility attributes. Closing the sidebar preserves chat content. Typecheck and scoped lint passed; the four-language iPhone WebKit flow verified the default and mouse/touch open-close actions. Local Draft only, no paid AI calls.

### Local admin AI usage budget and homepage wording

With explicit owner authorization, BRAIN_LOCAL_USAGE_BUDGET=true is enabled only in ignored .env.local. Local admins bypass pilot daily/monthly call caps but retain the Draft gate, burst cap, context/output caps and a transactionally reserved 10,000 estimated neurons/day budget. Production/public limits are unchanged. The opt-in rejects remote database URLs and is ignored outside APP_ENV=local.

Pricing checked 2026-10-16: Gemma 4 26B input $0.10/M tokens, output $0.30/M; Cloudflare allowance 10,000 neurons/day with $0.011/1000 neurons equivalent and UTC midnight reset. The estimate uses UTF-8 byte length as an input token upper estimate, 2048 template overhead, 512 output tokens, plus 20% margin. It is not provider telemetry or an account-wide free-spend guarantee; other apps can consume the same allowance. Failures/timeouts remain charged. Existing 20 pilot calls are conservatively carried forward at 350 estimated neurons each (7000 total), not reset. Pricing/model changes require revisiting this estimate. No real provider call was made for verification.

Unit tests cover environment/admin gates, remote-DB rejection, bounds and UTC reset. Isolated local PostgreSQL tests cover retained legacy usage, local override, exhaustion and rollback, alongside existing concurrent production-style caps and Draft checks. Typecheck and scoped lint passed. Homepage and metadata/subtitle translations now say in one place, without calm; sharing images regenerated. Still Draft, unmerged.

### Retrieval foundation validation

All 161 unit tests passed, including schema drift, private-context exclusion, definition-only/no-SQL answers, combined citation offsets, malformed plans, expired context, cancellation, one-attempt failure and missing-data preservation across all four languages. Typecheck and scoped lint passed. Real model routing for new definition intents has not been exercised; browser tests use mocked model replies. The package-script update triggered the expected supervisor shutdown; the local supervised preview was restarted. See BRAIN_RETRIEVAL_FOUNDATION.md for implemented versus planned scope.

Final browser verification: four-language iPhone WebKit and desktop flows passed, including visible accuracy notices. Desktop required clearing only the local captured-email test throttle before rerun. English sharing image was visually checked for text fit. No production deployment, paid embeddings or live-model routing verification was performed.

### Local model adapters — 16 October 2026

Local Ollama selected for admin testing; CPU embeddings are ready for retrieval experiments. Cloudflare remains explicitly selectable, OpenAI opt-in only. No automatic cloud fallback. Desktop/iPhone four-language tests passed with a real local-model response; 167 unit tests, typecheck, scoped lint and docs checks passed. Warm routing 9/9 smoke cases passed. Cross-language embedding review remains failed on Swedish-to-English (3/4), while native-language retrieval passed 4/4. This is not full RAG readiness. See ../LOCAL_AI_MODELS.md for setup, runtime hashes, timings and limits. Draft restored, cloud usage preserved, no paid calls/merge/deployment.

## Latest population clarification fix — 16 October 2026

Population tools now accept `latest` and resolve the newest published period for the selected municipalities inside the existing read-only transaction. The model does not invent the year. All selected municipalities use the same period; missing rows, missing prior-year values and absent publications remain unavailable. Weather continues to require an explicit year.

Local Qwen review (`scripts/brain-latest-review.ts`) passed the reported question and municipality-only follow-up in all four languages (8 routing cases). Read-only local SQL returned Jyväskylä 149,895 residents at 31 December 2025, net change 701 and growth 0.47%. Evidence: ignored `artifacts/brain-latest-review.log`. Unit suite: 170/170 passed, including absent publication and incomplete municipality coverage. No paid model calls, imports, merge or production changes. The separate multilingual retrieval limitation remains open.

## Common questions and follow-up review — 16 October 2026

Local-only changes: ordinary population questions without a year now default to the newest published period; historical weather still requests a year. Unknown municipality names ask for clarification rather than being classified as an unsupported topic. Routing instructions distinguish replacing a municipality from adding a comparison, and prefer the user's requested year over publication dates.

Added narrow validated follow-up guards: a year-only change retains the most recent answer's municipalities rather than resurrecting older places; an explicit latest request stays symbolic through subsequent questions unless the user supplies an explicit or relative year. History remains untrusted input to the same public allowlisted tools, never SQL or system instructions. No additional inference calls, retry loops, polling or cloud fallback.

Reproducible evaluations: `scripts/brain-conversation-review.ts` (80 English/Finnish/Swedish/Russian cases) and `scripts/brain-followup-sql-review.ts` (four actual four-turn conversations using local-model routing, local restricted SQL and real localized cited answers as history). Initial short-case baseline was 52/56; unknown-place responses were unhelpful. Real-answer tests then exposed discarded Finnish year context and old Swedish municipality carry-over; these drove the additional guards. These development cases are regression coverage, not a claim of universal model accuracy. Cross-language embedding quality remains a separate open issue. Nothing merged or deployed; no paid inference or production data access.

Final results: 80/80 routing cases and 16/16 real-answer conversation turns passed; 173/173 unit tests, scoped lint and typecheck passed. Warm routing averaged 499 ms (305–657 ms); this measures routing only, not total answer latency. Evidence: ignored `artifacts/brain-conversation-review.json`, `artifacts/brain-followup-sql-review.log`, `artifacts/brain-conversation-unit.log`, and `artifacts/brain-conversation-typecheck.log`. Remains local Draft for owner review.

## Reported definition-only answer — 16 October 2026

Owner still saw only the population definition for `what can you tell me about jyvaskyla population`. Standalone routing and authenticated requests to the running local `/api/search` returned the correct figures, both fresh and after a definition-only answer. Runtime settings confirmed Ollama/Qwen, not a cloud provider. The exact full browser state could not be inspected because browser access was denied; no claim of reproducing that complete state is made.

Closed the demonstrated contract gap with a narrow reviewed factual-question guard: recognized total-population question forms with one known municipality cannot remain a definition or generic clarification. They use the existing validated latest-population tool. Definitions, subgroups, unknown places and historical forms outside this narrow rule are not rewritten. Forced wrong-model-output tests cover English, Finnish, Swedish and Russian, so this regression does not depend on a favorable model response. Running API tests use captured local test-account authentication, stop before inference unless provider is Ollama, and never print tokens. Evidence: `artifacts/brain-api-reported-review.log`. Unit suite: 175 passed. No merge, production changes or paid inference.

## Place-only follow-up recovery — 16 October 2026

Owner's new wording omitted population: `what can you tell me about jyvaskyla`, after a definition-only answer. The running authenticated local API reproduced an incorrect clarification (not the exact definition-only UI response); initial explicit-population request returned numbers, confirming current server code. Added conservative context recovery for single-place overview forms: use the preceding user's explicit factual population request, skip repeated place-only follow-ups, and stop at an intervening different topic. Never use assistant definitions to infer the topic. Fresh place overviews misclassified as definitions now clarify instead.

Forced incorrect-plan tests pass in four languages. The running `/api/search` returns 149,895 residents at 31 December 2025 for both the initial question and the reported follow-up; evidence `artifacts/brain-api-reported-followup-after.log`. Unit suite 177/177 passed. No production changes, merge, paid calls or chat deletion. Prior saved answers are not rewritten.


## 16 October 2026 — generic local agent and security hardening

Local search now uses bounded planning, controlled tool execution and evidence review, including two-topic questions and explicit missing-data responses. Maximum three model decisions/four unique tools; each cloud call would require its existing shared reservation. Local Ollama evaluations passed 48 conversation turns and 16 capability checks across en/fi/sv/ru. The running API returned the correct Jyväskylä 2025 population for the reported question and follow-up.

Added validated history metadata, local request load shedding, slow-body cancellation and stricter source URLs. 190 unit tests and 12 multilingual local-model attack cases passed; restricted-role database denial/timeout rehearsal passed. See [security review and remaining public-launch gates](BRAIN_SECURITY.md). No merge, paid calls or production changes. Existing cross-language embedding retrieval gap remains separate and unresolved.
