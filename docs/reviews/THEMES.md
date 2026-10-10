# Theme and brand review
Status: locally validated; owner review required before merge.

Foundation PR #1 was approved by the owner and merged on 10 October 2026 (main commit 8b6a03c).

Changes:
- Light, dark and system appearance options in the footer, with a visible label and native keyboard-operable control.
- System preference is the default; CSS follows changes without JavaScript. A versioned localStorage preference overrides it, survives navigation/reload, and synchronizes between tabs. Storage denial still allows a page-local choice.
- An early constant script restores preference before body rendering; only the html attribute difference is suppressed during hydration. No user data is interpolated. Future strict script CSP must permit this constant via a hash or nonce; the current partial CSP remains unchanged.
- No theme dependency, cookie, database operation or paid call.
- [Brand review](../BRAND_REVIEW.md) distinguishes the new logo from the old research and records outstanding clearance.

Validation: lint, TypeScript and all five unit tests passed. Linux Docker OpenNext build passed. All 14 Playwright desktop/mobile tests passed against the built local Worker, including dark-mode axe checks, preference persistence, cross-tab updates, blocked storage, no-JavaScript system preference and console-error checks. Local Worker /api/ready returned ready. npm ci in Docker reported zero vulnerabilities. Screenshots were visually inspected: [desktop dark](assets/theme-desktop-dark.png), [mobile dark](assets/theme-mobile-dark.png). The early dev screenshot pass exposed a Playwright caret-style hydration race; screenshots now preserve the caret and the built Worker pass had no console errors. No claim of legal clearance or public deployment.

CI follow-up: the first CI run exposed a cross-tab update arriving before hydration. The component now reconciles saved preference on subscription and disables the selector until its handler is ready. The 14-test development-browser suite passed after the fix; two additional deterministic delayed-hydration regression cases passed. The full suite now has 16 cases. See PR checks for the final Linux/Worker run.
