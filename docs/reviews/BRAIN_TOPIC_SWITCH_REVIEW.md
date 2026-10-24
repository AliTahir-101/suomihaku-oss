# Topic-switch boundary review — 24 October 2026

## Report and cause

The owner reported a frost-day ranking followed by an unrelated student-registration question in the same production chat. The second answer included the old frost table and both coverage requirements. We did not capture the original production model trace, so the exact individual model decision remains unverified.

Code inspection found a reproducible route to this error: measure shortlisting ran before request-context resolution and automatically inherited prior measures when the newest question had no statistical keyword. The planner also received the complete previous plan and older questions. Even a resolver returning no retained constraints did not remove the previous measures from the executable capability set. Later source matching/narration received the original full chat again.

## Local candidate

- Resolve current intent before selecting capabilities. Recognized measures come from the newest original wording and exact retained user quotes, not from the previous plan's measure fields.
- The resolver explicitly distinguishes self-contained requests from genuine references/continuations; a shared country or life event does not establish a follow-up.
- Planner and independent constraint extraction receive only scoped user quotes plus the newest wording. Prior plan data cannot automatically become a requested criterion; previous place candidates still require exact user anchors.
- Production prepared-chat and local criteria-pilot pass the same scoped context through retrieval and narration. Discarded questions/assistant answers cannot be reintroduced downstream.
- Ranking-order interpretation uses scoped user intent instead of inheriting the previous plan's order automatically.
- Existing typed contracts, independent semantic comparison, source applicability/privacy checks, numerical grounding, one repair attempt, deadlines, spending limits and public-chat lock remain intact. No additional model stage, canned answer or question-specific application rule was added.

## Validation

- 657 offline unit tests pass (638 server + 19 DOM); TypeScript and scoped ESLint pass.
- Added 13 boundary regressions: topic switches with/without prior successful memory, rejection of an injected old criterion before audit/execution, genuine municipality follow-ups in EN/FI/SV/RU, and chronological/minimal downstream context. These are deterministic provider fixtures, not measurements of model understanding.
- Bounded real GPT-6 Luna, thinking off: 8/8 planning checks produced the intended structure (one switch and one genuine follow-up in each language). All four student-registration turns retained no prior constraints and selected only saved guidance. All four municipality follow-ups retained frost and selected Tampere. Planning durations 5.33–6.68 seconds.
- This is two semantic scenarios localized into four languages, not eight independent questions. It tests context/planning, not complete registration answers, source correctness, browser delivery or a deployed release. Broader topic-switch accuracy and specialist/native-language review remain unverified.
- Frozen source hashes, copied source and per-turn model inputs/results: `artifacts/luna-topic-switch-v1/`. No tuning after these model results.
- Reserved USD 0.046184 for this diagnostic. Shared conservative task allocation now USD 9.292213 / 10; comparison reservation USD 0.942213 / 1. No refunds or cap changes.

## State

Implemented and locally validated, not merged/deployed. Owner review before a later PR merge/release. Production remains on the previously reviewed Luna release. Ingestion remains paused; public chat disabled; corpus, indexes, archives, checkpoints and source timestamps unchanged. Existing uncommitted release-evidence documentation was preserved.

## Private production validation — 24 October 2026

