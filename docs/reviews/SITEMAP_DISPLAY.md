# Sitemap browser display and Google fetch review

12 October 2026. Implemented locally; not deployed.

BarakahStoriesApp uses Next.js MetadataRoute.Sitemap without XHTML language alternates. Suomihaku used the same generator with XHTML alternates, causing Chromium to present URL text instead of its normal XML tree. Both response bodies were well-formed XML.

The sitemap now lists the same 20 public URLs without redundant XHTML elements. Reciprocal hreflang links remain in pageMetadata for every page and all four languages. Google documents HTML and sitemap language annotations as equivalent; no extra search benefit comes from duplicating them. No guessed last-modified dates or private pages were added. At owner request, optional editorial change-frequency and relative-priority hints are included: home monthly/1.0, statistics monthly/0.9, origins monthly/0.8, services weekly/0.9, about yearly/0.4. These describe expected page changes, not guaranteed imports or dataset reference periods. All locales have equal hints. Google ignores these fields; revisit them as publication cadence changes.

Validation: five localization/SEO tests passed, focused ESLint passed; local HTTP response is 200 application/xml and parses with the standard sitemap namespace. Local browser navigation to XML was blocked by the browser client, so visual confirmation remains pending. Barakah live response was compared independently.

Google Search Console live inspection of the existing production sitemap at 18:33 Helsinki returned URL is available to Google; Crawl allowed Yes, Page fetch Successful. The submitted sitemap report still shows the earlier Could not fetch / Unknown state. The reason for the earlier failure is not established; the XML display fix is not claimed to cure it. Python urllib receives Cloudflare 1010 while browser and Google inspection requests succeed; no firewall protections were disabled.

Reference: https://developers.google.com/search/docs/specialty/international/localized-versions
