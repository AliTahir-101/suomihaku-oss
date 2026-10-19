# Source policy and failure messages — 17 October 2026

Local review only. No merge, deployment, paid AI calls, policy relaxation or increased search budget.

## Behaviour

- Police, Migri, DVV and ETK remain quote-only. Their original excerpts, publisher attribution and source links survive instead of becoming a false no-evidence answer. Text explicitly states that excerpts remain in their original language and may not cover the whole question. No model call is needed for an all-quote-only result.
- Mixed results narrate only permitted sources and append quote-only sources with correctly renumbered citations. Restricted material never enters the narration model.
- Separate localized outcomes distinguish absent evidence, missing extracted passage, source policy, generation failure and draft validation failure. Validation/generation failures retain links but do not promote a potentially irrelevant introduction into an answer.
- Source URLs and retrieval dates remain in source metadata. Model drafts cannot supply arbitrary URLs. Cancellation is still propagated, not converted into a misleading result.

## Evidence

296 unit tests passed. The source-policy contract review passed 40 checks across English, Finnish, Swedish and Russian, with ID-card, residence-permit and offline-application follow-ups, four quote-only publishers, mixed sources, empty passages, absent evidence, generation failure, validation failure and cancellation. Twenty adversarial rejection checks and the original quote-only gate also passed. These deterministic checks do not claim model-language accuracy.

A real local Ollama qwen3.5:4b four-language follow-up run used controlled tax-card evidence without external search calls. Swedish and Russian produced narrated answers. English and Finnish failed model validation and correctly displayed the new validation message with source links. This is NOT a four-language narration quality pass. See artifacts/brain-source-policy-local-model.log. No additional hosted AI spending.

Broader model reliability and interactive browser review remain open; this change fixes policy/failure handling, not those limitations. The narration review scripts now require the actual narrated-answer heading, so a fallback heading cannot count as a successful narration.
