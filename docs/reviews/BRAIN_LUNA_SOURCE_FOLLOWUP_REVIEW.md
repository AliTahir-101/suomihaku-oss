# Luna source selection and follow-up review — 24 October 2026

Status: changes implemented; source quality remains incomplete and thinking validation stopped at the disk reserve. No production switch, merge, deployment, public activation or ingestion resume.

## Changes

- Saved-source retrieval compares current-task fit across the bounded shortlist before verifying a source. It no longer accepts the first vector-ranked page merely because it is related. The existing maximum of two verified alternatives, deadlines, privacy filter, source-use policy, fingerprint checks and exact approved-passage boundary remain.
- Source judgements now have a mandatory applicability classification. Code rejects unknown, conflicting or unestablished applicability even if the model simultaneously marks the passage relevant. A broad individual audience does not establish the prerequisites of a specialized procedure. Shared scope checks also apply to the prepared-source path, although that production path was not exercised here.
- Earlier cities are available to the executable planner only when the current request names them or an exact retained user-history quotation names them. A previous plan alone cannot add a superseded city. An explicitly retained comparison city remains available. The original question and independent intent audit are preserved.
- No question-specific answers, source URL exceptions, expected figures or persona matching were added to application code. New deterministic tests cover replaced/retained cities across four languages and conflicting/missing applicability verdicts.

## Evidence and scope

The diagnostic replay is preserved at artifacts/luna-source-diagnostic-v4. It reproduced the foreign-resident form mismatch; the Swedish replacement-city failure did not reproduce on that one replay. The guarded correction addresses the earlier failure mechanism rather than claiming determinism from one successful replay.

The no-thinking candidate is frozen at artifacts/luna-source-review-v5. It completed 16 localized executions: two two-turn conversations in English, Finnish, Swedish and Russian (four semantic turns, not 16 independent questions). All eight population requests/follow-ups returned the saved figures for the intended city and year. The Swedish follow-up returned Tampere only. Initial tax guidance remained brief and partial. No foreign-resident form was selected, but all four tax follow-ups remained incomplete: EN/SV gave limited-evidence answers; FI/RU fell back after unchanged answer checks rejected drafts. These are not quality passes. Selection still sometimes accepts topical or narrow partial material, so broad source-matching reliability is not established.

The private backend uses the saved local corpus and local embeddings, Luna planning/selection/narration, and the typed local statistical tools. It does not exercise production Qwen retrieval/prepared generations, ingress security, authentication or browser delivery. The same fixtures are development replays, not an independent holdout. Legal/factual and native-language certification remains outstanding.

All 643 unit tests passed (624 server and 19 DOM), TypeScript and scoped ESLint passed. Existing source, numerical, schema, scope and safety checks were not removed. All corpus/index/archive data and timestamps are preserved. Ingestion and persona automations remain paused.

## Thinking comparison

Owner requested a thinking-enabled comparison during the no-thinking run. The candidate was kept unchanged. Low thinking is isolated in a private runner; the application's default configuration is unchanged. The first compatibility smoke was rejected before any question executed and its reservation is retained. The next runner removes the temperature parameter as required by official OpenAI guidance for reasoning mode, retains strict structured output/store=false, and reserves an additional 922 microdollars per call for the increased 2,048-token completion ceiling (including reasoning), with the same 115-second turn deadline, 12-call cap and five-GiB disk reserve. Non-thinking used 512 completion tokens and temperature zero. Thus this is a practical configuration comparison, not a controlled effort-only experiment.

Official configuration reference: https://developers.openai.com/api/docs/guides/deployment-checklist
Model reference: https://developers.openai.com/api/docs/models/gpt-6-luna

### Measured results and storage stop

| Same 12 EN/FI/SV turns | Thinking off | Low thinking |
| --- | --- | --- |
| Median elapsed per attempted question | 13.12 s | 26.26 s |
| Range | 7.05–23.20 s | 11.94–49.76 s |
| Model calls | 86 | 80 |
| Reported reasoning tokens | 0 | 6,954 |
| Planning failures | 0 | 1 |

The low-thinking run completed 12 of 16 attempted turns, then the unchanged disk guard stopped it before Russian began. Free C: space was 3,671,789,568 bytes (about 3.42 GiB), below the five-GiB reserve. No evaluator/importer remains active. Existing output and frozen code/runner hashes are preserved; no data or archives were removed. The four remaining Russian turns are untested in thinking mode. The full non-thinking run completed all 16 turns, median 13.12 s, range 7.05–23.20 s, 114 calls.

