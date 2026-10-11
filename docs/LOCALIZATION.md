# Four-language interface

Implemented for owner review: English (`en`), Finnish (`fi`), Swedish (`sv`), and Russian (`ru`). No production deployment is part of this change.

## Behaviour

- The language links in the header work on public and account pages. Explicit switching preserves the page, URL filters and fragment. Statistics selections that exist only in component state reset when a full language navigation occurs.
- The explicit choice is stored in the `suomihaku-language` first-party cookie for one year (SameSite=Lax; Secure on HTTPS). On a visit to `/`, the saved choice wins; otherwise the supported browser language is used, then English. Explicit language URLs remain authoritative. The root redirect is private/no-store.
- Pages are translated on the server, including HTML language, headings, navigation, search/selector guidance, tooltips, chart units, empty/error states, sign-in and admin controls, and metadata. Client charts receive only the selected language catalog. No translation API or per-view charge is introduced.
- Sign-in links and safe same-origin dashboard/sign-out redirects use the chosen language. The existing verified-email admin allowlist, scanner protection, token expiry, CSRF checks and rate limits remain in force.
- Sitemap and alternate-language metadata cover the five public pages in four languages. Admin, account, business and legacy explorer routes remain excluded. Preview noindex remains in place until the separate launch decision.

## Imported data boundary

There are no schema changes, imports, updates or translations of stored Statistics Finland/PTV content. Numbers remain the same; only their locale-specific display changes. Whole-person counts still use integers. Published names, descriptions, country names and historical categories remain source content. Existing PTV language variants may be selected when available; otherwise the existing source-language fallback is shown and identified. A translated interface never promises that a service is delivered in that language.

Operational identifiers, source codes, UTC audit timestamps, raw job-result diagnostics and original service descriptions are not prose translations. Transactional email body templates remain the existing English templates; their sign-in links now point to the selected interface language.

## Maintenance

- English source copy is used as message keys; `src/lib/messages/fi.json`, `sv.json`, and `ru.json` hold the translations.
- Shared source copy lives in `src/lib/i18n.ts`. `translation-core.ts` contains the small browser-safe translator and preference resolver. `translate.ts` supplies catalogs on the server. `i18n-server.ts` reads the validated locale set by middleware, and `LanguageProvider` supplies it to interactive controls.
- Translate complete sentences with named placeholders when values need to move within a sentence. React escapes the resulting text; never inject translated HTML.
- New UI text must go through `tr`. The unit coverage test checks literal calls, raw JSX, shared copy, metadata, chart options, key parity and placeholders. Dynamic source strings are deliberately left unchanged; newly added dynamic UI label sets must be added to that coverage test.
- The current pinned Next/OpenNext combination uses supported middleware for locale routing. Next emits its middleware-to-proxy deprecation notice; a framework/proxy migration should be compatibility-tested separately, not bundled into translation work.
- These translations are implemented drafts for owner/native-speaker proofreading, particularly long Finnish/Swedish explanations. Automated tests verify behaviour and coverage, not idiomatic language quality.

## Local review and verification

Open `/en/statistics`, `/fi/statistics`, `/sv/statistics`, or `/ru/statistics` on the local preview. Check the language links, search a selector, change a map measure, open a chart comparison/tooltip, and browse services. The imported local live snapshot is retained.

Run `npm test`, `npm run lint`, and `npm run typecheck`. For the live local preview, set `E2E_BASE_URL=http://127.0.0.1:18788` and run `npx playwright test localization --no-deps --grep-invert="captured admin"`. `--no-deps` avoids running the entire desktop fixture suite as a dependency of the mobile project against live data.

The captured-admin test is opt-in: use a dedicated synthetic allowlisted email in `LOCALIZATION_ADMIN_EMAIL`, local `MAIL_MODE=capture`, and `--project=desktop --no-deps --grep="captured admin"`. It verifies fi/sv/ru sign-in, admin display and sign-out without queueing a job. It does not send external mail. Do not repeatedly run it against a shared identity or bypass email rate limits.

See [review evidence](reviews/LOCALIZATION.md) for the actual results and remaining review gate.
