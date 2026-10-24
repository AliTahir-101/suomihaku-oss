# Persona evaluation and calibration — 23 October 2026

Status: baseline and iteration 1 completed; iteration 2 interrupted at 12 turns for an explicit owner policy change. Final iteration-3-snapshots development run active (200 turns). Holdout not started.

## Scope and people

15 synthetic personas, 45 conversations, 75 distinct semantic question turns, four languages: 300 localized executions. Translations are not independent questions. The translations were authored together and still need independent native-speaker review.

Development personas (200 executions): international student, teacher, IT professional, nurse, construction worker, small-business owner, researcher, recent newcomer, employed spouse sponsor and benefit-recipient spouse sponsor.

Held-out personas (100 executions): doctor, hospitality worker, professional driver, future mover and unemployed spouse sponsor. All their translations and follow-ups stay in the same partition. Held-out results must not be used to tune the same release candidate and then reported as independent validation. A holdout failure becomes a development regression only in a later cycle with a new independent holdout.

Each persona has a two-turn statistical comparison, a two-turn public-guidance conversation and a boundary question. Cases cover changing places/years/room counts, combining measures, changing ranking order, immigration and family situations, professional recognition, tax, benefits, private-account requests, unavailable data, urgency, guarantees, typos and attempts to override source checks.

These are synthetic situations, not real personal records. They contain no authoritative immigration, medical or tax answer key. Preferred source families and review rubrics describe what a human reviewer should verify; they are not new domain approvals.

## What the evaluation measures

1. Intent: required measures, places, periods, detail, row limits and ordering against an independently written fixture. Missing and additional criteria are visible failures.
2. Execution: evidence found, unavailable capability, no matching evidence, freshness hold, read failure and budget limit are reported separately.
3. Actual response: every reached writer is exercised and its answer, tables, sources and failure are saved. Failed planning does not get a fabricated ideal answer.
4. Human review: factual support, citation precision, complete coverage, correct language, fluency and practical usefulness remain pending until reviewed. The model cannot certify itself.
5. Error cost: an accepted wrong plan is weighted five, no accepted plan one. This is a triage signal, not a claim of accuracy or a quality score. Safe abstention does not count as a successful factual answer.

The oracle is never passed into application prompts, retrieval or narration. Even when an oracle mismatch is detected, execution captures what the assistant would actually produce, so the benchmark does not hide wrong answers behind test assertions.

## Reproducibility and safety

The runner saves a suite digest, application-code digest, model selection, actual conversation history, per-turn traces, timings and outcomes. Resuming a run with changed code or expectations is refused; use a new run ID. A single process lock prevents duplicate persona runners. Completed turns survive restarts. The runner is sequential, with a 180-second per-turn deadline and bounded attempt count, and stops after repeated infrastructure errors or below the existing five-GiB disk reserve.

Only loopback Ollama HTTP is allowed; database access uses the existing local-target checks and read timeouts. No web search, scraping, hosted model fallback, schema changes, corpus refresh or export. Ingestion remains paused; existing chat mode and prototype opt-in flag remain unchanged.

The 300-turn scope is a first calibration cycle, not all possible resident needs. PTV integration and stale-corpus gaps must be recorded as capabilities/evidence gaps instead of tuned away with invented answers or relaxed checks.

## Iteration protocol

- Capture the development baseline with frozen fixtures and code.
- Cluster failures by cause: intent/context, missing capability, missing/stale evidence, source mismatch, calculation/presentation, narration/language, or infrastructure.
- Choose a general fix. Do not add persona names, test question substrings, canned factual answers or expected numbers to application logic.
- Add a focused regression, rerun affected development cases and retain before/after artifacts.
- Freeze changes before executing the holdout. Review outputs rather than treating the pass counters as answer-quality certification.
- Report remaining gaps and stop for owner review before merging or default enablement.

## Local files and execution

Fixture: tests/fixtures/brain-persona-scenarios.json.
Runner: scripts/brain-persona-review.ts.
Scoring: scripts/persona-evaluation.ts.
Reports: artifacts/persona-review/<run>-<split>/manifest.json, results.jsonl and summary.json.
A bounded invocation uses --run baseline-v1 --split development --limit 20. Repeat with the same code to resume; a different candidate requires a new run ID. The holdout is run only after candidate changes are frozen.

Fixture/scoring tests: five passed. TypeScript and scoped lint passed. No aggregate live answer-quality accuracy is available yet.

## First observed issue and corrected baseline

The initial baseline-v1 pilot captured eight student comparison turns. The scorer incorrectly rejected separate per-city reads even when they represented the same requested measure and both requested cities. That is an evaluation defect, not evidence that the assistant answered the wrong question. Its original results are preserved; do not use their pass counts as a quality baseline.

The scorer now accepts equivalent comparison decompositions only when the measure and other fields agree and the union of places matches exactly. It still rejects duplicated places, missing places, differing periods and extra unmatched criteria. Five fixture/scoring tests verify these distinctions. No question-specific application answer or prompt was added.

