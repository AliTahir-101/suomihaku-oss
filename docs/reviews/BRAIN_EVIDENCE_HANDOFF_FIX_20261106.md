# Prepared evidence handoff repair — 6 November 2026

Status: implemented and independently source-reviewed; native and Linux offline checks pass, including production Worker packaging. Owner review is pending. No release or fresh live comparison has occurred.

## Problem and scope

The private Finnish V6 test retained a Kela identity-card passage through selection and scope classification, but it was absent from the writer's evidence. The answer then claimed that the sources did not say whether the card was an official identity document. The saved passage explicitly answered that question. The historical trace does not prove the exact actor value responsible for exclusion; do not describe this repair as a proven reconstruction of that hidden value.

This change repairs two structural boundaries shared by the current checked-answer route and the private Agent wrapper:

- Selection proposes actors once for each criterion, anchored to exact retained USER spans. The server creates immutable criterion-local actor references. A later page check can reject a proposal but cannot redefine it. Original task, role, negation, audience, applicability and source-policy checks remain mandatory. Unknown or unbound actors do not default to an individual.
- Execution carries stable need IDs and exact data/web array positions into evidence packets. Same-URL passages remain distinct; cached results retain all owners. Prepared writer rows must identify their needs and cite packets authorized for them. Unverified needs receive server-rendered gap notices rather than model-authored claims about whole sources. Complete coverage cannot conceal an execution gap, and supported needs cannot be silently omitted.

The verifier receives the same need-to-packet map and row assignments. Supported negative facts remain normal factual answers. Statistical table values still come from immutable server tables. Duplicate table references merge their checked need owners and render once. Policy-filtered evidence is removed from both writer authorization and the final coverage report.

No additional model call, retry, source read, arbitrary URL fetch, embedding operation or database migration is introduced. The existing two writer attempts, provider body limit, 512-token default output and per-turn bounds remain. Legacy unbound selection and non-prepared writer callers retain their previous contracts.

## Validation

Base production main: `2d542a7bee91ee252b3c051b57e3d85d152df681`.

- Exact-lock Node 22.23.3 native suite: **936 server + 23 DOM tests passed**, zero failures/skips/cancellations. Typecheck, full lint and whitespace checks pass.
- Exact-main writer witness: the preserved baseline writer is byte-identical to main, SHA-256 `91ff82a60eb79b8a18a457b2a426c21e3be9099d0b316df8fa2b370e3692da9d`. A controlled all-true verifier lets the baseline render the captured false-absence shape. The candidate rejects its unauthorized need-to-packet binding before verification, within the existing two-attempt limit. This is an offline structural regression, not live model-quality evidence.
- Actor rebinding witness uses schema-valid responses in both versions. The baseline accepts a page-local replacement of an individual with an employer; the candidate rejects the role mismatch using the immutable original context. A compatible negative-fact control already passed the baseline and is labeled accordingly.
- Independent review: both reported edge cases (duplicate table owners and filtered-evidence coverage) corrected. Actor, handoff and actual provider-request-size checks pass. Captured multi-need request bodies fit the unchanged 24 KB cap in all four languages; the largest observed writer body is 18,099 bytes and verifier body 16,098 bytes, with 512 output tokens unchanged.
- Initial validation failures are preserved: missing generated Prisma/Worker declarations and stale protocol/test-fixture shapes were corrected using ordinary generation and fixture updates. No guard was weakened to pass them.
- Linux validation passed all seven phases: Worker types, Prisma generation, typecheck, lint, **936 server + 23 DOM tests**, OpenNext production Worker build and production-configuration Wrangler dry run. Run: 10:38:54.885–10:46:20.517 UTC. Exit zero, no guard stop; no network, credentials, provider/database calls or deployment. All 1,195 input files (20,381,932 bytes) and candidate head `fb6d465fb21fb20217a93febbb8fe900c175f88f` remained unchanged. Source freeze SHA-256: `666310176e606958e91685cc0d84f67a2eb788b198fba046d9a64273685db8c2`.
- Linux reused the pinned dependency volume read-only: 738 shared installed packages match the candidate lock and physical versions; 101 additional SDK packages remain preserved. The generated Prisma client uses an isolated overlay. This is reuse of validated dependencies, not a fresh Linux npm install. Three earlier runner failures remain recorded: Docker could not see the SSD bind path; duplicate empty npm-config paths conflicted; the shell-based disk probe failed with an undetermined subprocess cause. The successful working copy ran under the existing project review folder; source and logs remain on Ali's SSD. A native available-space probe retains the original reserve, headroom, sampling and stop limits. Final C free space: 3,513,810,944 bytes.

