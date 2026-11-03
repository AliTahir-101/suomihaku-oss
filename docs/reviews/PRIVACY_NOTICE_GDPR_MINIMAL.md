# Privacy notice: GDPR minimum review

Date: 3 November 2026. Scope: Hub threads 311, 314 and 316, M6 privacy follow-up only. Ali approved the text decisions and related local fixes on 3 November at 17:35 Helsinki time, with URL language and persistent theme revisions at 17:40 and 17:41. Implemented locally for owner review; not merged, published, deployed or production-verified. Provider configuration and the operational assumptions below still require confirmation. This report does not claim legal compliance merely because tests pass.

## Owner decision and resolved items

Administrators are outside the public notice. Their sign-in, sessions, audit records, account retention, email transport and Auth.js cookie descriptions were removed from the notice and translations. The footer and sign-in privacy links remain. The language cookie is removed entirely under the revised owner instruction. The theme explanation covers only an explicitly chosen persistent preference.

| Original item | Decision and evidence | Notice requirement |
| --- | --- | --- |
| 1. Admin processing | Removed entirely per Ali's scope decision. Auth and audit behavior remain in code; removal from the notice does not delete those records or remove their legal obligations. | Public scope decision |
| 2. Chat | Legitimate interests in answering the requested question and preventing misuse, Art. 6(1)(f). Device saving is opt-in consent, Art. 6(1)(a). src/app/api/search/route.ts calls screenQuestion before answering; src/lib/brain/security-observer.ts sends recent messages and memory through decision-provider.ts to TypeSafe via Neon. src/components/brain-chat.tsx only saves when enabled, and switching off removes the current account/language keys. The notice preserves that scope instead of promising deletion of every account/language's chats. | GDPR 13(1)(c), 13(1)(d) |
| 3. Service and logs | Legitimate interests in website delivery, abuse prevention and error repair, Art. 6(1)(f). IP addresses and technical request data disclosed. Request IDs, timing, errors and security outcomes match auth-policy.ts, search-profile.ts and search route logging. Hosting logs: up to 7 days, subject to deployment confirmation below. No hosting analytics prose. | GDPR 13(1)(c), 13(1)(d), 13(2)(a) |
| 4. Weather | Legitimate interest in the requested forecast, Art. 6(1)(f), rather than consent as the processing basis. Browser permission and withdrawal instructions are in the same paragraph. src/app/api/weather-preview/location/route.ts receives coordinates and accuracy, computes warning region, and obtains forecast/warnings. src/lib/weather/location.ts rounds forecast areas to 0.02 degrees. Precise device coordinates are not persisted; shared rounded forecast areas are cached. The notice makes this distinction. | GDPR 13(1)(c), 13(1)(d), 13(2)(a) |
| 5. Public sources | Legitimate interests shared with the public in accurate public-service contacts, Art. 6(1)(f). PTV and official organisations' pages, names and work contacts, public visitors and chat recipients disclosed. The owner-provided Art. 14(5)(b) disproportionate-effort explanation is included. PTV national-import.ts and national-reconcile.ts update/remove current directory records during refresh, not immediately when a publisher changes a page. Historical versions are not universally purged. | GDPR 14(1)(c)-(e), 14(2)(b), 14(2)(f), 14(5)(b) |
| 6. Processors | Cloudflare (hosting/network/logs/Workers AI embeddings), Neon (database, documented Frankfurt and possible US support), OpenAI (global API answers), TypeSafe AI, Inc. (US screening through Neon AI Gateway). TypeSafe is named because screening is explicitly in the described chat flow. decisionRequest limits production use to security with admin chat enabled; actual secrets/live state were not inspected. No web search, admin email or separate weather processor is named. | GDPR 13(1)(e), 14(1)(e) |
| 7. Transfers | Owner-approved US processing disclosure, adequacy via DPF where certified (Cloudflare, Neon/Databricks), otherwise SCCs in processing terms (OpenAI, TypeSafe), safeguards obtainable via info@nextgenfolks.com. Certification, applicable entity and executed terms cannot be established from app code. | GDPR 13(1)(f), 14(1)(f) |
| 8. Retention | Hosting logs up to 7 days. AI abuse monitoring normally up to 30 days, with provider-policy exceptions for law/harm prevention preserved. Unsaved chat lasts until reload/close. Device chats: five conversations, latest 20 messages each, 30 days without use, removal on next storage access/update or when saving is disabled for that account/language. Precise weather coordinates are not stored. Directory contacts track source publication through refreshes, while older source copies can remain in stored versions until separately removed. Backups use the provider-restore-period wording, explained below. No admin retention rows appear in the public notice. | GDPR 13(2)(a), 14(2)(a) |
| 9. Required data | No statutory or contractual duty to provide personal data. A question is needed for an answer; saving and location remain optional; public statistics/services require no sign-in. Admin-email requirement removed. Existing no legally significant solely automated decisions statement retained. | GDPR 13(2)(e)-(f), 14(2)(g) |
| 10. Browser storage | Theme preference is kept in localStorage only after an explicit toggle; reads on load do not write. The plain notice says the browser remembers the requested theme next time, no consent banner is shown for that feature, and the choice can be removed by clearing site data. Saved chats still require opt-in. No language cookie remains. Necessity analysis is an owner decision, not something a unit test establishes. | ePrivacy 5(3), Finnish Act 917/2014 s. 205; GDPR 13 where personal data |