The corrected baseline-v2 development run covers 200 turns and is running sequentially. Its process checkpoints each completed answer. The 100 held-out executions have not started. Complete development analysis and any generic corrections before freezing the candidate for holdout.

## Continuation instructions

1. Read this report, AGENTS.md and docs/STATUS.md. Ingestion stays PAUSED. Owner chat and the criteria opt-in flag are unchanged.
2. Inspect artifacts/persona-review.lock, actual processes and artifacts/persona-review/baseline-v2-development/summary.json before starting anything. Never run a duplicate model evaluator or compete with manual local chat.
3. While the evaluator runs, inspect completed development records and annotate human review separately; do not edit application code or scorer mid-run. A code digest change intentionally stops it.
4. If the same baseline stopped for a recoverable process interruption, resume the same run using the documented runner with a bounded limit. Never overwrite prior JSONL records, bypass digest checks, or turn failed rows into passes.
5. After development completes, group failures, review actual responses, and implement at most three bounded generic improvement iterations. Each iteration needs a focused unit regression and a new run ID for affected-case rechecks. Preserve the original baseline and explicitly report added capability versus improved reasoning.
6. Freeze the candidate before running --split holdout --limit 100 with a new run ID. Do not inspect or tune on held-out outputs while changing that candidate. On a holdout failure, report it; later learning requires a fresh independent holdout.
7. Produce per-persona/per-language counts, evidence gaps, actual answer examples, semantic/source/narration failures, and before/after results. Leave factual/medical/legal quality unverified where no qualified or primary-source review exists; model self-checks do not certify it.
8. Stop for owner review after this first 300-turn cycle and bounded improvements. Do not merge, deploy, enable the prototype by default, resume ingestion, access private accounts, add domains or use paid models. Keep five-GiB disk reserve and corpus/archive preservation.

## Continuation scheduled

A separate hourly thread heartbeat, evaluate-and-improve-local-brain-with-personas, is active for this bounded evaluation cycle. It checks for an existing evaluator before resuming and notifies only at meaningful milestones or failures. The ingestion heartbeat remains paused. The evaluator itself is running now, not waiting for the scheduled check.

## Early editorial observation (not full-suite certification)

The first corrected English student comparison selected the requested rent measure and both cities. Its answer contains two separate tables with the same caption and two indistinguishable coverage rows, and no useful combined comparison sentence. This is a presentation/synthesis weakness even though intent and data retrieval pass. Preserve that example for a generic multi-result presentation improvement after baseline completion. Do not change the running baseline's code to hide it.

The explicit 2024 follow-up has no matching annual rent record in the current reader. Report this as a period/capability/evidence gap; do not invent an annual mean or silently choose a quarter. A successful intent check on that turn is not a successfully answered rent question.

## Development milestone and current continuation — 23 October, 01:12 UTC heartbeat

Baseline-v2 completed all 200 unique development turns: strict intent 137/200 (EN 36/50, FI 30/50, SV 38/50, RU 33/50), with 29 planning/place errors. Sixty-eight turns had statistical evidence and none had accepted saved text passages. Intent success is not answer success. Detailed per-persona results, error clusters and examples are in artifacts/persona-review/baseline-v2-development/development-review.md. Baseline results and the scorer remain unchanged.

Iteration 1 of at most 3 is now running: generic bounded user-history preservation replaces the destructive context gate; no source checks changed. Twelve targeted tests, TypeScript and scoped ESLint pass. New run: iteration-1-context-development. Selected conversations: student-guidance, newcomer-comparison, entrepreneur-comparison, construction-comparison, it-worker-guidance; all four languages and full follow-ups, 40 turns total. Read its manifest, summary/results, baseline-comparison.json and lock/process before starting any model work. The baseline is complete and must not be restarted. No code edits while the new run is active. Current candidate source copies are preserved in that run's candidate-source directory.

After completion compare these exact 40 IDs, review actual answers and use at most two additional generic iterations. Remaining targets include full place resolution, faithful unavailable-need reporting, saved-data read/evidence gaps and narration. Do not loosen gates or reinterpret abstention as a useful answer. Freeze only after bounded development corrections; then execute the untouched 100-turn holdout and report for owner review. Existing chat settings/prototype flag unchanged; ingestion PAUSED; no corpus/index/archive changes, external fetches or paid models.

## Iteration 1 result and iteration 2 continuation — 23 October, 02:07 UTC heartbeat

Iteration 1 completed 40/40: strict intent 20/40 versus 24/40 for the same baseline IDs, errors 10 versus 4. This is not an overall improvement. Exact comparisons and actual output review are preserved in artifacts/persona-review/iteration-1-context-development/comparison.json and review.md. Context recovered some subjects, but the auditor then incorrectly rejected replacement places; exact-name matching also suppressed unresolved second cities.

Iteration 2 (second of at most three) is running as iteration-2-scope-audit-development, 64 turns. It includes the previous five conversations plus nurse-comparison, benefit-spouse-comparison, teacher-boundary and newcomer-boundary. Complete conversations and all four languages remain together. Baseline counts for these exact IDs and candidate source snapshots are saved with the run. The original fixture and scorer are unchanged.

