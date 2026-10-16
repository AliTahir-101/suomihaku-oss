# Homepage and origins clarity — local review, 16 October 2026

Branch codex/origins-purpose-clarity. Owner approved release through dev to main on 16 October: small Moi!, headline “Get to know Finland. Find your footing.”, and the board subtitle. Production verification remains the final release gate.

Reference: https://app.notion.com/p/3fb17890b39b814d856cf072d8748b5e . The session explicitly describes a simulated advisory board; it is not independent expert testimony. Production published PTV catalogue finland-v1-live has 30,137 service entities (verified 16 October; published snapshot 11 October). Thus 30,000+ is supported today. Recheck before release; no per-homepage database query added. No AI availability claim.

Updated homepage, footer tagline, default/document titles, Open Graph/Twitter descriptions and four versioned social PNGs. English, Finnish, Swedish and Russian included; Finnish editorial/native review is still recommended, not claimed completed.

Origins now distinguishes moves during the selected year from residents on 31 December of that year, with selected area/year, source table/year links and caveats. Previous residence is not birth country; moves can include returning Finns and repeat moves. Residents may have arrived many years ago; birth country is not nationality, identity or language. Geography-specific selectors retained because municipal age coverage differs. Missing values/data handling unchanged. Existing plain-view mode now survives form and country navigation.

Validation: typecheck, lint, docs and 121 unit tests passed; 16 desktop/mobile browser checks passed across all four languages, metadata, preview assets, origins filters, scroll retention, no-JavaScript plain mode and accessibility. Corrected ambiguous old test input locators and used the existing plain route for no-JavaScript tests. All four social images visually inspected. Isolated Linux OpenNext production build passed. No new dependencies, schema changes or recurring requests.