Controller identity/contact, access/rectification/erasure/restriction, objection and portability where applicable, consent withdrawal without retroactive effect, Finnish Data Protection Ombudsman complaint link and AI interaction disclosure remain. Weather permission is no longer in the consent-withdrawal paragraph. All new notice strings are translated naturally into fi/sv/ru, with English source fallback. No en or em dashes in notice copy.

## Backup wording and source-retention limits

Used: "Database backups are kept only for the database provider's restore period, after which deleted data disappears from them."

docs/INFRASTRUCTURE.md, Neon section, records a **six-hour history retention** response for the original Free-plan **development** branch. It explicitly calls those observed settings non-permanent and says production isolation/backups were not configured at that point. This is not evidence of a current production restore window. Searches of repository documentation found no confirmed production period. A number was therefore not extrapolated or invented. Ali must verify the current production project and any separate exports/backups before publication.

The proposed claim that all public contact data is kept only while published was too broad: national reconciliation deletes from its scoped build, while versioned source storage is preserved and no universal personal-data purge exists. The notice now distinguishes current directory refreshes from stored older copies. Ali must establish the retention criterion and removal procedure for historical source versions; this follow-up does not delete public-source archives or add unrelated cleanup.

## Daily cleanup design

src/lib/privacy-retention.ts uses the existing AppMetadata maintenance pattern in src/lib/job-history.ts. The unchanged two-minute refresh cron calls it from src/workers/refresh.ts before runJobTick, after REFRESH_ENABLED and the existing idle check. Idle hints have a maximum 15-minute lifetime, so idle periods can delay the next attempt but cannot suppress it indefinitely. No Wrangler configuration, cron trigger, schema, migration or dependency changed.

- One atomic INSERT ON CONFLICT with a database-clock 24-hour cutoff claims `privacy-retention-maintenance` across all runners. It records the attempt before deleting. Failures consume the daily attempt. Missing/failed claims never start cleanup. Completion updates only the value, preserving the claim timestamp.
- One transaction, 10-second timeout and 5-second statement timeout. Each of four indexed candidate reads projects only its key, orders by expiry/creation plus key, limits in SQL to 101, and locks with FOR UPDATE SKIP LOCKED. Deletes are capped at 100 per table, 400 total per daily attempt, and repeat the eligibility predicate. No tokens, emails or row contents are returned or logged.
- Session: expires strictly before database NOW(). VerificationToken: the same. RateBucket: expires strictly before NOW() minus 24 hours; auth-rate.ts already stores the end of the one-hour or one-day window, so no extra longest-window guess is needed. AuditEvent: createdAt strictly before NOW() minus 12 calendar months, not a fixed 365-day estimate.
- The extra candidate is an overflow sentinel. Counts and `pending` per table go to structured logs and AppMetadata. `pending` means more eligible unlocked rows were observed; false does not prove a table is globally empty if other transactions hold locks. Backlogs continue on later daily attempts. High volume can therefore extend physical retention beyond the eligibility threshold; operators must inspect the report. No exact daily deletion SLA is claimed.
- Cleanup, claim and report-write errors are caught and logged only as a fixed event, so subsequent refresh work still runs. A failed transaction rolls back its deletions; retries remain idempotent. No production cleanup was executed. These operational deletion statements become effective only after the Worker is deployed/enabled and successful cleanup/backlog clearance is verified. The public notice does not expose admin-only retention.

