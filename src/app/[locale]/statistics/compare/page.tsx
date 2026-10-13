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
import { readComparison } from "@/lib/statistics/read-comparison";
import {
  comparisonAreas,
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
        <h1>{tr("Find the places that feel right for you.")}</h1>
        <p>
          {tr(
            "Compare communities using the same year and municipality boundaries. No scores or winners—just a clearer picture.",
          )}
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
  let snapshots: ComparisonSnapshot[] = [];
  let problem = false;
  try {
    snapshots = await withDatabase((db) =>
      readComparison(db, readEnvironment(process.env).sourceMode, codes),
    );
  } catch {
    problem = true;
  }
  const years = commonComparisonYears(snapshots, codes);
  const requested = typeof query.year === "string" ? query.year : "";
  const year = requested || years.at(-1) || "";
  const ready = !problem && years.includes(year);
  const names = places.areas.map((p) => ({
    code: p.code,
    name: locale === "sv" ? p.nameSv : p.name,
  }));
  const name = (code: string) =>
    names.find((p) => p.code === code)?.name ?? code;
  const count = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  return (
    <>
      {snapshots.some((s) => s.sourceMode === "fixture") && (
        <p role="status">{tr("Demo data — not official live figures")}</p>
      )}
      <ComparisonFilters
        key={codes.join(",") + year}
        codes={codes}
        year={year}
        years={years}
        places={names}
      />
      {!ready ? (
        <div className="coming-panel" role="status">
          <h2>{tr("A fair comparison is not available yet")}</h2>
          <p>
            {tr(
              "We need compatible published datasets and a common year for these places. We have not substituted other years or estimated missing values.",
            )}
          </p>
        </div>
      ) : (
        <>
          <p className="comparison-note">
            {tr("Reference year: {year} · Municipality classification: 2026", {
              year,
            })}
          </p>
          <div
            className="comparison-table-wrap"
            tabIndex={0}
            role="region"
            aria-label={tr("Municipality comparison")}
          >
            <table className="comparison-table">
              <caption>{tr("People, life stages and language groups")}</caption>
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
                {comparisonMetrics.map((metric) => (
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
                              <strong>
                                {metric.unit === "people"
                                  ? count.format(value)
                                  : comparisonPercent(value, locale)}
                              </strong>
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
              </tbody>
            </table>
          </div>
          <p className="comparison-note">
            {tr(
              "Growth is the change in residents, not the number of people moving in. Language means registered mother tongue, not every language a person speaks. Missing or withheld values are not zero.",
            )}
          </p>
          <section className="comparison-services">
            <h2>{tr("Find practical help in each place")}</h2>
            <p className="comparison-note">
              {tr(
                "Browse published services. Directory counts do not measure service quality or availability.",
              )}
            </p>
            <div>
              {codes.map((c) => (
                <Link
                  className="comparison-service-link"
                  key={c}
                  href={`/${locale}/services?municipality=${c.slice(2)}`}
                >
                  {tr("Services in {place}", { place: name(c) })}
                </Link>
              ))}
            </div>
          </section>
          <details className="comparison-sources">
            <summary>{tr("Sources and comparison details")}</summary>
            <p>
              {tr(
                "All figures use the 2026 municipality classification. Earlier years describe those boundaries, not necessarily the municipalities as they existed then.",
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
    </>
  );
}
