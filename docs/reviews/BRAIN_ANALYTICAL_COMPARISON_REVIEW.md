# Analytical rankings and annual comparisons — local review, 22 October 2026

## Problem and result

The migration tool could only express year, row limit and ascending/descending count order. It could not request a previous-year comparison. The narrator also allowed only four generated columns and six rows. Together these contracts could not deliver a ten-country table with counts and annual growth.

The validated tool now accepts comparison=none/previous-year and rankBy=value/change/percent-change. These selections survive tool dispatch, current-data-year resolution, conversation memory and follow-ups. A small bounded AI ordering pass separates requested output columns from requested sorting. It does not write SQL or change scope/year/row limit. Unsupported options are rejected; the general planner must clarify analytical requests outside the supported contract.

Ranking queries join the exact preceding year for the same previous-residence country, national scope and moves measure. They retain observed values only, compatible classification/unit metadata, the approved dataset family and matching source URL. The two annual snapshots have distinct version IDs and both are cited. The reviewed series has null classification/unit metadata in the current saved views; comparability additionally relies on the approved common StatFin table, identical dimensions/measure and reviewed country-code set. This is not a generic permission to join unrelated datasets with null metadata.

SQL computes difference and 100*(current-previous)/previous. Missing/suppressed/incompatible prior values remain unknown; a zero denominator has no percentage. Count rankings retain these countries with dashes; change rankings exclude non-calculable comparisons. Sorting has a stable country-code tie break. Existing 1–20 row, read-only transaction, statement/transaction timeout and source restrictions remain. No population proxy, nearest-available-year substitution or missing-to-zero conversion.

## Narration and presentation

Server-computed tables carry exact headers, cells and order. AI may choose placement and explanatory prose, but references the actual table rather than rewriting its numbers. Only references to tables present in that request are offered. Identical references are rendered once; unknown references, dropped/changed/reordered cells or wrong citations fail validation. Up to two 20-row analytical tables plus bounded explanatory rows fit the checked document; ordinary generated-table limits stay unchanged. Numeric signs and separate year headers are normalized correctly. Prose beside an immutable table adds context rather than repeating its numeric cells, preventing the observed redundant restatement with a changed unit. The semantic source and wording review remains in place.

This is reusable comparison/protected-table infrastructure, applied now to nationwide migration rankings. It does not grant arbitrary raw SQL, unrestricted joins, arbitrary baselines, population shares or general ranking across every dataset. Country names remain the source's English classification; headings and numeric formatting follow the selected language.

## Validation

- Catalogue/access audit: 35 tables, 301 fields, 28 public datasets; the missing operational-model descriptions remain fixed and excluded from generic SQL-agent access.
- Normal typecheck, scoped ESLint and 57 targeted regression tests pass (56 catalogue/query/memory/table tests plus one independent ordering-validator test).
- Real saved-data comparisons independently checked in English, Finnish, Swedish and Russian against separately read observations and JavaScript arithmetic/ranking: 4/4 pass.
- Read-only SQL fixtures verify zero denominators, suppressed prior values, incompatible classifications, absent exact prior years, declines and all three ranking metrics: 3/3 pass. No fixture rows were inserted.
- Local model route/planner/database conversations: 12/12 pass (three turns in each language). Each asks for ten countries with annual percentage change, changes to five ordered by percentage change, then changes year while retaining comparison/order. Both annual periods and the complete five-column table are checked. Initial web route is database in all four languages.
- Final narration: table present in all four languages. Manual review caught a Finnish moves-to-people substitution even when the model verifier passed it. The added numerical repetition check rejected that draft; the corrected Finnish answer preserves moves and both years. Its phrase "eniten muuttoa" is still awkward. English, Swedish and Russian final samples choose a concise table without explanatory prose; this is not a claim of polished long-form narration in all languages. The Russian model marked coverage partial despite providing the requested table, so coverage classification remains a quality issue.
- Initial failures are retained in the initial/second/third reports. These include a wrong sort metric, invalid/duplicated table references, an oversized Russian context and Finnish unit drift. The code changes address these observed causes; failures were not erased or retried unchanged until green.

Evidence: artifacts/annual-comparison-review.json and .log (final 12-case planner matrix); annual-comparison-review-initial/second/third.json; annual-comparison-narration-final.json plus annual-comparison-narration-fi-repair.json; annual-comparison-unit.log; analytical-options-unit.log. Reproduction: scripts/brain-annual-comparison-review.ts uses local Ollama, read-only saved data, and permits model HTTP only to 127.0.0.1:11434. No scraping or paid model calls.

## Review boundaries

These are actual local backend/planner/renderer checks, not an authenticated browser end-to-end certification. Earlier PTV/source retrieval timeouts and wider service-narration errors remain recorded in BRAIN_CATALOGUE_CHAT_REVIEW.md; this change does not certify the entire chat release. Ingestion/export automation stays PAUSED; local admin chat stays enabled for the owner. Saved corpus, indexes, archives and spatial data are preserved. No indexing, ingestion, export, merge, production change or hosted AI spending. Browser budget and five-GiB reserve remain unchanged.

## Actual final outputs

### en

