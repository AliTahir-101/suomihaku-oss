import { readLanguages } from "@/lib/statistics/read-languages";
import type { LanguageSnapshot } from "@/lib/statistics/languages";
import { readDemographics } from "@/lib/statistics/read-demographics";
import type { DemographicSnapshot } from "@/lib/statistics/demographics";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { withDatabase } from "@/lib/db";
import { readEnvironment } from "@/lib/config";
import { readMunicipalities } from "@/lib/statistics/read";
import { StatisticsDashboard } from "@/components/statistics/dashboard";
import type { PopulationSnapshot } from "@/lib/statistics/dashboard";
export const metadata = { title: "Explore Finland" };
export const dynamic = "force-dynamic";
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  let snapshot: PopulationSnapshot | null = null,
    unavailable = false;
  let age: DemographicSnapshot | null = null,
    language: DemographicSnapshot | null = null;
  let languages: LanguageSnapshot | null = null;
  try {
    [snapshot, age, language, languages] = await withDatabase((db) => {
      const mode = readEnvironment(process.env).sourceMode;
      return Promise.all([
        readMunicipalities(db, mode),
        readDemographics(db, mode, "age"),
        readDemographics(db, mode, "language"),
        readLanguages(db, mode),
      ]);
    });
  } catch {
    unavailable = true;
  }
  return (
    <section className="container statistics-page">
      <header className="statistics-intro">
        <p>
          <a className="text-link" href={"/" + locale + "/statistics/explore"}>
            Open Connected Finland · interactive explorer →
          </a>
        </p>
        <p className="eyebrow">FINLAND, IN PERSPECTIVE</p>
        <h1>A place for your next chapter.</h1>
        <p>
          Explore the people and places behind Finland&apos;s numbers. Select a
          municipality to explore population, age groups, registered mother
          tongues and change over time.
        </p>
        <p>
          <a className="text-link" href={"/" + locale + "/statistics/origins"}>
            Explore arrivals and countries of birth →
          </a>
        </p>
        <span className="source-badge">
          Official source · Statistics Finland
        </span>
      </header>
      {snapshot ? (
        <StatisticsDashboard
          snapshot={snapshot}
          age={age}
          language={language}
          languages={languages}
        />
      ) : (
        <div className="coming-panel">
          <h2>
            {unavailable
              ? "Statistics are temporarily unavailable"
              : "The first snapshot is being prepared"}
          </h2>
          <p>
            {unavailable
              ? "Please try again shortly. Missing values have not been replaced with estimates."
              : "Population charts will appear after the municipality import is published."}
          </p>
        </div>
      )}
      <p>
        <a className="text-link" href={"/" + locale + "/services"}>
          Explore services across Finland →
        </a>
      </p>
      <section className="statistics-uses">
        <article>
          <p className="eyebrow">FOR EVERYDAY DECISIONS</p>
          <h2>Get to know an area.</h2>
          <p>
            Compare population size and growth when exploring places to live.
            These figures describe residents, not housing availability or
            quality of life.
          </p>
        </article>
        <article>
          <p className="eyebrow">FOR LOCAL BUSINESSES</p>
          <h2>Understand the local context.</h2>
          <p>
            See the scale and direction of population change. Combine this with
            research into customers, competition and footfall; population growth
            alone does not measure demand.
          </p>
        </article>
      </section>
    </section>
  );
}
