import { discoveryFilters } from "@/lib/ptv/discovery";
import { Suspense } from "react";
import { SectionLoading } from "@/components/section-loading";
import { serverLocale } from "@/lib/i18n-server";
import { getTranslator } from "@/lib/i18n-server";
import { ServicePagination } from "@/components/service-pagination";
import { pageMetadata } from "@/lib/site-metadata";
import {
  NationalDirectory,
  readNationalDirectory,
} from "@/components/national-directory";

import { notFound } from "next/navigation";
import { withDatabase } from "@/lib/db";
import { readEnvironment } from "@/lib/config";
import { isLocale } from "@/lib/i18n";
import { ptvKey, publicServiceUrl } from "@/lib/ptv/contract";
export const dynamic = "force-dynamic";
export async function generateMetadata() {
  return pageMetadata("/en/services", await serverLocale());
}
async function ServicesContent({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    category?: string;
    serviceLanguage?: string;
    q?: string;
    page?: string;
    municipality?: string;
    region?: string;
    county?: string;
    service?: string;
    related?: string;
  }>;
}) {
  const tr = await getTranslator();
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const input = await searchParams;
  let discovery;
  try {
    discovery = discoveryFilters(input.category, input.serviceLanguage);
  } catch {
    notFound();
  }
  const { category, serviceLanguage } = discovery;
  const q = typeof input.q === "string" ? input.q.trim().slice(0, 100) : "";
  const page =
    typeof input.page === "string" && /^\d{1,4}$/.test(input.page)
      ? Math.max(1, Math.min(5000, Number(input.page)))
      : 1;
  const municipality =
    typeof input.municipality === "string" && /^\d{3}$/.test(input.municipality)
      ? input.municipality
      : "";
  const region =
    typeof input.region === "string" && /^\d{2}$/.test(input.region)
      ? input.region
      : "";
  const county =
    typeof input.county === "string" && /^\d{2}$/.test(input.county)
      ? input.county
      : "";
  const validId = (v: unknown) =>
    typeof v === "string" &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v)
      ? v
      : "";
  const focusedId = validId(input.service);
  const relatedId = validId(input.related);
  const national = await withDatabase((db) =>
    readNationalDirectory(
      db,
      readEnvironment(process.env).sourceMode,
      q,
      page,
      municipality,
      region,
      county,
      relatedId,
      category,
      serviceLanguage,
    ),
  ).catch(() => null);
  if (national)
    return (
      <NationalDirectory
        category={category}
        serviceLanguage={serviceLanguage}
        data={national}
        locale={locale}
        q={q}
        page={page}
        municipality={municipality}
        region={region}
        county={county}
        focusedId={focusedId}
      />
    );
  if (relatedId || category || serviceLanguage)
    return (
      <section className="container secondary-page">
        <h1>{tr("Find services")}</h1>
        <p>
          {tr(
            relatedId
              ? "This organisation connection is unavailable in the current snapshot."
              : "Filtered services are temporarily unavailable. Please try again.",
          )}
        </p>
        <a href={`/${locale}/services`}>{tr("Return to Find services")}</a>
      </section>
    );
  const data = await withDatabase(async (db) => {
    const catalogue = await db.serviceCatalogue.findUnique({
      where: { key: ptvKey(readEnvironment(process.env).sourceMode) },
      include: { currentVersion: true },
    });
    const version = catalogue?.currentVersion;
    if (!version) return null;
    const where = {
      versionId: version.id,
      ...(q ? { name: { contains: q, mode: "insensitive" as const } } : {}),
    };
    const [count, records] = await Promise.all([
      db.serviceRecord.count({ where }),
      db.serviceRecord.findMany({
        where,
        orderBy: [{ name: "asc" }, { contentId: "asc" }],
        take: 20,
        skip: (page - 1) * 20,
      }),
    ]);
    return { catalogue, version, count, records };
  }).catch(() => null);
  const href = (p: number) =>
    `/${locale}/services?${new URLSearchParams({ q, page: String(p) })}`;
  return (
    <section className="container secondary-page service-directory">
      <p className="eyebrow">{tr("FIND YOUR NEXT STEP")}</p>
      <h1>{tr("Services in Helsinki.")}</h1>
      <p>
        {tr(
          "Explore service descriptions from Suomi.fi PTV. This pilot includes services explicitly covering Helsinki with an English description; national-only and region-only services are outside this selection.",
        )}
      </p>
      <span className="source-badge">
        {tr("Suomi.fi PTV directory · Publisher-provided information")}
      </span>
      <p>
        {tr(
          "An English description does not guarantee service in English. Check the provider for current availability, fees and eligibility.",
        )}
      </p>
      <form role="search" className="service-search">
        <label htmlFor="service-search">{tr("Search service names")}</label>
        <input id="service-search" name="q" maxLength={100} defaultValue={q} />
        <button className="primary-button">{tr("Search services")}</button>
      </form>
      {!data ? (
        <div className="coming-panel">
          <h2>{tr("Service information is being prepared")}</h2>
          <p>
            {tr(
              "Please try again later. No empty result has been treated as a confirmed absence of services.",
            )}
          </p>
        </div>
      ) : (
        <>
          {data.version.sourceMode === "fixture" && (
            <p className="fixture-notice">
              {tr(
                "Local preview: a three-service captured sample, not the full Helsinki directory.",
              )}
            </p>
          )}
          <p>
            {data.count} {tr("matching services · Page")} {page} {tr("of")}{" "}
            {Math.max(1, Math.ceil(data.count / 20))}
          </p>
          <div className="service-grid">
            {data.records.map((r) => (
              <article className="service-card" key={r.contentId}>
                <h2>{r.name}</h2>
                <p>{r.summary}</p>
                <p>
                  <strong>{tr("Charge:")}</strong>{" "}
                  {r.chargeType === "Free"
                    ? tr("Listed as free")
                    : r.chargeType === "Charged"
                      ? tr("Charges apply")
                      : tr("Not specified")}
                </p>
                <p>
                  <strong>{tr("Service languages:")}</strong>{" "}
                  {r.serviceLanguages.join(", ") || tr("Not specified")}
                </p>
                <details>
                  <summary>{tr("About this service")}</summary>
                  {[
                    [tr("Description"), r.description],
                    [tr("How to use it"), r.instructions],
                    [tr("Conditions"), r.conditions],
                    [tr("Fee details"), r.chargeInformation],
                  ].map(([label, value]) =>
                    value ? (
                      <div key={label}>
                        <h3>{label}</h3>
                        <p>{value}</p>
                      </div>
                    ) : null,
                  )}
                  <p>
                    {tr("Publisher updated:")}{" "}
                    {r.publishedAt?.toISOString().slice(0, 10) ??
                      tr("Not provided")}
                  </p>
                </details>
                <p>
                  <a className="text-link" href={publicServiceUrl(r.contentId)}>
                    {tr("Check this service on Suomi.fi →")}
                  </a>
                </p>
              </article>
            ))}
          </div>
          {!data.records.length && (
            <p>
              {tr(
                "No services match this page. Try a different name or return to page one.",
              )}
            </p>
          )}
          <ServicePagination page={page} count={data.count} href={href} />
          <p>
            {tr("Source: Suomi.fi PTV v12 · CC0 · Retrieved")}{" "}
            {data.version.retrievedAt.toISOString()} {tr("· Last checked")}{" "}
            {data.catalogue.lastCheckedAt?.toISOString() ?? tr("Unknown")}{" "}
            {tr(
              ". These are directory records, not endorsements or a complete list of local providers.",
            )}
          </p>
        </>
      )}
    </section>
  );
}

export default async function Page(
  props: Parameters<typeof ServicesContent>[0],
) {
  const { locale } = await props.params;
  if (!isLocale(locale)) notFound();
  const query = await props.searchParams;
  if ("plain" in query && query.plain === "1")
    return await ServicesContent(props);
  return (
    <Suspense
      fallback={
        <section className="container statistics-page">
          <SectionLoading kind="services" />
        </section>
      }
    >
      <ServicesContent {...props} />
    </Suspense>
  );
}
