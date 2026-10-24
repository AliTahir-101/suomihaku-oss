> Archived pilot: implementation and executable review files are preserved on local branch `codex/finland-spatial-pilot` (checkpoint `1d35609`). They are removed from the current chat release. This document retains historical findings; its setup commands apply only on the pilot branch. The Docker volume and downloaded data are unchanged.

# Place answers and maps: local design review

18 October 2026. Research and implementation plan; no paid map services or cloud hosting enabled.

## What other products document

- ChatGPT documents local search, maps, optional device location and third-party local-information providers. This establishes observable capabilities, not its private ranking/deduplication implementation: https://help.openai.com/en/articles/9237897-searching-the-web-with-chatgpt
- Perplexity documents schema-constrained output: https://docs.perplexity.ai/docs/agent-api/output-control . A valid shape does not prove the facts or coordinates are true.
- xAI documents source citations collected from tool executions, including inline citations: https://docs.x.ai/developers/tools/citations . This does not establish that Grok uses Overpass or reveal its private map implementation.

The recommendation below is our engineering design, not a claim to reproduce proprietary internals.

## Recommended contract

Question -> validated place/category/area selection -> bounded Overpass read + relevant official provider evidence -> structured evidence -> AI explanation + independently rendered place cards/map.

Keep facts outside free-form model generation: stable OSM type/id, name, coordinates, coordinate kind (node or geometry centre), municipality boundary, reported category, explicit operator type or unknown, data snapshot and source URL. Never ask the model to invent coordinates, addresses, Google Place IDs, ownership, opening hours or counts. A schema-valid response still needs evidence checks.

Map and list must use exactly the same result IDs. Selecting a card highlights its pin; selecting a pin focuses its card. Number pins consistently. Cluster larger results. Keep a keyboard-accessible list if maps fail or users do not load them. No colour-only public/private distinction. Use the existing theme and four-language UI labels. Escape OSM names as text rather than inserting HTML.

Counts are mapped objects, not complete inventories. Distinguish total matched records from the displayed subset; disclose truncation. Deduplicate exact object IDs. Do not merge different objects based on similar names alone. Report unknown operator classifications explicitly. A health centre tagged as a hospital remains a source classification, not independently verified hospital status. Never imply emergency-service availability from a map tag.

## Low-cost map display

MapLibre GL JS supports interactive maps and popups: https://maplibre.org/maplibre-gl-js/docs/examples/display-a-popup/

MapLibre is the renderer; it does not supply the basemap or facility evidence. Overpass supplies features, not map tiles. Select a tile provider separately; lazy-load the map only on opening it and cache permitted results. OSM's public raster service requires attribution, caching and identifiable requests and is not an unlimited production hosting service: https://operations.osmfoundation.org/policies/tiles/

Google Maps outbound search/directions URLs need no API key: https://developers.google.com/maps/documentation/urls/get-started . Generate them in code from validated coordinates using URLSearchParams and api=1. A coordinate link opens a position and does not prove a matching Google business identity. OSM IDs are not Google Place IDs. Do not invent or equate them. Label geometry-centre coordinates as approximate; they may not be entrances. No Google Places API subscription is required for this first stage.

## Location privacy and access

Municipality searches need no device location. Ask for geolocation only after explicit 'Near me' action; handle refusal and low accuracy. Do not persist precise position in chat history, logs or shared caches. A user-location pin is distinct from the municipality centre. Directions can omit origin so Google Maps asks for it independently. Allowlist external URL hosts, bound radius/results/time, and keep API credentials server-side. Rate-limit and cache before exposing a hosted endpoint.

## Build order and acceptance

1. Finish narration gate, preserving unknown classification and non-exhaustive coverage in all four languages.
2. Add validated coordinate fields and provenance to the existing facility reader; null coordinates never get guessed. Unit-test out-of-range values, missing centre, duplicate IDs and hostile names.
3. Add local admin-only place cards and outbound map links, followed by a lazy map with approved tile configuration. No new hosting purchase.
4. Test map/list agreement, mobile interaction, keyboard use, missing names/coordinates, boundary ambiguity, stale data, zero matches, truncation and geolocation refusal. Test language/category/place changes through the actual chat API.
5. Owner reviews local UI. Only then choose hosting/tiles based on measured load and explicit cost approval.

## Local implementation and review, 18 October 2026

Implemented validated coordinate payloads, place cards, persisted-chat validation, and a lazy Leaflet 1.9.4 map. Leaflet is the lighter raster renderer used for this first bounded 20-card pilot; the earlier MapLibre proposal is not a dependency. Map and cards share stable OSM IDs and numbering, and map pins highlight/scroll their cards. Missing coordinates produce no pins. Geometry centres are labelled approximate. No Google API key is needed for outbound coordinate links. Tiles load only after Show map; the tile host is permitted only by the development CSP. Production tile hosting remains undecided.

Local admin review: `/{locale}/admin/brain/places` displays the saved real Overpass test results, explicitly labelled as a map/card preview rather than a successful AI answer. Requires normal admin sign-in and APP_ENV=local; no production availability. The chat stream also carries validated places when the mapped-reader gate is enabled.

Checks: 349 unit tests pass (including five new payload, coordinate, persistence, link and CSP cases), TypeScript passes; 20 injected writer contract checks pass. Real 9B local tests exercised hospital queries and library follow-ups in English, Finnish, Swedish and Russian against local Overpass. These are NOT an all-language narration pass: Finnish still produces incorrect inflections and can confuse operator classification with ownership; Swedish has an occasional validation fallback. The model's self-validator missed some Finnish mistakes. A separate Finnish copyediting experiment did not fix them and was NOT integrated. No answer-specific substitutions or weakened source checks were introduced.

Overpass remains disabled in chat until narration passes. The database service is running locally; the app was restarted after the dependency change. Visual/mobile interaction and complete authenticated chat API acceptance remain outstanding. No cloud hosting, paid AI calls, merge or production changes.