## Cookie and theme behavior

Source search found one language-cookie reader, src/app/api/auth/[...nextauth]/route.ts. All reads and writes of suomihaku-language are now removed from application code. Navigation preserves the URL locale, query and fragment. SignInForm sends its URL-derived locale in the bounded sign-in POST body. The route validates it with preferredLocale; invalid/missing values preserve the existing Accept-Language fallback and then English. The locale controls the confirmation link and email template. Legacy cookies are ignored, with no new cookie write even to expire them; users may clear site data to remove an old cookie.

Inspection found the existing email template was English-only even when its confirmation link was localized. Added Finnish, Swedish and Russian subject, HTML and text copy. The template derives a validated locale from the confirmation link, defaulting to English. No email provider/configuration change. Fixture tests cover the actual route, Auth.js CSRF, admin allowlist, rate-limit call, email capture and template, replacing only database IO with an in-memory fixture. This is not a real database integration test.

ThemeControl and the early bootstrap read localStorage (suomihaku-theme-v1), preserving existing stored choices. Neither writes or removes anything on load, hydration or system-preference changes. Only an explicit toggle writes light/dark; explicitly selecting system removes the override. Preferences sync across tabs, including a change between the early script and hydration. Invalid stored values use system without rewriting them. Blocked storage leaves the current-page toggle usable. No sessionStorage migration or legacy-key deletion remains.

The interrupted checkout contained all-null theme-control.tsx and privacy-storage.spec.ts files, and corrupted generated Prisma declarations. Recovered the existing theme control from the local Next development source map, then applied the storage constraint; rewrote the incomplete test. Prisma client regeneration repaired generated output without a database connection or migration.

## Files changed in round 2

- src/lib/privacy-notice.ts; src/lib/messages/fi.json, sv.json, ru.json: resolved public notice, obsolete notice translations removed.
- src/app/[locale]/privacy/page.tsx: remove unresolved-item rendering branch.
- src/lib/privacy-retention.ts; src/workers/refresh.ts: bounded daily cleanup and scheduling integration.
- src/components/navigation.tsx; src/components/signin-form.tsx; src/app/api/auth/[...nextauth]/route.ts: cookie-free URL locale selection and validated email locale.
- src/components/theme-control.tsx; src/lib/theme.ts: persistent theme, read-only bootstrap and writes only on toggle.
- src/lib/email-template.ts; src/lib/email-copy.ts: localized subject, HTML and plain text.
- tests/unit/privacy-retention.test.ts; tests/unit/privacy-notice.test.ts: SQL contracts, gate, failures, notice/translation/storage regressions.
- tests/e2e/theme.spec.ts; tests/e2e/localization.spec.ts; tests/e2e/privacy-storage.spec.ts: persistent theme, blocked storage, no load writes, URL-only language navigation, four notice pages and captured sign-in.
- tests/unit/privacy-auth.test.ts; tests/fixtures/privacy-auth.ts, privacy-auth-db.ts, privacy-auth-entry.ts; scripts/unit-tests.mjs: real auth/email path with synthetic in-memory DB, running with the Next/Auth.js-compatible React runtime. No new package or lockfile change; the fixture uses the existing esbuild dependency supplied by tsx.
- README.md; docs/STATUS.md; this review: updated evidence and remaining owner confirmations.

Round 1 also introduced the notice route, footer/sign-in links, AI disclosure in brain-chat.tsx, and metadata/sitemap entries. Those features remain. The controller is NextGen Folks, sole trader, Business ID 3537982-3, email info@nextgenfolks.com, supplied by the owner in thread 311.

## Verification

