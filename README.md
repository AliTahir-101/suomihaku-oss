# Suomihaku

**Live site: [https://suomihaku.fi](https://suomihaku.fi)**

Try it live: use the running product at [https://suomihaku.fi](https://suomihaku.fi). This repository is a cleaned public snapshot of the application source. It keeps a filtered commit history of the public paths, with original dates. It is not the production origin, and it is not a commit-for-commit mirror of the private repository.

Suomihaku helps people find official information about living in Finland. It presents statistics, public services and cited answers from official sources. The product name "Suomihaku" is reserved. See NOTICE.

This snapshot is licensed under the GNU Affero General Public License, version 3. See LICENSE.

## What this snapshot includes

- The core application, runnable locally in fixture mode
- Official data importers whose terms are already clear: Statistics Finland, PTV / Suomi.fi, and the Finnish Meteorological Institute (FMI)
- Tests that use example hosts and fixture data
- A generic official search API adapter. Endpoint details come from environment variables and the adapter stays disabled when those variables are unset
- Contributor, security, attribution and changelog files

## What this snapshot does not include

- Production configuration, infrastructure identifiers, and internal operations documents
- The private origin repository and its git history
- Business-model material, the deals tab, and the paid listings product
- Evaluation sets and some internal review scripts
- Hardcoded official-search endpoint details. Configure them locally with the placeholders in `.env.example` if you need the adapter

Production secrets are not stored in this repository. Do not add any.

## Run it locally (fixture mode)

You need Node.js 22 (see `.nvmrc`) and a local PostgreSQL instance if you want the full stack. Fixture mode does not need production credentials.

```bash
cp .env.example .env.local
npm ci
npx prisma generate
npm run local:setup
npm run typecheck
npm test
```

`npm run dev` starts a local app against fixture data and your `.env.local` settings. It will not talk to production.


## Official search API adapter

The snapshot includes a generic official search client. It does not hardcode a provider hostname, path, or key. Set these variables in `.env.local` to enable it; leave `OFFICIAL_SEARCH_API_BASE_URL` empty to keep it disabled.

```
OFFICIAL_SEARCH_API_BASE_URL=
OFFICIAL_SEARCH_API_PATH=/search
OFFICIAL_SEARCH_API_KEY=
OFFICIAL_SEARCH_SOURCE_NAME=Official search
```

Placeholder values and mocked responses are used in tests. Do not commit real endpoints or keys.

Local Docker Postgres also reads `POSTGRES_PASSWORD` from the environment. `.env.example` documents the simple local default `local_only_password`.

## Contributing

Please read CONTRIBUTING.md. Patches are welcome. They are reviewed and, if accepted, ported to the private origin, then released in a later public snapshot.

## Security

Please report vulnerabilities as described in SECURITY.md. Do not open a public issue for a live secret or a production incident.

## Licence and data

- Code: AGPL-3.0 (LICENSE)
- Official datasets: see ATTRIBUTION.md
- Name and branding: see NOTICE
