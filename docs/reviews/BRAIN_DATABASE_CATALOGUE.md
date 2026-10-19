# Local database catalogue — 16 October 2026

Implemented, local review only. No merge, deployment or paid calls.

## Admin controls

Open /en/admin/brain (also fi, sv, ru). The Database catalogue panel provides Refresh and Rebuild. It inventories the generated Prisma schema, not data rows, credentials or arbitrary databases. After a Prisma migration and client regeneration, a refresh discovers new tables/fields. It does not detect out-of-band production schema changes.

Stable IDs identify database table/column entries; fingerprints cover descriptions, types, relations, source and access mapping. Refresh replaces changed metadata, adds missing entries and removes disappeared entries; repeated refresh is a no-op. Rebuild replaces the same snapshot, never appends duplicates. Both preserve the reviewed descriptions in code. One local AppMetadata snapshot and a transactional advisory lock provide bounded storage and serialised publication. No background polling or AI generation.

All 26 models / 210 fields are visible to authenticated local admins. Only explicitly mapped public tool fields have retrieval eligibility. New fields and type changes require reviewed descriptions; private and operational models remain excluded. Source mapping is currently at the reviewed population/weather tool level; other public datasets need reviewed mapping before retrieval. Catalogue entries are context, not query authorization.

## Verification

- Three unit tests pass: complete schema inventory/idempotency, private/unreviewed exclusion, new/changed/removed fields.
- TypeScript and scoped ESLint pass.
- Local authenticated HTTP review passes: first refresh 236 entries; repeat refresh 0 changes; rebuild remains 236 unique entries. Guest access denied, malformed operation rejected, all four localized admin pages render.
- Browser interaction and visual review remain outstanding; server rendering is not browser verification.

## Remaining work — not implemented by these controls

This snapshot is not yet a published vector index. Semantic indexing, embedding-version checks, retrieval evaluation and atomic index replacement still need completing before integrating this catalogue into answer routing. Existing controlled tools remain the runtime query boundary. Arbitrary model-generated SQL is not enabled.

Recommended next contract: model proposes a typed query plan against approved views and fields; trusted code validates and compiles it into parameterized SQL. Examples must be executable fixtures covering units, publication version, missing values and compatible geographical classifications. Retrieval scores select context, not permissions or correctness. Limit retrieved context and correction loops; answer with explicit missing evidence when those limits are reached.

Do not rewrite candidate SQL into COUNT as a safety test. PostgreSQL EXPLAIN without ANALYZE can plan a validated query; ANALYZE actually executes it. Planning is not a permission or semantic check. Keep least-privilege views, read-only transaction, timeouts, row limits and cost limits independently. Existing tool execution already uses restricted local access and bounded reads.

Research: [PostgreSQL EXPLAIN](https://www.postgresql.org/docs/current/sql-explain.html), [Anthropic building effective agents](https://www.anthropic.com/engineering/building-effective-agents). Prefer a bounded orchestrator over unnecessary separate model roles. This is an implementation grounded in existing practices, not a claimed novel algorithm.
