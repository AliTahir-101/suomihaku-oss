# Comparison explanations — local review

15 October 2026. Separate branch `codex/comparison-explanations`; not approved for merging or production.

Employment and average-rent sections now explain their displayed comparison using the already loaded rows. No new database requests, AI, imports or schedules. Summary calculations are deterministic and bounded by the existing two-to-four municipality selection.

Each summary uses exactly one measure, source, period and unit. Employment uses its latest published year; housing uses the selected independent quarter and flat size. Neither is silently matched to the population year. Missing, suppressed, non-finite and negative values are excluded, never replaced by zero. Valid zero remains a value. Fewer than two usable municipalities produces an insufficient-data explanation, not a ranking. Partial coverage names every excluded municipality. Ties are described at the precision displayed in the chart, including multiple municipalities sharing an endpoint. No claim of best place, affordability or employment opportunity is inferred.

All four interface locales include complete sentence templates. Local checks: lint, typecheck, 96 unit tests; desktop/mobile browser flows including changing measures, quarters and flat sizes, partial coverage, no housing coverage, accessibility and both themes. Linux OpenNext Worker build passed, with existing vendor Edge-runtime and middleware-deprecation warnings. Translations have not had independent native-language review.

Review: http://127.0.0.1:18790/en/statistics/compare?areas=KU091%2CKU837%2CKU049%2CKU853&year=2025#housing-heading

Service discovery is a separate release: PR54 merged to dev; PR55 is pending acceptance of the preview-deployment check limitation. The owner-approved production indexes are applied and valid. PR54 Cloudflare application build passed but the separate preview deployment failed because no preview bindings were configured. This is not a production build failure or a hosted preview pass.
