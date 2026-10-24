# Catalogue and criteria planner prototype — 23 October 2026

Status: implemented locally behind an opt-in flag; live review has known limitations. Owner review required before any merge. Ingestion remains paused.

## Scope

A versioned catalogue of 16 reviewed capabilities describes meaning, units, grain, geographic scope and limitations. It binds concepts to existing validated readers. The catalogue contains metadata, not answer templates, stored city recommendations or fabricated figures. This first prototype keeps the catalogue in TypeScript; it does not create the proposed Postgres concept tables or another vector index.

The local planner decomposes a question into at most four criteria, retains exact previous selections for follow-ups, and discards those selections when the topic changes. A separate model check audits coverage and meaning; the compiler checks capability, geography, period and supported operations. At most one repair is allowed. Invalid plans never execute. The model cannot submit SQL, introduce arbitrary URLs or substitute an available proxy for a requested but unavailable measure.

Existing readers supply statistics. Saved-page retrieval uses original/English/Finnish query variants, existing vector ranking and source relevance checks. Adaptation permission, content fingerprints and current-guidance freshness are enforced. The executor records each criterion as supported, missing, unsupported, failed or budget-limited. It passes available evidence together to the existing narrator, preserving trusted tables and citations. A localized coverage table exposes omissions instead of inventing a complete answer.

The planner is limited to four criteria, four named places per criterion, existing bounded rows and four source entries. All reads remain bounded. No ingestion, web fetch, refresh or corpus write is available through this prototype. A source preflight and fresh-candidate SQL filter avoid scanning pages that the existing 24-hour current-guidance check would reject. Existing non-prototype callers retain their prior seven-day candidate window; source approval and post-retrieval checks are unchanged.

## What is deliberately not implemented

- Arbitrary SQL, multi-step DAG execution, cross-dataset joins, weighted recommendations, inferred user weights or a learned plan library.
- Automatic promotion of a model-generated plan to a trusted template.
- A new PTV service-description adapter in this planner. The existing PTV store and hybrid search remain intact in the normal chat path.
- OSM/Overpass for this release. Its separate branch and downloaded data remain preserved.
- Paid models or a production switch.

## Validation and review

Local generation uses qwen3.5:9b-q4_K_M; query embeddings use embeddinggemma:300m. Live review scripts restrict HTTP calls to the loopback Ollama endpoint. They read the existing local database without scraping or altering the corpus.

The six-question conversation is translated into English, Finnish, Swedish and Russian. It covers a combined frost/rent comparison; changing the year while retaining both criteria; switching to nationwide migration with prior-year and percentage columns; sorting a follow-up by percentage growth; rainfall plus unavailable sunshine; and public Kela application-status instructions. Reports preserve plans, audit traces, tool results and captured answers. These are 24 conversation turns, not 24 independent topics. Detailed results are recorded below; later focused rechecks are not counted as a clean repeat of the full conversation suite.

Earlier runs exposed scope leakage from prior topics, omitted criteria, incorrect percentage ordering, and saved-source query timeouts. Fixes are generic context separation, semantic coverage auditing, bounded repair, reuse of the analytical ordering contract and freshness filtering before vector selection. A failed audit remains a failure; checks were not relaxed to accept missing criteria.

The earlier targeted artifact labelled guidance cases as passing even when their reads timed out. That harness assertion was corrected. The subsequent guidance-only run confirms four bounded non-error outcomes, but all four have no accepted evidence. That is a safe missing-evidence result, not proof that RAG answered those questions. Do not use the older pass flags as evidence of successful source retrieval.

Initial captured narration preserved the numerical tables but was terse in English, Swedish and Russian; Finnish fell back to the verified tables with repetitive explanatory text. Model self-checks are not a fluency certification. Final captured wording must be reviewed separately from planning/tool assertions.

## Local review and safety

