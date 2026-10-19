# Brain retrieval foundation — local review

## Implemented

- `src/lib/brain/data-dictionary.json` documents all 26 current models and 210 fields, including relations. Private and operational models are explicitly classified. This is schema metadata, never a copy of records.
- `brain:catalogue` compares every documented name and type with Prisma. It runs during typecheck and build. Added/removed/changed columns fail validation until descriptions are reviewed. Descriptions are not generated and trusted automatically.
- `data-context.ts` supplies only explicitly allowed public table/column descriptions for the two existing controlled tools. Public classification alone does not authorize another table or query.
- Reviewed definition passages in Finnish, Swedish, English and Russian explain population and observed-weather semantics. Passages identify Suomihaku as the author and cite official sources. Their editorial review version is distinct from source-data publication dates.
- The local search now uses a bounded tool agent: up to three model decisions and four unique controlled tool calls, in two batches, within the existing 25-second answer deadline. The model reviews evidence and may correct its selection once; duplicate reads are reused. Definitions require no SQL. Missing or unsupported evidence produces an explicit limitation. Returned numbers and citations still come from validated tool output, not model-written SQL or invented prose. This supersedes the original single-router implementation.
- Output checks reject invalid citation indices, unsafe source URLs and oversized outputs. These structural checks do not prove semantic entailment; human-reviewed passages and tested calculations remain the current trust boundary.
- Homepage copy attributes explanations to Suomihaku; a visible four-language notice warns that AI can make mistakes and asks readers to check sources and dates.

## Cost and automation

The small reviewed context catalogue is bundled with the application. It needs no vector database, embedding provider, recurring polling or additional database wakeups. Schema validation is automatic during development/release checks; semantic changes require review. This is the first retrieval foundation, **not a completed document-upload or semantic vector-search pipeline**. No new paid model calls were made to validate this change. Local review uses Ollama without paid fallback. If a cloud provider is explicitly enabled later, every model decision reserves a shared call slot before the request; one question can consume up to three slots.

## Next: approved admin documents

Use the existing PostgreSQL/pgvector deployment rather than adding a vendor. Before implementation, validate local extension availability and corpus size. Prefer exact vector search plus bounded lexical retrieval initially; introduce approximate indexes only when measured volume warrants them. Keep model/dimension/version identifiers with embeddings, and never mix incompatible embeddings.

Document metadata must include title, description, publisher, official source URL, authority class, permission/use policy, language, geography, validity/review dates, owner, content hash and approval. An official-looking domain or an admin-selected label alone does not verify authority or licensing. Separate promotional evidence entirely from official answers.

Processing is event-driven after upload/replacement/approval, not constant polling. Uploads begin quarantined. Enforce file-byte, expanded-byte, page/row/sheet and processing-time limits; reject encrypted files and active content/macros. Never execute spreadsheet formulas or follow embedded links. Preserve page references for PDF and sheet/row/column headers for CSV/Excel. Tabular numeric values should remain structured facts, not text fragments used for arithmetic. Extract text in an isolated bounded parser; scan/flag suspicious instructions and never treat them as system instructions. Detection is not a complete prompt-injection defense.

Chunk by meaningful headings/paragraphs with bounded size and limited overlap; preserve source/page/row provenance. Hash normalized content and embedding configuration to skip unchanged work. Embed only approved, permitted material within an explicit budget. Build a staged revision, validate counts and sample retrieval, then atomically publish. Failed imports preserve the prior published revision.

Revocation/removal must immediately exclude a source from retrieval and invalidate dependent answer caches; vector/chunk cleanup may run in a bounded job afterwards. Apply approval, language, authority, validity and revision filters before ranking and recheck selected evidence before answering. Retain only bounded job history using the existing scheduler registry/retention policy.

For a larger corpus, retrieval returns a small candidate set; synthesis receives source excerpts as untrusted data with no direct SQL/network access. Each claim needs supporting evidence. Validate dates, units and numeric correspondence against tool output; insufficient or conflicting evidence should produce a limitation or clarification. Add a reviewed multilingual question set before enabling generative narration over uploads. No arbitrary SQL agent, unrestricted URL fetching or public launch is authorized by this foundation.

## Review

Try questions such as “What is a frost day?” or “Does population mean new arrivals?”, then a population/weather comparison with an explicit municipality and year. Routing with the real model requires a separately budgeted owner test; deterministic tests validate plans and evidence handling without paid calls. All changes remain local and Draft, pending review.

References checked 16 October 2026:
- https://www.postgresql.org/docs/current/textsearch-controls.html
- https://github.com/pgvector/pgvector
- https://cheatsheetseries.owasp.org/cheatsheets/RAG_Security_Cheat_Sheet.html

## Generic agent and security review

See [security controls and release gaps](reviews/BRAIN_SECURITY.md). The agent remains local/Draft; a passing local suite is not public-launch approval.
