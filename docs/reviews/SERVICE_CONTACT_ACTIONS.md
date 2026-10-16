# Service contact actions — local review, 16 October 2026

The service-results review found that provider links and phones were hidden inside channel details. Named channels now expose their first provider link and first safely dialable phone, including published phone charges. Address-only channels show their address; channels without contacts explicitly say the snapshot has no direct contact and point to Suomi.fi. All original details remain expandable. Uncertain phone formats remain plain text, and a dial code alone is no longer treated as a phone number.

No new data import, database query, external request, client component, dependency or paid service. Existing service/channel limits and cache behavior are unchanged.

Validation: repository lint and typecheck passed; seven focused contact/national-PTV unit tests passed. Populated-local browser checks passed on desktop Chromium, mobile Chromium and iPhone WebKit, including both-theme accessibility, visible links outside closed details and horizontal overflow. This is browser emulation, not a physical iPhone test.

Browser reproduction: set E2E_BASE_URL to http://127.0.0.1:18790 and E2E_SERVICE_CONTACTS to 1, then run the service-contact-actions Playwright spec with desktop, mobile and iphone-webkit projects. It is opt-in because it needs populated PTV data.

Review at http://127.0.0.1:18790/en/services?municipality=091&q=library . Local only; owner review required before merge or production deployment.