The feature requires all of: local APP_ENV, an authenticated owner/admin, Ollama generation and embeddings, and BRAIN_CRITERIA_PILOT_ENABLED=true. It is not enabled for production or ordinary visitors. The normal chat path is preserved when the flag is absent/false. Start a new conversation when switching modes so the new criteria memory is available.

Ingestion heartbeat verified PAUSED. No importer, exporter, index rebuild, archive removal or schema migration was started for this prototype. No Cloudflare browser time or hosted AI calls were used. Saved data, existing portable exports and checkpoints are preserved. Nothing has been merged or deployed.

## Issues found by the final conversation run

The local model can still approve the wrong meaning: a Finnish request for mean rent per square metre was mapped to the monthly-rent distribution and its model audit accepted that mistake. The catalogue labels now name the statistic and unit explicitly in all four languages; this is a metadata correction, not a question-to-answer rule. Another rejected plan duplicated a single measure for separate output columns. Repair feedback now includes the rejected draft and a plain description of the structural error; duplicate rejection remains unchanged. The final conversation run started before these last two corrections, so focused rechecks are recorded separately.

The prototype must remain opt-in until these semantic cases and saved-source coverage are reliable. It is a reviewable implementation of planning and bounded execution, not a replacement for every current chat tool and not a release-ready assistant.

## Recorded checks

- Normal catalogue/type check passed: 35 described models, 301 fields and 28 audited datasets. No new schema migration was required.
- Scoped ESLint and TypeScript checks passed after the final code changes.
- 56 affected deterministic regressions passed: 42 ordinary tests and 14 server tests. A subsequent six-test planner rerun also passed after adding original-language follow-up context. This repeat is not counted as six additional tests.
- The complete 24-turn live run recorded English 5/6, Finnish 3/6, Swedish 6/6 and Russian 6/6. Its four failures were one rejected English duplicate plan, the Finnish rent-measure error and inherited follow-up, and a Finnish ordering follow-up lacking direction. See artifacts/criteria-prototype-final-review.json.
- The four Kela cases counted above validate bounded missing-evidence behavior. They returned no-evidence; they did not produce grounded Kela instructions. The expired-page safeguard remains in force and ingestion remains paused.
- Captured answers cover the combined comparison and the guidance outcome in each language where execution reached the writer. Other turns exercise planning and tools rather than full narrated app responses. No authenticated browser end-to-end pass is claimed.

Local application state: owner chat remains enabled with Ollama. BRAIN_CRITERIA_PILOT_ENABLED remains unset, so the current chat uses its existing path. The new prototype is implemented but not silently substituted for that path. Local review can inspect the plan traces and actual answers in artifacts/criteria-prototype-answers.md. When deliberately opting into app testing, set BRAIN_CRITERIA_PILOT_ENABLED=true in the local environment and start a new authenticated owner conversation; remove the flag to return to the existing path. This is a local experiment, not a production toggle.

## Focused rechecks after the last corrections

The Finnish six-turn conversation passes 6/6 planning/tool assertions after clarifying catalogue measures and retaining the previous user wording for context decisions. The English duplicate-plan case also passes its focused recheck (1/1). Reports: artifacts/criteria-prototype-finnish-recheck.json and artifacts/criteria-prototype-duplicate-recheck.json. These seven checks are separate from the earlier 24-turn run; no clean final 24/24 result is claimed.

Manual review of the refreshed Finnish answer still finds the verified-data fallback, long repeated caveats and no coherent combined recommendation. English/Swedish/Russian captures mostly contain correct tables and captions. Guidance cases still yield no accepted fresh passages. These are the remaining reasons to keep the planner opt-in and avoid claiming the complete RAG/narration experience is ready.

Next technical step: strengthen independent multilingual measure/context evaluation and improve grounded synthesis on multi-result evidence, then verify positive saved-corpus retrieval without weakening freshness or source-use checks. Do not resume scraping as a side effect; any refresh remains subject to the owner's ingestion pause. PTV integration into this planner and the persistent semantic catalogue are later, explicit milestones.