Low thinking retained the correct Swedish replacement city/year but did not solve tax preparation coverage. EN had an additional planning failure: independent audit resurrected the previous city as an unmapped need, disagreed with the correctly resolved request and exhausted the bounded repair. FI/SV tax follow-ups gave limited-evidence answers; EN tax follow-up fell back after the unchanged verifier rejected drafts. Low thinking therefore has no demonstrated quality advantage in this sample, and approximately doubled median elapsed time. This is an incomplete, sequential local comparison with different completion allowances/temperature settings and possible cache effects, not a production benchmark.

Shared comparison ledger after all attempts: limit USD 1.00, reserved USD 0.720169, requests 376. Remaining allocation USD 0.279831. Prior allocation USD 8.35 plus comparison reservations totals USD 9.070169 conservatively; reserving the entire comparison allocation still bounds the task at USD 9.35, below USD 10. Reservations include failed probes and are not invoices; no usage was reset/refunded. This turn added USD 0.454121 in reservations. Both automations remain PAUSED, public chat remains disabled and no production/provider settings were changed.

Resume only after restoring the five-GiB reserve, checking no evaluator is active, and verifying frozen candidate/fixture hashes. Run the remaining Russian conversations under new unique attempt paths referencing this snapshot; do not rerun saved turns or overwrite results. The original runner is intentionally not safe to blindly rerun into its existing directory. Do not call this a complete four-language thinking validation. Owner review is required before any production switch.

Evidence: artifacts/luna-source-review-v5/summary.json, artifacts/luna-source-thinking-v6/summary.json and comparison.json. Frozen code hashes still match. All 643 unit tests, typecheck, scoped lint and whitespace checks passed; 168 Markdown files passed documentation checks. An exact credential scan across 766 source/artifact files found zero matches. No broad accuracy or release-readiness claim is warranted.

## Completed Russian continuation and safe cache cleanup — 24 October 2026

This update supersedes the storage-blocked status above; the original run and stop checkpoint remain unchanged. At the start of this continuation C: already had about 7.29 GiB free, for reasons not established here. Removed only the verified non-symlink `.next/cache` directory in this worktree, after checking for active build/review processes: 510,239,247 bytes (486.60 MiB) of regenerable Next.js cache. Free space increased from 7,821,901,824 to 8,332,156,928 bytes. No corpus, indexes, models, checkpoints, exports, frozen candidates or prior test results were removed. No other cleanup was needed.

Verified all parent candidate/runner hashes, then created a Russian-only continuation under artifacts/luna-source-thinking-v6-ru. Initial launch lacked the server runtime condition and failed before executing or reserving model work; corrected the invocation without modifying application code. Two population turns succeeded. Both guidance attempts failed at SAVED_SOURCE_CANDIDATES because the existing local Ollama embedding server was not running. These infrastructure failures are preserved, not scored as model/source failures or successful abstentions. Restarted the existing portable runtime on loopback with cloud disabled, preserving previous logs via unique new filenames. Verified the exact embeddinggemma revision against the frozen corpus and a 768-dimensional response. No model download or re-embedding occurred.

Retried only the two affected guidance turns under artifacts/luna-source-thinking-v6-ru-tax-retry, with fresh attempt paths, unchanged candidate/fixtures/checks, 115-second deadlines, 12-call ceilings and the five-GiB reserve. No repeated population or EN/FI/SV turns. Both complete; local settings are unchanged. There are 18 total thinking question attempts including the two preserved infrastructure failures, with 16 paired completed attempts after the documented retries.

| Final paired results | Thinking off | Low thinking |
| --- | --- | --- |
| All four languages: turns | 16 | 16 |
| Median question elapsed | 13.12 s | 24.10 s |
| Range | 7.05–23.20 s | 11.44–49.76 s |
| Model calls, paired turns only | 114 | 108 |
| Reported reasoning tokens | 0 | 8,658 |
| Russian median, four paired turns | 16.49 s | 17.80 s |

Russian thinking results: Helsinki population 684,018 for 2024 in 11.44 s, then Tampere only 260,180 for the same year in 16.36 s; figures match the saved typed statistical output. Initial tax guidance in 19.24 s remains a brief MyTax outline. The 26.22-second preparation follow-up selected a Form 5010e passage that mixes MyTax and paper enclosures, and unchanged answer checks withheld the drafts; the user sees a source-review fallback. This is still a source applicability/coverage and narration gap, not a completed answer. No foreign-resident Form 5042 was selected. Russian population follow-up works in this replay; tax follow-up remains unresolved. Native fluency and specialist factual certification remain unverified.

