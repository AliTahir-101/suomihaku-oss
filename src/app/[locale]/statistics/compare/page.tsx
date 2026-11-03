import { InlineTextLink } from "@/components/inline-text-link";
import { safetyMetrics } from "@/lib/statistics/safety";
import { readSafety, safetyExport } from "@/lib/statistics/read-safety";
import { SafetyComparisonRows } from "@/components/statistics/safety-comparison-rows";
import { weatherExport } from "@/lib/weather/comparison-export";
import { WeatherComparisonRows } from "@/components/statistics/weather-comparison-rows";
import { weatherMetrics } from "@/lib/weather/comparison";
import { readWeatherComparison } from "@/lib/weather/read-comparison";
import {
  ComparisonWorkspace,
  ComparisonTools,
} from "@/components/statistics/comparison-workspace";
import { peopleExport } from "@/lib/statistics/comparison-export";
import { PlaceSections } from "@/components/statistics/place-sections";
import { EconomySection } from "@/components/statistics/economy-section";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SectionLoading } from "@/components/section-loading";
import { ComparisonFilters } from "@/components/statistics/comparison-filters";
import { withDatabase } from "@/lib/db";
import { readEnvironment } from "@/lib/config";
import { isLocale, type Locale } from "@/lib/i18n";
import { getTranslator, serverLocale } from "@/lib/i18n-server";
import { pageMetadata } from "@/lib/site-metadata";
import places from "@/lib/statistics/municipalities-2026.json";
import { sourceUrl } from "@/lib/statistics/catalogue";
import { readServiceComparison } from "@/lib/ptv/read-comparison";
import {
  readComparisonLanguageCatalogue,
  readComparisonLanguageRows,
} from "@/lib/statistics/read-comparison-languages";
import { readComparison } from "@/lib/statistics/read-comparison";
import {
  comparisonAreas,
  comparisonLanguageValue,
  comparisonShareChange,
  comparisonSelection,
  defaultComparisonLanguages,
  defaultComparisonMeasures,
  comparisonPercent,
  commonComparisonYears,
  comparisonMetrics,
  comparisonValue,
  type ComparisonSnapshot,
} from "@/lib/statistics/comparison";
export const dynamic = "force-dynamic";
export async function generateMetadata() {
  return pageMetadata("/en/statistics/compare", await serverLocale());
}
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const query = await searchParams;
  const tr = await getTranslator();
  return (
    <section className="container statistics-page comparison-page">
      <header className="statistics-intro">
        <p className="eyebrow">{tr("SIDE BY SIDE")}</p>
        <h1>{tr("How do municipalities compare?")}</h1>
        <p>
          <InlineTextLink
            text={tr(
              "Compare population, annual change, age groups and registered mother tongues using the same year and municipality boundaries.",
            )}
            anchor={tr("population, annual change")}
            href={`/${locale}/statistics`}
          />
        </p>
      </header>
      <Suspense fallback={<SectionLoading kind="statistics" />}>
        <Content locale={locale} query={query} />
      </Suspense>
    </section>
  );
}
async function Content({
  locale,
  query,
}: {
  locale: Locale;
  query: Record<string, string | string[] | undefined>;
}) {
  const tr = await getTranslator();
  const codes = comparisonAreas(
    typeof query.areas === "string" ? query.areas : undefined,
    new Set(places.areas.map((p) => p.code)),
  );
  if (!codes)
    return (
      <p role="alert">
        {tr("Choose two to four different municipalities.")}{" "}
        <Link href={`/${locale}/statistics/compare`}>
          {tr("Reset comparison")}
        </Link>
      </p>
    );
  let languageSource: Awaited<
    ReturnType<typeof readComparisonLanguageCatalogue>
  > = null;
  let snapshots: ComparisonSnapshot[] = [];
  let services: Awaited<ReturnType<typeof readServiceComparison>> = null;
  let problem = false;
  try {
    const results = await withDatabase((db) =>
      Promise.allSettled([
        readComparisonLanguageCatalogue(
          db,
          readEnvironment(process.env).sourceMode,
        ),
        readComparison(db, readEnvironment(process.env).sourceMode, codes),
        readServiceComparison(
          db,
          readEnvironment(process.env).sourceMode,
          codes,
        ),
      ]),
    );
    if (results[0].status === "fulfilled") languageSource = results[0].value;
    if (results[1].status === "fulfilled") snapshots = results[1].value;
    else problem = true;
    if (results[2].status === "fulfilled") services = results[2].value;
  } catch {
    problem = true;
  }
  const years = commonComparisonYears(snapshots, codes);
  const requested = typeof query.year === "string" ? query.year : "";
  const year = requested || years.at(-1) || "";
  const safetyPreview = readEnvironment(process.env).sourceMode === "live";
  const optionalSafety = safetyPreview ? safetyMetrics : [];
  const requestedMeasures = comparisonSelection(
    query.measures,
    defaultComparisonMeasures,
    new Set(
      [...comparisonMetrics, ...weatherMetrics, ...optionalSafety].map(
        (m) => m.code,
      ),
    ),
    comparisonMetrics.length + weatherMetrics.length + optionalSafety.length,
  );
  const selectedMeasures =
    requestedMeasures === null
      ? null
      : [
          ...new Set(
            requestedMeasures.map((m) =>
              m === "growth" || m === "net-change" ? "vaerak-vaesto" : m,
            ),
          ),
        ];
  const selectedLanguages = comparisonSelection(
    query.languages,
    defaultComparisonLanguages,
    new Set(
      languageSource?.catalogue.map((l) => l.code) ??
        defaultComparisonLanguages,
    ),
    5,
  );
  if (!selectedMeasures || !selectedLanguages)
    return (
      <p role="alert">
        {tr("Invalid comparison selection")}{" "}
        <Link href={`/${locale}/statistics/compare`}>
          {tr("Reset comparison")}
        </Link>
      </p>
    );
  let languageRows: Awaited<ReturnType<typeof readComparisonLanguageRows>> = [];
  if (languageSource && years.includes(year)) {
    try {
      languageRows = await withDatabase((db) =>
        readComparisonLanguageRows(
          db,
          languageSource!.versionId,
          codes,
          year,
          selectedLanguages,
        ),
      );
    } catch {
      /* Missing language data must never become zero. */
    }
  }
  const ready = !problem && years.includes(year);
  const names = places.areas.map((p) => ({
    code: p.code,
    name: locale === "sv" ? p.nameSv : p.name,
  }));
  const name = (code: string) =>
    names.find((p) => p.code === code)?.name ?? code;
  const count = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const exportQuery = new URLSearchParams({
    areas: codes.join(","),
    measures: selectedMeasures.join(","),
    languages: selectedLanguages.join(","),
  });
  if (year) exportQuery.set("year", year);
  const wantsWeather = weatherMetrics.some((m) =>
    selectedMeasures.includes(m.code),
  );
  const weather =
    wantsWeather && ready
      ? await withDatabase((db) =>
          readWeatherComparison(db, codes, year),
        ).catch(() => null)
      : null;
  const wantsSafety = optionalSafety.some((m) =>
    selectedMeasures.includes(m.code),
  );
  const safety =
    wantsSafety && ready
      ? await withDatabase((db) =>
          readSafety(db, codes, year, selectedMeasures),
        ).catch(() => null)
      : null;
  const exportRows = peopleExport({
    codes,
    names: Object.fromEntries(codes.map((c) => [c, name(c)])),
    year,
    measures: selectedMeasures,
    languages: selectedLanguages,
    snapshots,
    languageRows,
    languageSource,
    ready,
    services: ready ? services : null,
  });

  exportRows.push(
    ...safetyExport(
      safety,
      codes,
      Object.fromEntries(codes.map((c) => [c, name(c)])),
      year,
      selectedMeasures,
    ),
  );
  exportRows.push(
    ...weatherExport(
      codes,
      Object.fromEntries(codes.map((c) => [c, name(c)])),
      year,
      selectedMeasures,
      weather,
    ),
  );
  return (
    <ComparisonWorkspace
      key={exportQuery.toString()}
      rows={exportRows}
      title={codes.map(name).join(" · ") + " · " + year}
    >
      {snapshots.some((s) => s.sourceMode === "fixture") && (
        <p role="status">{tr("Demo data — not official live figures")}</p>
      )}
      <PlaceSections services={ready} />
      <ComparisonFilters
        safetyPreview={safetyPreview}
        key={
          codes.join(",") +
          year +
          selectedMeasures.join(",") +
          selectedLanguages.join(",")
        }
        measures={selectedMeasures}
        languages={selectedLanguages}
        languageOptions={(
          languageSource?.catalogue ??
          defaultComparisonLanguages.map((code) => ({ code, label: code }))
        )
          .map((l) => ({ ...l, label: tr(l.label) }))
          .sort((a, b) => a.label.localeCompare(b.label, locale))}
        codes={codes}
        year={year}
        years={years}
        places={names}
      />
      {!ready ? (
        <div id="people-heading" className="coming-panel" role="status">
          <h2>{tr("A fair comparison is not available yet")}</h2>
          <ComparisonTools />
          <p>
            {tr(
              "We need compatible published datasets and a common year for these places. We have not substituted other years or estimated missing values.",
            )}
          </p>
        </div>
      ) : (
        <>
          <p className="comparison-note">
            {wantsSafety
              ? tr(
                  "Reference year: {year}. Population uses 2026 boundaries; crime and accidents use their published source boundaries.",
                  { year },
                )
              : tr(
                  "Reference year: {year} · Municipality classification: 2026",
                  { year },
                )}
          </p>
          {wantsWeather && (
            <p className="comparison-note">
              {tr(
                "Weather values are station observations, not municipality averages. Changes require complete coverage at the same station for matching calendar periods; missing days are not zero.",
              )}
            </p>
          )}
          <div id="people-heading" className="comparison-table-heading">
            <h2 id="comparison-table-title">
              {tr("Selected measures and language groups")}
            </h2>
            <ComparisonTools />
          </div>
          <p className="comparison-note">
            {tr(
              "Green indicates an increase; red indicates a decrease—not whether the change is good or bad.",
            )}
          </p>
          <div
            className="comparison-table-wrap"
            tabIndex={0}
            role="region"
            aria-label={tr("Municipality comparison")}
          >
            <table
              className="comparison-table"
              aria-labelledby="comparison-table-title"
            >
              <thead>
                <tr>
                  <th scope="col">{tr("Measure")}</th>
                  {codes.map((c) => (
                    <th scope="col" key={c}>
                      {name(c)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparisonMetrics
                  .filter((m) => selectedMeasures.includes(m.code))
                  .map((metric) => (
                    <tr key={metric.code}>
                      <th scope="row">
                        {tr(metric.label)}
                        <small>
                          {metric.unit === "people"
                            ? tr("People")
                            : metric.code === "growth"
                              ? tr("Change from the previous year (%)")
                              : tr("Share of residents (%)")}
                        </small>
                      </th>
                      {codes.map((c) => {
                        const snapshot = snapshots.find(
                          (s) => s.kind === metric.kind,
                        )!;
                        const cell = comparisonValue(
                          snapshot,
                          c,
                          year,
                          metric.code,
                        );
                        const directional =
                          metric.code === "growth" ||
                          metric.code === "net-change";
                        const value =
                          cell.value === null ? null : Number(cell.value);
                        return (
                          <td key={c}>
                            {value === null ? (
                              <span className="comparison-note">
                                {cell.status === "suppressed"
                                  ? tr("Withheld")
                                  : tr("Unavailable")}
                              </span>
                            ) : (
                              <>
                                <strong
                                  className={
                                    directional
                                      ? `comparison-change ${value > 0 ? "increase" : value < 0 ? "decrease" : "unchanged"}`
                                      : undefined
                                  }
                                >
                                  {directional && (
                                    <>
                                      <svg
                                        aria-hidden="true"
                                        width="20"
                                        height="20"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                      >
                                        <path
                                          d={
                                            value > 0
                                              ? "M3 17 9 11 13 15 21 7 M15 7h6v6"
                                              : value < 0
                                                ? "M3 7 9 13 13 9 21 17 M15 17h6v-6"
                                                : "M4 12h16 M16 8l4 4-4 4"
                                          }
                                        />
                                      </svg>
                                      <span className="sr-only">
                                        {value > 0
                                          ? tr("Increase")
                                          : value < 0
                                            ? tr("Decrease")
                                            : tr("No change")}
                                        :{" "}
                                      </span>
                                    </>
                                  )}
                                  {metric.unit === "people"
                                    ? (directional && value > 0 ? "+" : "") +
                                      count.format(value)
                                    : (directional && value >= 0.1 ? "+" : "") +
                                      comparisonPercent(value, locale)}
                                </strong>
                                {metric.code === "vaerak-vaesto" &&
                                  (() => {
                                    const delta = comparisonValue(
                                      snapshot,
                                      c,
                                      year,
                                      "net-change",
                                    );
                                    const growth = comparisonValue(
                                      snapshot,
                                      c,
                                      year,
                                      "growth",
                                    );
                                    const change =
                                      delta.value === null
                                        ? null
                                        : Number(delta.value);
                                    return (
                                      <small
                                        className={`comparison-population-change comparison-change ${change === null || change === 0 ? "unchanged" : change > 0 ? "increase" : "decrease"}`}
                                      >
                                        {change === null ? (
                                          tr("Annual change unavailable")
                                        ) : (
                                          <>
                                            <span aria-hidden="true">
                                              {change > 0
                                                ? "↗"
                                                : change < 0
                                                  ? "↘"
                                                  : "→"}
                                            </span>{" "}
                                            {growth.value === null
                                              ? tr("Rate unavailable")
                                              : (Number(growth.value) >= 0.1
                                                  ? "+"
                                                  : "") +
                                                comparisonPercent(
                                                  Number(growth.value),
                                                  locale,
                                                )}
                                            {" · "}
                                            {tr("{change} people", {
                                              change:
                                                (change > 0 ? "+" : "") +
                                                count.format(change),
                                            })}
                                            <span className="comparison-period">
                                              {tr("vs previous year")}
                                            </span>
                                          </>
                                        )}
                                      </small>
                                    );
                                  })()}
                                {metric.unit === "percent" &&
                                  metric.code !== "growth" && (
                                    <span
                                      className="comparison-bar"
                                      aria-hidden="true"
                                    >
                                      <span
                                        style={{
                                          width: `${Math.max(0, Math.min(100, value))}%`,
                                        }}
                                      />
                                    </span>
                                  )}
                                {cell.status === "preliminary" && (
                                  <small>{tr("Preliminary")}</small>
                                )}
                              </>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                {selectedLanguages.map((language) => (
                  <tr key={`language-${language}`}>
                    <th scope="row">
                      {tr("Registered mother tongue: {language}", {
                        language: tr(
                          languageSource?.catalogue.find(
                            (l) => l.code === language,
                          )?.label ?? language,
                        ),
                      })}
                      <small>{tr("People and share of residents")}</small>
                    </th>
                    {codes.map((code) => {
                      const cell = comparisonLanguageValue(
                        languageRows,
                        code,
                        year,
                        language,
                      );
                      return (
                        <td key={code}>
                          {cell.count !== null ? (
                            <>
                              <strong>{count.format(cell.count)}</strong>
                              <small>
                                {cell.share !== null
                                  ? comparisonPercent(cell.share, locale)
                                  : tr("Share unavailable")}
                              </small>
                              <small
                                className={`comparison-language-trend comparison-change ${cell.change === null || cell.change === 0 ? "unchanged" : cell.change > 0 ? "increase" : "decrease"}`}
                              >
                                {cell.change === null ? (
                                  tr("Change unavailable")
                                ) : (
                                  <>
                                    <span aria-hidden="true">
                                      {cell.change > 0
                                        ? "↗"
                                        : cell.change < 0
                                          ? "↘"
                                          : "→"}
                                    </span>{" "}
                                    {tr("{change} pp vs previous year", {
                                      change: comparisonShareChange(
                                        cell.change,
                                        locale,
                                      ),
                                    })}
                                  </>
                                )}
                              </small>
                            </>
                          ) : (
                            <span className="comparison-note">
                              {cell.status === "suppressed"
                                ? tr("Withheld")
                                : tr("Unavailable")}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                {wantsSafety && (
                  <SafetyComparisonRows
                    codes={codes}
                    year={year}
                    measures={selectedMeasures}
                    data={safety}
                  />
                )}
                {wantsWeather && (
                  <WeatherComparisonRows
                    codes={codes}
                    year={year}
                    measures={selectedMeasures}
                    data={weather}
                  />
                )}
              </tbody>
            </table>
          </div>
          {selectedLanguages.length > 0 && (
            <p className="comparison-note">
              {tr(
                "pp means percentage points: a share rising from 1.0% to 1.2% increases by 0.2 pp.",
              )}{" "}
              {tr(
                "Registered mother tongues are not nationality or citizenship. Language counts and shares use the same language dataset and reference year.",
              )}{" "}
              {languageSource && (
                <>
                  {tr("Source: Statistics Finland · Table 11rm")}
                  {" · "}
                  {tr("Source updated: {date}", {
                    date: new Intl.DateTimeFormat(locale).format(
                      new Date(languageSource.sourceUpdatedAt),
                    ),
                  })}
                </>
              )}
            </p>
          )}
          <p className="comparison-note">
            {tr(
              "Growth is the change in residents, not the number of people moving in. Language means registered mother tongue, not every language a person speaks. Missing or withheld values are not zero.",
            )}
          </p>
          <section className="comparison-services">
            <h2 id="services-heading">
              {tr("Find practical help in each place")}
            </h2>
            <p className="comparison-note">
              {tr(
                "Browse published services. Directory counts do not measure service quality or availability.",
              )}
            </p>
            <p className="comparison-note">
              {tr(
                "Current PTV listings covering each municipality, including regional and nationwide services. These are directory entries, not a count of facilities or a quality rating. The reference year above does not apply.",
              )}
            </p>
            {services && (
              <p className="comparison-note">
                {tr("Directory snapshot: {date}", {
                  date: new Intl.DateTimeFormat(locale).format(
                    new Date(services.publishedAt),
                  ),
                })}
              </p>
            )}
            <div>
              {codes.map((c) => (
                <Link
                  className="comparison-service-link"
                  key={c}
                  href={`/${locale}/services?municipality=${c.slice(2)}`}
                >
                  {tr("Services in {place}", { place: name(c) })}{" "}
                  <span>
                    {services
                      ? tr("{count} listings", {
                          count: count.format(
                            services.counts.find((item) => item.code === c)!
                              .count,
                          ),
                        })
                      : tr("Count unavailable")}
                  </span>
                </Link>
              ))}
            </div>
          </section>
          <details className="comparison-sources">
            <summary>{tr("Sources and comparison details")}</summary>
            <p>
              {tr(
                "Population and language figures use the 2026 municipality classification. Weather uses the station municipality reported by FMI.",
              )}
            </p>
            <p>
              {tr(
                "Age shares are published percentages. We do not convert rounded shares into estimated people counts. Language shares use the total from their own snapshot.",
              )}
            </p>
            <p>
              {tr(
                "Percentages are rounded to one decimal for display; source precision is retained in storage.",
              )}
            </p>
            <a href={sourceUrl} target="_blank" rel="noreferrer">
              {tr("Source: Statistics Finland · Table 11ra · CC BY 4.0")}
            </a>
            {wantsWeather && (
              <>
                <p>
                  {tr(
                    "One station per municipality is selected by reporting coverage and retained for both years. Incomplete values describe reported days only. Frost days have a daily minimum below 0°C. Calendar years may have 365 or 366 days; no climate trend is inferred.",
                  )}
                </p>
                <a href="https://en.ilmatieteenlaitos.fi/open-data">
                  {tr(
                    "Source: Finnish Meteorological Institute, CC BY 4.0. Values are selected and reformatted by Suomihaku.",
                  )}
                </a>
              </>
            )}
            <ul>
              {snapshots.map((s) => (
                <li key={s.kind}>
                  {tr(
                    s.kind === "municipalities"
                      ? "Population"
                      : s.kind === "age"
                        ? "Age groups"
                        : "Language groups",
                  )}
                  {" · "}
                  {tr("Source updated: {date}", {
                    date: new Intl.DateTimeFormat(locale, {
                      timeZone: "Europe/Helsinki",
                    }).format(new Date(s.sourceUpdatedAt)),
                  })}
                  {" · "}
                  {tr("Imported: {date}", {
                    date: new Intl.DateTimeFormat(locale, {
                      timeZone: "Europe/Helsinki",
                    }).format(new Date(s.retrievedAt)),
                  })}
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
      <Suspense fallback={<SectionLoading kind="statistics" />}>
        <EconomySection codes={codes} referenceYear={year} />
      </Suspense>
    </ComparisonWorkspace>
  );
}
