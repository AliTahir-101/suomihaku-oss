# Saved comparisons and CSV exports

## Scope

Comparisons stay bounded to two–four municipalities, selected measures and up to five mother tongues. Existing population/language readers and the bounded employment/rent readers are reused unchanged. No export endpoint, additional database read, background polling, account or paid dependency is added.

Saved comparisons contain only applied filter choices and a user-provided name in versioned local browser storage (`suomihaku:comparisons:v1`), capped at ten entries and 24 KB when reading. Saving the same choices updates that entry. Removing is explicit. No automatic expiration: clearing browser storage removes the entries. Storage failures are explained; the data page and CSV still work. Links cannot specify an external destination and do not prefetch database-backed pages. Other tabs receive storage changes. Reopening reads current published data; it is not a permanent data snapshot.

Housing quarter, flat size and employment measure are URL parameters. Changing them uses already-loaded data and does not refetch the server. Applying municipality/year filters preserves those choices. A saved quarter no longer available is disclosed before showing the latest available quarter.

## Export contract

Download all results for the applied comparison, not only rows within the viewport. Include selected population/age/language figures and derived changes, current service coverage counts, the selected employment measure's loaded trend years and latest annual change, and the chosen housing quarter/flat size. Do not export unselected measures, languages, municipalities or other housing quarters.

The comparison is not paginated. Large directory lists should continue to use server-side filters and bounded pagination. This feature does not add an all-directory export. Any future paginated export must explicitly distinguish current-page export from all-filtered-results export and enforce server limits; it must never claim a partial page is the complete result.

CSV is UTF-8 with BOM and CRLF records. English column names and readable English measure labels are stable across interface languages; municipality names match the interface. Numeric values use decimal points without thousands separators and preserve available precision. Statuses distinguish missing, suppressed, unpublished, not imported and derived figures; empty values are never zero. Each row carries its actual period, boundary classification, source URL, source update, snapshot identifier and live/fixture mode. PTV's publication date is separate from the statistics reference year. Source notes retain attribution and definition/coverage limitations. Employment/housing load failure is explicitly recorded in a partial file. Text is quoted and spreadsheet formula prefixes neutralized. Export is bounded to 2,000 rows. Object URLs are revoked after downloading.

## Local validation

Unit tests cover filter validation, storage bounds, CSV quoting/formula safety, source precision, missing coverage and selected export scope. Desktop/mobile browser checks cover save/reload/reopen/delete, persisted housing/measure choices, downloading full selected data, blocked storage, and no fetch/XHR for save/download. Existing comparison tests cover draft/apply behavior, light/dark themes and accessibility. Production remains unchanged pending owner review.


Validation completed 15 October 2026: all 100 unit tests, the disposable local integration suite (including read budgets/cache behavior), 16 desktop/mobile comparison tests, lint, typecheck, documentation checks and isolated Linux/OpenNext Worker build passed. Expanded controls were checked visually and with accessibility checks in both themes. An initial build with symlinked dependencies failed in the build harness; copying the dependencies into the isolated workspace fixed it, and the final build passed. No production changes were made. Local review: http://127.0.0.1:18790/en/statistics/compare.

Compact-tools revision: the optional workspace is now collapsed by default behind a 44px icon-and-label Save & export control. The saved count, list, form, download and explanatory text remain hidden until opened. Twelve revised desktop/mobile tests cover collapsed height, keyboard operation and expanded accessibility in both themes; typecheck and lint passed. Still local review only.

Placement revision: Save & export now sits at the right of the People, life stages and language groups table heading, rather than above the page filters. It wraps safely on narrow screens. The unavailable-comparison state retains access to saved choices and explicitly partial exports. All 18 desktop/mobile comparison tests passed; local review only.
