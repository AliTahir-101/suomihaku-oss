import { ConnectedDashboard } from "@/components/statistics/connected-dashboard";
import type { ConnectedData } from "@/lib/statistics/connected";
import { SearchableSelect } from "@/components/searchable-select";
import { ServicePagination } from "@/components/service-pagination";
import { readNationalDirectory } from "@/lib/ptv/read-directory";
export { readNationalDirectory } from "@/lib/ptv/read-directory";
import areas from "@/lib/ptv/area-labels.json";

import { localized, optionalObject, text } from "@/lib/ptv/national-contract";
import { publicServiceUrl } from "@/lib/ptv/contract";
import { channelView } from "@/lib/ptv/contacts";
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
  focusedId = "",
}: {
  data: Data;
  locale: string;
  q: string;
  page: number;
  municipality: string;
  region: string;
  county: string;
  focusedId?: string;
}) {
  const next = (p: number) =>
    "/" +
    locale +
    "/services?" +
    new URLSearchParams({
      q,
      page: String(p),
      municipality,
      region,
      county,
      ...(data.relatedTo ? { related: data.relatedTo.id } : {}),
    });
  const focused = data.services.find((s) => s.contentId === focusedId);
  const graphData: ConnectedData | undefined = focused
    ? {
        area: municipality ? "KU" + municipality : "SSS",
        name: "your selected area",
        mode: data.mode,
        metrics: [],
        serviceCount: 1,
        serviceUpdated: data.build.publishedAt?.toISOString() ?? null,
        services: [
          (() => {
            const translated = localized(
              optionalObject(focused.payload).languageVersions,
              locale,
            );
            const org = data.organizations.find(
              (o) => o.contentId === focused.organizationId,
            );
            return {
              id: "service:" + focused.contentId,
              name: text(translated.value.name) || focused.name,
              language: translated.language,
              url: publicServiceUrl(focused.contentId),
              summary: text(translated.value.summary),
              instructions: text(translated.value.userInstructions),
              conditions: text(translated.value.conditions),
              organizationId: org?.contentId ?? null,
              organization: org
                ? text(
                    localized(
                      optionalObject(org.payload).languageVersions,
                      locale,
                    ).value.name,
                  ) || org.name
                : null,
              channelsTruncated: data.truncated,
              channels: data.connections
                .filter((c) => c.serviceId === focused.contentId)
                .flatMap((c) => {
                  const channel = data.channels.find(
                    (ch) => ch.contentId === c.channelId,
                  );
                  if (!channel) return [];
                  const info = channelView(channel.payload, c.payload, locale);
                  return [
                    {
                      id: channel.contentId,
                      name: info.name || channel.name,
                      type: info.type,
                      contact: info,
                    },
                  ];
                }),
            };
          })(),
        ],
      }
    : undefined;
  return (
    <section className="container secondary-page service-directory">
      <p className="eyebrow">FIND YOUR NEXT STEP</p>
      <h1>Find help across Finland.</h1>
      <p>
        Services, their organisations and the ways to reach them, from Suomi.fi
        PTV. Open a service’s connections to see who publishes it and which
        contact options belong to it.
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
        <SearchableSelect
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
        </SearchableSelect>
        <label htmlFor="service-region">
          Region (when no municipality is selected)
        </label>
        <SearchableSelect
          id="service-region"
          name="region"
          defaultValue={region}
        >
          <option value="">All regions</option>
          {areas["region-codes"]
            .filter((a) => a.isValid)
            .sort((a, b) => a.name.en.localeCompare(b.name.en))
            .map((a) => (
              <option key={a.code} value={a.code}>
                {a.name.en || a.name.fi}
              </option>
            ))}
        </SearchableSelect>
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
      {data.relatedTo && (
        <div className="discovery-related">
          <h2>More from {data.relatedTo.organization}</h2>
          <p>
            These services share the publisher of “{data.relatedTo.name}” and
            respect your area filters. This is not a recommendation or a promise
            of eligibility.
          </p>
          <a
            className="text-link"
            href={"?" + new URLSearchParams({ municipality, region, county })}
          >
            Browse all publishers
          </a>
        </div>
      )}
      {focusedId && !focused && (
        <p role="status">
          This service is not in the current results. Choose View connections on
          a service below.
        </p>
      )}
      {graphData && focused && (
        <section
          id="service-connections"
          className="service-connections-view"
          aria-label="Service connections"
        >
          <a className="text-link" href={next(page) + "#service-results"}>
            Close connections and return to results
          </a>
          <ConnectedDashboard
            key={focusedId}
            data={graphData}
            relatedHref={
              "?" +
              new URLSearchParams({
                municipality,
                region,
                county,
                related: focused.contentId,
              })
            }
          />
        </section>
      )}
      <div className="service-grid" id="service-results">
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
              <a
                className="text-link"
                href={
                  next(page) +
                  "&service=" +
                  service.contentId +
                  "#service-connections"
                }
              >
                View connections →
              </a>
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
          Showing up to five channels per service. Additional channels are
          available on the official service pages.
        </p>
      )}
      <ServicePagination page={page} count={data.count} href={next} />
      <p>
        Capture started {data.build.startedAt.toISOString()} · Published locally{" "}
        {data.build.publishedAt?.toISOString()}. Directory information can
        change; this is not a measure of service capacity or an endorsement.
      </p>
    </section>
  );
}