The owner approved deployment and four-language production testing. PR [101](https://github.com/AliTahir-101/suomihaku-app/pull/101) merged the reviewed candidate to dev; PR [102](https://github.com/AliTahir-101/suomihaku-app/pull/102) released it to main. Candidate f6ebe9a4788d7e17171836a22164791eedaf2980 matches released main 32f7605032e5bfb1d1d93c04ada7fb386d0328ac for application/test/config content. Cloudflare build 2522e40f-695b-4e16-96a0-f0a571471ad4 succeeded and deployed Worker version 12006bca-9434-4f9c-aa3f-11873bafd010 at 15:26:44 UTC. Earlier local-only State above is superseded by this release evidence.

Release checks: 657 unit tests, TypeScript, lint (two pre-existing generated-file warnings), disposable database integration, zero production dependency vulnerabilities, documentation checks and Linux/OpenNext build passed. GitHub Actions allowance was exhausted; missing CI is not reported as a pass. Cloudflare repeated its configured build checks successfully.

Twelve private browser requests were submitted, without retries: one three-turn conversation in each language, comprising a frost-day ranking, a genuine Tampere follow-up, then a self-contained student-registration topic switch. These are three semantic turns translated/adapted into four languages, not twelve independent scenarios. Temporary chats had device persistence off. Existing user conversations were preserved.

| Language | Ranking / follow-up / switch durations | Topic-switch boundary | Genuine follow-up and answer quality |
| --- | --- | --- | --- |
| English | 22.4 / 14.3 / 25.2 seconds | Pass: registration answer contains only saved-guidance coverage, no frost table/source | Follow-up retains weather but returns no matching evidence, despite Tampere evidence succeeding in other languages. Registration draft withheld by verification; source link only. |
| Finnish | 14.6 / 24.1 / 40.1 seconds | Pass: registration answer contains only guidance | Follow-up incorrectly includes the old national ranking plus Tampere 121 frost days (2025). Registration provides partial guidance from two Suomi.fi records, explicitly incomplete. |
| Swedish | 15.0 / 16.7 / 22.0 seconds | Pass: registration answer contains only guidance | Follow-up selects only Tammerfors, 121 frost days (2025), but narration misleadingly calls it the leading option in a one-place comparison. Registration gives a short cited InfoFinland answer; completeness and legal accuracy not certified. |
| Russian | 15.0 / 26.8 / 21.1 seconds | Pass: registration answer contains only guidance coverage | Follow-up selects only Tampere, 121 frost days (2025), but narration misleadingly calls it first among comparable municipalities although coverage is 1/1. Registration returns no matching saved guidance, without an answer. |

All four initial weather tables showed the same saved 2025 ranking: Lemland 43, Eckerö 51, Sipoo 65, Hanko 66 and Kustavi 66, with 111/308 coverage and station/year caveats. The English prompt asks for a city; results still explicitly cover municipalities rather than filtering cities. These observations are not independent verification of source figures or native-language fluency.

The original unrelated-topic leakage did not recur in this bounded production batch (4/4 switches). This does not establish general topic accuracy. Genuine follow-ups are not a full pass: English evidence selection and Finnish scope remain broken, and Swedish/Russian narration overstates a single-place result. Source/answer quality remains uneven. No production model plans were captured, so precise internal causes of these remaining failures require tracing; the English absence message must not be treated as proof that the corpus lacks Tampere data. Do not weaken source checks or tune canned answers to these prompts.

Budget/control evidence: a durable USD 0.52 batch reservation was made before any paid question, keeping conservative cumulative task reservations at USD 9.812213 / 10. Admin counters rose exactly from 34 to 46 questions; displayed reserved daily spending rose from USD 0.3996 to USD 0.5497 (about USD 0.1501, rounded UI values, not provider invoicing). The unused conservative reservation was not refunded. No more paid requests were made. Existing settings remained daily 100, monthly 500, budget USD 5, stop threshold USD 3 and deadline 120 seconds. Public mode stayed Draft/admin-only; anonymous POST returned 403 in all four languages after deployment. Both ingestion and persona automations remain PAUSED. Corpus, embeddings, preparation bindings, archives, checkpoints and original timestamps were not changed.

Evidence: app artifact `artifacts/topic-switch-production-release.json`; browser text/screenshot/submission evidence in `C:/Users/alita/workspace/dev/suomihaku/artifacts/topic-switch-production/` (12 submissions, per-turn AX snapshots, before/after admin controls and screenshot). All outcome records are preserved, including failures. Stop for owner review; this is a private deployment and bounded validation, not public readiness.
