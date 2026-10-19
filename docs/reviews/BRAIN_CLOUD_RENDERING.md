# Cloud rendering review — 18 October 2026

Local/admin-only. No merge or production deployment.

## Changes

Crawl-delay is parsed separately from access denial. Matching named agent groups and longest allow/disallow rules are respected. Shared local Postgres reservations serialize delayed requests across processes, including the bounded rendering window. Waits are abortable; delays over 10 seconds and queues over 20 seconds fail safely rather than silently shortening the publisher delay. The legacy local fetch worker requires an injected scheduler for delayed sites and fails closed without it. Active chat uses the hosted Cloudflare REST browser, not that worker.

Cloud rendering permits same-origin JS/CSS static resources and waits for networkidle2 with an 8-second navigation timeout. Third-party resources, API/XHR requests, nonapproved destinations, source restrictions and budget checks remain enforced. An explicit source 403/challenge has a distinct internal error. No challenge bypass. Native Workers/browser binding deployment remains outside this local review.

## Actual hosted results

Seven bounded browser requests across Police, Kela and Suomi.fi, including diagnostic retries. First Kela/Suomi attempts returned 422; their next attempts succeeded. Police correctly passed the crawling-rule stage after waiting but the cloud browser received a 403 anti-bot challenge. Kela yielded substantive card guidance. Suomi.fi still returned shortened description text. An attempted Read-more expansion did not improve the captured content and was removed. Do not claim that every site's dynamic content is supported.

Captured evidence: artifacts/brain-cloud-render-review.log; artifacts/brain-render-1.json and brain-render-2.json. Provider debug logs are local ignored artifacts.

## Four-language answers

Eight actual local-model turns using the captured hosted Kela content: one initial question and one follow-up each in English, Finnish, Swedish and Russian. Two follow-ups (English/Swedish) produced narrated answers. Six attempts fell back after draft validation. Therefore answer quality is NOT a pass and this work is NOT production-ready. This isolated review does not certify the authenticated browser-to-answer flow. No hosted-model charges or repeated per-language page fetches.

Unit checks cover delay parsing, disallow, named agents, longest matching rules, scheduler-required behavior and render-resource boundaries. 303 tests passed before final additional assertions; final results in artifacts/brain-crawl-tests.log. Typecheck/lint results in artifacts/brain-crawl-types.log and brain-crawl-lint.log.

Remaining: permitted complete source access (Police challenge / Suomi.fi expansion), and multilingual evidence-to-answer quality. Continue owner review locally; do not resolve these by relaxing evidence checks.

References: https://developers.cloudflare.com/browser-run/quick-actions/content-endpoint/ and https://developers.cloudflare.com/api/resources/browser_rendering/subresources/content/methods/create/