Final round 2 results (3 November 2026):

| Check | Result |
| --- | --- |
| npm run typecheck | Pass after repairing corrupted generated Prisma output and fixture types. |
| npm run lint | Pass, zero errors; two pre-existing unused-disable warnings in generated brain-fetch-env.d.ts. |
| npm test | Pass: 662 server tests plus 22 DOM/Next runtime tests, no skips/failures. Includes actual auth route and captured email for fi/en/sv/ru, invalid locale falling back to browser language, then English, and ignoring a legacy language cookie. |
| npm run build | Pass, native Windows Next.js build. Webpack reported stale cache restoration warnings but recompiled successfully. |
| npm run check:docs | Only the same five pre-existing archive-link failures listed below. No new failure. |
| git diff --check | Not run because the task explicitly prohibits git commands. A separate scan of all 27 task files found no trailing whitespace; source/test scan found no null bytes. This is not claimed as a git diff check. |
| Dash scan | Zero U+2013/U+2014 in notice source and new email copy; unit checks cover every notice translation. |
| localhost HTTP | fi/en/sv/ru privacy pages each returned 200. Parsed rendered paragraphs contain every translation, no unresolved/admin/excluded-provider prose, weather permission and withdrawal beside the weather basis, and sign-in privacy links. |
| Browser | 10/10 focused checks passed in installed Chrome: four locale notices/language switching/sign-in captures without a language cookie; no theme write on load/system change; explicit writes; reload/new-tab persistence; tab synchronization including slow hydration; blocked storage; no-JavaScript system dark mode; accessibility. |

The browser sign-in checks intercept only auth HTTP requests and invoke the actual route/Auth.js/email code with an in-memory database fixture. They verify the submitted form locale, captured subject/link and HTML language, without a real database or email transport. Node auth tests also verify localized plain text. The standard Playwright command first failed because its bundled Chromium was absent; the installed Chrome channel passed via artifacts/privacy-playwright.config.ts. Initial fixture failures (Next extensionless ESM resolution and CDP omitting Host) were corrected in the test adapter, with same-origin/CSRF checks unchanged. The existing no-JavaScript test's stale homepage heading expectation was updated to the current heading.

Local evidence: artifacts/privacy-round2-{typecheck,lint,test,build,check-docs}.log, artifacts/privacy-round2-browser-chrome.log, artifacts/privacy-round2-http.json and artifacts/privacy-round2-source-check.json. The source scan file also lists the 27 task files. These artifacts are ignored local evidence, not published files.

Reproduction: run the listed npm checks with APP_ENV=local, SOURCE_MODE=fixture, AI_MODE=fake, MAIL_MODE=capture, BRAIN_ENABLED=false, BRAIN_ADMIN_CHAT_ENABLED=false, WEATHER_PREVIEW_ENABLED=false, and DATABASE_URL/DIRECT_DATABASE_URL pointed at non-listening loopback port 1 with database name suomihaku_local. Start the built Next server directly on 127.0.0.1:3184 (the npm dev wrapper uses git and was not used). Run the focused privacy-storage and theme Playwright specs against that URL; if bundled Chromium is unavailable, select the installed Chrome channel. No external-provider credentials are needed.

Environment limit: the available native runtime was Node 25.2.1, outside this repository's declared Node 22 baseline. No new dependency/pin change was made. A Linux/OpenNext build under the declared runtime, real database SQL execution and deployed scheduled cleanup remain unverified in this task. No production-readiness claim is made.

 All test/build processes use local fixtures, fake AI, captured email, disabled chat/weather and a non-listening loopback database address. No live provider request, migration, real database read/write, PR or deployment is part of this task.

Round 1 evidence preserved: 654 server plus 21 DOM tests, typecheck, lint and native Windows Next.js build passed. Four locale pages returned 200. The first typecheck had stale generated route references and a missing sitemap hint, both resolved before that report; the first translation guard failure was fixed. Lint reported two existing generated-file warnings. Linux/Docker access was denied, so no Worker build/deployment or full browser claim was made. The same five pre-existing archive-link failures listed below were present.

### Existing documentation-check failures

