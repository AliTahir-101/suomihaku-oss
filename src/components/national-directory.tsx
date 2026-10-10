import { coverageFor } from "@/lib/ptv/coverage";
import areas from "@/lib/ptv/area-labels.json";
import Link from "next/link";
import type { PrismaClient } from "@prisma/client";
import {
  nationalKey,
  localized,
  optionalObject,
  text,
} from "@/lib/ptv/national-contract";
import { publicServiceUrl } from "@/lib/ptv/contract";
import { channelView } from "@/lib/ptv/contacts";
export async function readNationalDirectory(
  db: PrismaClient,
  mode: "fixture" | "live",
  q: string,
  page: number,
  municipality: string,
  region: string,
  county: string,
) {
  const catalogue = await db.ptvCatalogue.findUnique({
    where: { key: nationalKey(mode) },
    include: { currentBuild: true },
  });
  if (!catalogue?.currentBuild) return null;
  const buildId = catalogue.currentBuild.id;
  const coverage = coverageFor(municipality, region, county);
  const where = {
    buildId,
    entity: "service",
    ...(q ? { searchText: { contains: q, mode: "insensitive" as const } } : {}),
    ...coverage,
  };
  const [count, services] = await Promise.all([
    db.ptvEntity.count({ where }),
    db.ptvEntity.findMany({
      where,
      orderBy: [{ name: "asc" }, { contentId: "asc" }],
      take: 20,
      skip: (page - 1) * 20,
    }),
  ]);
  const connections = await db.ptvEntity.findMany({
    where: {
      buildId,
      entity: "connection",
      serviceId: { in: services.map((s) => s.contentId) },
    },
    orderBy: { contentId: "asc" },
    take: 2001,
  });
  // Bounded expansion: indicate additional channels using the official service source.
  const visible = connections.slice(0, 2000);
  const ids = [
    ...new Set(
      visible.map((c) => c.channelId).filter((id): id is string => !!id),
    ),
  ];
  const [channels, organizations] = await Promise.all([
    db.ptvEntity.findMany({
      where: { buildId, entity: "service-channel", contentId: { in: ids } },
    }),
    db.ptvEntity.findMany({
      where: {
        buildId,
        entity: "organization",
        contentId: {
          in: services.map((s) => s.organizationId!).filter(Boolean),
        },
      },
    }),
  ]);
  return {
    build: catalogue.currentBuild,
    count,
    services,
    connections: visible,
    channels,
    organizations,
    mode,
    truncated: connections.length > 2000,
  };
}
const channelLabels: Record<string, string> = {
  ServiceLocation: "Visit in person",
  WebPage: "Website",
  Telephone: "Phone",
  EService: "Online service",
  PrintableForm: "Form",
};
const organizationLabels: Record<string, string> = {
  State: "Government organisation",
  Municipality: "Municipality",
  RegionalOrganization: "Regional organisation",
  Organization: "Association or nonprofit",
  Company: "Company",
};
const languageNames: Record<string, string> = {
  en: "English",
  fi: "Finnish",
  sv: "Swedish",
  se: "Northern Sámi",
  smn: "Inari Sámi",
  sms: "Skolt Sámi",
};
const languageName = (code: string) => languageNames[code] ?? code;
type Data = NonNullable<Awaited<ReturnType<typeof readNationalDirectory>>>;
export function NationalDirectory({
  data,
  locale,
  q,
  page,
  municipality,
  region,
  county,
}: {
  data: Data;
  locale: string;
  q: string;
  page: number;
  municipality: string;
  region: string;
  county: string;
}) {
  const next = (p: number) =>
    "/" +
    locale +
    "/services?" +
    new URLSearchParams({ q, page: String(p), municipality, region, county });
  return (
    <section className="container secondary-page service-directory">
      <p className="eyebrow">FIND YOUR NEXT STEP</p>
      <h1>Find help across Finland.</h1>
      <p>
        Services, their organisations and the ways to reach them, from Suomi.fi
        PTV.
      </p>
      <span className="source-badge">
        Suomi.fi PTV · Publisher-provided information · CC0
      </span>
      {data.mode === "fixture" && (
        <p className="fixture-notice">
          Local preview: a linked three-service captured sample. This is not the
          national live directory.
        </p>
      )}
      <p>
        Descriptions may fall back to Finnish or Swedish. Description language
        does not guarantee service in that language. Confirm eligibility, fees
        and opening hours with the provider.
      </p>
      <form role="search" className="service-search">
        <label htmlFor="service-search">Search service names</label>
        <input id="service-search" name="q" maxLength={100} defaultValue={q} />
        <label htmlFor="service-municipality">Municipality</label>
        <select
          id="service-municipality"
          name="municipality"
          defaultValue={municipality}
        >
          <option value="">All municipalities</option>
          {areas["municipality-codes"]
            .filter((a) => a.isValid)
            .sort((a, b) => a.name.en.localeCompare(b.name.en))
            .map((a) => (
              <option key={a.code} value={a.code}>
                {a.name.en || a.name.fi}
              </option>
            ))}
        </select>
        <label htmlFor="service-region">
          Region (when no municipality is selected)
        </label>
        <select id="service-region" name="region" defaultValue={region}>
          <option value="">All regions</option>
          {areas["region-codes"]
            .filter((a) => a.isValid)
            .sort((a, b) => a.name.en.localeCompare(b.name.en))
            .map((a) => (
              <option key={a.code} value={a.code}>
                {a.name.en || a.name.fi}
              </option>
            ))}
        </select>
        <button className="primary-button">Search services</button>
      </form>
      <p>
        Choosing a municipality also includes its region, wellbeing services
        county and applicable nationwide services. Coverage is not a guarantee
        of eligibility.
      </p>
      <p>
        {data.count} matching services · Page {page} of{" "}
        {Math.max(1, Math.ceil(data.count / 20))}
      </p>
      <div className="service-grid">
        {data.services.map((service) => {
          const raw = optionalObject(service.payload),
            chosen = localized(raw.languageVersions, locale),
            v = chosen.value;
          const org = data.organizations.find(
            (o) => o.contentId === service.organizationId,
          );
          const orgRaw = optionalObject(org?.payload);
          const orgName = text(
            localized(orgRaw.languageVersions, locale).value.name,
          );
          const connections = data.connections.filter(
            (c) => c.serviceId === service.contentId,
          );
          return (
            <article className="service-card" key={service.contentId}>
              <h2>{text(v.name) || service.name}</h2>
              <p>{text(v.summary)}</p>
              <p>
                <strong>Published by:</strong>{" "}
                {orgName || "Organisation details unavailable"}
                {text(orgRaw.organizationType)
                  ? " · " +
                    (organizationLabels[text(orgRaw.organizationType)] ??
                      text(orgRaw.organizationType))
                  : ""}
              </p>
              <p>
                <strong>Description language:</strong>{" "}
                {languageName(chosen.language)}
              </p>
              <p>
                <strong>Coverage:</strong>{" "}
                {service.areaType === "WholeCountry"
                  ? "All Finland"
                  : service.areaType === "WholeCountryExceptAland"
                    ? "Finland, excluding Åland"
                    : "Selected municipalities, regions or wellbeing services counties"}
              </p>
              <details>
                <summary>About this service</summary>
                {[
                  ["Description", v.description],
                  ["How to use it", v.userInstructions],
                  ["Conditions", v.conditions],
                  ["Fee details", v.chargeTypeAdditionalInformation],
                ].map(([label, value]) =>
                  text(value) ? (
                    <div key={text(label)}>
                      <h3>{text(label)}</h3>
                      <p>{text(value)}</p>
                    </div>
                  ) : null,
                )}
              </details>
              <h3>Where and how to get help</h3>
              {!connections.length && (
                <p>
                  No connected contact channel is available in this snapshot.
                  Check the official service page below.
                </p>
              )}
              {connections.map((c) => {
                const channel = data.channels.find(
                  (ch) => ch.contentId === c.channelId,
                );
                if (!channel)
                  return (
                    <p key={c.contentId}>
                      A linked channel is unavailable. Check the official
                      service page.
                    </p>
                  );
                const info = channelView(channel.payload, c.payload, locale);
                return (
                  <details key={c.contentId} className="service-channel">
                    <summary>
                      {info.name || "Contact channel"} ·{" "}
                      {channelLabels[info.type] ?? info.type}
                    </summary>
                    <p>{info.summary}</p>
                    {info.instructions && (
                      <p>
                        <strong>For this service:</strong> {info.instructions}
                      </p>
                    )}
                    <p>
                      Description: {languageName(info.language)} · Service
                      languages:{" "}
                      {info.languages.map(languageName).join(", ") ||
                        "Not specified"}
                    </p>
                    {info.addresses.map((a, i) => (
                      <p key={i}>
                        <strong>{info.addressLabel}:</strong> {a}
                      </p>
                    ))}
                    {info.phones.map((p, i) => (
                      <p key={i}>
                        <strong>Phone:</strong> {p.number}
                        {p.charge ? " · " + p.charge : ""}
                      </p>
                    ))}
                    {info.links.map((l, i) => (
                      <p key={i}>
                        <a className="text-link" href={l.url} rel="noreferrer">
                          {l.name || "Open provider website"} →
                        </a>
                      </p>
                    ))}
                    {info.chargeInformation && <p>{info.chargeInformation}</p>}
                    <p>
                      Check the official service page for current hours,
                      exceptions, identification requirements and further
                      contact details.
                    </p>
                  </details>
                );
              })}
              <p>
                <a
                  className="text-link"
                  href={publicServiceUrl(service.contentId)}
                >
                  Check this service on Suomi.fi →
                </a>
              </p>
            </article>
          );
        })}
      </div>
      {!data.services.length && (
        <p>
          No matching services. Try a broader search; this does not establish
          that help is unavailable.
        </p>
      )}
      {data.truncated && (
        <p>
          Some additional channels are available on the official service pages.
        </p>
      )}
      <nav aria-label="Service results pages">
        {page > 1 && (
          <Link className="text-link" href={next(page - 1)}>
            Previous page
          </Link>
        )}{" "}
        {page * 20 < data.count && (
          <Link className="text-link" href={next(page + 1)}>
            Next page
          </Link>
        )}
      </nav>
      <p>
        Capture started {data.build.startedAt.toISOString()} · Published locally{" "}
        {data.build.publishedAt?.toISOString()}. Directory information can
        change; this is not a measure of service capacity or an endorsement.
      </p>
    </section>
  );
}
