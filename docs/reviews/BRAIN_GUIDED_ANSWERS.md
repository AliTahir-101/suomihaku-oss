# Brain guided answers — local review

16 October 2026. No paid calls, production changes, merge or push. These are deterministic answers from local published data, not generated prose. Choose a topic, two to four municipalities, year and language. Free-text interpretation is intentionally not implemented yet.

## What to review

Check whether the examples clearly distinguish year-end residents from arrivals, identify weather stations, show the actual period and make missing coverage understandable. The next useful increment is a compact local admin review screen; a paid model is not needed for that.

## Validation

- 132 unit tests passed; five new tests cover guided input rejection, four-language population meaning, withheld values, absent weather, incomplete coverage and escaped station labels.
- Eight end-to-end local executions passed: population and weather in each of Finnish, Swedish, English and Russian.
- Typecheck and lint passed. No website routes or client bundles changed.
- Existing restricted-role rehearsal remains the database safety boundary; every command rolls back its temporary views and NOLOGIN role.
- Not tested: natural-language intent recognition, model-generated answers or public/admin web access. No native-speaker editorial review claimed.

## Example: population

### Year-end population · 2025

Residents at 31 December, not new arrivals. Net change is not the number of people who moved here.

## Helsinki

- 694,392 residents
- net population change: 10,374 residents
- population growth: 1.52 %

## Tampere

- 263,337 residents
- net population change: 3,157 residents
- population growth: 1.21 %

[Source](https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11ra.px/)

Data period: 2025-12-31

Publication record: `{"version":"318580c4-0cd1-4a4d-b87d-f51dbd4ea1aa","sourceUpdatedAt":"2026-05-29T05:00:00.000Z","retrievedAt":"2026-10-10T17:11:29.588Z"}`

## Example: recorded weather

### Recorded weather · 2025-01-01 – 2025-12-31

Station observations, not municipality-wide averages or a forecast. Missing days are not zero. Changes require matching periods and complete observations at the same station.

## Helsinki

Station: Helsinki Kaisaniemi

- Mean temperature: 8.27 °C; 365/365 observed days; change from previous year: 0.43 °C
- Highest recorded temperature: 28.4 °C; 365/365 observed days; change from previous year: 1.8 °C
- Lowest recorded temperature: -14.2 °C; 365/365 observed days; change from previous year: 7 °C
- Recorded precipitation: 669.7 mm; 365/365 observed days; change from previous year: -13.9 mm
- Frost days (daily minimum below 0°C): 82 days; 365/365 observed days; change from previous year: -29 days

## Tampere

Station: Tampere Härmälä

- Mean temperature: 7.03 °C; 365/365 observed days; change from previous year: 0.8 °C
- Highest recorded temperature: 30.8 °C; 365/365 observed days; change from previous year: 0.2 °C
- Lowest recorded temperature: -16.8 °C; 365/365 observed days; change from previous year: 11.4 °C
- Recorded precipitation: 657.8 mm; 365/365 observed days; change from previous year: -24.7 mm
- Frost days (daily minimum below 0°C): 121 days; 365/365 observed days; change from previous year: -23 days

[Source](https://en.ilmatieteenlaitos.fi/open-data)

Data period: 2025-01-01/2025-12-31

Publication record: `{"version":"64f1e1710c705ed51877ad878b4a3a21d54603b0b3ab786abb568dbc90d7bdf1","publishedAt":"2026-10-16T06:05:51.713Z"}`

## Other languages and reproducibility

Run the guided command described in [the foundation guide](../BRAIN_FOUNDATION.md#guided-answers--next-local-increment). Generated files in the ignored artifacts directory include all four language versions and the original tool evidence. The 52-question multilingual set is still a review specification; it is not a model accuracy result.
