# Mixed official and non-official narration — local review, 18 October 2026

Implemented on the existing review branch; not merged or deployed.

## Changes

The writer can combine adaptable official guidance and adaptable non-official context in connected paragraphs even when the question is not classified as background-only. Generated claims carry a purpose; non-official claims must be context. The semantic verifier receives source authority, the complete bounded evidence set and the draft, and must reject non-official requirements or invented agreement. These semantic checks remain model-dependent, not a guarantee.

Quote-only and link-only policies are unchanged. Wikipedia is the current adaptable secondary source; Yle and Red Cross remain labelled links, not paraphrased article content. No new website permissions, providers, paid plans or background jobs were added. Search/read budgets and the six-call narration ceiling remain.

Narration removes unused sources, renumbers citations, labels secondary paragraphs and follow-ups, and counts only cited sources. Attribution/licences apply only to used sources. Chat source details label official versus non-official sources using reviewed hosts, including official statistical data. Search has a localized explanation of mixed sources. No factual answers were hardcoded.

## Local evidence

- 327 unit tests passed, including mixed retrieval, citation remapping, four-language labels, source spoofing, quote-only rejection and invented numbers.
- TypeScript and scoped ESLint passed. Local homepage HTTP 200.
- Existing narration contract harness passed: 20 adversarial rejection checks, quote-only gate, translation repair and all-language repair/call ceilings.
- Real local Qwen 4B, synthetic source fixtures: 12 turns across English, Finnish, Swedish and Russian. Four initial mixed-source answers narrated; four deliberately under-supported evening-course/registration follow-ups failed closed; four answerable availability follow-ups narrated.
- These are rendering/behavior observations, NOT an accuracy score. Manual review found awkward Finnish, an English word in a Swedish sentence, and unnecessary context repeated in follow-ups. The model checker missed these. Some recommendation wording was stronger than desirable. Do not claim production readiness.
- Raw outputs: artifacts/brain-mixed-sources-review.json and artifacts/brain-mixed-followup-review.json. Fixtures were not ingested into the source database. No paid model/search/browser calls were made.

## Review and outstanding work

Review at http://127.0.0.1:18790/en#ask with the existing admin-only draft. The actual search results determine whether a permitted secondary source is available; the app does not force one into every answer. Live unofficial-site crawling was not revalidated in this task. Browser interaction review and broader held-out quality evaluation are still required.

This change covers official/unofficial web narration. The earlier request for one synthesized database-plus-web answer remains outstanding: the current both-route still combines separately prepared answers. Do not describe this change as completing that larger pipeline correction.

Keep unmerged pending owner review and remaining quality work.
