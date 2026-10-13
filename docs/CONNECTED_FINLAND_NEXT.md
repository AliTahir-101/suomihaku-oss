> Historical design/review: the standalone explorer reader and its verification scripts were removed on 13 October 2026. The current service graph uses the PTV directory and connection readers. Commands below describe historical evidence, not current instructions.

# Connected Finland: useful next steps

Status: proposal grounded in the current implementation, 11 October 2026. Not implemented by the public-presentation changes.

## Current limitation
read-connected.ts reuses population, age and broad mother-tongue indicators. It chooses five municipality-covering services alphabetically and two connection/channel examples per service. Organisation and channel nodes already exist. This is a relationship preview, not discovery by user need, and its limited examples must not be mistaken for a complete directory or recommendations.

## Purpose
Help someone move from a question about a place to an actionable service. Keep Statistics for numerical exploration and the Services directory for straightforward browsing. Connected Finland should explain relationships and offer useful next steps, with an equally capable list view.

## First increment
Start with a place and a need: study, work, family, everyday support or starting a business. These are proposed editorial entry points, not confirmed PTV categories. Audit the stored national payloads for service classes, target groups and life events, their identifiers, translations and coverage before mapping them. Missing classifications remain unknown; do not invent eligibility or infer personal needs from age, language or origin.

Return a bounded relevant set, explain the matching category and geographic coverage, and let the user expand a service into its provider and contact channels. Show how to apply, contact or visit using published PTV details. Distinguish service language from description language; a municipality coverage declaration is not a nearby physical address or eligibility guarantee. Offer phone, online and in-person filters only where the source supports them.

## Architecture
Use the already published PTV snapshot. Add version-scoped normalized classification joins/indexes through an additive migration and a resumable local backfill if the payload audit supports it. No new national crawl is needed just to expose existing relationships. Use validated read-only queries, not arbitrary agent SQL. Pin expansions to one build ID; detect a changed snapshot and offer a refresh.

Initial proposed limits: 20 service matches per request, at most five channels per expanded service, 100 visible graph nodes and one expansion hop per action. Preserve independent SQL limits, overflow sentinels, pagination and source links. Treat these as initial test budgets, not measured capacity. Do not send all 175,961 connections to the browser. Reuse bounded contact readers and cache only public, version-keyed projections.

## What not to claim
A large service count does not prove better availability, quality or shorter waiting times. A dense network is not a recommendation score. Population composition is contextual aggregate data, not a way to decide which services a person qualifies for. Keep counts distinct: unique services, organisations and contact channels. Do not mix raw counts and population percentages into one colour scale.

## Evidence before release
Audit classification coverage/missingness across all stored service records using bounded batches and retain a non-secret report. Validate mappings against source examples and review labels. Regression-test geographic coverage (including nationwide and Åland exceptions), missing translations, duplicate relationships, absent channels, changed snapshots and SQL query budgets. Test keyboard/list parity and reduced motion. Task-test whether a user can find a relevant service and its contact details faster than through the current directory. Measure actual latency/payloads before promising capacity.

## Later
Add side-by-side municipality context with aligned years and source notes, richer service-language discovery, and transparent category-level counts. A historical service trend requires repeated comparable published snapshots; the single present snapshot cannot support it. AI can later call these same bounded, provenance-preserving read contracts.

## First practical increment — implemented 11 October
The service-first graph now supports municipality plus literal service-name search, ten matching services per page and up to five linked contact channels per service, with direct published contact actions. The default graph focuses on those relationships; wider statistical context is optional. The proposed category mapping is not implemented: source codes require verified labels and a coverage audit first. See reviews/CONNECTED_DISCOVERY.md for actual scope and evidence.

## Service discovery refinement
The current local implementation uses readable search cards followed by a single-service graph (up to seven nodes). Wider statistical context is removed from this page. Same-publisher discovery is implemented with municipality coverage and explicit relationship labels; shared-channel discovery and editorial need categories remain future work. See reviews/CONNECTED_DISCOVERY.md for the current validation record. Earlier descriptions above record the proposal and first increment.
