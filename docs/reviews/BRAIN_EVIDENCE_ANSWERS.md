# Evidence-to-answer local review — 17 October 2026

Status: local review only; not ready to merge or release. No hosted-model calls or model downloads.

## Changes

- Extract complete heading sections and accessible collapsed accordion content from official page HTML. Suomi.fi's detailed YEL conditions were present in the fetched page but previously discarded as hidden content. Scripts and unrelated hidden content remain excluded.
- Preserve whole condition lists within bounded source context. Search can use its existing second attempt to find an adaptable official source when the first only permits quotations. Existing search/page-read limits remain.
- Have the model write concise original explanations referencing fixed source/passage IDs. Resolve those IDs server-side; reject nonexistent passages and unsupported numeric claims, including misleading substrings. Locale number formatting is supported.
- Check source support, question coverage, follow-up relevance and language. Allow one bounded correction attempt. Scope terminology to the evidence to avoid introducing unrelated services.
- Do not present an introductory quotation as a successful answer after narration fails. Retain source links with an explicit inability-to-verify message. Quote-only material is not silently paraphrased.

## Verification

294 unit tests, typecheck and scoped lint passed. Twenty adversarial rejection checks plus the quote-only source gate passed. Test scripts use local Ollama qwen3.5:4b; captured official HTML is reused without another paid fetch. No claims of browser verification.

The twelve-case local narration run covered Kela card, tax card and address guidance in English, Finnish, Swedish and Russian. It was not a clean quality pass: Finnish address narration failed, and a Swedish tax-authority translation needed correction. Scoped glossary corrections were subsequently added; they are not a substitute for a full successful rerun.

Latest controlled follow-up run: Swedish and Russian returned narrated answers; English and Finnish failed. Logs show the verifier inventing requirements or rejecting conditions already present in the answer. Earlier four-language captured YEL runs also failed on completeness, income definitions and/or validation. These are genuine release blockers, not passing tests. Synthetic fixtures test grounding behavior, not actual tax procedures.

Evidence: artifacts/brain-evidence-unit.log, brain-evidence-followups.log, brain-evidence-four-language.log, brain-evidence-captured-corrected.log. Scripts: brain-narration-contract-review.ts, brain-narration-review.ts, brain-evidence-captured.ts, brain-evidence-followups.ts.

## Remaining

Improve and evaluate generation/verification together on held-out complex guidance and topic-changing conversations. Do not weaken source checks merely to increase response rate. The local 4B model is currently unreliable both as writer and reviewer. Any alternative model needs its own evaluation; hosted spending remains disabled pending owner review. UI/end-to-end review and a fully passing multilingual quality run remain necessary before merge.

