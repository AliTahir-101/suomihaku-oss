# SEO build-now review: 3 November 2026

Scope: AI Hub message/thread 331, seven owner-requested SEO items; follow-up thread 334 restores item 7 only on PR #112. Owner Ali Tahir confirmed on 3 Nov 2026 at 23:50 Helsinki time that the 30,000+ figure is based on actual numbers and must stay. Implemented and locally tested for owner review. No git commands, PR edits, merge, deployment, publishing, database access, schema changes, provider calls, images, dependency changes or environment-file edits. URL locales remain fi/en/sv/ru.

| Item | Files changed | Acceptance criterion | Result |
| --- | --- | --- | --- |
| 1: Statistics metadata | src/lib/site-metadata.ts; src/lib/messages/{fi,sv,ru}.json; tests/unit/seo-metadata.test.ts; tests/e2e/seo-build-now.spec.ts | Four localized keyword titles; existing site suffix exactly once; matching descriptions and social fields; no title year; rendered titles <=60 characters and descriptions <=160 | PASS: all four metadata and browser cases |
| 2: Statistics H1 | src/app/[locale]/statistics/page.tsx; tests/e2e/seo-build-now.spec.ts | Exactly one H1 matching localized metadata title; slogan immediately below as paragraph; eyebrow, intro, other headings and dashboard unchanged; mobile layout | PASS: all four locales; text and heading checks; no page or heading overflow at 320, 390 and 1280px |
| 3: Twelve contextual links | src/components/inline-text-link.tsx; src/app/[locale]/page.tsx; src/app/[locale]/about/page.tsx; src/app/[locale]/statistics/compare/page.tsx; three message catalogues; tests/unit/seo-links.test.ts; tests/e2e/seo-build-now.spec.ts; scripts/unit-tests.mjs | Three links per locale to URL-prefixed statistics; only exact anchor words linked; unchanged sentences and navigation; safe rich text | PASS: all 12 unit-render and real-page checks; no placement skipped |
| 4: Finnish services title | src/lib/messages/fi.json; tests/unit/seo-metadata.test.ts; tests/e2e/seo-build-now.spec.ts | Finnish title uses palveluhaku; other titles, descriptions and H1 unchanged | PASS: separate punctuation-free metadata key supports Finnish-only change; visible heading key and services components untouched |
| 5: Sitemap privacy exclusion | src/app/sitemap.ts; tests/unit/localization.test.ts; tests/unit/seo-metadata.test.ts | Exactly 28 unique URLs, no privacy URL, all accepted by production middleware index rule; privacy remains noindex | PASS: middleware invoked for every sitemap URL and all four privacy URLs; privacy metadata, page, footer and middleware unchanged |
| 6: Hreflang x-default | src/lib/site-metadata.ts; tests/unit/localization.test.ts; tests/unit/seo-metadata.test.ts; tests/e2e/seo-build-now.spec.ts | All public metadata retains canonical and fi/en/sv/ru alternates, adds x-default for same Finnish path | PASS: all 32 page/locale metadata combinations; rendered heads checked on 20 localized pages |
| 7: Homepage metadata claim | src/lib/site-metadata.ts; src/app/layout.tsx; three message catalogues; metadata tests | Restore exact dev b2edd1c homepage descriptions in all four locales and social fields; retain visible copy | REVERTED by owner decision, 3 Nov 2026, 23:50 Helsinki: original 30,000+ key restored; unused replacement key removed |

## Initial validation before the item 7 follow-up

| Check | Result | Evidence |
| --- | --- | --- |
| npm run typecheck | PASS | artifacts/seo-typecheck.log |
| npm run lint | PASS with two existing warnings | artifacts/seo-lint.log: unused eslint-disable directives in generated src/workers/brain-fetch-env.d.ts at lines 10954 and 10971 |
| npm test | PASS | artifacts/seo-test.log: 666 server tests and 23 DOM/Next runtime tests, zero failures |
| npm run build | PASS | artifacts/seo-build.log: native Next.js 16.4.3 webpack build, 97 static pages; existing middleware-to-proxy deprecation warning |
| Local Chrome page checks | PASS | artifacts/seo-browser.log: four tests, 20 page visits, all 12 links; mobile and desktop geometry checks |

