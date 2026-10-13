> Historical design/review: the standalone explorer reader and its verification scripts were removed on 13 October 2026. The current service graph uses the PTV directory and connection readers. Commands below describe historical evidence, not current instructions.

# Connected Finland service discovery review

11 October 2026. Implemented locally; not merged or deployed.

## Visitor flow
Choose a municipality and search published service names. Choose one of up to ten readable service cards. The graph centres that service and connects its publisher and up to five contact channels: at most seven nodes. Persistent labels, labelled connections, motion and zoom remain; buttons expose the same contacts without graph interaction. The wider statistics network was removed from this page to give it a clear purpose. Population and language charts remain on their own pages.

Discover related services lists other services from the same publishing organisation that declare coverage for the chosen municipality. The source service is excluded. The page states this connection explicitly; it does not imply similarity, proximity, eligibility or a recommendation. Pagination preserves this relationship. A new search or the clear link returns to ordinary discovery. Shared-channel discovery remains future work.

The explanation below the graph has its own spacing and an expandable provenance note. Search remains literal name matching across stored languages. No new ingestion, paid API, migration or AI classification is introduced.

## Data bounds
All PTV reads use the published snapshot. Ten services per page; the existing SQL-bounded connection reader uses five contacts plus an overflow sentinel per service. Channel and publisher reads retain their SQL limits. The legacy statistics reader remains bounded but is still loaded; eliminating these unused comparison reads is a follow-up optimisation. The UI does not present those comparisons as service relationships.

## Validation
Typecheck, lint and all 41 unit tests passed. Live reader verification against build e2876a83-68c1-4f2c-bd9c-779123e331e1 passed: 3,708 Helsinki matches, ten services, 22 contact channels; search, empty results, pagination, bounds, safe links, related publisher identity, source exclusion and invalid related identifier rejection. Earlier disposable database integration and SQL read-budget checks passed before this refinement.

Repeat live reader check: node --conditions=react-server --env-file=.env.local --import tsx scripts/verify-connected-discovery.ts --live

Final browser verification: six desktop/mobile checks passed, including both themes with accessibility checks, service selection, related navigation, empty results, rendered edge counts, panel padding/scrolling, explanation spacing, labels, zoom, motion, reduced motion and no-JavaScript search. Final screenshot visually reviewed. Fresh disposable database integration passed all 14 migrations and ingestion/read-budget regressions. Visual review found and fixed a node/edge identifier collision and inherited panel styles. No merge or production deployment.

## Superseded standalone entry point
The owner requested a single service experience. The standalone explorer now redirects to Find services, where View connections opens an optional per-service graph. See SEARCHABLE_SERVICES.md for the latest review and test evidence.
