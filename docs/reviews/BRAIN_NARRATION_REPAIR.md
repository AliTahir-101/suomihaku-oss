# Generic narration repair — 18 October 2026

Local/admin-only draft. No merge, production change, paid model, or external search/fetch call.

## General changes

Every supported language now gets one bounded draft-repair opportunity. Previously non-English drafts stopped after one attempt. Validator feedback retains the original draft and passage IDs, not the translated output. Malformed translation is repaired at the translation stage; if a batch mixes sentences, claims are translated independently, then checked against the original evidence. Immutable identifiers and original source/use policies remain enforced. No question-to-answer mapping or service-specific answer was added.

Narration has a hard ceiling of six provider calls, including failed attempts and validation. Normal non-English path remains draft + translation + verifier. English needs no translation. The existing deadline and per-provider reservations remain; never treat the larger maximum as authorization for paid calls.

## Evidence

323 unit tests, TypeScript and scoped ESLint pass. Contract tests cover 20 adversarial cases, quote-only gating, all four languages repairing from verifier feedback and persistent verifier rejection remaining closed within six calls.

Original 12-turn local 4B run improved from 9 narrated to 11; Finnish offline follow-up exposed duplicated translation. After isolated-claim repair, the entire Finnish three-turn conversation rendered 3/3. Thus the original three failures have successful local regression runs, but this is not a single final-code 12/12 qualification.

Final-code alternate-wording set: 11/12 narrated across English, Finnish, Swedish and Russian. Swedish request for application options still returned the safe fallback. This is not a factual-accuracy score. Small-model meaning/grammar errors and verifier false acceptance remain limitations. Do not remove validation to improve counts.

Evidence logs: artifacts/brain-repair-final.log, brain-repair-isolated-fi.log, brain-repair-varied-final.log, brain-repair-contract.log, brain-repair-unit.log, brain-repair-types.log, brain-repair-lint.log.

## Language behavior and review boundary

Current caller passes selected site language separately from original/Finnish retrieval queries. Retrieval language never sets answer language. Automatic detection of a clear question-language switch relative to site locale has NOT been implemented in this batch. It needs explicit evaluation, including short ambiguous follow-ups; do not claim it works today.

Review locally at http://127.0.0.1:18790/en#ask. Changes remain unmerged. Broader sources, question-language switching and final production-model qualification remain before public release.