Commands used npm.cmd on Windows because PowerShell blocks npm.ps1. Node was v25.2.1, not the declared Node 22 Linux baseline. No Worker build was run. Native build and localhost checks do not establish deployment readiness.

Build and server used process-only APP_ENV=local, SOURCE_MODE=fixture, AI_MODE=fake, MAIL_MODE=capture, disabled Brain flags, NEXT_TELEMETRY_DISABLED=1, and DATABASE_URL/DIRECT_DATABASE_URL=disabled-for-offline-seo. The deliberately invalid URL is rejected before constructing a database client. No .env file was read manually or modified. Next reported loading its existing .env.local, with these process overrides taking precedence. The local server was bound to 127.0.0.1:3186. The standard npm start equivalent reports the existing output:standalone warning but successfully served these native checks.

The browser run used installed Chrome because the matching Playwright browser binary is absent; no browser download was attempted. Reproduce with the local server above and a Playwright config pointing at tests/e2e/seo-build-now.spec.ts, baseURL http://127.0.0.1:3186, channel chrome, one worker. The local config is artifacts/seo-playwright.config.ts; run node node_modules/@playwright/test/cli.js test --config artifacts/seo-playwright.config.ts. Check artifacts are ignored local evidence, not product source.

Initial validation issues were fixed before the final passes: PowerShell ASCII piping damaged new translations, corrected using UTF-8; the new test initially used delete on required APP_ENV, corrected to Reflect.deleteProperty; component rendering initially hit esbuild parent-directory resolution, changed to in-memory transform. The first browser run assumed the national directory H1 even with no database; its assertion now recognizes the existing Helsinki fallback as well. No product service-heading change was made.

## Scope and evidence notes

- PTV source confirmed without fetching: src/lib/ptv/contract.ts:3 and src/lib/ptv/national-contract.ts:66 use api-gw.palvelutietovaranto.suomi.fi/api/v12; src/components/national-directory.tsx attributes services to Suomi.fi PTV.
- All three requested sentences exist. The homepage sentence is the final sentence of copy.search.note, whose full translated paragraph is preserved. InlineTextLink slices around the exact translated anchor and uses next/link with the existing global link styling. A missing anchor leaves plain escaped text intact.
- Statistics H1 reuses publicPages["/en/statistics"][0], preventing title/heading translation drift. The slogan uses the existing paragraph style. No CSS, dashboard controls, tables, source notices or navigation changed.
- The Finnish metadata key is "Find help across Finland"; the national H1 key includes its final full stop. Only the former Finnish value changed. With database access disabled the unchanged services page renders its pre-existing Helsinki fallback.
- Follow-up: homepage metadata and the root fallback use the original 30,000+ key again. Its existing translations are unchanged. The unused Suomi.fi catalogue replacement key was removed from all three catalogues. Visible homepage copy and the social-image generator remain unchanged.
- Initial reviewed baseline comparison before the follow-up: only six message keys added per catalogue; Finnish additionally changes the one services title value. All old homepage and link-sentence translations remain byte-for-byte equal as strings. Other page title/description definitions are unchanged. Existing privacy entry formatting was normalized only.
- Applied the React best-practices skill to the edited components: server rendering retained, no new hooks/state/effects or data-fetching work, no translated HTML injection, no new dependency or client boundary.
- Limitations: browser checks cover the unavailable-data state and text geometry, not populated database dashboards. No image or screenshot artifact was created. No Linux/OpenNext build or live deployment verification was performed, per scope.

## Every new or changed translation

The following are the exact current strings after the item 7 restoration, including the selected Swedish and Russian copy for native-speaker review. Anchor translations reuse the matching words already present in each existing sentence.

### en

