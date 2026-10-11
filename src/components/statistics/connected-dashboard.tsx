"use client";
import { useTranslation } from "@/components/language-provider";

import { useCallback, useMemo, useRef, useState } from "react";
import type {
  ConnectedData,
  NetworkNode,
  NetworkKind,
} from "@/lib/statistics/connected";
import { ForceNetwork, type NetworkController } from "./force-network";
const kinds: NetworkKind[] = ["service", "organization", "channel"];
const channelNames: Record<string, string> = {
  ServiceLocation: "Visit in person",
  WebPage: "Visit a website",
  Telephone: "Call",
  EService: "Use an online service",
  PrintableForm: "Get a form",
};
export function ConnectedDashboard({
  data,
  relatedHref,
}: {
  data: ConnectedData;
  relatedHref: string;
}) {
  const tr = useTranslation();
  const service = data.services[0];
  const [focus, setFocus] = useState(service?.id ?? "");
  const controller = useRef<NetworkController | null>(null);
  const detail = useRef<HTMLElement | null>(null);
  const model = useMemo(() => {
    if (!service) return { nodes: [], edges: [] };
    const nodes: NetworkNode[] = [
      {
        id: service.id,
        label: service.name,
        kind: "service",
        service: service.id,
        summary: tr("The service you selected"),
      },
    ];
    const edges: {
      id: string;
      source: string;
      target: string;
      relation: string;
    }[] = [];
    if (service.organizationId && service.organization) {
      const id = "organization:" + service.organizationId;
      nodes.push({
        id,
        label: service.organization,
        kind: "organization",
        service: service.id,
        summary: tr(
          "Publishes this service; other producers may also be involved",
        ),
      });
      edges.push({
        id: "publisher",
        source: service.id,
        target: id,
        relation: tr("Published by"),
      });
    }
    for (const c of service.channels) {
      const id = "channel:" + c.id;
      nodes.push({
        id,
        label: tr(channelNames[c.type] ?? "Contact option") + ": " + c.name,
        kind: "channel",
        service: service.id,
        summary: tr("A published way to access this service"),
      });
      edges.push({
        id: "access:" + c.id,
        source: service.id,
        target: id,
        relation: tr("Available through"),
      });
    }
    return { nodes, edges };
  }, [service, tr]);
  const chooseNode = useCallback((node: NetworkNode) => {
    setFocus(node.id);
    detail.current?.focus({ preventScroll: true });
  }, []);
  const channel = service?.channels.find((c) => "channel:" + c.id === focus);
  return (
    <>
      {service && (
        <section className="discovery-step" aria-labelledby="get-help-heading">
          <p className="eyebrow">{tr("SERVICE CONNECTIONS")}</p>
          <h2 id="get-help-heading">{tr("How to get help")}</h2>
          <p>
            <strong>{service.name}</strong>{" "}
            {tr(
              "is in the centre. Select its organisation or a contact option to see the details beside the graph. You can also use the buttons below.",
            )}
          </p>
          <ul className="discovery-legend" aria-label={tr("Connection types")}>
            <li>{tr("Service · what you need")}</li>
            <li>{tr("Organisation · who publishes it")}</li>
            <li>{tr("Contact option · how to reach it")}</li>
          </ul>
          <div className="connected-workspace">
            <ForceNetwork
              key={service.id}
              model={model}
              selected={focus}
              onSelect={chooseNode}
              visible={kinds}
              query=""
              controller={controller}
              comparison={{}}
              measureLabel={null}
              serviceOverview
            />
            <aside
              ref={detail}
              tabIndex={-1}
              className="connected-detail discovery-detail"
              aria-label={tr("Selected connection details")}
            >
              <h3>
                {channel
                  ? tr(channelNames[channel.type] ?? "Contact option")
                  : focus.startsWith("organization:")
                    ? tr("Who is behind this service?")
                    : service.name}
              </h3>
              <p>
                {tr("Publisher:")} {service.organization ?? tr("Not specified")}
                .
              </p>
              {focus.startsWith("organization:") && (
                <p>
                  {tr(
                    "This organisation publishes the service information. Other organisations may also deliver parts of the service.",
                  )}
                </p>
              )}
              {!channel && (
                <>
                  {service.summary && <p>{service.summary}</p>}
                  {service.instructions && (
                    <p>
                      <strong>{tr("How to get started:")}</strong>{" "}
                      {service.instructions}
                    </p>
                  )}
                  {service.conditions && (
                    <p>
                      <strong>{tr("Who it is for:")}</strong>{" "}
                      {service.conditions}
                    </p>
                  )}
                </>
              )}
              {service.organizationId && (
                <p>
                  <a className="primary-button" href={relatedHref}>
                    {tr("More from this organisation")}
                  </a>{" "}
                  <span className="connected-note">
                    {" "}
                    {tr(
                      "Other services from this publisher, keeping your area filters.",
                    )}
                  </span>
                </p>
              )}
              <nav
                className="discovery-contact-buttons"
                aria-label={tr("Ways to get help")}
              >
                <button
                  type="button"
                  onClick={() => setFocus(service.id)}
                  aria-pressed={focus === service.id}
                >
                  {tr("About this service")}
                </button>
                {service.organizationId && (
                  <button
                    type="button"
                    onClick={() =>
                      setFocus("organization:" + service.organizationId)
                    }
                    aria-pressed={focus.startsWith("organization:")}
                  >
                    {tr("Organisation")}
                  </button>
                )}
                {service.channels.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setFocus("channel:" + c.id)}
                    aria-pressed={focus === "channel:" + c.id}
                  >
                    {tr(channelNames[c.type] ?? "Contact option")}: {c.name}
                  </button>
                ))}
              </nav>
              {(channel ? [channel] : service.channels).map((c) => (
                <article key={c.id} className="connected-contact">
                  <h4>{c.name}</h4>
                  {c.contact && (
                    <>
                      {c.contact.instructions && (
                        <p>{c.contact.instructions}</p>
                      )}
                      {c.contact.links.map((l, i) => (
                        <p key={i}>
                          <a
                            className="text-link"
                            href={l.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {l.name || tr("Open provider website")} ↗
                          </a>
                        </p>
                      ))}
                      {c.contact.phones.map((p, i) => (
                        <p key={i}>
                          {tr("Phone:")}{" "}
                          <a href={"tel:" + p.number.replace(/[^+0-9]/g, "")}>
                            {p.number}
                          </a>{" "}
                          {p.charge ? " · " + p.charge : ""}
                        </p>
                      ))}
                      {c.contact.addresses.map((a, i) => (
                        <p key={i}>
                          {tr(c.contact!.addressLabel)}: {a}
                        </p>
                      ))}
                      <p>
                        {tr("Service languages:")}{" "}
                        {c.contact.languages.join(", ") || tr("Not specified")}
                      </p>
                    </>
                  )}
                </article>
              ))}
              {!service.channels.length && (
                <p>
                  {tr(
                    "No contact channels are listed in this snapshot. Check the official service page for next steps.",
                  )}
                </p>
              )}
              <p>
                <a
                  className="text-link"
                  href={service.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {tr("Open official service ↗")}
                </a>
              </p>
              <p className="connected-note">
                {tr("Description language:")}{" "}
                {service.language || tr("not specified")}{" "}
                {tr(
                  ". Check eligibility, opening hours and availability with the provider. Up to five contact channels are shown.",
                )}
              </p>
            </aside>
          </div>
          <div className="discovery-explanation">
            <p>
              {tr(
                "This shows how services are connected—not where they are on a map.",
              )}
            </p>
            <details>
              <summary>{tr("About these connections")}</summary>
              <p>
                {tr(
                  "Connections come from the published Suomi.fi service directory. They show relationships, not similarity, quality, capacity or who uses a service. Coverage is not a guarantee of eligibility or a nearby office.",
                )}
              </p>
              <p>
                {tr("Snapshot published")}{" "}
                {data.serviceUpdated?.slice(0, 10) ?? tr("date unavailable")}
                {tr(". Confirm current details with the provider.")}
              </p>
            </details>
          </div>
        </section>
      )}
    </>
  );
}
