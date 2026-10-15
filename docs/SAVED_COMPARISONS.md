# Comparison copy and CSV export

The final owner-approved interface has two icons in the people table heading: Copy values and Download CSV. The earlier saved-comparison design was removed before release. No browser storage, account, polling, export endpoint or additional database reads are used.

Both actions export all applied comparison results, including sections below the viewport: selected population, age and language measures; current PTV service counts; the selected employment trend; and the selected housing quarter and flat size. Existing bounded readers supply the data. The comparison is limited to two–four municipalities and five languages; CSV is capped at 2,000 rows. Large service lists retain server-side pagination and are not exported by this feature.

Each row includes its actual period, source, snapshot, classification and missing-value status. Missing and suppressed values remain blank, never zero. Employment/housing load failures create an explicit unavailable row. Copy adds a title and missing-value explanation to the same CSV contents. Clipboard denial explains the download fallback. CSV uses UTF-8 BOM, quoted fields, CRLF, original numeric precision and spreadsheet-formula protection. Object URLs are revoked after downloads.

Housing quarter, flat size and employment measure remain in the URL using already-loaded data, without a server refetch. Applied main filters preserve those choices. An unavailable housing quarter is disclosed before fallback.

Validation: unit checks cover export scope, precision, missing values and formula safety. Browser checks cover matching clipboard/download contents, no extra requests, clipboard denial, desktop/mobile layout and accessibility in both themes. Release validation and deployment evidence are recorded in STATUS.md.
