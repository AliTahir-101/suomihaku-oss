import { Suspense } from "react";
import { SectionLoading } from "@/components/section-loading";
import { serverLocale } from "@/lib/i18n-server";
import { getTranslator } from "@/lib/i18n-server";
import { SearchableSelect } from "@/components/searchable-select";
import { pageMetadata } from "@/lib/site-metadata";
import { ChartTooltip } from "@/components/statistics/chart-tooltip";
import { notFound } from "next/navigation";
import Link from "next/link";
import Form from "next/form";
import { isLocale } from "@/lib/i18n";
import { withDatabase } from "@/lib/db";
import { readEnvironment } from "@/lib/config";
import { readOrigins } from "@/lib/statistics/read-origins";
import {
  isOrigin,
  originMembers,
  originYears,
  originTables,
  ageDimension,
} from "@/lib/statistics/origins";
import { area } from "@/lib/statistics/catalogue";
export const dynamic = "force-dynamic";
export async function generateMetadata() {
  return pageMetadata("/en/statistics/origins", await serverLocale());
}
async function OriginsContent({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const tr = await getTranslator();
  const uiLocale = await serverLocale();
  const number = new Intl.NumberFormat(uiLocale);
  const display = (v: number | string | null) =>
    v === null ? tr("Not available") : number.format(Number(v));
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const query = await searchParams,
    one = (key: string) =>
      typeof query[key] === "string" ? (query[key] as string) : undefined;
  const requested = one("view") ?? "arrivals",
    scope = isOrigin(requested) ? requested : "arrivals";
  const areas = originMembers(scope, area).filter(
      (a) => !["MA1", "MA2"].includes(a.code),
    ),
    ages = originMembers(scope, ageDimension);
  const areaCode = areas.some((a) => a.code === one("area"))
      ? one("area")!
      : "SSS",
    ageCode = ages.some((a) => a.code === one("age")) ? one("age")! : "SSS";
  const year = originYears.includes(one("year") ?? "") ? one("year")! : "2025",
    foreignOnly = scope !== "arrivals" && one("includeFinland") !== "yes";
  const unitLabel = scope === "arrivals" ? tr("Moves") : tr("People");
  const mode = readEnvironment(process.env).sourceMode;
  let data: Awaited<ReturnType<typeof readOrigins>> = null,
    unavailable = false;
  try {
    data = await withDatabase((db) =>
      readOrigins(
        db,
        mode,
        scope,
        year,
        areaCode,
        ageCode,
        foreignOnly,
        one("country"),
      ),
    );
  } catch {
    unavailable = true;
  }
  const label = tr(areas.find((a) => a.code === areaCode)?.label ?? "Finland");
  const source = `https://pxdata.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__${scope === "arrivals" ? "muutl" : "vaerak"}/${originTables[scope]}.px/`;
  function countryLink(code: string) {
    const q = new URLSearchParams({
      view: scope,
      area: areaCode,
      age: ageCode,
      year,
      country: code,
      ...(one("plain") === "1" ? { plain: "1" } : {}),
      ...(!foreignOnly ? { includeFinland: "yes" } : {}),
    });
    return `/${locale}/statistics/origins?${q}`;
  }
  const max = Math.max(1, ...(data?.top.map((r) => r.value ?? 0) ?? []));
  return (
    <section className="container statistics-page origin-page">
      <header className="statistics-intro">
        <p className="eyebrow">{tr("PEOPLE, PLACES & CONNECTIONS")}</p>
        <h1>{tr("Where people come from.")}</h1>
        <p>
          {tr(
            "Explore moves from abroad during a selected year, or residents by country of birth at the end of that year.",
          )}
        </p>
        <span className="source-badge">
          {tr("Statistics Finland ·")}{" "}
          {mode === "fixture"
            ? tr("Captured official data for local testing")
            : tr("Published source snapshot")}
        </span>
      </header>
      <Form
        action=""
        scroll={false}
        key={[scope, areaCode, year, ageCode, String(foreignOnly)].join("|")}
        className="origin-filters"
      >
        {one("plain") === "1" && <input type="hidden" name="plain" value="1" />}
        {one("country") && (
          <input type="hidden" name="country" value={one("country")} />
        )}
        <label>
          {tr("Population view")}
          <SearchableSelect
            aria-label={tr("Population view")}
            name="view"
            defaultValue={scope}
          >
            <option value="arrivals">{tr("Moves to Finland")}</option>
            <option value="birth-regions">
              {tr("Residents by country of birth · Finland and regions")}
            </option>
            <option value="birth-municipalities">
              {tr("Residents by country of birth · municipalities")}
            </option>
          </SearchableSelect>
        </label>
        <label>
          {tr("Area")}
          <SearchableSelect
            aria-label={tr("Area")}
            name="area"
            defaultValue={areaCode}
          >
            {areas.map((a) => (
              <option key={a.code} value={a.code}>
                {tr(a.label)}
              </option>
            ))}
          </SearchableSelect>
        </label>
        <label>
          {tr("Year")}
          <SearchableSelect
            aria-label={tr("Year")}
            name="year"
            defaultValue={year}
          >
            {[...originYears].reverse().map((y) => (
              <option key={y}>{y}</option>
            ))}
          </SearchableSelect>
        </label>
        <label>
          {tr("Age group")}
          <SearchableSelect
            aria-label={tr("Age group")}
            name="age"
            defaultValue={ageCode}
            disabled={!ages.length}
          >
            {ages.length ? (
              ages.map((a) => (
                <option key={a.code} value={a.code}>
                  {tr(a.label)}
                </option>
              ))
            ) : (
              <option>{tr("All ages · breakdown unavailable")}</option>
            )}
          </SearchableSelect>
        </label>
        {scope !== "arrivals" && (
          <label className="origin-checkbox">
            <input
              type="checkbox"
              name="includeFinland"
              value="yes"
              defaultChecked={!foreignOnly}
            />{" "}
            {tr("Include Finland-born residents")}
          </label>
        )}
        <button className="primary-button" type="submit">
          {tr("Update view")}
        </button>
      </Form>
      <p className="origin-note">
        {tr(
          "When switching between regions and municipalities, choose Update view first to load the matching area and age options.",
        )}
      </p>
      <div className="origin-note" data-origin-explanation>
        <strong>
          {tr(
            scope === "arrivals"
              ? "Moves from abroad to {area} during {year}"
              : "Residents in {area} on 31 December {year}",
            { area: label, year },
          )}
        </strong>
        <p>
          {tr(
            scope === "arrivals"
              ? "Counts moves during the year, not people. One person can move more than once. Includes Finnish citizens returning from abroad. This is not nationality or residence permits."
              : "Everyone resident at year end, including people who moved here many years ago. Country of birth is not nationality, identity or language. This is not a live population count.",
          )}
        </p>
      </div>
      <p className="origin-note">
        <a href={source} target="_blank" rel="noreferrer">
          {tr("Source: Statistics Finland · Table {table} · {year}", {
            table: originTables[scope],
            year,
          })}
        </a>
        {scope === "birth-municipalities" && (
          <>
            {" "}
            · {tr("The municipality table does not publish age breakdowns.")}
          </>
        )}
      </p>
      {!data ? (
        <div className="coming-panel">
          <h2>
            {unavailable
              ? tr("Origin statistics are temporarily unavailable")
              : tr("This annual snapshot has not been imported yet")}
          </h2>
          <p>
            {tr(
              "Existing statistics remain available. Missing values are never replaced with estimates.",
            )}
          </p>
        </div>
      ) : (
        <>
          <div className="origin-heading">
            <div>
              <p className="eyebrow">
                {label} · {year} ·{" "}
                {tr(ages.find((a) => a.code === ageCode)?.label ?? "All ages")}
              </p>
              <h2>
                {scope === "arrivals"
                  ? tr("Top 10 countries of previous residence")
                  : foreignOnly
                    ? tr("Top 10 countries of birth outside Finland")
                    : tr("Top 10 countries of birth")}
              </h2>
            </div>
            <p>
              {scope === "arrivals"
                ? tr("Moves with unknown origin")
                : tr("Residents with unknown birth country")}
              : <strong>{display(data.unknown)}</strong>
              <br />
              {scope === "arrivals"
                ? tr("Total immigration moves")
                : tr("Total residents (including Finland-born)")}
              : <strong>{display(data.total)}</strong>
            </p>
          </div>
          <p>
            {tr(
              "Counts follow the selected area, year and age group. Select a country to explore its trend and age profile. Continental totals and unknown origins are excluded from the ranking.",
            )}{" "}
            {data.missing > 0 &&
              tr("Unavailable country values excluded: {count}.", {
                count: display(data.missing),
              })}
          </p>
          <div className="origin-grid">
            <section
              aria-label={tr("Top ten origin countries")}
              className="origin-panel"
            >
              <ChartTooltip
                key={scope + year + areaCode + ageCode}
                details={Object.fromEntries(
                  data.top.map((r) => [
                    r.code,
                    {
                      name: r.label,
                      metric: label + " · " + unitLabel,
                      year,
                      value: display(r.value) + " " + unitLabel.toLowerCase(),
                    },
                  ]),
                )}
              >
                <ol className="origin-bars">
                  {data.top.map((r, i) => (
                    <li key={r.code}>
                      <Link
                        data-point={r.code}
                        href={countryLink(r.code)}
                        scroll={false}
                        aria-current={
                          data.chosen?.code === r.code ? "true" : undefined
                        }
                      >
                        <span className="origin-bar-label">
                          <span>
                            {i + 1}. {r.label}
                          </span>{" "}
                          <strong>{display(r.value)}</strong>
                        </span>
                        <span className="origin-track" aria-hidden="true">
                          <span
                            style={{
                              width: `${(100 * (r.value ?? 0)) / max}%`,
                            }}
                          />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </ChartTooltip>
              <details>
                <summary>{tr("All published country values")}</summary>
                <table>
                  <caption>
                    {label}, {year}
                    {tr(", selected age group")}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">{tr("Country")}</th>
                      <th scope="col">{unitLabel}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.countries.map((c) => (
                      <tr key={c.code}>
                        <th scope="row">
                          <Link href={countryLink(c.code)} scroll={false}>
                            {c.label}
                          </Link>
                        </th>
                        <td>{display(c.value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </section>
            <section
              className="origin-panel"
              aria-label={tr("Selected country trend")}
            >
              <p className="eyebrow">{tr("ONE COUNTRY THROUGH TIME")}</p>
              <h2>{data.chosen?.label ?? tr("No country values available")}</h2>
              <p>{tr("2020–2025 · same area and age selection")}</p>
              <ChartTooltip
                key={data.chosen?.code}
                details={Object.fromEntries(
                  data.trends.map((t) => [
                    t.period,
                    {
                      name: data.chosen?.label ?? tr("Country"),
                      metric: label,
                      year: t.period,
                      value: display(t.value) + " " + unitLabel.toLowerCase(),
                    },
                  ]),
                )}
              >
                <div className="origin-trend">
                  {data.trends.map((t) => (
                    <div
                      key={t.period}
                      data-point={t.period}
                      tabIndex={0}
                      role="img"
                      aria-label={
                        t.period +
                        ": " +
                        display(t.value) +
                        " " +
                        unitLabel.toLowerCase()
                      }
                    >
                      <strong>{display(t.value)}</strong>
                      <span
                        className="origin-column"
                        aria-hidden="true"
                        style={{
                          height:
                            t.value === null || t.value === 0
                              ? 0
                              : Math.max(
                                  2,
                                  (110 * t.value) /
                                    Math.max(
                                      1,
                                      ...data.trends.map((p) => p.value ?? 0),
                                    ),
                                ),
                        }}
                      />
                      <span>{t.period}</span>
                    </div>
                  ))}
                </div>
              </ChartTooltip>
              <table>
                <caption>
                  {tr("Exact yearly values and source revisions")}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">{tr("Year")}</th>
                    <th scope="col">{unitLabel}</th>
                    <th scope="col">{tr("Source updated")}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.trends.map((t) => (
                    <tr key={t.period}>
                      <th scope="row">{t.period}</th>
                      <td>{display(t.value)}</td>
                      <td>
                        {t.sourceUpdatedAt?.slice(0, 10) ?? tr("Not imported")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {ages.length > 0 && (
                <details>
                  <summary>
                    {tr("Age profile in")} {year}{" "}
                    {tr("· all published age bands")}
                  </summary>
                  <table>
                    <caption>
                      {data.chosen?.label}, {label}
                      {tr(". Independent of the age filter above.")}
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">{tr("Age")}</th>
                        <th scope="col">{unitLabel}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ages.map((a) => (
                        <tr key={a.code}>
                          <th scope="row">{tr(a.label)}</th>
                          <td>
                            {display(
                              data.ageRows.find((r) => r.code === a.code)
                                ?.value ?? null,
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
              )}
            </section>
          </div>
          <p className="origin-note">
            {tr("Source updated")} {data.sourceUpdatedAt.slice(0, 10)}{" "}
            {tr("· captured")} {data.retrievedAt.slice(0, 10)}{" "}
            {tr("· counts of")} {unitLabel.toLowerCase()}{" "}
            {tr(
              "· 2026 geographic classification. Annual snapshots publish separately; revision dates may differ. Historical country categories retain the source definitions.",
            )}
          </p>
        </>
      )}
      {scope === "arrivals" && (
        <p>
          <a
            className="text-link"
            href="https://stat.fi/en/documentation/documentation-of-statistics/muutl"
          >
            {tr("How Statistics Finland counts migration moves ↗")}
          </a>
        </p>
      )}
      <p>
        {tr("Source: Statistics Finland ·")}{" "}
        <a
          className="text-link"
          href="https://creativecommons.org/licenses/by/4.0/"
        >
          {tr("CC BY 4.0")}
        </a>
        {tr(". Suomihaku selects and visualises the published data.")}
      </p>
      <p>
        <a href={source} className="text-link">
          {tr("Open Statistics Finland table")} {originTables[scope]} ↗
        </a>
      </p>
    </section>
  );
}

export default async function Origins(
  props: Parameters<typeof OriginsContent>[0],
) {
  const { locale } = await props.params;
  if (!isLocale(locale)) notFound();
  const query = await props.searchParams;
  if (query.plain === "1") return await OriginsContent(props);
  return (
    <Suspense
      fallback={
        <section className="container statistics-page">
          <SectionLoading />
        </section>
      }
    >
      <OriginsContent {...props} />
    </Suspense>
  );
}
