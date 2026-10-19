# Secondary sources and follow-up review — 17 October 2026

Local admin review only; no merge, production deployment, hosted-model spending, model download or increased search budget.

## Implemented

- Shorter generation and validation instructions. The checker must compare actual statements with passages, without inventing missing conditions. Structured checking includes a short reason before verdict fields. Procedural answers explain documented options instead of appending speculative follow-up questions. A known incorrect Finnish authority translation is rejected before display.
- Separate source authority from reuse permission. Existing official registry remains official-only. Secondary sources have an independent allowlist and kinds: encyclopedia, news, NGO. Unknown hosts remain rejected.
- Wikipedia article text in en/fi/sv/ru can support explicitly classified background questions. Adapted paragraphs are marked non-official and attributed to Wikipedia contributors, linked to the article, with CC BY-SA 4.0 adaptation licensing. It cannot enter narration for procedural plans, identified services, named authorities or plans without explicit background classification.
- Yle and Finnish Red Cross are link-only references. Their bodies never enter the fetcher or model. No article scraping, quotation or summarization permission is implied by search visibility.
- Prefer relevant official search hits; use the existing second search for an official reference when no adaptable official evidence was found. Retain at most two secondary links; keep the existing two searches/three page-read bounds. An official link does not automatically certify a secondary claim. No verified badge is generated.
- Fetch and redirect validation, robots/no-AI restrictions, size limits, source escaping, metadata and safe-citation checks remain enforced. Wikipedia non-article namespaces are rejected. Server-side policy controls are not supplied by model output.

## Source terms checked

- Wikipedia text: https://meta.wikimedia.org/wiki/Terms_of_use/Creative_Commons_4.0/en — CC BY-SA 4.0, attribution and share-alike obligations. No images imported.
- Yle: https://yle.fi/a/20-10004373 — linking allowed; broader text/data mining restricted. Link-only in this pilot.
- Finnish Red Cross: https://www.redcross.fi/legal-notices/ — linking allowed, other content reuse requires permission. Link-only.
- Global Voices was researched (https://globalvoices.org/about/global-voices-attribution-policy/) but NOT enabled: article-specific author attribution and exceptions need separate handling. This is not unrestricted web ingestion or an admin document-upload implementation.

## Tests and remaining limitations

298 unit tests, 16 secondary-source contract checks, 40 policy/failure checks and 20 adversarial rejection checks passed. These are controlled tests, not broad answer-accuracy certification.

Real Ollama qwen3.5:4b tests used controlled source fixtures with no paid searches. The original offline-service follow-up returned narrated answers in all four languages after the checker change (artifacts/brain-followups-reviewed.log). A wider 12-question run returned 11 narrated answers, with a Swedish tax-card failure; manual review also found unnecessary follow-ups, subsequently suppressed for procedural plans.

Six varied follow-ups/topic changes exposed a Finnish paraphrase that incorrectly recommended the unavailable online option and mistranslated Verohallinto. The test initially counted a narrated heading as success; its assertion was strengthened. The wrong-name answer is now rejected. Latest reviewed run: five narrated answers, one Finnish validation fallback (artifacts/brain-varied-followups-reviewed.log). This remains a release blocker. Do not describe English/Finnish follow-up reliability as completely solved or equate an automated heading check with factual correctness.

Secondary background narration and source boundaries were tested with fixtures, not an end-to-end live Wikipedia scrape. Browser UI review, a broader held-out quality evaluation, and the remaining Finnish issue are still needed. No public release is authorized by this report.
