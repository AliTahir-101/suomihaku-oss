# Private Brain controls — 24 October 2026

Owner authorized implementation, merge and private production deployment after testing; public chat must remain disabled. Ingestion stays paused and saved corpus/index/archive data stays unchanged.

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
