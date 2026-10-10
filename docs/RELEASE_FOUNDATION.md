# Availability, environments and release discipline

Cloudflare is the selected platform, not a promise of zero downtime. The durable investment is standard Next.js, TypeScript, Postgres, isolated providers and reproducible tests. OpenNext adds an adapter compatibility obligation; Vercel remains a possible separately tested fallback.

## Implemented in M1

- Static public pages without database/provider dependencies. A database failure does not have to take down the public shell.
- Local request-scoped Prisma clients with connection and statement timeouts; no global mutable database session.
- Local database write guards, disposable integration databases, migration history and separate Docker volumes.
- Security headers against framing/content sniffing and selected browser permissions. CSP currently restricts framing, objects and base URI; it is not a complete script-src policy.
- Explicit development labels and noindex. No public signup, mutations, provider keys, external browser fonts or analytics.
- Desktop/mobile Chromium tests with axe, keyboard navigation and reduced motion.
- CI for lint, types, tests, build and dependency audits, with read-only repository permissions and no deployment credentials.

## Required before first hosted product preview

1. Review M1; use separate cloud development/preview configuration, never the local placeholder config.
2. Provision isolated Neon and Hyperdrive bindings; disable SQL caching for private state. Use least-privilege runtime credentials and a separate migration credential.
3. Build and preview in Linux; verify the same product routes and database path on an isolated Worker. The old compatibility experiment does not certify this app.
4. Add authenticated readiness monitoring and sanitized structured error reporting. Local /api/ready intentionally is not enabled remotely.
5. Confirm cloud secret separation and no fixture bypass on public environments. No production resources or credentials should be present in PR jobs.

## Required before production releases

- Protected production environment and serialized deployment/migration job. No automatic migrations from every build.
- Known restore point and a successfully rehearsed database restore. Set measurable recovery time/data-loss targets based on the actual plan.
- Expand/contract migrations: first add backward-compatible schema, then deploy readers/writers, remove old schema only in a later reviewed release. Code rollback does not undo database writes.
- Versioned deploy, smoke test and rollback procedure with the previous artifact. Test Next/OpenNext static assets and server/client version compatibility before enabling gradual rollout; do not assume traffic splitting alone is safe.
- Health, error rate, latency, database saturation and source freshness monitoring with actionable alerts. Distinguish liveness from readiness.
- Shared durable request/spend limits, deadlines, cancellation, bounded retries and circuit breakers for paid providers at M3. No unlimited fan-out or process-local spending counters.
- At M4/M5, verify real login/session isolation, ownership checks, CSRF protections, signed/idempotent webhooks and reconciliation before enabling those features.
- Test cached/last-good public data and clear degraded states. Private writes and payments fail closed. Never show invented answers when a provider fails.
- Accessibility review beyond automated checks: screen reader, zoom/reflow, real mobile devices and native Finnish/Swedish language review.
- Load test the complete data path. Edge scaling cannot remove Postgres/model quotas or a EUR 50 budget.

## Release order

Small feature branch → local tests → CI → reviewed migration → isolated hosted preview → release approval → production migration/deploy → smoke/monitor → retain rollback artifact.

Use explicit application releases and environment-specific secrets. Domain mapping can wait. A published preview is still externally accessible and must have its own security/data controls.

## Platform references

[Cloudflare Workers best practices](https://developers.cloudflare.com/workers/best-practices/workers-best-practices/),
[versions and gradual deployments](https://developers.cloudflare.com/workers/versions-and-deployments/gradual-deployments/),
[OpenNext database packaging](https://opennext.js.org/cloudflare/howtos/db).

These mechanisms support controlled releases; their mere availability does not mean this project has implemented or rehearsed them.