- Statistics title and H1: Finnish cities and municipalities by population
- Statistics description: Compare population, age groups and registered mother tongues in Finnish municipalities, with Statistics Finland as the source and the year shown.
- Homepage metadata description (restored): Explore Finland through official data and 30,000+ public services, explained in our own words with sources you can check.
- Compare link anchor: population, annual change
- About link anchor: published statistics
- Homepage link anchor: statistics

Statistics rendered title length including " · Suomihaku": 59; description length: 145.

### fi

- Statistics title and H1: Kuntien asukasluvut ja väestötilastot
- Statistics description: Vertaa kuntien asukaslukuja, ikäryhmiä ja rekisteröityjä äidinkieliä. Lähteenä Tilastokeskus, ja tilastovuosi näkyy.
- Homepage metadata description (restored): Tutustu Suomeen virallisen tiedon ja yli 30 000 julkisen palvelun kautta. Selitämme asiat omin sanoin ja tarjoamme lähteet tarkistettaviksi.
- Compare link anchor: väkilukua, vuosimuutosta
- About link anchor: julkaistuihin tilastoihin
- Homepage link anchor: tilastoihin
- Services metadata title: Palveluhaku: löydä julkiset palvelut

Statistics rendered title length including " · Suomihaku": 49; description length: 116.

### sv

- Statistics title and H1: Finlands städer och kommuner efter invånarantal
- Statistics description: Jämför folkmängd, åldersgrupper och registrerade modersmål i Finlands kommuner, med Statistikcentralen som källa och statistikåret angivet.
- Homepage metadata description (restored): Utforska Finland genom officiella uppgifter och över 30 000 offentliga tjänster, förklarade med våra egna ord och källor du kan kontrollera.
- Compare link anchor: folkmängd, årlig förändring
- About link anchor: publicerad statistik
- Homepage link anchor: statistiken

Statistics rendered title length including " · Suomihaku": 59; description length: 139.

### ru

- Statistics title and H1: Города и муниципалитеты Финляндии по населению
- Statistics description: Сравните население, возрастные группы и зарегистрированные родные языки в муниципалитетах Финляндии. Источник: Статистическое управление Финляндии, год указан.
- Homepage metadata description (restored): Узнайте Финляндию через официальные данные и более 30 000 государственных услуг: мы объясняем своими словами и приводим источники для проверки.
- Compare link anchor: население, годовое изменение
- About link anchor: опубликованную статистику
- Homepage link anchor: статистику

Statistics rendered title length including " · Suomihaku": 58; description length: 159.

## Preserved numeric-claim occurrences

Owner confirmed retention of the figure on 3 Nov 2026 at 23:50 Helsinki time. These pre-existing occurrences remain unchanged. No visible copy or social images were regenerated. The restored metadata definitions also contain the original key.

| Location | Remaining occurrence |
| --- | --- |
| src/lib/i18n.ts:30 | Visible homepage intro, 30,000+ public services |
| src/lib/messages/fi.json:1031 | Old visible intro key and Finnish yli 30 000 translation |
| src/lib/messages/sv.json:1031 | Old visible intro key and Swedish över 30 000 translation |
| src/lib/messages/ru.json:1031 | Old visible intro key and Russian более 30 000 translation |
| scripts/generate-social-images.mjs:20 | Existing social-image copy generator uses old intro key |
| docs/reviews/ORIGINS_COPY_CLARITY.md:5 | Historical 30,000+ claim and earlier snapshot evidence |
| docs/reviews/BRAIN_OFFICIAL_WEB.md:96 | Historical proposed 30,000-service generation |
| docs/PRODUCTION_REFRESH.md:10 | Unrelated 30,000 ms CPU limit |
| docs/REFRESH_OPERATIONS.md:144 | Unrelated historical 30,000 ms CPU limit |
| docs/reviews/BRAIN_FOLLOWUP_SOURCE_REVIEW.md:39 | Incidental substring in 1,130,000 budget amount |