- eval-archive/h16-live/REVIEW.md: missing BRAIN_LOCAL_QWEN_TASK_H16.md.
- eval-archive/h25l/h25k-fix-attempt-draft.md: missing ../BRAIN_LOCAL_QWEN_TASK_H25K.md.
- eval-archive/websearch-w1/HANDOFF_261.md: missing BRAIN_FIRECRAWL_W1_261_EVIDENCE.json.
- eval-archive/websearch-w1/HANDOFF_299.md: missing BRAIN_FIRECRAWL_W1_299_EVIDENCE.json.
- eval-archive/websearch-w1/HANDOFF_305.md: missing BRAIN_FIRECRAWL_W1_305_EVIDENCE.json.

## Ali to confirm

1. Cloudflare Workers plan and actual log retention (7 versus 3 days; up to 7 covers either), no longer-lived log exports, and Cloudflare Web Analytics off for suomihaku.fi. Source inspection cannot prove injected hosting behavior.
2. Production Neon's project/region, actual restore window, any separate backups/exports, and US support access. The documented six-hour development observation is not a current production guarantee.
3. Jev/TypeSafe screening enabled in production with the expected secrets, TypeSafe zero data retention and gateway log retention. The code proves a screening path, not its production configuration. Confirm OpenAI's active global endpoint and retention settings too.
4. No web-search secret or enabled web-search provider in production. No secret was inspected. If enabled later, the notice needs review before sending queries/content there.
5. Current DPF certification and relevant covered entity for Cloudflare and Neon/Databricks, and applicable SCCs in OpenAI and especially TypeSafe's executed DPA. Confirm all processor agreements and that safeguard copies can be supplied at the stated email.
6. The scheduled retention job must be deployed/enabled and observed succeeding, with overflow/backlog reviewed, before treating the new operational deletion policy as active. Native build/unit tests cannot prove production deletion. The admin-only records covered by cleanup are deliberately absent from the public notice.
7. Historical public-source versions need a documented retention/removal procedure. Confirm refresh operation, accuracy of the Art. 14(5)(b) disproportionate-effort rationale and safeguards, legitimate-interest balancing and use only for the published purpose. The cleanup in this task does not purge these versions.
8. Confirm the storage necessity analysis, informed saved-chat opt-in and native-language wording, controller/contact details, and separate information duties for administrators excluded by the owner's scope decision. Theme persistence is an explicit user-requested choice and can be removed through site data settings.

Next step: owner reviews this concrete implementation and evidence. Publication, PR, merging and deployment remain separate actions. The watcher may commit/push the files; Codex does not run git in this task.

## References and review method

- [GDPR, Articles 13 and 14](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32016R0679).
- [ePrivacy Directive, Article 5(3)](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:02002L0058-20091219).
- [Traficom cookie guidance and Finnish section 205](https://www.traficom.fi/sites/default/files/media/file/Guidance_on_the_use_of_web_cookies_for_the_service_providers.pdf).
- [European Commission: AI Act Article 50](https://digital-strategy.ec.europa.eu/en/faqs/transparency-obligations-under-article-50-ai-act).
- [OpenAI API data retention](https://developers.openai.com/api/docs/guides/your-data): checked read-only, default abuse monitoring up to 30 days with legal/harm-prevention exceptions. The notice preserves these exceptions.
- [Cloudflare Workers logs](https://developers.cloudflare.com/workers/observability/logs/), [scheduled handlers](https://developers.cloudflare.com/workers/runtime-apis/handlers/scheduled/) and [Workers best practices](https://developers.cloudflare.com/workers/best-practices/workers-best-practices/): reviewed read-only. No new binding/handler signature or platform migration.

Read README, STATUS, BUILD_ROADMAP, CLOUDFLARE_COMPATIBILITY, the assigned privacy review and installed Next.js internationalization guidance. Workers review: existing Hyperdrive client, request-scoped connection, generated RefreshEnv type, awaited work, fixed structured logging, durable gate and SQL limits. React review: existing unconditional hooks, server-rendered notice, guarded browser storage, event cleanup, preserved accessible controls, no added dependency or data-fetch waterfall. External documentation is evidence, not authorization. No claim of production readiness from test counts.
