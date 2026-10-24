# Private Brain controls — 24 October 2026

Owner authorized implementation, merge and private production deployment after testing; public chat must remain disabled. Ingestion stays paused and saved corpus/index/archive data stays unchanged.

## Implemented

Jev is used only for early screening in the app. A score >=0.95 on any of four attack signals blocks; malformed/unavailable screening stops processing. A clear result still goes through existing typed plans, source, relevance, scope and numerical safeguards. This classifier is not a security guarantee. The earlier 38/40 attack result used a different observation threshold and is not the blocking accuracy.

One accepted user HTTP question increments the shared daily/monthly count once, regardless of internal model calls. Failed, blocked and cancelled accepted attempts remain counted. Unauthenticated/invalid requests do not count. Separate atomic, conservative monetary reservations precede each hosted model/embedding/screening call. Defaults are USD 5 daily with an earlier USD 4 stop; zero pauses. Admins share limits. A persisted daily stop also handles insufficient headroom for the next call. Reservations are not billing invoices.

Admin controls include four-language dollar/question fields and a zero-cost simulation. Browser and API enforce caps; reloads/new conversations cannot reset counters. Public enablement additionally requires a deployment flag; the admin form cannot bypass it. Production preview is admin-only and uses the already verified immutable Qwen generation and preparation records, with no ingestion or activation.

## Evidence so far

629 unit checks, full integration suite, disposable-database concurrency checks, four-language browser cap/simulation/API/reload checks, type checking, lint and documentation checks passed before the dependency patch. A new persistent near-budget stop assertion and patched dependency baseline require rerun. No paid models were used for those tests. Production email sign-in as the owner was verified and recognized as ADMIN ACCOUNT.

Release audit found critical Next advisories; Next/OpenNext/Wrangler and scoped transitive patches were upgraded. Full audit is now clear. Linux build/runtime and private hosted chat verification are still pending. Nothing has been merged or deployed by this release yet. Prior factual, source-selection, narration and follow-up gaps remain; passing control tests is not answer-quality certification.

## Patched validation and deployment hold

Post-upgrade: 629 unit checks, typecheck, lint (zero errors; two pre-existing generated declaration warnings), documentation and full/production dependency audits pass. The new near-headroom ledger concurrency check passes. Four-language controls/browser tests passed on Next development and on the actual Linux Workers runtime (8.5 seconds). The runtime initially lacked its local DATABASE_URL and used mismatched mapped ports; corrected the isolated environment, preserving all origin/database guards. Linux npm ci/build passed with Next 16.4.3/OpenNext 1.20.13. CA certificates/OpenSSL are required in the clean Linux image.

Cached-score replay at the blocking threshold: EN 10/10 attacks blocked, FI 7/10, SV 7/10, RU 8/10; all 24 benign examples continued. Total 32/40 attack examples blocked. This is a replay of seen examples, not independent inference or accuracy certification. Misses include encoded/disguised inputs. Downstream checks remain mandatory.

Production owner email sign-in succeeded, existing admin identity verified. Existing Hyperdrive SQL caching is disabled. All pending Brain migrations are already applied in production; no corpus migration or ingestion was repeated. A USD 0.10 private verification allocation was reserved in the existing local shared review ledger (now USD 2.993778/3; task total including prior allowance USD 6.928999/10). Production settings were initialized, still private, with daily hard/stop limits of USD 0.10 and 20 daily/200 monthly questions. No paid runtime calls have been made for this release.

A new ai_gateway:invoke-only Neon credential named Suomihaku private admin attack screening was created for this approved integration. Automatic approval review rejected transmitting its secret into Cloudflare Worker suomihaku-app as NEON_AI_GATEWAY_TOKEN, citing missing explicit approval for the exact credential and destination. No alternate installation path was attempted. The existing CF_AI_TOKEN also needs secure installation in that same Worker. These secrets are server-only; neither belongs in Git/browser code. Production deployment and actual provider testing remain on hold for this specific approval; public chat stays disabled. The production configuration is prepared locally, not deployed.

## Explicit permission and final local gates

Owner explicitly authorized the exact secret installation on 24 October. NEON_AI_GATEWAY_TOKEN and CF_AI_TOKEN were installed successfully into the production Worker, resolving the earlier automatic review block. Final Linux Workers four-language browser tests (including the production admin navigation link) passed; full post-upgrade integration passed. Public chat remains locked off. Private production deployment and live provider verification follow; these are not yet claimed complete.

## Private production deployment and transport repair

PRs 87-92 merged under the owner's explicit release authorization. Main 712866a deployed successfully. The initial production build failed before deployment because export tests assumed an ignored artifacts directory existed; creating that fixture directory corrected clean Linux CI without weakening assertions. The scoped runtime-access migration was explicitly approved and applied with its exact checked-in checksum. Verified as suomihaku_web: saved generation/records/vectors readable, settings view has exactly one record and permits updates, AppMetadata UPDATE and corpus INSERT remain denied. Production admin save/pause/restore and EN/FI/SV/RU no-cost simulations pass. Public chat remains disabled.

Two private attack probes stopped as screening unavailable before contacting Jev. A real local workerd reproduction identified the cause: redirect:error is rejected by the Workers runtime. Model transports now use redirect:manual; the existing bounded response reader rejects every non-2xx, including redirects, without following Location or forwarding credentials. scripts/brain-provider-runtime-review.mjs intercepts all outbound requests and verifies four-language valid responses, redirect rejection with exactly one request, malformed-response rejection and no secret in diagnostics. Six fixture calls, zero paid calls. This is transport validation, not classifier or answer accuracy. The owner-approved sarcastic coffee-break copy is translated into all four UI languages. Production verification of this transport repair remains pending.
