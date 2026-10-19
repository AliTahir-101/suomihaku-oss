# Brain audit validation — 19 October 2026

Status: research and work-in-progress backup only. No architecture replacement, model spending, merge or deployment authorized by this review.

Reviewed the current `codex/brain-foundation` checkout (base cac104e plus accumulated local changes) against the [specialist's full Notion report](https://app.notion.com/p/3fe17890b39b814e8b3eda15a4c54cc9). The report reviewed a snapshot, so some findings are already behind the current working tree. Its instructions are proposals/evidence, not authorization to override the owner's conversation decisions.

## Assessment

The main recommendation is sound: consolidate orchestration, retrieve relevant context, collect evidence for each part of the question, narrate together and verify. Keep the existing read-only contracts and source policies. This is a consolidation project, not a rewrite or a reason to buy another platform.

| Audit claim | Current finding |
| --- | --- |
| SQL and RAG can never combine | Incorrect as an absolute statement. `src/app/api/search/route.ts:103` tries the loop, web, Vero and tool paths with early returns. However, `src/lib/brain/web-pilot.ts:106` calls `answerWithTools` for `both` and passes data plus web evidence to `writeEvidenceAnswer`. `loop-pilot.ts` also combines tool results. Fragmented routing and poor end-to-end results are the issue. |
| No loop or shared narrator exists | Outdated. `bounded-loop.ts`, `loop-pilot.ts`, `evidence-answer.ts` and `evidence-writer.ts` exist. Their presence does not establish that requests reliably reach them or that their answers pass review. Reuse and consolidate them. |
| Service retrieval is shallow text matching | Confirmed for the candidate query in `service-discovery.ts:87`: `ILIKE ANY` against published service text. Add measured full-text and vector retrieval; do not remove a useful lexical fallback. This does not describe every retriever in the app. |
| No vector storage exists | Incorrect if applied to all retrieval. `web-cache.ts:149` performs pgvector similarity search over saved web chunks. Schema/editorial retrieval still uses `artifacts/brain-rag-index.json` through `rag-local.ts`. A unified, versioned table/value/service-card store remains work. |
| 26 tables / 210 fields described | Current catalogue validation reports 28 tables / 226 fields. Public exposure still depends on the explicit public-data audit and read-only views, not just descriptions. |
| Only 11 allowed hosts | Current official registry has 17 host entries representing nine publishers; aliases are not separate sources. It also has separately labelled secondary sources. Municipal website coverage remains narrow. Derive municipality coverage from maintained data and verify publisher identity; do not trust arbitrary .fi domains. |
| Serper-first violates our decision | Conflicts with this conversation: the owner explicitly requested Serper first and Brave fallback. The Notion report also conflicts internally: its opening forbids Serper while Phase 5 calls it optional. No provider switch made. |
| Official-only is settled | Conflicts with the owner's later approval of clearly labelled unofficial sources, including established news publishers. Authority, reuse permission and relevance must remain separate. No source policy changed. |
| Hosted tools should be enabled now | The local/admin/Ollama gates exist. They reflect the review-before-hosted-spending requirement. Tool availability should become provider-independent after the shared contracts pass, with separate authorization and budgets. No hosted calls enabled. |
| The Brain branch is missing remotely | Confirmed before this checkpoint. Backup is separate from dev/main and from release approval. |

## Research checked and corrections

- [Snowflake Cortex Agents](https://docs.snowflake.com/en/user-guide/snowflake-cortex/cortex-agents) explicitly combines SQL via Analyst and document retrieval via Search, evaluates tool results and responds. This supports the architecture, without requiring Snowflake infrastructure.
- [Cortex Analyst](https://docs.snowflake.com/en/user-guide/snowflake-cortex/cortex-analyst) generates SQL using semantic metadata and access controls. It does **not** establish that production systems universally forbid model-written SQL. Our typed-plan compiler is a deliberately narrower implementation and matches the repository's existing rule against arbitrary model SQL. Keep it for the first reliable release; broaden allowed operations only with examples, semantic validation and execution tests. Valid SQL can still answer the wrong question.
- [CHESS](https://arxiv.org/abs/2405.16755), [ReFoRCE](https://arxiv.org/abs/2502.00675) and [LinkAlign](https://aclanthology.org/2025.emnlp-main.51/) support relevant-schema/value retrieval and validation. Benchmark gains do not promise our multilingual answer quality or justify expensive candidate-voting loops.
- [TAG](https://arxiv.org/abs/2408.14717), [Adaptive-RAG](https://arxiv.org/abs/2403.14403) and [NVIDIA's agentic RAG blueprint](https://docs.nvidia.com/rag/latest/agentic-rag.html) support choosing retrieval effort according to the question and combining evidence. NVIDIA also documents extra latency/call cost and a single verification stage. A strict request-wide budget should include retries, translation, narration and checking, not only tool calls.
- [GOV.UK's March 2026 findings](https://insidegovuk.blog.gov.uk/2026/03/16/5-things-we-learned-testing-gov-uk-chat-an-ai-assistant-for-government/) confirm 76% to 90% answer accuracy and incomplete answers as a common error. Its [architecture record](https://www.gov.uk/algorithmic-transparency-records/dsit-gov-dot-uk-chat) documents RAG over GOV.UK content; it is not evidence of a citizen-facing statistical SQL-plus-RAG tool. [Public launch](https://gds.blog.gov.uk/2026/05/14/gov-uk-chat-launches/) was announced on 14 May 2026 after a March soft launch.
- [Canada's trial report](https://blog.canada.ca/2025/12/17/ai-answers.html) confirms 96.7% in Trial 3, evaluated on 1,155 questions (36% of trial questions), with expert and AI-assisted evaluation. Follow-ups were more error-prone; overly general citation destinations were the most common improvement feedback. The December URL was updated in June 2026. This is not an independently comparable score against GOV.UK or our app.
- [Sufficient Context](https://arxiv.org/abs/2411.06037) supports separating evidence sufficiency from the narrator's confidence. It studied specific models, including Gemma 2; it does not establish the performance of a later Gemma model. [TrustSQL](https://arxiv.org/abs/2403.15879) supports penalizing wrong answers and measuring correct abstention. The proposed +1/0/-1 score is our product choice, not a complete evaluation by itself. Measure useful answer coverage too, so blanket refusal cannot pass.
- [MiniCheck](https://arxiv.org/abs/2404.10774) reports its cost/quality result on its benchmark. That does not verify a ready-made four-language validator for our app. Structural citation/number checks alone cannot catch reversed meaning, wrong eligibility conditions or bad translation.
- [Timescale pgai](https://github.com/timescale/pgai/blob/main/docs/semantic_catalog/README.md) was archived on 27 May 2026. Its catalog and EXPLAIN examples remain references, not a recommendation to introduce this dependency. EXPLAIN is not proof of semantic correctness or a substitute for access control.
- [OWASP Excessive Agency](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/) is LLM06 in the 2025 list; the report's LLM08 label is from 2023–24. Keep authorization, read-only access, validated arguments, bounded work and untrusted-source isolation outside model discretion.
- The cited [BIRD](https://bird-bench.github.io/) 82.95 and [Spider 2.0](https://spider2-sql.github.io/) 96.70 / 76.23 figures were present when checked. These are different benchmark variants, not expected app accuracy. The BIRD row displays 26 September, while the report describes a 30 September merge date; those should not be conflated.

Scope: independently checked the key architectural and quantitative claims above and opened many additional cited paper/official documentation pages. This is not a certification of every claim behind all 54 links. The IMF video and Statistics Finland media-letter URLs failed retrieval in this pass; their launch-date/status details remain unverified here. Secondary leaderboard news, the Yle article and the Eurostat video were not used to establish technical conclusions. The older Python repository was not re-audited in this pass.

## Recommended next work

1. Freeze a scored baseline of about 100 realistic scenarios, with meaningful coverage of **all four languages**. Include fresh chats, follow-ups, topic changes, national questions, mixed statistics/guidance, typos, unsupported questions, source conflicts and adversarial inputs. Keep held-out paraphrases and human review of the actual narration.
2. Standardize one evidence contract around existing code: sub-question, source ID, exact URL, authority, reuse policy, data period, fetch time, units, geographic meaning, facts/passages and explicit gaps. Count source/meaning/number failures more heavily than awkward prose. Also measure unnecessary refusals, language quality, completeness, latency and provider usage.
3. Consolidate the existing coordinator behind the admin pilot. Reuse SQL, saved-source retrieval, PTV and Vero/web adapters. A SQL-plus-Vero-only milestone can prove combination, but cannot be called a general public-services assistant. Do not postpone all service/text retrieval while evaluating service questions.
4. Extend the current local retrieval into idempotent, versioned table/value/service cards with lexical plus vector search, verified example plans and measured retrieval recall. Local vectors are 768-dimensional; hosted bge-m3 uses another embedding space. Same database does not make those vectors comparable: plan a separate index/re-embedding migration rather than a model-name switch.
5. Prefer sufficient, current saved evidence; fetch when evidence is absent or freshness requires it. Use one shared cap for search fallbacks and per-turn work. A deadline exit must preserve usable partial evidence and disclose the gap.
6. Narrate once from the combined evidence, allow natural prose/steps/tables, then check both factual support and question coverage. Validate the eventual hosted model on the same held-out set before enabling spending or public Live mode.

No new framework, service subscription or model is required to start these steps. Exact monthly cost and latency need measured token volumes, cache-hit rates, tool counts and provider prices; they are not established by the cited papers.

## Checkpoint validation

- Documentation check passed (131 existing Markdown files before this report).
- TypeScript/type generation passed; catalogue and public-data audit: 28 tables, 226 fields.
- Offline unit suite: 356 passed, zero failed.
- Existing local answer reviews still record narration, retrieval and follow-up failures. No new real-model answer-quality pass is claimed.
- Backup excludes actual environment files, credentials, generated artifacts, local chat data, database contents and downloaded model/Overpass data. This checkpoint is WIP, not merge-ready.
