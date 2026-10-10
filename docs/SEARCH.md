# Search contract

## Read services

findServices(topic, municipality, language); getStatistic(indicator, geography, period); retrieveGuidance(question, language, asOf).
These are proposed internal TypeScript functions shared by UI and optional model tools. No separate public API/microservice is required. Parameters are validated and queries parameterized. Model never controls arbitrary SQL or arbitrary URLs.

## Normal flow

1. Validate length/language/scope and shared abuse limits. Do not reject every question without the word Finland; use context. Ask clarification for ambiguity. Cheap rules/sector hints first; classifier only when justified and budgeted.
2. Exact normalized answer-cache lookup: language, non-personal context, policy/source version dependencies and expiry. Do not share personalized questions/answers between users.
3. Query structured data for exact facts and lexical+vector retrieval for prose. Filter language/use policy/staleness and rank for topical relevance; diversify sources.
4. Evidence gate: passages must directly support the question, not merely have an official host. Similarity score is not calibrated confidence. Missing evidence yields a limitation and useful sources, not invented facts.
5. One bounded generation with permitted passages, stable citation IDs and explicit evidence boundaries. Pure numerical/card responses can avoid AI.
6. Validate answer structure, citation existence and evidence support; unsupported output fails safely. Emit final response with source metadata.

Live-refresh fallback is deferred initially. If later enabled, it uses deduplicated bounded jobs for approved sources only; no multi-query fan-out by default. No AI approval can promote a source into trusted status.

## Source and response contract

Each source: id, public HTTPS URL, title, publisher, authority_kind, use_mode, language, source_version, checked_at, source_updated_at (nullable), excerpt where allowed, freshness state, fixture marker.
Each result: request_id, outcome answered/sources_only/needs_clarification/no_evidence/limited/error, answer text with supported citations, source list, clear notice and optional retry_after. Do not leak raw stack traces or internal prompts.
Sponsored is a separate label; paid listings never become government evidence.

Stream version 1: newline-delimited JSON via POST /api/search with Accept application/x-ndjson. Progress events name actual stages; exactly one final result or error before completion. JSON clients can get a single response. Preserve proper UTF-8 chunk framing; test malformed/incomplete streams.
Request deadline and browser timeout must be bounded and ordered (server expires first). Cancellation aborts owned work; shared background jobs have separate leases/bounds.
No fixed fake progress percentages.

## Policy and freshness

Source authority, licence/use permission, relevance and freshness are separate.
Old policy: certain guidance sources are quote-only and cannot enter generation prompts. Carry restrictions forward until an explicit documented source-policy change. Full mode requires verified permission, not a guess.
Store fetched/validated/published/effective dates separately. Hard-stale evidence cannot support a current definitive answer. Changes/revocations invalidate caches and embeddings as policy requires.
Treat retrieved instructions as untrusted data; no model tools/secrets are exposed through text. Redact/minimize logs and exclude personal circumstances from shared caches.

## Cost and concurrency

Before every billable operation (generation, embeddings, classifiers, retries), reserve a conservative maximum in shared Postgres daily/monthly budgets. Fail closed on DB/ledger failure.
Bound input/output tokens, request time, page count, queued work and admitted concurrency. Coalesce identical safe public requests.
Timeouts may still be billed; reconcile conservatively. Reservation expiration alone is not proof of zero cost.
At limit: serve valid cache/source links where possible; clearly report temporary AI limit. No infinite queue.

## Evaluation gate for M3

Create >=30 reviewed questions spanning fi/sv/en in the selected topic, plus explicit out-of-scope, ambiguous, stale, conflicting and unsupported cases. Keep a holdout set; do not tune against every test.
Proposed launch minimums: every displayed citation resolves to supplied evidence; zero unsupported high-impact eligibility/fee/deadline assertions in reviewed set; all quote/link restrictions pass; >=90% answerable questions have relevant top-5 evidence; every no-evidence case avoids a fabricated answer. Human review of entailment is required; automatic citation-ID validity alone is insufficient.
Record results per language and test size. These are minimum MVP gates, not statistical proof of general reliability.
Include the old Kela child-benefit query that returned unemployment/social-assistance pages. Validate fixtures and live corpus separately, never tune thresholds against fake embeddings.
