# Intent-based tool routing — 18 October 2026

Local draft only; no merge, production changes or paid model/search calls.

## Diagnosis

The configured web planner was active; the bounded-loop pilot flag was unset. The exact English typo question chose web when replayed fresh, so its originally reported full-session failure is not claimed reproduced exactly. Equivalent Finnish, Swedish and Russian urgent-care questions were misclassified unsupported. Unsupported then returned null from the web pilot, unintentionally invoking the statistics agent. This reproduces a credible path to the irrelevant municipality clarification.

## Changes

Shared routing principles describe information needs rather than question strings: official next steps/access to professional help use guidance research, requested measurements and explicit directory contacts use the database. Ordinary typos must not prevent researching general guidance; previous topics do not control new questions. Asking how to access care is distinct from requesting diagnosis. Urgency, negation and location must remain in research tasks.

Unsupported web plans terminate; only a database plan falls through to the database agent. Permissions, evidence checks, read budgets and spending controls remain unchanged. No canned answer, municipality-specific correction or question-answer mapping was added. Both planner prompts use the same principles; the loop flag was not enabled.

## Local evidence

- Exact English typo plus equivalent urgent-care requests in fi/sv/ru: web planner and loop first-tool decision all chose web after the change (8 decisions).
- 24/24 varied local-model routing checks: six-turn conversations in each language covering population, residence procedure, document follow-up, urgent care after topic changes, library telephone lookup and private-password rejection.
- Provider-free handoff test confirms unsupported terminates and database falls through in all four languages.
- 323 unit tests, TypeScript and scoped ESLint pass.
- Evidence: artifacts/brain-urgent-before.log, brain-urgent-after.log, brain-routing-varied.log, brain-routing-boundary.log, brain-routing-unit.log, brain-routing-types.log, brain-routing-lint.log.

These are routing tests, not 24 fully researched medical or procedural answers. No external pages were fetched in this batch, and no authenticated browser full-answer result is claimed. The small model still sometimes mistranslates search terms/locations; routing success is not evidence of accurate final advice. Source validation and prior narration limitations still apply. Review at http://127.0.0.1:18790/en#ask before merging.