Thinking has not demonstrated a quality advantage in this small repeated sample. Its median across languages is about 84% longer; the earlier English planning failure and all tax follow-up gaps remain. Russian alone is only about 8% slower on the paired median; that does not establish general latency. The larger thinking output allowance, temperature differences, sequential timing/cache effects and infrastructure retries prevent a controlled effort-only or production-performance claim. No additional tuning or paid runs were started after this review.

Final shared comparison reservations USD 0.816029 / 1.00 across 413 provider requests, including compatibility probes and failures. This continuation added USD 0.095860. Prior allocation USD 8.35 plus reservations = USD 9.166029 conservatively; full allocated ceiling stays USD 9.35 below USD 10. No budget or usage reset. Both ingestion and persona automations remain PAUSED. Public chat, production model/configuration, saved source dates and source safeguards remain unchanged. No merge or deployment; owner review required before switching production.

Evidence: artifacts/luna-source-thinking-v6-ru/cleanup.json, freeze.json, summary.json and preserved failures; artifacts/luna-source-thinking-v6-ru-tax-retry/freeze.json, summary.json, comparison.json and actual answer traces. Original 12-turn thinking checkpoint and all 16 no-thinking results are retained. Prior 643 unit-test/type/lint results still apply to the unchanged candidate; only review runners and documentation changed in this continuation.

## Owner-approved private production release — 24 October 2026

Owner selected Luna without thinking and explicitly authorized production deployment for private testing. The production configuration now selects openai with BRAIN_OPENAI_ENABLED=true; the provider pins gpt-6-luna, reasoning_effort=none, store=false and the existing strict output bounds. Qwen embedding revision, prepared corpus/preparation IDs, Jev security screening, server-side spending/source checks, 120-second admin timeout and public lock remain unchanged. Existing OpenAI key installed as an encrypted Worker secret through non-echoing stdin; no key added to source or artifacts.

Release validation: 644 unit tests, TypeScript and full lint pass (two pre-existing generated-file warnings); production dependency audit has zero findings. Isolated Linux/OpenNext bundle succeeds after replacing a parent dependency symlink with local hard links; initial packaging failure is preserved. Disposable-database integration checks also pass, including bounded reads, failure preservation and pgvector. Actual deployment verification remains pending at this entry. Private live smoke allocation USD 0.08 reserved durably, bringing conservative task reservations to USD 9.246029 / 10. Existing usage is preserved, public chat is not enabled, and ingestion remains paused. The known tax follow-up gap is not a release-quality certification.

## Production verification completed — 24 October 2026

After explicit owner approval of PR #99 and its private production release, PRs #99/#100 merged. Main 90a3b7fe662bc489b8da16b85a5aa6883c901465 passed the Cloudflare build and deployed as Worker version c696a52e-e027-430a-9b65-d524d9631d56 at 14:52:28 UTC. Main application/configuration files match tested candidate 51d5f131d1988062b0af8a92b692827a9cd0bf4f. Live admin UI shows gpt-6-luna; deployed request code fixes reasoning_effort=none. Worker bindings confirm OpenAI enabled, public chat false, admin chat true, and unchanged Qwen/preparation IDs. OPENAI_API_KEY exists only as a protected server secret.

Private live Russian question returned Helsinki 684,018 for 2024 in 14.2 seconds; its same-year Tampere follow-up returned 260,180 in 14.4 seconds, with StatFin citations. These two production smoke requests exercise admission, Jev screening, the prepared statistical path and narration; they do not certify all languages, tax guidance, or production corpus retrieval quality. The earlier four-language local evidence and tax follow-up limitations remain applicable. Admin control simulation passed without provider calls. Anonymous GET /api/search returned HTTP 403 JSON {available:false,kind:draft}, confirming the application-level public lock.

Production usage rose from 30 to 32 whole questions and displayed reservations from USD 0.3442 to 0.3655 (about USD 0.0213). Daily 100/monthly 500 question allowances, USD 5 budget/USD 3 stop and 120-second timeout were unchanged. Automatic approval review rejected a proposed temporary reduction to a USD 0.42 stop; no setting was saved. Instead, each smoke request was bounded by the existing 12-call guard and maximum per-call reservation (maximum USD 0.042509 including security); observed usage after the first request left enough of the durable USD 0.08 allocation for the second. No reservations were reset or refunded. Conservative total task reservation including the full smoke allocation remains USD 9.246029 / 10.

Ingestion and persona automations remain PAUSED. Corpus, embeddings, checkpoints and exports preserved; no import, re-embedding, model download or public activation. Screenshots: C:/Users/alita/workspace/dev/suomihaku/artifacts/luna-release/production-luna.png and production-admin.png. Deployment metadata: artifacts/luna-production-release.json. Ready for owner private testing, not certified for public release.
