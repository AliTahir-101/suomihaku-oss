# Generic municipality questions — local review, 16 October 2026

A broad introduction to a recognized municipality now defaults to a dated population overview, using the latest published year unless the user supplies a year. This is a general routing policy for known municipalities, not a Jyväskylä phrase match. Explicitly unsupported requests (housing, forecasts, etc.) cannot silently become population answers. Unknown places still require clarification. Existing factual formatting retains year-end dates, source versions, missing-data treatment and exact calculated values.

History remains bounded and untrusted. Explicit new user selections take precedence. Follow-ups can retain the displayed data year; a new request for latest data resolves it from the database. The regression set distinguishes explicit replacement from comparison, because “And Tampere?” alone can reasonably mean either.

Fresh city questions failed without history, so stored chat history was not required to cause the original bug. History can separately cause incorrect carried-over selections; both paths are covered by local model tests. A previous unrelated definition is not treated as authoritative user intent.

Verification scripts: brain-overview-review.ts (32 cases across en/fi/sv/ru: fresh municipality questions, replacement, year/topic changes and unsupported/unknown requests); brain-overview-api-review.ts (the exact broad Jyväskylä question through the local HTTP route); brain-long-conversation-review.ts (48 existing multilingual turns). Final results recorded in STATUS after completion. TypeScript and scoped ESLint pass. No paid calls, merge, production deployment or browser visual claim.

The final implementation adds an explicit overview choice to the model tool schema. Server validation normalizes that choice into the existing population contract before execution; invalid area codes and extra SQL fields remain rejected. This avoids relying on a long, competing default instruction. Initial attempts with prompt-only defaults passed some fresh cases but regressed definition follow-ups or misclassified introductions as definitions; those attempts are superseded.

Final deterministic suite: 198/198 pass. The new 32-case real local model overview set passes across four languages. Existing 48-turn regression and HTTP checks are recorded in STATUS when completed. Unknown places may correctly produce clarification or unsupported; tests require no fabricated data. Explicit replacement questions test replacement; ambiguous “And …?” wording is not assumed to have one uniquely correct interpretation.

Final verification: 32/32 overview cases and 48/48 long-conversation turns pass on the final implementation. The local HTTP original question and recovery case both return Jyväskylä 149,895 residents dated 31 December 2025; malformed/auth/cross-origin checks pass. Scoped lint and typecheck pass. No merge or paid calls.
