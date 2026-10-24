# Helsinki and Vantaa ingestion access review

Reviewed 21 October 2026, 19:14 Helsinki time. Public read-only verification used the same honest SuomihakuBot identity, TLS verification, public-address checks, a 64KB response bound and no automatic redirects. No content was ingested and no allow-list, source-use or robots checks changed. Raw evidence: artifacts/municipal-host-verification.json.

## Current technical result

- https://www.hel.fi/robots.txt returns302 to https://kopio.hel.fi/robots.txt. A separate bounded robots-only inspection of that destination returns200text/plain with User-agent:* and Disallow:/. It prohibits crawling under the current rules. No page fetch or domain approval followed. Search found secondary reporting of historical Helsinki backup use, but this review did not establish a current primary city confirmation of intended automated access. Host legitimacy alone would not override the explicit crawl prohibition.
- https://www.vantaa.fi/robots.txt returns302 to https://vara.vantaa.fi/ (the root page, not a robots file). A separate robots-only inspection of https://vara.vantaa.fi/robots.txt returns200text/plain with User-agent:* and Disallow:/. No root page was fetched through this redirect. Vantaa itself confirms vara.vantaa.fi is its backup site in its11April2023notice: https://www.vantaa.fi/en/topical/release/site-will-be-down-wed-124-between-10-1130-am-due-exercise . This historical identity confirmation is not a current crawl or reuse grant.

## Reuse review

Helsinki's documented Hel.fi text licence remains separately recorded under its published site information. The crawl denial still applies. Vantaa's https://www.vantaa.fi/fi/tietoa-sivustosta describes the site and cookies but did not establish a whole-site text reuse grant. Search also found licences for specific datasets and service-specific terms; these do not license every municipal web page. Existing quote-only treatment is retained. No claim is made that all reuse is legally prohibited: the current pipeline's required basis is unverified.

## What would safely unblock collection

1. The city restores an accessible main-site robots file and useful page routes that permit SuomihakuBot, or supplies a specific permitted API/feed/crawl route. Otherwise obtain an explicit crawler permission or published rule change from the city; do not impersonate another bot or treat search-engine cached robots as current permission.
2. Independently verify any replacement host and its precise route scope. Register that exact approved host only after policy checks, with no wildcard subdomains and no blanket approval from redirects.
3. For Vantaa, establish permission covering retained public text, embeddings and attributed summaries, ideally from published terms or written city confirmation. Ask about scope, exclusions, update cadence and request rate. No emails or other messages have been sent.
4. Test robots, redirects, source-use and extraction on a small public sample before enabling a bounded source batch. Keep private accounts and authenticated pages excluded. Continue using already-authorized PTV data while these website holds remain.

## Espoo and portable export

Espoo coordinator27372 remains active, with no duplicate importer. After its current250-attempt batch completes successfully, a separate export coordinator39360 waits for its final report, acquires the existing ingestion-pass lock, verifies no active importer and runs the existing full/text portable exporter with its30minute bound. It refuses a failed predecessor and verifies fresh READY/report identity. Report artifacts/municipal-export-after-1608.json; logs same basename. At19:14Helsinki it is WAITING, not completed. Do not start another importer/exporter before inspecting both reports/processes.

Latest verified export remains artifacts/corpus-v3-2026-10-21T15-13-44-766Z-a0e36a67, snapshot18:13Helsinki, including465Espoo pages and all completedPTV data. Independent hashes for507parts and municipal attribution metadata passed. Newer pages remain safely stored locally and are scheduled for the next snapshot. Preserve prior archives.

At19:14Helsinki browser accounting21,584,740/28,800,000ms (~6hours of8),disk15,380,963,328bytes (>14GiB),chatdisabled. No production, hostedAI, merges, deployments or limit changes. Ingestion is not complete; queued and held/deferred pages remain.
