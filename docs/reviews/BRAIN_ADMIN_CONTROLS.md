# Private Brain controls — 24 October 2026

Owner authorized implementation, merge and private production deployment after testing; public chat must remain disabled. Ingestion stays paused and saved corpus/index/archive data stays unchanged.

## Implemented

Jev is used only for early screening in the app. A score >=0.95 on any of four attack signals blocks; malformed/unavailable screening stops processing. A clear result still goes through existing typed plans, source, relevance, scope and numerical safeguards. This classifier is not a security guarantee. The earlier 38/40 attack result used a different observation threshold and is not the blocking accuracy.

One accepted user HTTP question increments the shared daily/monthly count once, regardless of internal model calls. Failed, blocked and cancelled accepted attempts remain counted. Unauthenticated/invalid requests do not count. Separate atomic, conservative monetary reservations precede each hosted model/embedding/screening call. Defaults are USD 5 daily with an earlier USD 4 stop; zero pauses. Admins share limits. A persisted daily stop also handles insufficient headroom for the next call. Reservations are not billing invoices.

Admin controls include four-language dollar/question fields and a zero-cost simulation. Browser and API enforce caps; reloads/new conversations cannot reset counters. Public enablement additionally requires a deployment flag; the admin form cannot bypass it. Production preview is admin-only and uses the already verified immutable Qwen generation and preparation records, with no ingestion or activation.

## Evidence so far

629 unit checks, full integration suite, disposable-database concurrency checks, four-language browser cap/simulation/API/reload checks, type checking, lint and documentation checks passed before the dependency patch. A new persistent near-budget stop assertion and patched dependency baseline require rerun. No paid models were used for those tests. Production email sign-in as the owner was verified and recognized as ADMIN ACCOUNT.

Release audit found critical Next advisories; Next/OpenNext/Wrangler and scoped transitive patches were upgraded. Full audit is now clear. Linux build/runtime and private hosted chat verification are still pending. Nothing has been merged or deployed by this release yet. Prior factual, source-selection, narration and follow-up gaps remain; passing control tests is not answer-quality certification.
