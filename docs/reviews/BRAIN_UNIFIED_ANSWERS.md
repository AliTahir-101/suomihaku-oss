# Unified evidence answers — local review, 18 October 2026

## Implemented

The shared evidence writer can combine bounded database facts and permitted web excerpts into one model-written answer. The model chooses paragraphs, ordered steps or tables from the question and evidence, without a keyword-based presentation rule or a hardcoded factual answer. Explicit user preferences remain supported. The renderer provides real Markdown tables and ordered lists, bold figures and source links. Attribution and official/non-official distinctions remain intact.

The writer is connected to mixed database/web answers and the web pilot. This is not a claim that every older database-only formatter or loop path has been replaced.

Source restrictions apply before model input. Stale and restricted excerpts are not silently used as current guidance. Numeric/citation validation, a semantic check and two-attempt limit remain. Non-English copy editing stays inside the six-call ceiling; English has a four-call ceiling. No extra presentation-only AI call was added.

## Review method

`BRAIN_REVIEW_NATURAL=true` in `scripts/brain-unified-review.ts` asks three ordinary questions per language (English, Finnish, Swedish and Russian), with no table/list instructions: compare populations and find a course; follow up on where to start; then ask about evening courses and an unavailable year. The harness uses the existing approved local Qwen 9B model only for this run, without changing the app default. Evidence is explicitly synthetic and is never imported into the source database. This isolates answer writing; it is not an end-to-end retrieval or live-source accuracy test.

Reviewed the actual answer text for relevance, meaning, natural wording, correct dates, citations, appropriate presentation and missing-data handling. A valid JSON result or a generated answer is not a quality pass. Short prose can be appropriate for two figures; a table is not required merely to increase the table count.

## Findings

Final natural-question run: 12 turns, 8 narrated and 4 validation fallbacks (English 2/3, Finnish 2/3, Swedish 3/3, Russian 1/3 narrated). All eight narrated answers chose paragraphs. These counts measure output availability, not correctness or presentation quality. Manual review below prevents interpreting them as eight quality passes.

The model currently prefers prose. It can combine both evidence types with citations and can omit statistics in an English course follow-up. However, other follow-ups repeat irrelevant population figures; Finnish phrasing remains literal (for example, wording equivalent to “go to the provider's registration instructions” rather than natural course-enrolment language). Swedish and Russian also retain literal provider terminology. Initial answers unnecessarily mention an unrequested unavailable year. The model often marks fully answerable questions partial. The semantic checker sometimes rejects a correct statement that a year's data is missing, and sometimes accepts irrelevant earlier-topic content. These are quality failures, not grounds to weaken source checks.

Earlier explicit-format tests also showed that supported table/step rendering does not guarantee the local model will select it. No claim of reliable autonomous presentation or production readiness is made.

## Checks and remaining gates

331 unit tests pass, including table/list server rendering in all four languages, unsafe links/content, invalid evidence IDs and unsupported numbers. TypeScript, scoped ESLint and the four-language synthesis budget/source-policy contracts pass. Local model logs and actual responses are in `artifacts/brain-unified-natural.log` and `artifacts/brain-unified-natural.json`.

Browser visual review remains blocked by the browser tool's local-URL policy; no alternate-browser workaround was used. Linux Worker build and complete release checks remain pre-merge gates. No paid model/search calls, merge or production deployment took place. Owner review remains required.

## Follow-up repair review

Shortened the writer's instruction set and separated the candidate answer from the user question in validation. The checker must now explicitly pass groundedness, relevance, native wording and coverage, in addition to its overall verdict. A positive overall verdict cannot override a failed individual criterion. Existing numeric, source-policy and budget guards remain unchanged.

A fresh 12-turn run on the app's local 4B model produced nine narrated answers and three validation fallbacks (`artifacts/brain-unified-criteria.json`). Course follow-ups no longer repeated population details in the generated English, Finnish and Swedish responses; Russian fell back. English chose ordered steps without an explicit format request. However, manual review FAILED the overall quality gate: English asserted evening courses exist when the source only advised asking; Finnish remained awkward; Russian incorrectly said year-end residents exclude arrivals during the year. The model's own checker accepted these errors. The output count is therefore not an accuracy score.

An interrupted 9B diagnostic run also exposed the availability overclaim. Local reasoning experiments with 2,048 and 4,096 output-token caps returned incomplete output and were stopped to avoid wasted compute. The experimental provider setting was removed; neither the app model nor hosted settings were changed. Logs remain as diagnostic evidence. No paid calls or source-policy weakening occurred.

Remaining work is semantic entailment and native-language reliability, not merely formatting. Do not merge or present this as ready. Browser visual review and release build gates remain outstanding.
