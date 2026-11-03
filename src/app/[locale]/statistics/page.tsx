import { PublicationNotice } from "@/components/statistics/publication-notice";
import { municipalityCodes } from "@/lib/statistics/catalogue";
import { Suspense } from "react";
import { SectionLoading } from "@/components/section-loading";
import { serverLocale } from "@/lib/i18n-server";
import { getTranslator } from "@/lib/i18n-server";
import { pageMetadata, publicPages } from "@/lib/site-metadata";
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
export async function generateMetadata() {
  return pageMetadata("/en/statistics", await serverLocale());
}
export const dynamic = "force-dynamic";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const tr = await getTranslator();
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const query = await searchParams;
  const area =
    typeof query.municipality === "string" &&
    municipalityCodes.includes(query.municipality)
      ? query.municipality
      : "KU091";
  const plain = query.plain === "1";
  const content = plain ? (
    await StatisticsContent({ area })
  ) : (
    <Suspense fallback={<SectionLoading kind="statistics" />}>
      <StatisticsContent area={area} />
    </Suspense>
  );
  return (
    <section className="container statistics-page">
      <header className="statistics-intro">
        <p className="eyebrow">{tr("FINLAND, IN PERSPECTIVE")}</p>
        <h1>{tr(publicPages["/en/statistics"][0])}</h1>
        <p>{tr("A place for your next chapter.")}</p>
        <p>
          {tr(
            "Start with somewhere you know, or discover somewhere new. Choose a municipality to explore population, age groups, registered mother tongues and change over time.",
          )}
        </p>
        <span className="source-badge">
          {tr("Official source · Statistics Finland")}
        </span>
      </header>
      {content}
      <section className="statistics-uses">
        <article>
          <p className="eyebrow">{tr("FOR EVERYDAY DECISIONS")}</p>
          <h2>{tr("Get to know an area.")}</h2>
          <p>
            {tr(
              "Compare population size and growth when exploring places to live. These figures describe residents, not housing availability or quality of life.",
            )}
          </p>
        </article>
        <article>
          <p className="eyebrow">{tr("FOR LOCAL BUSINESSES")}</p>
          <h2>{tr("Get closer to your community.")}</h2>
          <p>
            {tr(
              "See the scale and direction of population change. Combine this with research into customers, competition and footfall; population growth alone does not measure demand.",
            )}
          </p>
        </article>
      </section>
    </section>
  );
}

async function StatisticsContent({ area }: { area: string }) {
  const tr = await getTranslator();
  let snapshot: PopulationSnapshot | null = null,
    unavailable = false;
  let age: DemographicSnapshot | null = null,
    language: DemographicSnapshot | null = null;
  let languages: LanguageSnapshot | null = null,
    detailedLanguages: LanguageSnapshot | null = null;
  try {
    [snapshot, age, language, detailedLanguages] = await withDatabase((db) => {
      const mode = readEnvironment(process.env).sourceMode;
      return Promise.all([
        readMunicipalities(db, mode),
        readDemographics(db, mode, "age"),
        readDemographics(db, mode, "language"),
        readLanguages(db, mode, area),
      ]);
    });
    // The selected-area snapshot already supplies the complete language catalogue.
    // Map cells are fetched only for the requested language, never preloaded for all areas.
    languages = detailedLanguages ? { ...detailedLanguages, cells: {} } : null;
  } catch {
    unavailable = true;
  }
  return snapshot ? (
    <>
      <PublicationNotice
        versions={{
          municipalities: snapshot.versionId,
          age: age?.versionId ?? null,
          language: language?.versionId ?? null,
          languages: detailedLanguages?.versionId ?? null,
        }}
      />
      <StatisticsDashboard
        key={[
          snapshot.versionId,
          age?.versionId,
          language?.versionId,
          detailedLanguages?.versionId,
        ].join(":")}
        snapshot={snapshot}
        age={age}
        language={language}
        languages={languages}
        initialDetailedLanguages={detailedLanguages}
      />
    </>
  ) : (
    <div className="coming-panel">
      <h2>
        {unavailable
          ? tr("Statistics are temporarily unavailable")
          : tr("The first snapshot is being prepared")}
      </h2>
      <p>
        {unavailable
          ? tr(
              "Please try again shortly. Missing values have not been replaced with estimates.",
            )
          : tr(
              "Population charts will appear after the municipality import is published.",
            )}
      </p>
    </div>
  );
}