Search included product source, scripts and documentation; no matching isolated-experiment source occurrence was found. Generated artifacts, dependencies and lockfiles are not source-copy claims. This review itself repeats the searched number only to document the requested inventory.

## Files changed

- src/lib/site-metadata.ts
- src/app/layout.tsx
- src/app/sitemap.ts
- src/app/[locale]/statistics/page.tsx
- src/app/[locale]/statistics/compare/page.tsx
- src/app/[locale]/about/page.tsx
- src/app/[locale]/page.tsx
- src/lib/messages/fi.json
- src/lib/messages/sv.json
- src/lib/messages/ru.json
- tests/unit/localization.test.ts
- scripts/unit-tests.mjs
- src/components/inline-text-link.tsx
- tests/unit/seo-metadata.test.ts
- tests/unit/seo-links.test.ts
- tests/e2e/seo-build-now.spec.ts
- docs/STATUS.md
- docs/reviews/SEO_BUILD_NOW_2026-11-03.md

## Owner handoff

Items 1 through 6 remain implemented; item 7 is reverted by owner decision. Review the Swedish and Russian wording with native speakers. The Russian proposal below is not applied. The watcher can commit/push this follow-up on codex/seo-build-now to update PR #112; no git command was run by Codex. Owner review remains required before any merge. No merge or deployment is authorized by this report.


## Proposed Russian homepage description (for native review, not applied)

Откройте для себя Финляндию: официальные данные и 30 000+ государственных услуг. Объясняем своими словами и приводим проверяемые источники.

Length: 139 characters, including spaces and punctuation.

English back-translation: Discover Finland through official data and 30,000+ public services. We explain in our own words and provide sources you can check.

This proposal is for native review only. The existing ru.json value is unchanged.

## Item 7 follow-up validation

Read-only comparison of local commit objects confirms that the four restored descriptions match dev b2edd1c. Against 32041af, each message catalogue has exactly one removed key and zero changed values; original translation lines are preserved byte for byte. No git command was used. Tests pin the four historical descriptions in tests/fixtures/seo-homepage-descriptions.ts and verify description, Open Graph and Twitter fields. The root fallback key is asserted separately.

Follow-up files: src/lib/site-metadata.ts, src/app/layout.tsx, src/lib/messages/fi.json, src/lib/messages/sv.json, src/lib/messages/ru.json, tests/unit/seo-metadata.test.ts, tests/e2e/seo-build-now.spec.ts, tests/fixtures/seo-homepage-descriptions.ts, docs/STATUS.md, docs/reviews/SEO_BUILD_NOW_2026-11-03.md.

| Check | Follow-up result | Evidence |
| --- | --- | --- |
| npm run typecheck | PASS, zero TypeScript errors; catalogue audit covers 38 tables, 327 fields, 28 datasets | artifacts/seo-restore-typecheck.log |
| npm run lint | PASS, zero errors and two existing generated-file warnings | artifacts/seo-restore-lint.log |
| npm test | PASS, 667 server tests plus 23 DOM/runtime tests, 690 total, zero failures | artifacts/seo-restore-test.log |
| npm run build | PASS, 97/97 static pages; existing middleware deprecation warning | artifacts/seo-restore-build.log |
| Focused Chrome checks | PASS, 4/4 locale tests, 20 page visits, all 12 contextual links | artifacts/seo-restore-browser.log |

The statistics, services, sitemap (28 URLs) and x-default assertions remain intact and pass. The removed all-page numeric-absence assertion is replaced with exact homepage metadata expectations. Browser assertions verify the actual generated description, Open Graph and Twitter tags against the historical fixture for every homepage locale.

Checks used npm.cmd and Node v25.2.1 with the same process-only offline build/server settings described above. No Worker build, database access, provider calls or deployment verification was performed. The local server emitted the existing standalone-start warning and was stopped after browser verification. Browser execution also emitted a harmless NO_COLOR/FORCE_COLOR warning. No product check failed. Owner review of PR #112 remains the next step; this follow-up does not authorize merge or deployment.
