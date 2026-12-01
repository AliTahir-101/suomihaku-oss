# Contributing to the Suomihaku public snapshot

Thank you for your interest.

This repository is a curated public snapshot of Suomihaku. The private origin remains the source of truth. Accepted changes are ported there by hand and then included in a later snapshot. There is no automatic two-way sync.

## Before you start

1. Read the README and NOTICE.
2. Use fixture mode only. Do not point a development tree at production systems, and do not commit secrets, personal email addresses, or infrastructure identifiers.
3. Keep official-source attribution intact (see ATTRIBUTION.md).

## How to propose a change

1. Fork this repository and work on a branch.
2. Keep the change focused. Add or update tests where that is practical.
3. Run `npm run typecheck` and `npm test` in fixture mode.
4. Open a pull request with a short description of the problem and the change.

Please do not include:

- Production configuration or real identifiers
- Real official-search endpoint details, keys, or internal API documentation
- Paid listings, deals, business-model, or evaluation-set material
- Crosses or figure-based imagery in new design work

## Licence

By contributing, you agree that your contribution is licensed under the GNU Affero General Public License, version 3, the same licence as this snapshot. You also agree that the Suomihaku name remains reserved as described in NOTICE.

## Code of conduct

Be respectful and specific. This project is for people who need clear, official information about Finland.
