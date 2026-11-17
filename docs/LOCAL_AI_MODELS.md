# Local Brain models and provider switching

Local review only; no production changes or public AI release. Existing SQL tool restrictions and Draft gating remain. This adds inference/embedding infrastructure, not the document upload pipeline.

## Current state (17 November 2026)

Local development now uses the production profile only; this section supersedes the switching table and Ollama instructions below, which stay as history.

- Chat: OpenAI `gpt-6-luna` (`BRAIN_CHAT_PROVIDER=openai`, `BRAIN_OPENAI_ENABLED=true`, server-only `OPENAI_API_KEY`).
- Embeddings: Cloudflare `@cf/qwen/qwen3-embedding-0.6b` (`BRAIN_EMBEDDING_PROVIDER=cloudflare`, `BRAIN_REMOTE_EMBEDDINGS_ENABLED=true`, `CF_ACCOUNT_ID`, `CF_AI_TOKEN`, production `BRAIN_EMBEDDING_REVISION`). Copy the values from `.env.example`.
- There is no default provider and no fallback. Ollama and Cloudflare chat are refused; a missing or wrong value stops with a configuration error instead of quietly switching models.
- Local development has no usage caps of any kind (no daily, monthly, per-call, per-stage or output-token caps). Local calls are real paid calls on the production models; watch spend in the provider dashboards.
- Features that only worked with local Ollama embeddings (local ingestion, local RAG and criteria pilots, local ranker) now fail loudly until they are moved to the production embedding space.

See [production profile and caps](reviews/BRAIN_PRODUCTION_MODELS.md).

## Hardware and selection

Inspected 16 October 2026: RTX 5060 Laptop GPU, 8,151 MiB VRAM, about 16 GB physical RAM. Start with Qwen 3.5 **4B**, not 9B: browser, app, PostgreSQL, model context and runtime buffers also need memory. GPU offloading and throughput must be measured, not inferred from weight-file size.