| Previous country of residence | Moves 2025 | Moves 2024 | Change | Change (%) |
| --- | --- | --- | --- | --- |
| Ukraine | **8,120** | **13,378** | -**5,258** | -**39.3** [1](#source-1) [2](#source-2) |
| Philippines | **2,479** | **2,972** | -**493** | -**16.6** [1](#source-1) [2](#source-2) |
| Sri Lanka | **2,367** | **2,609** | -**242** | -**9.3** [1](#source-1) [2](#source-2) |
| Sweden | **2,285** | **2,470** | -**185** | -**7.5** [1](#source-1) [2](#source-2) |
| India | **2,191** | **2,412** | -**221** | -**9.2** [1](#source-1) [2](#source-2) |
| Bangladesh | **2,109** | **2,402** | -**293** | -**12.2** [1](#source-1) [2](#source-2) |
| Nepal | **2,053** | **2,667** | -**614** | -**23** [1](#source-1) [2](#source-2) |
| Vietnam | **1,712** | **1,744** | -**32** | -**1.8** [1](#source-1) [2](#source-2) |
| Iran | **1,638** | **1,276** | +**362** | +**28.4** [1](#source-1) [2](#source-2) |
| China | **1,615** | **2,306** | -**691** | -**30** [1](#source-1) [2](#source-2) |

### fi

| Edellinen asuinmaa | Muutot 2025 | Muutot 2024 | Muutos | Muutos (%) |
| --- | --- | --- | --- | --- |
| Ukraine | **8 120** | **13 378** | −**5 258** | −**39,3** [1](#source-1) [2](#source-2) |
| Philippines | **2 479** | **2 972** | −**493** | −**16,6** [1](#source-1) [2](#source-2) |
| Sri Lanka | **2 367** | **2 609** | −**242** | −**9,3** [1](#source-1) [2](#source-2) |
| Sweden | **2 285** | **2 470** | −**185** | −**7,5** [1](#source-1) [2](#source-2) |
| India | **2 191** | **2 412** | −**221** | −**9,2** [1](#source-1) [2](#source-2) |
| Bangladesh | **2 109** | **2 402** | −**293** | −**12,2** [1](#source-1) [2](#source-2) |
| Nepal | **2 053** | **2 667** | −**614** | −**23** [1](#source-1) [2](#source-2) |
| Vietnam | **1 712** | **1 744** | −**32** | −**1,8** [1](#source-1) [2](#source-2) |
| Iran | **1 638** | **1 276** | +**362** | +**28,4** [1](#source-1) [2](#source-2) |
| China | **1 615** | **2 306** | −**691** | −**30** [1](#source-1) [2](#source-2) |

Taulukko esittää kymmenen maata, joista Suomeen tehtiin eniten muuttoa vuonna **2025**. Luvut kuvaavat tapahtuneita muuttoja, eivät eri henkilöiden määrää. Muutosprosentti on laskettu verrattuna vuoden **2024** lukuihin. [1](#source-1) [2](#source-2)

### sv

| Tidigare bosättningsland | Flyttningar 2025 | Flyttningar 2024 | Förändring | Förändring (%) |
| --- | --- | --- | --- | --- |
| Ukraine | **8 120** | **13 378** | −**5 258** | −**39,3** [1](#source-1) [2](#source-2) |
| Philippines | **2 479** | **2 972** | −**493** | −**16,6** [1](#source-1) [2](#source-2) |
| Sri Lanka | **2 367** | **2 609** | −**242** | −**9,3** [1](#source-1) [2](#source-2) |
| Sweden | **2 285** | **2 470** | −**185** | −**7,5** [1](#source-1) [2](#source-2) |
| India | **2 191** | **2 412** | −**221** | −**9,2** [1](#source-1) [2](#source-2) |
| Bangladesh | **2 109** | **2 402** | −**293** | −**12,2** [1](#source-1) [2](#source-2) |
| Nepal | **2 053** | **2 667** | −**614** | −**23** [1](#source-1) [2](#source-2) |
| Vietnam | **1 712** | **1 744** | −**32** | −**1,8** [1](#source-1) [2](#source-2) |
| Iran | **1 638** | **1 276** | +**362** | +**28,4** [1](#source-1) [2](#source-2) |
| China | **1 615** | **2 306** | −**691** | −**30** [1](#source-1) [2](#source-2) |

### ru

| Предыдущая страна проживания | Переезды 2025 | Переезды 2024 | Изменение | Изменение (%) |
| --- | --- | --- | --- | --- |
| Ukraine | **8 120** | **13 378** | -**5 258** | -**39,3** [1](#source-1) [2](#source-2) |
| Philippines | **2 479** | **2 972** | -**493** | -**16,6** [1](#source-1) [2](#source-2) |
| Sri Lanka | **2 367** | **2 609** | -**242** | -**9,3** [1](#source-1) [2](#source-2) |
| Sweden | **2 285** | **2 470** | -**185** | -**7,5** [1](#source-1) [2](#source-2) |
| India | **2 191** | **2 412** | -**221** | -**9,2** [1](#source-1) [2](#source-2) |
| Bangladesh | **2 109** | **2 402** | -**293** | -**12,2** [1](#source-1) [2](#source-2) |
| Nepal | **2 053** | **2 667** | -**614** | -**23** [1](#source-1) [2](#source-2) |
| Vietnam | **1 712** | **1 744** | -**32** | -**1,8** [1](#source-1) [2](#source-2) |
| Iran | **1 638** | **1 276** | +**362** | +**28,4** [1](#source-1) [2](#source-2) |
| China | **1 615** | **2 306** | -**691** | -**30** [1](#source-1) [2](#source-2) |
