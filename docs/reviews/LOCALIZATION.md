# Localization review — 11 October 2026

## Scope

Four interface languages: English, Finnish, Swedish and Russian. Translations cover public pages, selectors, accessible chart/graph controls and tooltips, account/admin screens, empty/error states, navigation and metadata. Each non-English catalog has 631 entries. Existing source statistics and PTV records are not translated or re-ingested.

Preferences use an explicit language URL plus a first-party saved-choice cookie. Browser preference is used on a first root visit. URL search filters/fragments survive an explicit switch. The browser downloads only its selected catalog; no translation provider or new package is needed.

## Completed local checks

- Unit suite: **48 passed**, including message coverage/parity, placeholders, preference precedence, safe fallback and public sitemap/canonical coverage.
- ESLint and TypeScript: **passed**.
- Next development server, real local published data: **16 desktop/mobile browser tests passed**. All four locales were checked on home, statistics, origins, services, about and sign-in pages. Tests cover searchable controls, keyboard selection, optional comparison charts, PTV graph controls, theme layouts, no horizontal overflow, language persistence, browser preference, canonical/sitemap output, no-JavaScript controls and localized missing-page recovery. No browser JavaScript errors were recorded.
- Automated accessibility checks on the translated statistics views: **passed** for desktop/mobile across the four locales. This is not a complete screen-reader audit.
- Captured-mail admin flow: **one grouped test passed** through Finnish, Swedish and Russian sign-in, confirmation, admin display and sign-out. Messages were captured locally; no external email was sent and this test did not trigger jobs. The test is opt-in for a dedicated synthetic allowlisted account, avoiding shared-account rate-limit conflicts.
- Visual inspection: Finnish desktop light and Russian mobile dark views inspected; translated labels fit without horizontal overflow.
- Final Linux OpenNext/Cloudflare build: **passed**. The same **16 desktop/mobile tests passed on the actual local Worker** in 33.7 seconds, including middleware locale propagation, preference redirects, no-JavaScript rendering and localized 404 recovery. The preview remains running at `http://localhost:18788` with the existing local live-data override. No cloud deployment was performed.

The broad legacy fixture browser suite is not claimed as passing here. An initial invocation pulled desktop dependency tests into the live-data run, including fixed-fixture assertions; it was stopped after failures. The localization suite was then run explicitly with `--no-deps` against live local data. The dedicated capture-mail flow was tested separately. No rate limits or importer integrity gates were weakened.

## Review limits / before public launch

- Owner/native-speaker proofreading is still needed for tone and idiomatic Finnish, Swedish and Russian. Message coverage tests cannot certify translation quality.
- Original service descriptions, municipality/country names and technical source/audit identifiers can remain in their published language. Published source-language variants are selected using the existing PTV fallback; descriptions are not machine translated.
- Existing transactional email body templates remain English; their sign-in destinations now follow the selected interface language.
- Statistics filters stored only in component state reset during a full language switch; URL-backed filters remain intact.
- The pinned Next version warns about deprecated middleware and internal Edge imports during compilation. Runtime compatibility must be judged by the actual Worker test below; future proxy migration belongs in a separately tested framework update.
- Production, public-domain routing and the production data transfer are unchanged. Preview noindex remains enabled.

See [implementation and review instructions](../LOCALIZATION.md).
