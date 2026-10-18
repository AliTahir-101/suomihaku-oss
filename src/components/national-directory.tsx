import {
  helpCategories,
  serviceLanguages,
  serviceLanguageLabel,
} from "@/lib/ptv/discovery";
import { directoryHref } from "@/lib/ptv/directory-url";
import { getTranslator } from "@/lib/i18n-server";
import { ConnectedDashboard } from "@/components/statistics/connected-dashboard";
import type { ConnectedData } from "@/lib/statistics/connected";
import { SearchableSelect } from "@/components/searchable-select";
import { ServicePagination } from "@/components/service-pagination";
import { readNationalDirectory } from "@/lib/ptv/read-directory";
export { readNationalDirectory } from "@/lib/ptv/read-directory";
import areas from "@/lib/ptv/area-labels.json";

import { localized, optionalObject, text } from "@/lib/ptv/national-contract";
import { publicServiceUrl } from "@/lib/ptv/contract";
import { ServiceContactActions } from "@/components/service-contact-actions";
import { channelView, phoneHref } from "@/lib/ptv/contacts";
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
export async function NationalDirectory({
  data,
  locale,
  q,
  page,
  municipality,
  region,
  county,
  focusedId = "",
  category = "",
  serviceLanguage = "",
}: {
  data: Data;
  locale: string;
  q: string;
  page: number;
  municipality: string;
  region: string;
  county: string;
  focusedId?: string;
  category?: string;
  serviceLanguage?: string;
}) {
  const tr = await getTranslator();
  const next = (p: number, service?: string) =>
    directoryHref(locale, {
      q,
      category,
      serviceLanguage,
      page: p,
      municipality,
      region,
      county,
      related: data.relatedTo?.id,
      service,
    });
  const focused = data.services.find((s) => s.contentId === focusedId);
  const graphData: ConnectedData | undefined = focused
    ? {
        area: municipality ? "KU" + municipality : "SSS",
        name: tr("your selected area"),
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
      <p className="eyebrow">{tr("FIND YOUR NEXT STEP")}</p>
      <h1>{tr("Find help across Finland.")}</h1>
      <p>
        {tr(
          "Services, their organisations and the ways to reach them, from Suomi.fi PTV. Open a service’s connections to see who publishes it and which contact options belong to it.",
        )}
      </p>
      <span className="source-badge">
        {tr("Suomi.fi PTV · Publisher-provided information · CC0")}
      </span>
      {data.mode === "fixture" && (
        <p className="fixture-notice">
          {tr(
            "Local preview: a linked three-service captured sample. This is not the national live directory.",
          )}
        </p>
      )}
      <p>
        {tr(
          "Service descriptions use the languages published by the provider and may differ from your interface language. Confirm service languages, eligibility, fees and opening hours with the provider.",
        )}
      </p>
      <form role="search" className="service-search service-search-wide">
        <div className="service-filter-field">
          <label htmlFor="service-category">
            {tr("What do you need help with?")}
          </label>
          <SearchableSelect
            id="service-category"
            name="category"
            defaultValue={category}
          >
            <option value="">{tr("All help categories")}</option>
            {helpCategories.map((c) => (
              <option key={c.key} value={c.key}>
                {tr(c.label)}
              </option>
            ))}
          </SearchableSelect>
        </div>
        <div className="service-filter-field service-filter-query">
          <label htmlFor="service-search">{tr("Search service names")}</label>
          <input
            id="service-search"
            name="q"
            maxLength={100}
            defaultValue={q}
          />
        </div>
        <div className="service-filter-field">
          <label htmlFor="service-municipality">{tr("Municipality")}</label>
          <SearchableSelect
            id="service-municipality"
            name="municipality"
            defaultValue={municipality}
          >
            <option value="">{tr("All municipalities")}</option>
            {areas["municipality-codes"]
              .filter((a) => a.isValid)
              .sort((a, b) => a.name.en.localeCompare(b.name.en))
              .map((a) => (
                <option key={a.code} value={a.code}>
                  {a.name.en || a.name.fi}
                </option>
              ))}
          </SearchableSelect>
        </div>
        <div className="service-filter-field">
          <label htmlFor="service-region">
            {tr("Region (when no municipality is selected)")}
          </label>
          <SearchableSelect
            id="service-region"
            name="region"
            defaultValue={region}
          >
            <option value="">{tr("All regions")}</option>
            {areas["region-codes"]
              .filter((a) => a.isValid)
              .sort((a, b) => a.name.en.localeCompare(b.name.en))
              .map((a) => (
                <option key={a.code} value={a.code}>
                  {a.name.en || a.name.fi}
                </option>
              ))}
          </SearchableSelect>
        </div>
        <div className="service-filter-field">
          <label htmlFor="service-language">{tr("Service language")}</label>
          <SearchableSelect
            id="service-language"
            name="serviceLanguage"
            defaultValue={serviceLanguage}
          >
            <option value="">{tr("Any service language")}</option>
            {serviceLanguages
              .map((code) => ({
                code,
                label: serviceLanguageLabel(code, locale),
              }))
              .sort((a, b) => a.label.localeCompare(b.label, locale))
              .map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
          </SearchableSelect>
        </div>
        {data.relatedTo && (
          <input type="hidden" name="related" value={data.relatedTo.id} />
        )}
        <p className="chart-description">
          {tr(
            "Categories follow the provider’s PTV classifications. Language filters use declared service languages, not description translations. Confirm the language of your contact channel with the provider.",
          )}
        </p>
        <button className="primary-button">{tr("Search services")}</button>
      </form>
      <p>
        {tr(
          "Choosing a municipality also includes its region, wellbeing services county and applicable nationwide services. Coverage is not a guarantee of eligibility.",
        )}
      </p>
      <p>
        {data.count} {tr("matching services · Page")} {page} {tr("of")}{" "}
        {Math.max(1, Math.ceil(data.count / 20))}
      </p>
      {data.relatedTo && (
        <div className="discovery-related">
          <h2>
            {tr("More from")} {data.relatedTo.organization}
          </h2>
          <p>
            {tr("These services share the publisher of “")}{" "}
            {data.relatedTo.name}{" "}
            {tr(
              "” and respect your area filters. This is not a recommendation or a promise of eligibility.",
            )}
          </p>
          <a
            className="text-link"
            href={
              "?" +
              new URLSearchParams({
                municipality,
                region,
                county,
                category,
                serviceLanguage,
                q,
              })
            }
          >
            {tr("Browse all publishers")}
          </a>
        </div>
      )}
      {focusedId && !focused && (
        <p role="status">
          {tr(
            "This service is not in the current results. Choose View connections on a service below.",
          )}
        </p>
      )}
      {graphData && focused && (
        <section
          id="service-connections"
          className="service-connections-view"
          aria-label={tr("Service connections")}
        >
          <a className="text-link" href={next(page) + "#service-results"}>
            {tr("Close connections and return to results")}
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
                category,
                serviceLanguage,
              })
            }
          />
        </section>
      )}
      {data.count === 0 && (
        <p role="status">
          {tr(
            "No services match these filters. Try another category or language, or broaden the area. Missing language information does not mean a service is unavailable.",
          )}
        </p>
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
                href={next(page, service.contentId) + "#service-connections"}
              >
                {tr("View connections →")}
              </a>
              <p>{text(v.summary)}</p>
              <p>
                <strong>{tr("Published by:")}</strong>{" "}
                {orgName || tr("Organisation details unavailable")}{" "}
                {text(orgRaw.organizationType)
                  ? " · " +
                    tr(
                      organizationLabels[text(orgRaw.organizationType)] ??
                        text(orgRaw.organizationType),
                    )
                  : ""}
              </p>
              <p>
                <strong>{tr("Declared service languages:")}</strong>{" "}
                {Array.isArray(raw.serviceLanguages) &&
                raw.serviceLanguages.length
                  ? raw.serviceLanguages
                      .filter((x): x is string => typeof x === "string")
                      .map((c) => serviceLanguageLabel(c, locale))
                      .join(", ")
                  : tr("Not specified")}
              </p>
              <p>
                <strong>{tr("Description language:")}</strong>{" "}
                {tr(languageName(chosen.language))}
              </p>
              <p>
                <strong>{tr("Coverage:")}</strong>{" "}
                {service.areaType === "WholeCountry"
                  ? tr("All Finland")
                  : service.areaType === "WholeCountryExceptAland"
                    ? tr("Finland, excluding Åland")
                    : tr(
                        "Selected municipalities, regions or wellbeing services counties",
                      )}
              </p>
              <details>
                <summary>{tr("About this service")}</summary>
                {[
                  [tr("Description"), v.description],
                  [tr("How to use it"), v.userInstructions],
                  [tr("Conditions"), v.conditions],
                  [tr("Fee details"), v.chargeTypeAdditionalInformation],
                ].map(([label, value]) =>
                  text(value) ? (
                    <div key={text(label)}>
                      <h3>{text(label)}</h3>
                      <p>{text(value)}</p>
                    </div>
                  ) : null,
                )}
              </details>
              <h3>{tr("Where and how to get help")}</h3>
              {!connections.length && (
                <p>
                  {tr(
                    "No connected contact channel is available in this snapshot. Check the official service page below.",
                  )}
                </p>
              )}
              {connections.map((c) => {
                const channel = data.channels.find(
                  (ch) => ch.contentId === c.channelId,
                );
                if (!channel)
                  return (
                    <p key={c.contentId}>
                      {tr(
                        "A linked channel is unavailable. Check the official service page.",
                      )}
                    </p>
                  );
                const info = channelView(channel.payload, c.payload, locale);
                return (
                  <div key={c.contentId} className="service-contact-group">
                    <details className="service-channel">
                      <summary>
                        {info.name || tr("Contact channel")} ·{" "}
                        {tr(channelLabels[info.type] ?? info.type)}
                      </summary>
                      <p>{info.summary}</p>
                      {info.instructions && (
                        <p>
                          <strong>{tr("For this service:")}</strong>{" "}
                          {info.instructions}
                        </p>
                      )}
                      <p>
                        {tr("Description:")} {tr(languageName(info.language))}{" "}
                        {tr("· Service languages:")}{" "}
                        {info.languages
                          .map((l) => tr(languageName(l)))
                          .join(", ") || tr("Not specified")}
                      </p>
                      {info.addresses.map((a, i) => (
                        <p key={i}>
                          <strong>{tr(info.addressLabel)}:</strong> {a}
                        </p>
                      ))}
                      {info.phones.map((p, i) => (
                        <p key={i}>
                          <strong>{tr("Phone:")}</strong>{" "}
                          {phoneHref(p.number) ? (
                            <a href={phoneHref(p.number)!}>{p.number}</a>
                          ) : (
                            p.number
                          )}{" "}
                          {p.charge ? " · " + p.charge : ""}
                        </p>
                      ))}
                      {info.links.map((l, i) => (
                        <p key={i}>
                          <a
                            className="text-link"
                            href={l.url}
                            rel="noreferrer"
                          >
                            {l.name || tr("Open provider website")} →
                          </a>
                        </p>
                      ))}
                      {info.chargeInformation && (
                        <p>{info.chargeInformation}</p>
                      )}
                      <p>
                        {tr(
                          "Check the official service page for current hours, exceptions, identification requirements and further contact details.",
                        )}
                      </p>
                    </details>
                    <ServiceContactActions info={info} tr={tr} />
                  </div>
                );
              })}
              <p>
                <a
                  className="text-link"
                  href={publicServiceUrl(service.contentId)}
                >
                  {tr("Check this service on Suomi.fi →")}
                </a>
              </p>
            </article>
          );
        })}
      </div>
      {data.truncated && (
        <p>
          {tr(
            "Showing up to five channels per service. Additional channels are available on the official service pages.",
          )}
        </p>
      )}
      <ServicePagination page={page} count={data.count} href={next} />
      <p>
        {tr("Capture started")} {data.build.startedAt.toISOString()}{" "}
        {tr("· Published")} {data.build.publishedAt?.toISOString()}{" "}
        {tr(
          ". Directory information can change; this is not a measure of service capacity or an endorsement.",
        )}
      </p>
    </section>
  );
}
