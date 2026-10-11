"use client";
import { useState, useTransition, useMemo, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  branches,
  networkGroups,
  type NetworkPlace,
  type NetworkKind,
  type NetworkNode,
  connectedGraph,
  measureScale,
  type Branch,
  type ConnectedData,
} from "@/lib/statistics/connected";
import { ForceNetwork, type NetworkController } from "./force-network";
import { ChartTooltip } from "./chart-tooltip";
const number = (value: number | null, unit: string) =>
  value === null
    ? "Unavailable"
    : new Intl.NumberFormat("en", {
        maximumFractionDigits: unit === "residents" ? 0 : 1,
      }).format(value) + (unit === "residents" ? "" : "%");
const channelNames: Record<string, string> = {
  ServiceLocation: "Visit in person",
  WebPage: "Website",
  Telephone: "Phone",
  EService: "Online service",
  PrintableForm: "Form",
};
export function ConnectedDashboard({
  data,
  areas,
  locale,
}: {
  data: ConnectedData;
  areas: NetworkPlace[];
  locale: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [branch, setBranch] = useState<Branch>("population");
  const [selection, setSelection] = useState(
    data.metrics.find((m) => m.group === "population")?.id ?? "population",
  );
  const controller = useRef<NetworkController | null>(null);
  const [selectedNode, setSelectedNode] = useState(
    data.metrics.find((m) => m.group === "population")?.id ?? "",
  );
  const [panel, setPanel] = useState<"filters" | "details">("details");
  const [visible, setVisible] = useState<NetworkKind[]>(
    networkGroups.map((g) => g.kind),
  );
  const [repulsion, setRepulsion] = useState(9000);
  const [distance, setDistance] = useState(60);
  const years = [
    ...new Set(data.metrics.flatMap((m) => m.values.map((v) => v.year))),
  ].sort();
  const [year, setYear] = useState(years.at(-1) ?? "");
  const graph = useMemo(() => connectedGraph(data, areas), [data, areas]);
  const activeNode = graph.nodes.find((n) => n.id === selectedNode);
  const metric = data.metrics.find((m) => m.id === selection);
  const service = data.services.find((s) => s.id === selection);
  const comparison = useMemo(
    () => (metric ? (data.comparisons?.[metric.id]?.[year] ?? {}) : {}),
    [data.comparisons, metric, year],
  );
  const scale = useMemo(() => measureScale(comparison), [comparison]);
  const current = metric?.values.find((v) => v.year === year)?.value ?? null;
  const selectBranch = (id: Branch) => {
    setPanel("details");
    setSelectedNode("");
    setBranch(id);
    setSelection(
      id === "services"
        ? (data.services[0]?.id ?? id)
        : (data.metrics.find((m) => m.group === id)?.id ?? id),
    );
  };
  const chooseNode = useCallback(
    (node: NetworkNode) => {
      setSelectedNode(node.id);
      setPanel("details");
      if (node.metric) {
        setSelection(node.metric);
        setBranch(
          data.metrics.find((m) => m.id === node.metric)?.group ?? "population",
        );
        if (node.year) setYear(node.year);
      } else if (node.service) {
        setBranch("services");
        setSelection(node.service);
      } else if (node.area) {
        setBranch("population");
        setSelection(
          data.metrics.find((m) => m.group === "population")?.id ??
            "population",
        );
        if (node.area !== data.area)
          startTransition(() =>
            router.replace(
              "/" +
                locale +
                "/statistics/explore?area=" +
                encodeURIComponent(node.area!),
              { scroll: false },
            ),
          );
      } else setSelection("");
    },
    [data.area, data.metrics, locale, router],
  );
  const points = metric?.values ?? [];
  const max = Math.max(
    1,
    ...points.flatMap((p) => (p.value === null ? [] : [p.value])),
  );
  const details = Object.fromEntries(
    points.map((p) => [
      p.year,
      {
        name: data.name,
        metric: metric!.label,
        value: number(p.value, metric!.unit),
        year: p.year,
      },
    ]),
  );
  return (
    <>
      {data.mode === "fixture" && (
        <p className="fixture-notice">
          Local preview · Captured sample data, not current nationwide coverage.
        </p>
      )}
      <div className="connected-controls">
        <form
          method="get"
          onSubmit={(event) => {
            event.preventDefault();
            const area = new FormData(event.currentTarget).get("area");
            const population =
              data.metrics.find((m) => m.group === "population")?.id ?? "";
            setPanel("details");
            setBranch("population");
            setSelection(population);
            setSelectedNode(population);
            startTransition(() =>
              router.replace(
                "/" +
                  locale +
                  "/statistics/explore?area=" +
                  encodeURIComponent(String(area)),
                { scroll: false },
              ),
            );
          }}
        >
          <label htmlFor="connected-area">Choose a place</label>
          <div>
            <select
              key={data.area}
              id="connected-area"
              name="area"
              defaultValue={data.area}
            >
              {areas.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.name}
                </option>
              ))}
            </select>
            <button type="submit" disabled={pending}>
              {pending ? "Loading…" : "Show this place"}
            </button>
          </div>
        </form>
        <label>
          Statistics year
          <select
            aria-label="Statistics year"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            disabled={!years.length}
          >
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        </label>
        <span className="connected-status">
          <span aria-hidden="true" /> Published snapshots
        </span>
      </div>
      <p className="explorer-intro">
        Start with a place, then choose a topic to see its people, trends or
        ways to get help. Each point is a place, fact or service. Select one to
        see what connects it.
      </p>
      <section className="network-legend" aria-label="Graph colour legend">
        {metric ? (
          <>
            <strong>
              {metric.label} · {year} · {metric.unit}
            </strong>
            <span>
              Municipality comparison · linear scale · {scale.count} available
            </span>
            <div className="network-legend-range">
              <span>{number(scale.min, metric.unit)}</span>
              <span className="network-gold-ramp" aria-hidden="true" />
              <span>{number(scale.max, metric.unit)}</span>
            </div>
            <small>
              {scale.min === scale.max && scale.min !== null
                ? "All available values are equal; one midpoint colour is used. "
                : ""}
              Grey dashed tiles: unavailable. Other node types stay black.
              Colours compare this measure and year only.
            </small>
            <details>
              <summary>Exact municipality values</summary>
              <div className="network-comparison-table">
                <table>
                  <thead>
                    <tr>
                      <th>Municipality</th>
                      <th>
                        {metric.label} · {metric.unit}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {areas.map((a) => (
                      <tr key={a.code}>
                        <th scope="row">{a.name}</th>
                        <td>
                          {number(comparison[a.code] ?? null, metric.unit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </>
        ) : (
          <span>
            Select a population, age or language measure to compare
            municipalities. Services and organisations stay neutral.
          </span>
        )}
      </section>
      <div className="connected-workspace" aria-busy={pending}>
        <ForceNetwork
          model={graph}
          selected={selectedNode}
          onSelect={chooseNode}
          visible={visible}
          query=""
          controller={controller}
          comparison={comparison}
          measureLabel={
            metric ? `${metric.label} · ${year} · ${metric.unit}` : null
          }
        />
        <aside
          className="connected-detail"
          aria-label="Selected connection details"
        >
          <div className="network-panel-controls">
            <div className="network-tabs" aria-label="Network panel">
              <button
                type="button"
                aria-pressed={panel === "filters"}
                onClick={() => setPanel("filters")}
              >
                Display options
              </button>
              <button
                type="button"
                aria-pressed={panel === "details"}
                onClick={() => setPanel("details")}
              >
                Facts & help
              </button>
            </div>
            <label className="network-field">
              What would you like to know?
              <select
                value={
                  graph.nodes.some(
                    (n) =>
                      n.id === selection &&
                      (n.kind === "statistic" || n.kind === "service"),
                  )
                    ? selection
                    : ""
                }
                onChange={(e) => {
                  const n = graph.nodes.find((n) => n.id === e.target.value);
                  if (n) chooseNode(n);
                }}
              >
                <option value="">Choose a topic…</option>
                <optgroup label="People and demographics">
                  {graph.nodes
                    .filter((n) => n.kind === "statistic")
                    .map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.label}
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Local service examples">
                  {graph.nodes
                    .filter((n) => n.kind === "service")
                    .map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.label}
                      </option>
                    ))}
                </optgroup>
              </select>
            </label>
          </div>
          <div
            className="network-panel-scroll"
            tabIndex={0}
            role="region"
            aria-label="Explorer details"
          >
            {panel === "filters" ? (
              <>
                <h2 className="network-panel-title">Show on the explorer</h2>
                <div className="network-groups">
                  {networkGroups.map((group) => (
                    <label key={group.kind}>
                      <input
                        type="checkbox"
                        checked={visible.includes(group.kind)}
                        onChange={(e) =>
                          setVisible((v) =>
                            e.target.checked
                              ? [...v, group.kind]
                              : v.filter((k) => k !== group.kind),
                          )
                        }
                      />
                      <span
                        className="network-swatch"
                        style={{
                          background: "#111111",
                          border: "1px solid #ffffff",
                        }}
                      />
                      <span>{group.label}</span>
                      <small>
                        {
                          graph.nodes.filter((n) => n.kind === group.kind)
                            .length
                        }
                      </small>
                    </label>
                  ))}
                </div>
                <details className="network-forces">
                  <summary>Adjust spacing</summary>
                  <label>
                    Spread points apart
                    <input
                      type="range"
                      min="1000"
                      max="20000"
                      step="1000"
                      value={repulsion}
                      onChange={(e) => setRepulsion(Number(e.target.value))}
                    />
                  </label>
                  <label>
                    Connection length
                    <input
                      type="range"
                      min="20"
                      max="160"
                      step="10"
                      value={distance}
                      onChange={(e) => setDistance(Number(e.target.value))}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      controller.current?.layout(repulsion, distance)
                    }
                  >
                    Rearrange points
                  </button>
                </details>
                <p className="connected-note">
                  Select a point to follow its connections. Places open their
                  statistics; measures open charts; services show ways to get
                  help.
                </p>
              </>
            ) : (
              <>
                {activeNode && (
                  <p className="connected-note">{activeNode.summary}</p>
                )}
                <p className="eyebrow">
                  {branches.find((b) => b.id === branch)?.label}
                </p>
                <h2>
                  {metric?.label ??
                    service?.name ??
                    activeNode?.label ??
                    "Explore a connection"}
                </h2>
                {metric ? (
                  <>
                    <p className="connected-value" aria-live="polite">
                      {number(current, metric.unit)}
                    </p>
                    <p>
                      {metric.unit} · {data.name} · {year}
                    </p>
                    <ChartTooltip details={details}>
                      <svg
                        key={metric.id}
                        viewBox="0 0 320 180"
                        className="connected-bars"
                        role="group"
                        aria-label={metric.label + " over time"}
                      >
                        {points.map((p, i) => (
                          <g key={p.year}>
                            <rect
                              x={18 + i * 50}
                              y={140 - ((p.value ?? 0) / max) * 110}
                              width="32"
                              height={
                                p.value === null
                                  ? 4
                                  : Math.max(2, (p.value / max) * 110)
                              }
                              tabIndex={0}
                              role="button"
                              onClick={() => setYear(p.year)}
                              onKeyDown={(event) => {
                                if (
                                  event.key === "Enter" ||
                                  event.key === " "
                                ) {
                                  event.preventDefault();
                                  setYear(p.year);
                                }
                              }}
                              aria-label={`${p.year}: ${number(p.value, metric.unit)}`}
                              data-point={p.year}
                              className={
                                p.value === null
                                  ? "missing"
                                  : p.year === year
                                    ? "selected"
                                    : ""
                              }
                            />
                            <text x={34 + i * 50} y="167" textAnchor="middle">
                              {p.year}
                            </text>
                          </g>
                        ))}
                      </svg>
                    </ChartTooltip>
                    <p className="connected-note">
                      Percentages rounded to one decimal. Hollow markers mean
                      unavailable.
                    </p>
                    <p className="connected-note">
                      {branch === "age"
                        ? "Age bands describe residents; they do not measure employment."
                        : branch === "language"
                          ? "Registered mother tongue is not nationality, ethnicity or every language someone speaks."
                          : "Population at year-end; not a count of visits or available homes."}
                    </p>
                    <a
                      className="text-link"
                      href={metric.source}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Statistics Finland · source table ↗
                    </a>
                    <p className="connected-note">
                      Source updated {metric.updated.slice(0, 10)}
                    </p>
                  </>
                ) : service ? (
                  <>
                    <p>
                      Service information in {service.language}. Publisher:{" "}
                      {service.organization ??
                        "Organisation unavailable in this snapshot"}
                      .
                    </p>
                    <div className="service-connections">
                      <p className="eyebrow">CONNECTED WAYS TO GET HELP</p>
                      {service.channels.length ? (
                        service.channels.map((c) => (
                          <article key={c.id}>
                            <span aria-hidden="true">↳</span>
                            <div>
                              <strong>
                                {channelNames[c.type] ?? "Service channel"}
                              </strong>
                              <p>{c.name}</p>
                            </div>
                          </article>
                        ))
                      ) : (
                        <p>
                          No connected channels are available in this snapshot.
                        </p>
                      )}
                    </div>
                    <p className="connected-note">
                      Up to two channel examples. Follow the official service
                      for all contacts, instructions and eligibility.
                    </p>
                    <a
                      className="text-link"
                      href={service.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open official service ↗
                    </a>
                  </>
                ) : (
                  <p>
                    {activeNode?.kind === "region"
                      ? "The connected points are places in this region. Select a place to see its population and service examples."
                      : activeNode?.kind === "source"
                        ? "This source publishes the connected information. Choose a topic above to see its values and official source link."
                        : "No published values are available for this selection yet."}
                  </p>
                )}
              </>
            )}
          </div>
        </aside>
      </div>
      <p className="connected-note">
        Point positions are an illustration, not geographic locations or a
        similarity score. Connections describe published relationships, not
        cause and effect or who uses a service. Annual statistics and the
        current service directory have different reference dates.
      </p>
      <details className="connected-table">
        <summary>Explore as a list and see values</summary>
        <nav aria-label="Connection categories">
          {branches.map((b) => (
            <button
              type="button"
              key={b.id}
              onClick={() => selectBranch(b.id)}
              aria-pressed={branch === b.id}
            >
              {b.label}
            </button>
          ))}
        </nav>
        <table>
          <caption>
            {data.name} · {year || "No annual data"}
          </caption>
          <thead>
            <tr>
              <th scope="col">Measure</th>
              <th scope="col">Value</th>
              <th scope="col">Unit</th>
            </tr>
          </thead>
          <tbody>
            {data.metrics.map((m) => (
              <tr key={m.id}>
                <th scope="row">
                  <button
                    type="button"
                    onClick={() => {
                      setPanel("details");
                      setSelectedNode(m.id);
                      setBranch(m.group);
                      setSelection(m.id);
                    }}
                  >
                    {m.label}
                  </button>
                </th>
                <td>
                  {number(
                    m.values.find((v) => v.year === year)?.value ?? null,
                    m.unit,
                  )}
                </td>
                <td>{m.unit}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul>
          {data.services.map((s) => (
            <li key={s.id}>
              <a href={s.url}>{s.name}</a> ·{" "}
              {s.organization ?? "Organisation unavailable"}
            </li>
          ))}
        </ul>
      </details>
      <p className="connected-note">
        Services:{" "}
        {data.serviceCount === null
          ? "no national snapshot published"
          : `${data.services.length} examples from ${data.serviceCount.toLocaleString("en")} services declaring coverage for this municipality`}
        .{" "}
        {data.serviceUpdated &&
          `Directory captured ${data.serviceUpdated.slice(0, 10)}.`}{" "}
        <a
          className="text-link"
          href={
            "/" +
            locale +
            "/services?municipality=" +
            data.area.replace(/^KU/, "")
          }
        >
          Browse the directory →
        </a>
      </p>
      <noscript>
        <p>
          The value table and municipality form work without JavaScript. Enable
          JavaScript for linked graph selections and charts.
        </p>
      </noscript>
    </>
  );
}