Native artifacts are preserved in the task's ignored `artifacts/evidence-handoff-fix-20261106` folder. The independent judge's early review receipt is `HANDOFF_FIX_EARLY_SOURCE_REVIEW_20261106.json`, SHA-256 `02885f662cf06f64faab998d72180e378d39bcbdf7e2256cae732ad158f9dd4f`. Actor baseline witness and initial logs are preserved separately.

Final source review pins all 14 source/test files and the original two documents to `fb6d465`: `HANDOFF_FIX_FINAL_SOURCE_REVIEW_20261106.json`, SHA-256 `0d8636652d9053060981ba78e53461374d36188be06f512528c01d2429761c33`. This validation update changes documentation only. Linux receipts and earlier failures are preserved in `code-review/evidence-handoff-linux-20261106`; the full final log is on the SSD in `logs/evidence-handoff-20261106/linux-validation-c-fallback3.log`.

## Corrected private comparison workflow

The stopped V6 run remains stopped. Its A answer is known, but operational settlement is incomplete. No timestamp refresh, reconstructed acknowledgment, reused B slot or release of its unresolved reservation is permitted.

An inert V7 plan preserves all 565 historical ledger rows, both 245,450-microdollar V5/V6 holds and the historical unknown allocation of 2,029 microdollars. Those values are reservations/allocations, not provider invoices. Plan freeze: `accfd57106074c56adddbd7833bd611a69e793e3c05c24f94d93e1562af229a4`. Nine offline planning/Unicode bridge/identity checks pass; no new release, authority, financial or window pin has been filled.

The next workflow must collect fresh anonymous-denial receipts **after terminal completion and verified closure**, check every original proof's age immediately before dispatch, and budget the measured UI/bridge latency. New closed actor-binding diagnostic fields require explicit decoder validation and preservation; historical V6 evidence/decoder remains unchanged. A new-code cold rehearsal and independent operational gate precede any paid dispatch.

The prospective decoder is implemented and independently reviewed: 11 offline tests pass and all 17 checked legacy V6 records remain unchanged; missing fields stay unknown. Decoder freeze: `2f08b83bf219a5213c35845d9fb4a15a01f4d423b9185ef058b2defcd356ef09`. Independent decoder/clock receipt: `V7_DECODER_AND_PRIOR_CLOCK_REVIEW_20261106.json`, SHA-256 `0887616d06946336a9f74d140a271b38f0936e01919831de9e54b10bd1d31d0d`. The original prior certificate lasts 600 seconds and cannot be renewed; fresh per-arm source/runtime proofs last 300 seconds. Actual fetch-time expiry checks, all bridge/UI latency and prior-collection age must pass the new-code rehearsal. This is prospective readiness work, not live admission.

## Remaining gates and limits

1. Obtain owner review of development PR140 and isolated production release PR141 before merging, as required by AGENTS.md. Their 14 source/test files are byte-identical; development-only pilot changes remain outside the production candidate.
2. Verify the released app, private Agent and gateway identities, public-chat-off/saved-live-off controls and enabled admin access.
3. Prepare a genuinely fresh private comparison window and ledger admission with the corrected workflow; run and independently grade both arms, recording answer quality, citations, latency and reservations separately.

Stable actor proposals remain model inferences. A statement mislabeled as another supported need still requires semantic verification; typed ownership cannot prove arbitrary prose true. Live answer improvement, broader accuracy, scalability and an Agent advantage remain unproved. No Agent promotion is authorized by these offline checks.

Public chat remains off. Admin access remains enabled. Migri ingestion remains paused; corpus, vectors, preparations, historical runs, incomplete exports and rollback data remain preserved. No local cleanup or production corpus import is part of this repair.
