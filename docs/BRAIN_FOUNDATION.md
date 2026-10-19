> Update: the guided admin UI has been replaced by [conversational search and settings](reviews/BRAIN_SEARCH.md). The sections below preserve the foundation implementation history. Current review uses the homepage; `/admin/brain` now holds Draft/Live and allowance controls.

# Brain foundation — local review

Status: two controlled tools implemented locally on codex/brain-foundation. A local-only guided admin screen is available; no public chat, paid provider, embeddings, background job or production database change. Owner review required before merge. This is the first narrow increment, not the complete Brain.

## What exists

- `src/lib/brain/catalogue.ts`: versioned tool context, metric meanings, grain, units, caveats, source links and provider-neutral input schema. The actual tool response includes this context; it is not merely documentation invisible to a future model.
- `compare_population`: published total population for 2–4 known municipalities in one explicit year, plus previous-year net change and growth. Uses the same calculation as the comparison page. Age/language/origins tools remain later increments; never substitute population for arrivals.
- `compare_weather`: published station-based annual/year-to-date mean/min/max, precipitation lower bound and frost days. Uses existing weather window/cell logic. Includes station, publication, period, valid days, completeness and eligible deltas. Stable station selection follows the current comparison page; municipal labels are not a geographic area-average claim.
- `scripts/brain/views.sql`: reviewed prototype view definitions, mirrors the Prisma migration for three curated views; rehearsals replace them only inside a rolled-back transaction. Restricts access to current published statistical/weather data. Reads require validated dimensions and SQL-level output limits, with overflow rejection.
- `npm run brain:review`: refuses remote targets through the existing local database guard; creates a random NOLOGIN, non-superuser role with SELECT only on the three views. Tests private/raw table reads, writes, DDL and a 3-second server timeout. Runs tools and reconciles figures with local source rows. Rolls back the entire transaction, including role/views. It does not erase or change imported data. Requires the local development database owner to create the temporary role.

## Try and review

Run `npm run brain:review` from the checkout. Read `artifacts/brain-review.json` for actual results and `docs/reviews/BRAIN_FOUNDATION.md` for the readable sample. No AI API key is needed. The local admin screen is described below; this remains a guided tool review, not natural-language chat.

`tests/fixtures/brain-questions.json` contains 52 question specifications (13 scenarios in each of fi/sv/en/ru), with expected tool/clarification/refusal and explanatory requirements. These are a draft evaluation set for human review. They do not measure natural-language routing or model accuracy yet. English tool definitions can serve all locales; answer-language fidelity still requires model evaluation later. Do not report those question specifications as 52 passed AI evaluations.

## Guardrails and deliberate limits

Only two fixed operation names are accepted. Extra properties, arbitrary SQL/URLs, unknown municipality codes, duplicates, selections above four and invalid/future years are rejected before reads. Missing observations stay missing; preliminary states survive. Publication identity accompanies results so later caching can depend on the relevant data version. There is no answer cache to invalidate yet and no idle Neon polling.

No uploaded document is trusted as instructions. Future document ingestion must independently verify source authority, usage permission, effective dates and approval. Promotions remain separate. Existing quote-only restrictions in SEARCH.md still apply. No claims of legal advice or seasonal forecasts.

The library executor is internal, not an authorization boundary: its caller must provide the restricted connection and transaction. Local callers include the rehearsal, guided CLI and opt-in admin endpoint. The endpoint enforces admin authorization, same-origin requests, safe errors, a dedicated restricted login, read-only repeatable-read transactions and bounded inputs/time/results. Its concurrency limit is per process and only appropriate for this local review. A future hosted endpoint still needs shared concurrency/rate controls. No model may choose a connection, role or source version. Review role inheritance/PUBLIC permissions in the target database and prove denial there again. The view migration is applied locally only; production credentials and grants remain a separate review gate.

Do not choose a model or introduce a vector index for this milestone. Numeric answers are deterministic. A later model router must be evaluated against independent expected results; deterministic tool tests cannot prove it chooses the right tool.

## Research applied

- Anthropic, [Writing effective tools for agents](https://www.anthropic.com/engineering/writing-tools-for-agents): clear descriptions, meaningful bounded responses and evaluations. Applied through versioned context, small tool set and explicit review questions.
- OpenAI, [Designing agents to resist prompt injection](https://openai.com/index/designing-agents-to-resist-prompt-injection/): external content and tool authority must remain separated. Applied through fixed operations, no arbitrary URLs/SQL, no write tools and no document-to-instruction path.
- PostgreSQL, [client connection defaults](https://www.postgresql.org/docs/current/runtime-config-client.html): enforce execution timeout in the database. Applied and tested in the local restricted-role rehearsal.

Next: owner review of definitions and questions; add a small set of needed age/language operations; then an admin-only fake-router adapter and measured model evaluation under an explicitly approved budget. Document uploads and public chat remain separate reviewed work.

## Guided answers — next local increment

`npm run brain:ask -- --topic population --areas KU091,KU837 --year 2025 --language en`

Choose `population` or `weather`, two to four known municipality codes, an explicit year and `fi`, `sv`, `en` or `ru`. There are no default assumptions. Missing, extra or invalid parameters fail before database access. This is a guided query builder, not natural-language understanding: arbitrary text, keyword routing and paid models are absent.

The command uses the same temporary restricted views/NOLOGIN-role pattern, one named tool, three-second database statement limits and full rollback. It creates `artifacts/brain-answer-{topic}-{language}.md` and JSON containing both the answer and its evidence. It is a developer/local review entrypoint, not a web endpoint. No production authorization is inferred from a local pass.

Answer cards preserve withheld/preliminary/unavailable states and coverage, identify the published version and data period, and format numbers in the chosen language. The `answered`, `limited`, `unavailable` outcome distinguishes evidence availability; it is not a model-confidence score. Station/source labels are escaped in Markdown. Fixture questions remain an evaluation specification, not a trained router.

Next review gate: try the local admin screen and review its answer structure and supported scope. Only after that should we run a small independently scored model-routing trial under an explicitly approved spending cap. Document uploads and public chat are still deferred.

## Compact local admin screen

Open `/en/admin/brain` (also `/fi`, `/sv`, `/ru`), or Administration → Brain preview. Sign in with a local admin account using capture mail at `/en/dev/mail`. Choose population or weather, a year and 2–4 municipalities; press Show answer. Changing a selection clears the previous answer. Sources and publication details are expandable. This is guided input, not a free-text AI interpreter.

For a fresh local checkout, apply reviewed local migrations, then run `npm run brain:setup` once. It creates `suomihaku_brain_local` with SELECT only on curated views and stores its random credential in ignored `.env.local`. It refuses to overwrite existing setup. Restart the local server. The page/API require both `APP_ENV=local` and `BRAIN_PREVIEW_ENABLED=true`; the connection guard refuses remote hosts and other role names. Never copy this local credential to production.

Verify the actual login with `npx tsx scripts/brain-local-review.ts`. Browser checks require explicit `E2E_BRAIN_PREVIEW=true` and `E2E_BASE_URL=http://127.0.0.1:18790`; run `tests/e2e/brain-admin.spec.ts` separately for desktop, mobile and iphone-webkit with `--no-deps`. Ordinary suites skip this test because they do not provision the optional login or published data. There is no automatic polling, model call or Neon connection. Each button press performs one bounded local tool request.

[Local screen evidence](reviews/BRAIN_ADMIN.md).
