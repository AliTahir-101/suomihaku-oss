# Prepared guidance request and actor scope

This change addresses two reproduced source-selection defects behind incomplete procedural answers. It is prepared for independent review and owner approval. It is not a live answer-quality result or approval to promote the Agent.

The captured English employed-person-permit question is 212 characters. The existing source-context helper applied the 160-character public search-query limit to the original question, discarded it, then treated a clipped model caption as authoritative. That caption omitted the explicitly requested employer task. The employer task survived only in search rewrites, which correctly have less authority than original user intent. This loss occurs deterministically before retrieval or model classification; the actual live verifier's rejection reasons were not captured.

The existing passage contract also has one requested actor for a page. With correctly distinct applicant and employer evidence labels, no allowed single actor can retain both sets of instructions from the same page. Pinned InfoFinland sections reproduce that limitation. They establish a contract defect, not the actual classifications made during the hosted turn.

## Change

`prepared-source-context.ts` separates the existing short retrieval queries from a bounded source-scope request. Safe original wording and already retained user anchors reach the existing source-selection models. This is server-side scope context, not a promise that wording stays on the owner's computer: the existing hosted classifier still receives permitted public wording. External retrieval and embedding queries keep their existing 160-character privacy contract and query set.

Whole-string privacy filtering occurs before any clipping or segmentation. No text is clipped. Source context has at most four questions and 2,048 serialized UTF-8 bytes, including repeated newest wording. Overflow fails closed. Unsafe newest wording leaves original scope explicitly unavailable; a fallback is privacy-checked if actually used. Unsafe retained anchors fail closed rather than silently remove a needed follow-up constraint. Assistant prose, unanchored model resolutions and old topics excluded by the existing server context resolver cannot become actor anchors.

`prepared-passage-scope.ts` adds a prepared-reader contract for at most two explicitly requested actors. Every actor has a bounded exact quote from server-retained safe user intent. Every passage is checked against its referenced actor, preserving its substantive-evidence, scope, conflict and applicability requirements. Quote matching establishes provenance; semantic classification must still determine whether the full request actually asks for that actor's task. It must respect negation, the latest topic and entry conditions. A mention of an employer does not by itself authorize employer instructions.

The legacy passage checker remains unchanged and is used when original scope is unavailable. The new contract cannot use a rewritten fallback to authorize multiple actors. General or unknown actor labels cannot manufacture a multi-actor union. Conditional answers retain the existing conditions-only restriction. Mixed procedure/eligibility requests are not newly generalized.

The source-selection boundary is extracted without database or provider implementation changes so regressions can exercise the actual selector, per-passage checker, writer and verifier with fake providers. Selection still chooses at most two pages and makes one scope call per selected page. No retries or additional calls are added. The six-passage/12,000-byte evidence bound, complete provider-payload bound, output-token bound, source-use checks, snapshots and provenance remain enforced.

## Evidence and limits

Local evidence under `artifacts/partial-answer-coverage-20261104` preserves the exact captured input reproduction, canonical production-archive check and same-page actor probe. Its corrected same-page preview fixture supersedes the earlier mixed-page preview fixture; all files remain preserved. The pinned archive contains practical applicant and employer instructions, but whole saved pages cannot reconstruct the actual selected live passages or prove that any particular live verifier criticism was wrong.

Regression checks cover the captured question, all four languages, unchanged outgoing queries, private markers at the end and across the old query boundary, follow-up anchors, wrong actors, specialized workflows, conditional answers, malformed scope output and request-size limits. Fake semantic verdicts establish data flow and guard behavior only. They do not establish model answer quality or current legal advice.

Release review requires the isolated current-main unit, lint, type, documentation and Linux/OpenNext packaging checks plus independent diff review. The current application and private Agent share this answer engine, so a later A/B test compares delivery and observed quality on the patched engine. Before/after offline fixtures establish the deterministic fix; an old English answer versus a new Russian answer is not a causal quality comparison.

Public chat remains disabled by both production controls. Admin access remains authorized. The private hosted trial is stopped, with nine consumed slots and all failures/results preserved. Its 4 November private window has expired. Further hosted tests require a separately reviewed valid window, the unchanged shared spending and roster limits, fresh preparation checks and unused own-arm cases. No test history, budget or day is reset. Migri ingestion stays paused. No corpus, preparation, model, credential, production setting or Agent release is changed by this source patch.
