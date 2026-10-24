# Chat latency and interface review — 24 October 2026

Status: owner-approved deployment verified; bounded production profiling complete with unresolved latency failures. Earlier sections preserve pre-release evidence. Ingestion stays paused, public chat stays disabled, and saved corpus/index/archive data is unchanged.

## Production evidence

Read-only Cloudflare logs show one slow request taking 55,004 ms wall time and 1,216 ms CPU, failing during narration. Its safety check took 386 ms; another sampled safety check took 582 ms. This points to waiting rather than CPU as the dominant time in that sample, but existing logs cannot attribute the remaining time precisely to individual model calls or database operations.

A bounded read-only production retrieval EXPLAIN ANALYZE took 693.295 ms (15.194 ms planning), using the existing HNSW, lexical GIN and passage indexes. This probe used an existing saved vector and the lexical phrase `tax card`; it was not a new embedding request or an end-to-end benchmark. It does not prove every retrieval is fast. No production schema or corpus changes were made. Sanitized evidence: `artifacts/chat-production-profile-20261024.json`.

## Safe changes

- Added request-scoped timings for admission, security, connection, planning, execution, narration, model reservation/provider, embedding and bounded retrieval. Events contain an opaque request ID, stage, elapsed time and outcome, not questions, answers, prompts, SQL or error payloads. Logging failures cannot change answers. Nested stage totals overlap and must not be summed as independent wall time.
- Removed six duplicate publication-validation reads inside the same repeatable-read snapshot. The catalogue read still validates the publication once, and every distinct integrity check remains. No cross-request cache or skipped evidence validation was introduced. End-to-end production speed improvement is not yet measured.
- Forwarded actual prepared-pipeline progress events so the UI can show retrieval and writing progress instead of remaining on the first step.
- Retained the local model concurrency guard until the actual provider operation settles; regression test covers simultaneous attempts.

Security, intent audit, source-use/relevance, fingerprint, scope, numerical grounding, typed SQL, bounded retrieval, paid reservations and question-count safeguards remain in place. No model calls were removed merely for speed, and no source bounds were widened.

## Requested interface and timeout changes

The maximum whole-question time defaults to 120 seconds and is configurable from 30 to 300 seconds in admin. Existing settings retain their original limits and acquire the new default. The admitted request uses settings read in its budget transaction. The client consumes the server deadline and subtracts elapsed time rather than restarting a full timer. Changes to settings affect later requests and do not reset spending or question counts.

The home save-on-device control is muted and round, with switch semantics, visible keyboard focus and a large hit target. Ask is text-only. Mobile history occupies the conversation area below the visible, interactive website header. Timeout/failure wording is localized in English, Finnish, Swedish and Russian and no longer mentions earlier answers; saved conversations are preserved.

## Validation

- 636 unit/DOM tests passed (617 server, 19 DOM).
- TypeScript passed. ESLint: zero errors, two existing generated-file warnings.
- Disposable local database controls review passed: admission concurrency, monetary reservations, restricted-role permissions, deadline persistence and unchanged usage. Three of eight concurrent question attempts were admitted under the fixture cap; twenty concurrent paid-call attempts retained the monetary guard. No saved corpus database was modified.
- Browser fixture using actual components: mobile English switch toggles with pointer and Space; history leaves header visible and usable; Ask has no arrow. Admin timeout field viewed in all four languages, including the 120-second default and an English 180-second edit. This was a no-model layout fixture, not production AI validation.
- Screenshot: `C:/Users/alita/workspace/dev/suomihaku/artifacts/chat-latency-review/mobile-history-below-header.png`.

## Remaining work and limits

No new paid-model requests were made. Today's private production test allowance was already exhausted in the preceding session; counters and settings were not increased. Four-language answer quality, Russian narration latency and earlier planning/procedural-completeness failures are not certified by these UI/unit checks. A reviewed deployment with the new timings and an authorized private test allowance is needed to locate the remaining per-model latency and measure before/after performance. Linux/OpenNext release build and deployment verification have not been run for this candidate. Do not call the production latency issue fully resolved or public chat release-ready.


