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
export const metadata = pageMetadata("/en/statistics/origins");
const number = new Intl.NumberFormat("en");
const display = (v: number | string | null) =>
  v === null ? "Not available" : number.format(Number(v));
export default async function Origins({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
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
  const unitLabel = scope === "arrivals" ? "Moves" : "People";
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
  const label = areas.find((a) => a.code === areaCode)?.label ?? "Finland";
  const source = `https://pxdata.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__${scope === "arrivals" ? "muutl" : "vaerak"}/${originTables[scope]}.px/`;
  function countryLink(code: string) {
    const q = new URLSearchParams({
      view: scope,
      area: areaCode,
      age: ageCode,
      year,
      country: code,
      ...(!foreignOnly ? { includeFinland: "yes" } : {}),
    });
    return `/${locale}/statistics/origins?${q}`;
  }
  const max = Math.max(1, ...(data?.top.map((r) => r.value ?? 0) ?? []));
  return (
    <section className="container statistics-page origin-page">
      <header className="statistics-intro">
        <p className="eyebrow">PEOPLE, PLACES & CONNECTIONS</p>
        <h1>Where people come from.</h1>
        <p>
          Explore new arrivals and the countries where today’s residents were
          born. Two different stories, from official statistics.
        </p>
        <span className="source-badge">
          Statistics Finland ·{" "}
          {mode === "fixture"
            ? "Captured official data for local testing"
            : "Published source snapshot"}
        </span>
      </header>
      <Form
        action=""
        scroll={false}
        key={[
          scope,
          areaCode,
          year,
          ageCode,
          String(foreignOnly),
          one("country"),
        ].join("|")}
        className="origin-filters"
      >
        {one("country") && (
          <input type="hidden" name="country" value={one("country")} />
        )}
        <label>
          Population view
          <SearchableSelect
            aria-label="Population view"
            name="view"
            defaultValue={scope}
          >
            <option value="arrivals">
              Recent arrivals · Finland and regions
            </option>
            <option value="birth-regions">
              Residents’ countries of birth · Finland and regions
            </option>
            <option value="birth-municipalities">
              Residents’ countries of birth · municipalities
            </option>
          </SearchableSelect>
        </label>
        <label>
          Area
          <SearchableSelect
            aria-label="Area"
            name="area"
            defaultValue={areaCode}
          >
            {areas.map((a) => (
              <option key={a.code} value={a.code}>
                {a.label}
              </option>
            ))}
          </SearchableSelect>
        </label>
        <label>
          Year
          <SearchableSelect aria-label="Year" name="year" defaultValue={year}>
            {[...originYears].reverse().map((y) => (
              <option key={y}>{y}</option>
            ))}
          </SearchableSelect>
        </label>
        <label>
          Age group
          <SearchableSelect
            aria-label="Age group"
            name="age"
            defaultValue={ageCode}
            disabled={!ages.length}
          >
            {ages.length ? (
              ages.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.label}
                </option>
              ))
            ) : (
              <option>All ages · breakdown unavailable</option>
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
            Include Finland-born residents
          </label>
        )}
        <button className="primary-button" type="submit">
          Update view
        </button>
      </Form>
      <p className="origin-note">
        When switching between regions and municipalities, choose Update view
        first to load the matching area and age options.
      </p>
      <p>
        {scope === "arrivals"
          ? "Previous country of residence before immigration during the year. Counts moves, so one person can appear more than once. Includes Finnish citizens returning from abroad. Age is measured at the time of the move."
          : "Registered country of birth of residents on 31 December. This is not nationality, ethnicity or arrival year."}{" "}
        {scope === "birth-municipalities" &&
          "The municipality table does not publish age breakdowns."}
      </p>
      {!data ? (
        <div className="coming-panel">
          <h2>
            {unavailable
              ? "Origin statistics are temporarily unavailable"
              : "This annual snapshot has not been imported yet"}
          </h2>
          <p>
            Existing statistics remain available. Missing values are never
            replaced with estimates.
          </p>
        </div>
      ) : (
        <>
          <div className="origin-heading">
            <div>
              <p className="eyebrow">
                {label} · {year} ·{" "}
                {ages.find((a) => a.code === ageCode)?.label ?? "All ages"}
              </p>
              <h2>
                Top 10{" "}
                {scope === "arrivals"
                  ? "countries of previous residence"
                  : foreignOnly
                    ? "countries of birth outside Finland"
                    : "countries of birth"}
              </h2>
            </div>
            <p>
              {scope === "arrivals"
                ? "Moves with unknown origin"
                : "Residents with unknown birth country"}
              : <strong>{display(data.unknown)}</strong>
              <br />
              {scope === "arrivals"
                ? "Total immigration moves"
                : "Total residents (including Finland-born)"}
              : <strong>{display(data.total)}</strong>
            </p>
          </div>
          <p>
            Counts follow the selected area, year and age group. Select a
            country to explore its trend and age profile. Continental totals and
            unknown origins are excluded from the ranking.
            {data.missing > 0 &&
              ` ${data.missing} country values are unavailable and excluded.`}
          </p>
          <div className="origin-grid">
            <section
              aria-label="Top ten origin countries"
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
                          </span>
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
                <summary>All published country values</summary>
                <table>
                  <caption>
                    {label}, {year}, selected age group
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Country</th>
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
              aria-label="Selected country trend"
            >
              <p className="eyebrow">ONE COUNTRY THROUGH TIME</p>
              <h2>{data.chosen?.label ?? "No country values available"}</h2>
              <p>2020–2025 · same area and age selection</p>
              <ChartTooltip
                key={data.chosen?.code}
                details={Object.fromEntries(
                  data.trends.map((t) => [
                    t.period,
                    {
                      name: data.chosen?.label ?? "Country",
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
                <caption>Exact yearly values and source revisions</caption>
                <thead>
                  <tr>
                    <th scope="col">Year</th>
                    <th scope="col">{unitLabel}</th>
                    <th scope="col">Source updated</th>
                  </tr>
                </thead>
                <tbody>
                  {data.trends.map((t) => (
                    <tr key={t.period}>
                      <th scope="row">{t.period}</th>
                      <td>{display(t.value)}</td>
                      <td>
                        {t.sourceUpdatedAt?.slice(0, 10) ?? "Not imported"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {ages.length > 0 && (
                <details>
                  <summary>
                    Age profile in {year} · all published age bands
                  </summary>
                  <table>
                    <caption>
                      {data.chosen?.label}, {label}. Independent of the age
                      filter above.
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Age</th>
                        <th scope="col">{unitLabel}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ages.map((a) => (
                        <tr key={a.code}>
                          <th scope="row">{a.label}</th>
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
            Source updated {data.sourceUpdatedAt.slice(0, 10)} · captured{" "}
            {data.retrievedAt.slice(0, 10)} · counts of{" "}
            {unitLabel.toLowerCase()} · 2026 geographic classification. Annual
            snapshots publish separately; revision dates may differ. Historical
            country categories retain the source definitions.
          </p>
        </>
      )}
      {scope === "arrivals" && (
        <p>
          <a
            className="text-link"
            href="https://stat.fi/en/documentation/documentation-of-statistics/muutl"
          >
            How Statistics Finland counts migration moves ↗
          </a>
        </p>
      )}
      <p>
        Source: Statistics Finland ·{" "}
        <a
          className="text-link"
          href="https://creativecommons.org/licenses/by/4.0/"
        >
          CC BY 4.0
        </a>
        . Suomihaku selects and visualises the published data.
      </p>
      <p>
        <a href={source} className="text-link">
          Open Statistics Finland table {originTables[scope]} ↗
        </a>
      </p>
    </section>
  );
}