EmbeddingGemma 300M is multilingual (including the project's four languages), 768 dimensions, forced to CPU with `num_gpu: 0`, four CPU threads, batches of at most four 3,000-byte passages, and no silent truncation. CPU inference still uses RAM and CPU; it is not resource-free. The original `gte-small` and `bge-small-en` suggestions are English-oriented and are not the multilingual default here.

Ollama v0.40.5 portable Windows runtime is downloaded from the official GitHub release, verified against release SHA256 `5134ce7e3bc8e94d0494721c799ec293b429450d0c52461b0ee3647dd3bb4bb7`. Runtime/weights/logs live only under ignored `artifacts/ollama-runtime/`. No global install, Windows service, login task or firewall opening.

## Start and test

From the repository root in PowerShell:

```powershell
./scripts/brain-local-models.ps1 start
./scripts/brain-local-models.ps1 pull
./scripts/brain-local-models.ps1 warm
./scripts/brain-local-models.ps1 status
node --conditions=react-server --import tsx scripts/brain-model-review.ts
```

First install: download the official `ollama-windows-amd64.zip` for the pinned release, verify SHA256 above, then extract into `artifacts/ollama-runtime/bin`. `start` launches a hidden process bound to 127.0.0.1:11434 with cloud features disabled, parallelism one, queue two, context 8,192 and at most two loaded models. Models are unloaded after idle periods (chat five minutes, embeddings one minute). The runtime is not automatically started at Windows login; run `start` after restarting the machine.

The review script forces local providers regardless of app settings, uses public example questions in fi/sv/en/ru, checks a small retrieval set and reads the local restricted SQL tool. No external inference or embeddings are called. Results in `artifacts/brain-local-model-review.json` are a smoke evaluation, not a broad accuracy benchmark. It does not publish embeddings or import documents.

## Switching

Set server-only variables in ignored `.env.local`, then restart the local app (the development supervisor watches env changes):

| Chat provider | Setting | Requirements |
| --- | --- | --- |
| Local Qwen 3.5 4B | `BRAIN_CHAT_PROVIDER=ollama` | Local Ollama running; admin only; no paid-call quota consumption |
| Existing Cloudflare Gemma 4 | `BRAIN_CHAT_PROVIDER=cloudflare` | Existing CF account/token; existing shared budgets remain |
| OpenAI GPT-4.1 mini | `BRAIN_CHAT_PROVIDER=openai` | `BRAIN_OPENAI_ENABLED=true`, server-only `OPENAI_API_KEY`; standard daily/monthly caps |

These are deliberately pinned model profiles in `model-provider.ts`; another model is added as an explicit tested profile rather than accepting arbitrary request-supplied names. There is no automatic fallback, even when a local model fails. OpenAI credentials have not been added or copied. OpenAI adapter verification uses fixtures, not paid requests. Cloudflare remains the compatibility default for an older configuration without the new provider setting; new local examples explicitly select Ollama.

Chat model changes do not require document re-embedding. Embedding changes do. `BRAIN_EMBEDDING_PROVIDER` is independent: `ollama` uses EmbeddingGemma 768 dimensions, `cloudflare` uses BGE-M3 1024, `openai` uses text-embedding-3-small 1536. Remote embedding calls additionally require `BRAIN_REMOTE_EMBEDDINGS_ENABLED=true` and use shared call caps; OpenAI also needs its enable flag. Do not enable external embeddings without reviewing corpus size and costs.

`BRAIN_EMBEDDING_REVISION` must identify the model revision; for Ollama it is the exact installed model digest from `/api/tags`, checked before each embedding batch. Vector space identity combines provider, model, revision, dimensions and input-format version. Query and stored document spaces must match. Rebuild into a staged index and publish atomically when changing profiles; never mix vectors just because dimensions match. The approved-document index itself remains a next milestone.

## Boundaries

Local chat still validates the same structured plan and uses the same controlled SQL; local does not mean accurate. A small model must pass a held-out multilingual evaluation before release. No additional vector database or paid subscription is introduced. Existing generic provider-error UI remains; cold-start latency is measured separately. Current cloud API adapters are contract-tested; no claim of live OpenAI account verification.

## Sources

- [Ollama Windows](https://docs.ollama.com/windows)
- [Ollama chat](https://docs.ollama.com/api/chat) and [embeddings](https://docs.ollama.com/api/embed)
- [EmbeddingGemma model and input formats](https://huggingface.co/google/embeddinggemma-300m)
- [Original GTE-small model](https://huggingface.co/thenlper/gte-small)
- [OpenAI structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs) and [embeddings](https://developers.openai.com/api/docs/guides/embeddings)
- [Cloudflare BGE-M3](https://developers.cloudflare.com/workers-ai/models/bge-m3/)

## Measured local review — 16 October 2026

- All 167 unit tests passed; provider adapter/type checks passed. Shared cloud-budget rehearsal also passed, including OpenAI denial at the ordinary cap while the Cloudflare override is enabled.
- Initial model warm-up exceeded the 60-second benchmark deadline once. It is recorded in `artifacts/brain-local-model-review-initial.json`; do not include it in warm latency claims. Use the `warm` command after starting the runtime before interactive testing. Normal web request deadline remains 25 seconds.
- Initial Russian Jyväskylä routing selected another valid municipality code. Added reviewed aliases and a deterministic mismatch guard for recognized explicit place names; unknown names/inflections still need broader evaluation. The guard is conservative, not a complete entity resolver.
- Final warm routing smoke set: 9/9 passed, 506–648 ms. A preceding pass was 515–1,869 ms. Tests are development examples, not held-out accuracy evidence.
- Direct restricted local SQL lookup returned Jyväskylä 2025 population, 149,895, with publication/source metadata. It is a local-data verification, not a new production import.
- Native-language embedding retrieval: 4/4 passed. Cross-language retrieval against English passages: 3/4 passed; Swedish `Vad betyder folkmängd?` incorrectly ranked the frost passage first. **Retrieval quality gate remains failed**; the script intentionally exits nonzero. Preserve this case for model/retrieval comparisons; do not hide it or claim full multilingual readiness.
- Ollama reported Qwen resident size 3,364,911,840 bytes on GPU. EmbeddingGemma resident size 692,993,392 bytes with `size_vram=0`. Observed total GPU use about 5.5 GB, including other applications. This is a point-in-time measurement, not a peak-memory guarantee.
- No paid inference, external embeddings, production DB changes, document imports or merges. App remains Draft. Cloudflare and OpenAI transport profiles have fixture validation; no live OpenAI call was made.

Local setup is usable for development and quality testing. Full RAG ingestion/retrieval is not implemented by this change; resolve the cross-language miss and evaluate a larger held-out corpus before public release.

Final browser verification: desktop and iPhone WebKit four-language flows both passed, including an actual local-model population answer through `/api/search`, Draft/public denial, settings and conversation controls. Draft restored; cloud usage remained 22 daily/22 monthly (no reset). Typecheck, scoped lint, 167 unit tests and documentation checks passed. A full hosted build/deployment was not performed.


## Optional 9B review — 18 October 2026
User-approved qwen3.5:9b-q4_K_M is installed locally. BRAIN_OLLAMA_MODEL accepts this exact name or qwen3.5:4b; default remains 4B. The review harness accepts BRAIN_REVIEW_MODEL without changing app configuration. The larger model did not improve the overall narration result and must not be treated as a quality fix. See [measured comparison](reviews/BRAIN_LARGER_LOCAL_MODEL.md).

## Saved-source ranking review — 19 October 2026

The local app explicitly selects the installed 9B profile for this review. This improves the tested source-selection cases, not necessarily every narration task. Flash attention is disabled in the portable launcher after a GPU allocation crash, and local chat uses `num_batch:128` with the existing bounded context. EmbeddingGemma stays on CPU. No hosted fallback is enabled. See [retrieval measurements and remaining limitations](reviews/BRAIN_INGESTION_RETRIEVAL.md).