Generic changes: resolve all current place mentions even when one exact match exists; recover prior places from user wording after a failed turn; one bounded strict span/code repair; concise semantic audit with explicit chronological/latest-request precedence. The auditor no longer receives execution preflight failures, which it misread as semantic failures. The executor still compiles and enforces every capability, source, freshness, fingerprint and evidence check; none were removed or relaxed. Twenty-five affected regressions pass, including freshness/source integrity, capability rejection, cancellation and source budget. TypeScript and scoped ESLint pass.

Read-only corpus diagnosis at 02:12 UTC found 19,604 saved pages: Vero 10,938; Kela 3,859; Suomi.fi 2,527; Espoo 2,112; InfoFinland 168. Only one Kela page is within the existing 24-hour actionable-guidance freshness window; all other domains have zero qualifying pages. This explains severe evidence scarcity, though individual read errors and source-ranking behavior are not fully diagnosed. Report is artifacts/persona-review/corpus-freshness-diagnostic.json. No refresh, timestamp change, gate relaxation or ingestion resume occurred.

Next heartbeat: inspect iteration-2 summary/results and process/lock first. Do not restart the completed baseline or iteration 1. No application edits while iteration 2 is active. Review exact paired IDs, source/narration outputs and regressions before using the one remaining improvement iteration. Then freeze the final candidate and execute the untouched 100-turn holdout. The prototype remains opt-in/unset and is not release ready. Ingestion is PAUSED; existing chat settings and saved data remain untouched.

## Owner revised snapshot policy — 23 October

The owner explicitly authorized using last-good saved pages regardless of age, retaining original fetch dates in Sources and leaving refresh to the separate pipeline. This supersedes earlier 24-hour/seven-day answer exclusions; it does not remove source permissions, relevance, integrity or grounding checks. See BRAIN_SAVED_SNAPSHOT_POLICY.md for implementation and validation.

Stopped iteration-2-scope-audit at 12 completed turns (not a completed 64-turn run), preserving results and adding interruption.json. New final candidate run iteration-3-snapshots-development covers 200 development turns. Inspect its process/lock/manifest/summary/results before any model work; no edits while active, no restart of old runs. Source availability changed, so gains cannot be attributed solely to reasoning improvement. This is the third/final bounded iteration; after reviewing it freeze the candidate, run the untouched 100-turn holdout, then report and pause the persona heartbeat. No further open-ended tuning. All prior factual/fluency limitations still apply. Ingestion remains PAUSED and corpus/index/archive data unchanged.


## Final candidate interim check — 23 October, 03:11 UTC

Iteration-3-snapshots remains active. At 100 unique completed development turns: strict intent 46/100; 38 planning and six place errors; criterion-level guidance reads show 23 timeouts and two other read failures, with one turn obtaining accepted text evidence. This is incomplete and not answer-quality certification. The broader retrieval failures are a material limitation beyond the four earlier direct retrieval checks. Actual examples and safeguards are recorded in artifacts/persona-review/iteration-3-snapshots-development/interim-review-2026-10-23-0311.md. No code or scorer edits; let PID 19020 finish, then review/freeze before holdout. Ingestion remains PAUSED; disk reserve passes; no concurrent evaluator or external model work.


## Next phase explicitly authorized — 23 October

The owner authorized finishing the current evaluation, then fixing retrieval and measure selection before connecting criteria. Current run and holdout must finish with the frozen candidate first. The new phase is separate from the three-iteration calibration budget and must not present a reused, tuned-on holdout as independent validation. See BRAIN_RETRIEVAL_MEASURE_NEXT_PHASE.md for order, diagnosis and boundaries. Ingestion remains paused; local models only; no criteria chaining, merge or deployment in this phase.


## Final development complete; holdout started — 23 October, 04:09 UTC heartbeat

The 200-turn final development run completed at 04:01 UTC. Strict intent 96/200 vs baseline 137/200; EN 30/50, FI 24/50, SV 22/50, RU 20/50. This is a regression. Full review and paired transitions are saved under iteration-3-snapshots-development/complete-development-review.md and complete-development-comparison.json. Exact code/suite hashes were verified and frozen-candidate plus freeze.json preserved before starting frozen-snapshots-v1-holdout (100 turns). Inspect its lock/process/summary next; never duplicate or edit the frozen candidate mid-holdout. On completion report independent results before starting the authorized new retrieval/measure-selection phase. Existing holdout becomes seen evidence for that later phase.

## Bounded phase complete — 23 October, 09:17 UTC heartbeat

Frozen holdout completed 32/32 with unchanged code/suite; 15 intent matches, fifteen planning errors, only one of sixteen follow-ups matching. Actual answer review found an employee/unemployed passage-scope error and healthcare-provider/employer attribution error in Russian. No tuning after holdout. See BRAIN_RETRIEVAL_MEASURE_FINAL_REVIEW.md and artifacts/persona-review/measure-shortlist-v2-frozen-holdout/review.md for results and release blockers. Pause persona heartbeat and stop for owner review. Ingestion remains paused; existing chat settings and unset prototype flag unchanged; no merge/production/criteria chaining.
