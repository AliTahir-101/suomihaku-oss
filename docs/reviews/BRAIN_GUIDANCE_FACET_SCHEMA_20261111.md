# Guidance selection and writer handoff — 11 November 2026

The first real fixed-evidence spouse test stopped during source selection. Both provider responses completed with HTTP 200; two calls conservatively reserved 3,429 microUSD. No writer, verifier or answer ran. The failed attempt and its holds remain preserved.

The actor-selection response requested facets `15` (route, actor, steps and documents). The following scope response used `16`, `32`, `16` and `24` on passage IDs 0, 1, 3 and 4. Those values include unrequested bits. The strict JSON schema accepted any integer from 0 through 63, while the existing decoder correctly rejects `(facets & ~context.facets) !== 0`. An offline replay of the exact saved responses reproduced that mismatch. Applicant/sponsor order was valid; fixture metadata did not cause this failure.

The schema now enumerates only subsets of the actual requested mask. Zero remains allowed so a passage can report no support. The existing decoder, prompts, role binding, conditions, source policy, input/output limits and model parameters are unchanged. No response is masked, repaired or salvaged. The original captured response remains invalid under both the narrowed schema and the unchanged decoder.

The subsequent changed-condition live test passed selection using the narrowed schema. Four model calls completed: two selection calls and two writer drafts. Both drafts were rejected with `ANSWER_NUMBER`, so the application returned its cited source-excerpt fallback. An exact offline replay confirmed a real reference swap: claim `1:0` owns the attachments passage (including 6 months and MP_1), while claim `1:1` owns the route and fees passage (750/800 euros). Both drafts cited document details to `1:1` and fees to `1:0`. The numeric checker correctly rejected unsupported numbers; no checker relaxation is justified.

The writer previously received claim offsets and passage metadata alongside one concatenated source text. Its narration-only projection now labels each whole passage with the exact server-derived `packetID:claimIndex` references. Claim indices come from the actual claim array, independently of passage numbers and display order. Claims sharing an identical range share one label; source text is retained once. The projection removes original offsets because inserting labels changes positions. Invalid or partially overlapping ranges fail closed instead of being dropped or repaired. A writer-only instruction tells the model to copy the adjacent exact references.

Original evidence packets, row-owned support, verifier text and offsets, numeric checks, task/source/actor ownership, request ceilings and model settings remain unchanged. The old drafts still fail. This presentation change does not repair a model response or authorize a claim that its cited passage does not support.

Validation completed locally after both changes:

- Four new regression groups cover the exact recorded response through the real output validator and serialized OpenAI schema; all 63 requested masks against all 64 possible masks; zero and sparse masks; and OpenAI, Cloudflare and Ollama serialization with the existing 24,000-byte/512-token caps.
- Four writer handoff regression groups cover the exact failed drafts remaining invalid, non-index-correlated/reordered claims and shared ranges, actual serialized writer requests across all three providers, and verifier/row-support preservation of original whole passages and offsets.
- Ninety-eight checks pass across eleven focused suites, including relational guidance, source selection, criterion, actors/rebinding, passage scope, evidence handoff and request packing. Full TAP evidence is `claim-labels-focused-tests.txt`, SHA256 `a683f93cc524fb3213e8ec275406b17957a673781225e869a3493d0307ff9e2c` under the local `dev-production-llm-20261111` artifact directory.
- The separate React rendering suite could not start because this checkout lacks its React dependency; this is not an assertion result. The full Linux build is a separate required check.
- No provider or database operations were performed by these regression checks. Existing installed dependencies were resolved through a narrow, pinned local test hook; no dependency installation or schema regeneration was performed.

Evidence identifiers:

- Exact selection receipt: `5a0789c7e8b005128e9a19e3a793214f71e54c1512622d1f6dbbee1779060b00`.
- Exact scope receipt: `cdbbec8c5b5f90a1c4bb4ab8f65717cf3d76572a0456c68ae5d7db98470923b9`.
- Failed run: `5942d4ff0861bdd59acc16f42361833d7af838285422334d098dac953bba67de`.
- The regression fixture contains only the constant public test question and the two untrusted model results, with their receipt hashes. It contains no credentials or production records.
- Exact numeric ownership replay: `cba20f3c04738d4da118667e931c60161863118c65a6b9d4a23bd821f934953d`. Pre-presentation source snapshots and the failed live attempts remain preserved. The replay report's incidental reference to a prior root `reviews/` convention was incorrect; this consolidated review belongs in `docs/reviews/`.
- The second regression fixture preserves the four completed model outputs from the schema-fixed case as untrusted test data. Its offline verifier stub tests the handoff shape only and is not live verification or answer-quality evidence.

The selection fix has a successful live selection observation; the new writer presentation has offline regression evidence only at this checkpoint. The saved source fixtures do not establish current source completeness, final answer quality, whole production retrieval or a Current-versus-Agent result. All stopped fixed-evidence directories, reservations and V9 sessions remain preserved and must not be reused. Independent review and any subsequent changed-condition test are separate steps.
