import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { withDatabase } from "@/lib/db";
import { readEnvironment } from "@/lib/config";
import { isLocale, locales } from "@/lib/i18n";
import { getTranslator } from "@/lib/i18n-server";
import { pageMetadata, siteUrl } from "@/lib/site-metadata";
import places from "@/lib/statistics/municipalities-2026.json";
import { readComparison } from "@/lib/statistics/read-comparison";
import {
  commonComparisonYears,
  comparisonMetrics,
  comparisonValue,
  comparisonPercent,
} from "@/lib/statistics/comparison";
import { EconomySection } from "@/components/statistics/economy-section";
import { PlaceSections } from "@/components/statistics/place-sections";
import { MunicipalityPicker } from "@/components/statistics/municipality-picker";
import { SectionLoading } from "@/components/section-loading";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ locale: string; code: string }> };
export async function generateMetadata({ params }: Props) {
  const { locale, code } = await params;
  const p = places.areas.find((p) => p.code === code);
  if (!isLocale(locale) || !p) notFound();
  const base = pageMetadata("/en/municipalities", locale);
  const title = `${locale === "sv" ? p.nameSv : p.name} · ${base.title}`;
  const url = `${siteUrl}/${locale}/municipalities/${code}`;
  return {
    ...base,
    title,
    alternates: {
      canonical: url,
      languages: Object.fromEntries(
        locales.map((l) => [l, `${siteUrl}/${l}/municipalities/${code}`]),
      ),
    },
    openGraph: { ...base.openGraph, title, url },
    twitter: { ...base.twitter, title },
  };
}
export default async function Page({ params }: Props) {
  const { locale, code } = await params;
  const place = places.areas.find((p) => p.code === code);
  if (!isLocale(locale) || !place) notFound();
  const tr = await getTranslator();
  const name = locale === "sv" ? place.nameSv : place.name;
  return (
    <section className="container statistics-page municipality-page">
      <header className="statistics-intro">
        <p className="eyebrow">{tr("Municipality overview")}</p>
        <h1>{name}</h1>
        <p>{tr("Explore people, work, housing and services in one place.")}</p>
      </header>
      <PlaceSections />
      <MunicipalityPicker
        locale={locale}
        selected={code}
        places={places.areas.map((p) => ({
          code: p.code,
          name: locale === "sv" ? p.nameSv : p.name,
        }))}
      />
      <p>
        <Link
          href={`/${locale}/statistics/compare?areas=${code},${code === "KU091" ? "KU837" : "KU091"}`}
        >
          {tr("Compare with another municipality")}
        </Link>
      </p>
      <section
        className="panel overview-people"
        aria-labelledby="people-heading"
      >
        <h2 id="people-heading">{tr("People & languages")}</h2>
        <Suspense fallback={<SectionLoading kind="statistics" />}>
          <People code={code} locale={locale} />
        </Suspense>
      </section>
      <Suspense fallback={<SectionLoading kind="statistics" />}>
        <EconomySection codes={[code]} />
      </Suspense>
      <section className="panel" aria-labelledby="services-heading">
        <h2 id="services-heading">{tr("Services")}</h2>
        <p>{tr("Find organisations and ways to get help")}</p>
        <Link href={`/${locale}/services?municipality=${code.slice(2)}`}>
          {tr("Find services")}
        </Link>
        <p className="chart-description">
          {tr(
            "Service coverage can include local, regional and nationwide services.",
          )}
        </p>
      </section>
    </section>
  );
}
async function People({ code, locale }: { code: string; locale: string }) {
  const tr = await getTranslator();
  try {
    const mode = readEnvironment(process.env).sourceMode;
    const data = await withDatabase((db) => readComparison(db, mode, [code]));
    const year = commonComparisonYears(data, [code]).at(-1);
    if (!year)
      return (
        <p role="status">{tr("A fair comparison is not available yet")}</p>
      );
    return (
      <>
        {mode === "fixture" && (
          <p>{tr("Demo data — not official live figures")}</p>
        )}
        <p className="chart-description">
          {tr("Reference year: {year} · Municipality classification: 2026", {
            year,
          })}
        </p>
        {(["municipalities", "age", "language"] as const).map((kind) => (
          <section key={kind}>
            <h3>
              {tr(
                kind === "municipalities"
                  ? "Population"
                  : kind === "age"
                    ? "Age groups"
                    : "Language groups",
              )}
            </h3>
            <dl className="overview-facts">
              {comparisonMetrics
                .filter((m) => m.kind === kind)
                .map((m) => {
                  const s = data.find((s) => s.kind === m.kind)!;
                  const v = comparisonValue(s, code, year, m.code);
                  return (
                    <div key={m.code}>
                      <dt>
                        {tr(m.label)}
                        {m.kind === "language"
                          ? ` · ${tr("Registered mother tongue")}`
                          : ""}
                      </dt>
                      <dd>
                        {v.value === null
                          ? tr(
                              v.status === "suppressed"
                                ? "Withheld"
                                : "Unavailable",
                            )
                          : m.unit === "people"
                            ? Number(v.value).toLocaleString(locale)
                            : comparisonPercent(Number(v.value), locale)}
                        {v.status === "preliminary" && (
                          <small> · {tr("Preliminary")}</small>
                        )}
                      </dd>
                    </div>
                  );
                })}
            </dl>
          </section>
        ))}
        <p className="chart-description">
          {tr(
            "Other mother tongues groups all registered languages except Finnish, Swedish and Sámi. These shares do not describe nationality.",
          )}
        </p>
        <Link href={`/${locale}/statistics?municipality=${code}&year=${year}`}>
          {tr("Explore population and languages")}
        </Link>
        <details>
          <summary>{tr("Sources and comparison details")}</summary>
          <p>{tr("Source: Statistics Finland · Table 11ra · CC BY 4.0")}</p>
          {data.map((s) => (
            <p key={s.kind}>
              {tr(
                s.kind === "municipalities"
                  ? "Population"
                  : s.kind === "age"
                    ? "Age groups"
                    : "Language groups",
              )}{" "}
              ·{" "}
              {tr("Source updated: {date}", {
                date: new Date(s.sourceUpdatedAt).toLocaleDateString(locale),
              })}
            </p>
          ))}
        </details>
      </>
    );
  } catch {
    return <p role="status">{tr("Statistics are temporarily unavailable.")}</p>;
  }
}
