# Business sign-in and admin foundation
Status: implemented and locally validated; PR #3 awaits owner review. Owner requested this step before completing M2 on 10 October 2026. It implements the identity part of M4 early; business profiles, uploads, billing and public listings remain later work.

## Identity
Adapted Barakah's Auth.js database-session and email-provider pattern; no story, family, Telegram or reference-user data is copied. Exact dependencies: next-auth 5.0.0-beta.32 and @auth/prisma-adapter 2.11.3 (the versions from the Cloudflare experiment). Auth.js remains a prerelease dependency; keep the pin, audit it and review updates deliberately.

One email form signs in existing users or creates a new User only after proof of email control. Auth.js stores verification-token hashes, expires links after 15 minutes and consumes them atomically through Prisma. Sessions last seven days, use httpOnly/sameSite=Lax cookies, and use Secure-prefixed cookies on HTTPS. Protected pages independently check a non-expired database session and verified email. There is no password, fake login endpoint or client-set role.

Links carry the bearer token in a URL fragment, not a server query. The confirmation page removes it from history and requires a POST button. Direct public Auth.js email callback GET is disabled; the confirmation handler invokes it internally after checking origin and input. This prevents ordinary GET-only mail scanners from consuming links, not every possible automated browser.

Writes require same-origin requests; Auth.js also supplies its CSRF protection on standard auth actions. Redirects are limited to the public home or account dashboard. Request bodies are bounded. Database failures never grant access. Logs omit token URLs, provider response bodies and recipient details.

## Administrator
ADMIN_EMAILS is a comma-separated server-only exact-email allowlist. Emails are trimmed/lowercased; Gmail dot/plus aliases are NOT expanded. The account must have verified email ownership. Removing an address removes admin authorization on its next protected request; a role is not cached into a long-lived JWT.

The owner's requested address is configured in ignored local .env.local. A synthetic admin@example.test is also present locally for browser tests. Copy neither the development identity nor local secret into production. The checked-in example contains only the synthetic account. No admin address is sent in a browser environment variable.

Normal users see an account workspace and cannot access admin pages or job mutations. Authentication does not verify business registration or grant subscription entitlement.

## Email delivery
Local default MAIL_MODE=capture saves short-lived messages in the local database. Open /en/dev/mail to use the link. /api/dev/mail exists for local tests. Both are disabled outside APP_ENV=local; database origin guards remain active. These local inboxes are trusted developer tools, not production endpoints. Expired captured messages are removed on subsequent sends.

MAIL_MODE=enginemailer uses a fixed HTTPS Enginemailer V2 endpoint, ENGINEMAILER_API_KEY and EMAIL_SENDER_EMAIL. The sender display name is Suomihaku. It rejects non-success HTTP/application responses, redirects and oversized responses, with a ten-second timeout. Provider acceptance is not a guarantee of inbox delivery.

The inspected old Suomihaku .env.local contains a placeholder key, mailstub endpoint and log mode. NextGen Folks' local repository did not provide a usable live email environment file. No real sender credential was copied and no real email was sent. contributor@example.test is a candidate from the old code, not a claim that its sender is verified. Live delivery still needs a valid authorized key, verified sender and one explicit delivery smoke test.

Docs: [Enginemailer V2](https://enginemailer.zendesk.com/hc/en-us/articles/23132996552473-Submitting-Transactional-Emails-via-REST-API-Version-2), [response contract](https://enginemailer.zendesk.com/hc/en-us/articles/115000626011-SendEmail-Successful-Response).

Send limits are stored in Postgres and reserve atomically: five/hour per normalized email, 20/hour per client and 100/day overall. Recipient/client keys are HMACs. All local requests share one local-client bucket; deployed Cloudflare uses its client IP header, not caller-supplied X-Forwarded-For. Failure denies new sends. These are conservative starting limits, not a complete public-launch abuse strategy.

## Admin jobs
The current allowlisted job is **Statistics Finland population fixture validation**. It checks the captured six-cell contract and records a result. It does not fetch live data, ingest observations or publish statistics; the UI says so.

Admin can queue a run, enable/disable validation and choose daily, weekly or every 30 days. Schedule edits carry a revision to reject stale concurrent changes and produce audit records. Users cannot submit URLs, arbitrary cron strings, code or provider keys.

JobSchedule and JobRun persist in Postgres. A partial unique index plus row lock prevent multiple active runs for the same job. A worker claims queued work with SKIP LOCKED, lease expiry and a unique claim token. Expired workers cannot mark a newer attempt successful. Lost leases become visible failures; manual retry creates a new run. A successful run reports validation, never publication.

The local runner is separate from the request:
- npm run jobs:tick processes one tick, useful for tests.
- npm run jobs:work polls every five seconds until stopped.
- Admin changes persist while the runner is stopped; pending jobs are shown as queued.

No Cloudflare scheduler is deployed. The future scheduled Worker will use the same durable schedule/queue contract, with an audited live-import handler from M2. Do not use a visitor request, unawaited promise or this CLI's in-process timer as a production scheduler. Enabling a local schedule alone does not create cloud infrastructure.

## Local walkthrough
Run npm run local:setup, start Docker Postgres, generate Prisma and apply db:migrate:local. Start the website using LOCAL_DEVELOPMENT. Open /en/signin, enter an email, then /en/dev/mail, and confirm the captured link. The owner's configured address sees /en/admin; other verified accounts see /en/dashboard.

Start jobs:work in a separate local terminal, or queue a run and execute jobs:tick. Refresh run status in admin. Use only local development resources; no payment or live data call is needed.

## Before hosting or launch
Use a dedicated AUTH_SECRET (at least 32 characters), canonical HTTPS AUTH_URL, MAIL_MODE=enginemailer, verified sender, explicit production admin allowlist, isolated database and private configuration. Capture mode must not be enabled. Apply reviewed migrations through the release process.

Remaining gates: real email delivery/verification, hosted product session/cookie checks, published job runner and retention/monitoring, restore exercise, abuse protection, privacy/terms and admin MFA/passkey step-up before high-impact production operations. The current admin only controls a validation job. Business ownership, listing moderation and payments are not part of this increment.

Review [statistics plan](STATISTICS_PLAN.md) for the live importer; job controls are a foundation for it, not a completed M2.
