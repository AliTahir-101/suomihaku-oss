# Local migration rankings and SQL examples review

Implemented locally, not merged or deployed.

- Nationwide migration rankings use published arrivals datasets, national scope, explicit/latest year and bounded top/bottom 1–20. Rank refers to country of previous residence and number of moves, not nationality or unique people.
- Latest locally published period is 2025. Numeric sorting independently checked against source rows; missing values and aggregate countries excluded. Country labels currently follow the English source classification.
- Twelve local Qwen conversations/turns across English, Finnish, Swedish and Russian verified latest top ten, previous year and top-five follow-up. A stale context problem was corrected by prioritizing validated current selection over older summary text.
- Four SQL examples cover explicit-year lookup, latest period, selected-area numeric ranking and previous-year join. All ran against restricted local Brain views. Absent-year test returned no rows. Explicit aliases, parameters, numeric casts, null handling, source identity and SQL row limits are included.
- Examples are exposed in reviewed tool data context and therefore in corpus generation. Existing persisted vector indexes have not been rebuilt by this change. They are planning examples, not authorization to execute arbitrary model SQL.
- Local checks: 334 unit tests passed; TypeScript and targeted lint passed. Evidence: artifacts/brain-migration-review.json and artifacts/brain-sql-examples-review.json.
- Browser visual verification remains outstanding because browser access was blocked by tool URL policy. General narration quality limitations documented in BRAIN_UNIFIED_ANSWERS.md remain; these tests do not establish universal answer accuracy.
- No paid model calls, production imports or merges.