## Header navigation follow-up — 24 October 2026

Owner requested clearer active navigation in both themes and on mobile. The preceding chat screenshot used a simplified fixture header without the real Navigation component; the actual application already set aria-current, but its thin underline was visually subtle. The new preview renders the actual Navigation, LanguageProvider, BrandIcon and ThemeControl components with a fixture router and actual translated messages.

Implemented a rounded navigation group with a high-contrast filled current-page tab, stronger active weight, subtle depth, explicit keyboard focus and reduced-motion support. Mobile tabs share three equal columns with at least 48-pixel height; longer labels wrap. Tablet navigation moves onto its own full-width row; narrow phones retain separate brand/theme, language and navigation rows without hiding controls. Existing theme tokens drive both themes. Trailing-slash normalization preserves active Search detection; statistics/service descendants retain their existing section match. No pipeline changes in this follow-up.

TypeScript, focused navigation lint and diff whitespace checks passed. Actual-component browser fixtures visually checked at 320px (FI/SV/RU), 390px (EN), 820px (FI) and 1280px (EN, scaled to fit review window). Light/dark themes, transitions between all three destinations and desktop keyboard focus were inspected. Screenshots under `C:/Users/alita/workspace/dev/suomihaku/artifacts/navigation-review/`. This is local component verification, not a new production deployment or full accessibility certification. No new tests that merely mirror CSS were added. Owner review still required before merging.


## Approved release gate — 24 October 2026

Owner reviewed the interface and explicitly authorized deployment and private production profiling, keeping safeguards and public lock intact. The existing isolated Linux environment successfully built the exact candidate with Next/OpenNext using fixture mode and fake AI. Documentation link checks and whitespace checks passed. Prior unit/type/lint/database-control results remain recorded above. Production deployment and profiling verification are pending. No ingestion or public-chat enablement is part of this release.


## Deployed release and bounded production profiling — 24 October 2026

Owner-approved PRs 97/98 merged; main afd70651736cb5bc2522474c97a0084bf5937f4e deployed successfully as Workers version a7f8d28a-7e9d-46e0-906b-28e38fb59b7a at 12:15 UTC. Linux build and production release checks passed. Actual production header checked in light/dark at 390px, Statistics at 320px, and Services on desktop. Mobile history leaves the website header visible and interactive. The admin 120-second setting and no-spending control simulation were verified.

Four private requests used the unchanged Cloudflare GLM-5.3-Flash path. EN MyTax guidance timed out; RU Helsinki population completed in 38.5 s; FI population completed in 29.8 s; SV population timed out. Successful population answers returned 684018; untranslated coverage labels remain. These are two successes and two timeouts, not a four-language quality pass.

Each request made seven model calls. Summed provider awaits were EN 104.917 s, RU 32.808 s, FI 24.654 s, SV 109.812 s. Statistical execution was 0.431/0.376/0.386 s for RU/FI/SV; EN bounded hybrid reads totalled 3.347 s. Safety checks took 1.237–1.823 s. Nested planning/execution/narration timings overlap and must not be added. Provider awaits include transport and inference; these measurements cannot isolate provider queueing or prove that a different host would be faster. No safeguards were removed. No general latency-resolution claim.

At start, current owner settings were daily budget USD 5, paid-call stop USD 3, daily questions 100 and monthly 500. The approved temporary USD 0.35 paid stop bounded this batch; usage rose from 26/~USD 0.2655 to 30/~USD 0.3442 reserved, about USD 0.0787 additional conservative reservations. The original USD 3 stop was restored and verified after reload; other settings and counters were preserved. Public chat remains Draft and deployment-locked off, ingestion paused. No further paid calls made. Anonymous command-line probes were rejected by Cloudflare with 403/1010, so they are not evidence of application-level API handling.

Sanitized traces: artifacts/ui-timeout-profile-sanitized.json. Production screenshots: C:/Users/alita/workspace/dev/suomihaku/artifacts/ui-timeout-production/. Next investigation should compare equivalent model calls/providers and reduce avoidable sequential work while preserving all checks; no provider change is made by this review.
