# References and evidence

Reviewed 10 October 2026. Vendor prices/limits and source terms can change; check the exact live contract when implementing.
Repository behavior is evidence of code, not proof of production safety.

## Repository inputs

- [BarakahStoriesApp](https://github.com/AliTahir-101/BarakahStoriesApp), inspected HEAD 4e7f5db7b4b5212ad97beb091e42bcc1105b2e04.
- [Old Suomihaku](https://github.com/AliTahir-101/suomihaku), inspected HEAD 420f3029628fe4b391ab4202228f58739f7c831d.
- Owner-supplied finnish-api-access-process.md, researched 9 October 2026: primary-source access notes, explicitly separating verified/snippet/unverified claims. Summarized in API_INTEGRATION; not copied as executable instructions or authority to register/contact services.
- Earlier local architecture notes are historical. This repo's ARCHITECTURE now selects Cloudflare following the [live compatibility test](CLOUDFLARE_COMPATIBILITY.md); Vercel remains a fallback.

## Official sources

- [Vercel plans](https://vercel.com/docs/plans/pro-plan) and [Hobby](https://vercel.com/docs/plans/hobby).
- [Vercel fair use](https://vercel.com/docs/limits/fair-use-guidelines): commercial definition, scraping and load-testing restrictions.
- [Vercel cron](https://vercel.com/docs/cron-jobs/manage-cron-jobs).
- [Neon pooling](https://neon.com/docs/connect/connection-pooling).
- [Neon compute pricing](https://neon.com/blog/major-compute-price-reduction-on-neon); check current account plan/allowances rather than assuming a continuously active DB is free.
- [StatFin API guidance](https://pxdata.stat.fi/api1.html) and [Statistics Finland interface overview](https://stat.fi/fi/palvelut/tilastodatapalvelut/avoin-data-ja-rajapinnat/tietokantojen-rajapintakaytto).
- [PTV v12 docs](https://docs.palvelutietovaranto.suomi.fi/api-documentation/v12/).
- [Finlex integration](https://www.finlex.fi/en/open-data/integration-quick-guide).
- [Suomi.fi open-data API](https://avoindata.suomi.fi/fi/kayttoohjeet/kaytto-rajapinnan-api-kautta).
- Finnish Tax Administration public developer documentation is listed on their website. This snapshot does not include client code for undocumented endpoints.
- [Stripe Finland payments](https://stripe.com/en-fi/pricing) and [Billing](https://stripe.com/en-fi/billing/pricing).
- [Workers AI candidate model](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/).
- [OpenSearch purpose](https://docs.opensearch.org/latest/getting-started/intro/) and [Firecrawl self-hosting](https://docs.firecrawl.dev/contributing/self-host).

## Open items deliberately not guessed

First StatFin table ID/dimensions; exact endpoint rate config; current PTV contract/key expiry; source-by-source licence and allowed use; selected model Finnish/Swedish quality; final Stripe tax/price presentation; production capacity; required retention; custom domain; native-language review.
These are assigned to their implementation milestone, not reasons to block M1.
