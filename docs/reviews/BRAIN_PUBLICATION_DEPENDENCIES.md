# Dependency-scoped preparation validation

A nightly weather publication update changed its end date and publication time while retaining the same build ID. The prior preparation snapshot still described the previous day. The global preparation check correctly detected that mismatch, but it ran before every prepared operation, so unrelated saved guidance and municipal population questions also stopped.

A fresh production connector snapshot on 5 November 2026 at 11:26 UTC reproduced `PREPARATION_PUBLICATION_CHANGED` in the unchanged deployed checker. All 34 preparation envelope hashes, all 28 dataset publication tuples and the PTV publication were unchanged. Only the weather publication tuple differed. This was application validation of one read-only repeatable-read connector snapshot, not a live `pg.Client` transaction replay or an answer-quality evaluation.

## Change

The request reader uses a versioned, closed dependency contract derived by server code. Known text capabilities require the existing frozen corpus generation, including its saved web and PTV documents. Statistical capabilities require every dataset family exposed by that capability. Weather operations require the complete weather publication tuple; live service operations require their live PTV publication.

The reader retains preparation envelope hashes, preparation identity, catalogue version, corpus archive, embedding space and eligible-generation checks. Required live publication validation and typed data reads share the existing bounded, read-only repeatable-read transaction. The validated plan and catalogue capability list are detached before asynchronous work, so callers cannot change which data are consumed after the dependencies are checked. Client or model fields cannot supply a dependency scope.

The default preparation check still compares every publication. Review and export callers retain that strict default. Empty or unresolved selection uses the strict default, while malformed or forged dependency objects are rejected. Relevant publication changes continue to stop a read.

## Limits

This restores isolation between unrelated data dependencies. It does not refresh stale weather coverage, certify current legal guidance, prove that a model selects useful passages, or establish complete answers. Weather operations using the changed publication remain blocked against the older weather preparation. A mixed request must validate all required dependencies.

No preparation records, corpus, vectors, production pointers, source permissions, model limits, provider keys or public-chat settings are changed. Admin access remains enabled; public chat and new private comparison starts remain disabled. Migri remains paused. Agent promotion and the new answer-quality comparison are separate gates.

## Validation

The release gates cover dependency-family and mutation regressions, a real PostgreSQL publication race, the full offline suite, type/lint checks, Linux OpenNext packaging and independent exact-source review. Their actual outcomes are recorded in the release evidence and pull request; passing these checks does not establish answer quality. No paid model evaluation is part of this source validation.

Detailed local evidence is preserved under `artifacts/partial-answer-continuation-20261105/prepared-readiness-plan-v1` and `publication-scope-v1`. Independent research and judge reports distinguish publication consistency, saved-source integrity, coverage and actual answer quality.
