# Brain admin local review — 16 October 2026

Scope: compact guided population/weather screen inside local admin, all four languages. No merge, cloud change or paid AI call.

- Prisma migration installs three public-data views locally. Dedicated login has no private/raw table read, write or DDL access, even when its default read-only setting is disabled. Runtime also opens a read-only repeatable-read transaction with statement and transaction limits.
- Browser checks cover anonymous denial, same-origin enforcement, extra SQL parameter rejection, no automatic tool request on page entry, population/weather answers, unavailable year, stale-answer clearing and mobile overflow. English screen passes axe WCAG A/AA checks.
- Desktop Chromium, mobile Chromium and iPhone-style WebKit each exercise Finnish, Swedish, English and Russian. WebKit exposed a pre-hydration quick-click issue; controls now remain disabled until interactive. This is browser emulation, not a physical iPhone test.
- 134 unit tests passed. Local tool rehearsal reconciles values with source rows and verifies restricted-role timeout/permissions. Lint, type checking and the isolated Linux OpenNext/Worker build passed.
- No claim of natural-language model accuracy: the 52 question specifications remain a review set. Native-language editorial review remains useful.

Local outputs are ignored under artifacts/brain-admin-*.log and screenshots. The local review address is http://127.0.0.1:18790/en/admin/brain. A local admin sign-in is required; captured sign-in mail is available at /en/dev/mail.

The new migration file is LF-normalized before commit; the local migration bookkeeping checksum matches those bytes. No production migration was applied.
