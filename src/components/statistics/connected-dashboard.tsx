"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  branches,
  connectedGraph,
  type Branch,
  type ConnectedData,
} from "@/lib/statistics/connected";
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
  areas: { code: string; name: string }[];
  locale: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [branch, setBranch] = useState<Branch>("population");
  const [selection, setSelection] = useState(
    data.metrics.find((m) => m.group === "population")?.id ?? "population",
  );
  const [zoom, setZoom] = useState(1);
  const years = [
    ...new Set(data.metrics.flatMap((m) => m.values.map((v) => v.year))),
  ].sort();
  const [year, setYear] = useState(years.at(-1) ?? "");
  const graph = connectedGraph(data, branch);
  const metric = data.metrics.find((m) => m.id === selection);
  const service = data.services.find((s) => s.id === selection);
  const current = metric?.values.find((v) => v.year === year)?.value ?? null;
  const selectBranch = (id: Branch) => {
    setBranch(id);
    setSelection(
      id === "services"
        ? (data.services[0]?.id ?? id)
        : (data.metrics.find((m) => m.group === id)?.id ?? id),
    );
  };
  const choose = (id: string) => {
    if (id === "place") selectBranch("population");
    else if (branches.some((b) => b.id === id)) selectBranch(id as Branch);
    else setSelection(id);
  };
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
          <label htmlFor="connected-area">Explore a municipality</label>
          <div>
            <select id="connected-area" name="area" defaultValue={data.area}>
              {areas.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.name}
                </option>
              ))}
            </select>
            <button type="submit" disabled={pending}>
              {pending ? "Loading…" : "Explore"}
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
      <div className="connected-workspace" aria-busy={pending}>
        <section
          className="constellation"
          aria-label="Interactive connections"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              selectBranch("population");
              setZoom(1);
            }
          }}
        >
          <div className="constellation-heading">
            <span className="eyebrow">YOUR EXPLORATION</span>
            <span>
              {data.name} / {year || "No annual data"}
            </span>
          </div>
          <div className="graph-scroll">
            <div className="graph-stage" style={{ width: `${100 * zoom}%` }}>
              <svg
                viewBox="0 0 800 520"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="graph-lines"
              >
                {graph.edges.map((e) => {
                  const from = graph.nodes.find((n) => n.id === e.from)!;
                  const to = graph.nodes.find((n) => n.id === e.to)!;
                  return (
                    <path
                      key={e.from + e.to}
                      className={
                        e.to === branch || e.to === selection ? "active" : ""
                      }
                      d={`M${from.x},${from.y} C${from.x + 100},${from.y} ${to.x - 100},${to.y} ${to.x},${to.y}`}
                    />
                  );
                })}
                <circle cx="110" cy="260" r="74" className="orbit" />
                <circle cx="110" cy="260" r="89" className="orbit outer" />
              </svg>
              {graph.nodes.map((n) => (
                <button
                  type="button"
                  key={n.id}
                  className={`graph-node ${n.kind} ${n.id === branch || n.id === selection ? "selected" : ""}`}
                  style={{ left: `${n.x / 8}%`, top: `${n.y / 5.2}%` }}
                  onClick={() => choose(n.id)}
                  aria-pressed={n.id === branch || n.id === selection}
                  aria-label={n.label}
                >
                  <span className="node-dot" aria-hidden="true" />{" "}
                  <span>{n.label}</span>
                  {n.kind === "place" && <small>MUNICIPALITY</small>}
                </button>
              ))}
            </div>
          </div>
          <div className="graph-footer">
            <span>Select a connection · Escape to reset</span>
            <div>
              <button
                type="button"
                aria-label="Zoom out"
                disabled={zoom === 1}
                onClick={() => setZoom(Math.max(1, zoom - 0.25))}
              >
                −
              </button>
              <button
                type="button"
                aria-label="Reset graph zoom"
                onClick={() => setZoom(1)}
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                aria-label="Zoom in"
                disabled={zoom >= 1.5}
                onClick={() => setZoom(Math.min(1.5, zoom + 0.25))}
              >
                +
              </button>
            </div>
          </div>
        </section>
        <aside
          className="connected-detail"
          aria-label="Selected connection details"
        >
          <p className="eyebrow">
            {branches.find((b) => b.id === branch)?.label}
          </p>
          <h2>{metric?.label ?? service?.name ?? "Explore a connection"}</h2>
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
                          if (event.key === "Enter" || event.key === " ") {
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
                  <p>No connected channels are available in this snapshot.</p>
                )}
              </div>
              <p className="connected-note">
                Up to two channel examples. Follow the official service for all
                contacts, instructions and eligibility.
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
            <p>No published values are available for this selection yet.</p>
          )}
        </aside>
      </div>
      <p className="connected-note">
        Connections describe published relationships, not cause and effect or
        who uses a service. Annual statistics and the current service directory
        have different reference dates.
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
