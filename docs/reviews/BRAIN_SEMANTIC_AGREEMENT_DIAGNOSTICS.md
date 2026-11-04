# Semantic agreement diagnostics — 5 November 2026

The deployed Russian baseline test stopped during planning: `CRITERIA_PLAN`, `semantic-agreement`, attempt2, `SEMANTIC_CONSTRAINT_MISMATCH`. Five model pipelines completed, but retrieval and answer writing never started. The actual proposed plan and independent audit were not recorded, so the particular disagreement remains unknown. Public chat and further private tests remain off; the tenth consumed trial slot is preserved.

## Evidence before changing behavior

Offline fixtures reproduce a possible grouping disagreement: one complete applicant-and-employer requirement versus two separately described actor requirements. They also demonstrate the opposite weakness: equal counts and capability IDs can agree despite an omitted textual task. These are constructed cases, not recovered live outputs. Simply deduplicating text requirements would admit known omissions. The existing agreement and missing-requirement rules therefore remain unchanged.

The next diagnostic records what the existing normalized comparison can establish, without retaining private text. It makes no claim to repair the semantic disagreement or improve live answers by itself.

## Closed observation contract

The existing final planner diagnostic retains its three fields. An optional server-only `agreementDiagnostic` has six primitive fields: `version`, `kind`, `proposedAtoms`, `expectedAtoms`, `sharedAtoms` and `fieldMask`. Version is1; normalized atom counts are1–16 and shared count is0–16. The maximum follows the existing four-criterion/four-area bounds.

The summary consumes the unchanged `semanticSignature` output. It preserves numeric normalization/deduplication, named-area expansion, order independence and text multiplicity. Common rows cancel as a multiset. Raw criterion position, captions and ignored execution fields cannot create diagnostic differences.

An exact field mask is emitted only for one unmatched atom on each side with the same supported tuple shape. Bits0–8 follow the existing signature order: concept, operation, areas, year, detail, direction, limit, timeComparison, rankBy. Text atoms use only the first three fields. This identifies differences in normalized execution meaning, not which interpretation is correct.

Unequal residual counts are `cardinality`; multiple residuals with equal counts are `multiple-atoms`; a single text/numeric shape mismatch is `atom-shape`. Those structural kinds always use mask0. The implementation never guesses correspondence between multiple remaining criteria, including swapped cross-field associations. Agreement or an unexpected shape/bound produces no observation.

The frozen summary belongs to the identical final Error through a WeakMap. Each planner attempt clears the previous observation; a later different failure cannot inherit it. The logger projects it only for the final known semantic-agreement rejection. Strict own-data-property checks reject accessors, extra fields, symbols, coercible values and hostile objects. Diagnostic failures cannot replace the original exception.

No requirement text, query, location or time value, concept ID, prompt, draft, source content, exception stack or hash of those values enters this record. Existing server-generated request IDs provide correlation. Public and admin client error frames remain unchanged. No prompt/schema, model/provider, two-attempt repair limit, twelve-call guard, token cap, database read, corpus, preparation or deployment configuration changes are included.

## Current guidance applied

OpenAI distinguishes schema adherence from semantic correctness and recommends testing task-specific behavior. This supports preserving the semantic check and adding deterministic adversarial fixtures before modifying acceptance behavior. [Structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs), [evaluation guidance](https://developers.openai.com/api/docs/guides/evaluation-best-practices).

Cloudflare provides structured diagnostics events for significant agent operations. This patch extends the existing bounded server error event rather than adding another telemetry service. The installed AI SDK7.0.162 matches the official package registry checked on5November; its version-matched telemetry documentation warns that input/output recording is enabled by default when telemetry is active. No broad prompt/output tracing or dependency upgrade is introduced. [Cloudflare diagnostics](https://developers.cloudflare.com/agents/runtime/observability/diagnostics-channels/), [AI SDK telemetry](https://ai-sdk.dev/docs/ai-sdk-core/telemetry).

The existing main Worker persisted error policy is preserved. Cloudflare currently documents three-day Free and seven-day Paid Workers Logs retention, subject to event limits; those durations exceed the requested48hours without a new logging service or paid upgrade. No unlimited capture/delivery guarantee is inferred. [Workers Logs limits and retention](https://developers.cloudflare.com/workers/observability/logs/workers-logs/).

## Validation and release gate

Regression coverage checks normalized equivalence, every field bit, text multiplicity, maximum expansion, ambiguous associations, hostile/private inputs, exact error identity, stale-attempt clearing, unchanged call order and unchanged client frames. Fake providers test implementation contracts; they do not establish live model accuracy.

An initial integration fixture placed a private marker in a guidance search caption and was correctly rejected by the existing privacy guard before auditing. The failed run is preserved. The corrected fixture keeps the search caption public and tests private markers in non-query/error data; no product privacy check was loosened.

Full validation uses an isolated copy of current main plus the explicit six-file candidate, preserving all older snapshots and unrelated dirty work. The review records actual test/build results and the reused-dependency limitation. No provider call or paid comparison is part of this change. Independent code review and owner review are required before merge/release. A later private test requires a new explicit admission decision; the previous first-failure stop is still in force.
