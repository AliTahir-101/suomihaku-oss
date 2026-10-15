"use client";
import { useEffect, useState } from "react";
import { WeatherHistoryChart } from "./weather-history-chart";
import { SearchableSelect } from "./searchable-select";
import { useLocale, useTranslation } from "./language-provider";
import { distanceKm, type Coordinates } from "@/lib/weather/location";
type Station = {
  stationId: string;
  name: string;
  region: string;
  latitude: number;
  longitude: number;
};
export type WeatherMonth = {
  month: string;
  days: number;
  temperatureDays: number;
  mean: number | null;
  minimum: number | null;
  maximum: number | null;
  rainDays: number;
  rain: number | null;
  traceDays: number;
  snowDays: number;
  maxSnow: number | null;
};
export function WeatherHistoryPreview({
  location = null,
  selectionKey = "default",
  selectionPending = false,
}: {
  location?: Coordinates | null;
  selectionKey?: string;
  selectionPending?: boolean;
}) {
  const tr = useTranslation(),
    locale = useLocale();
  const [stations, setStations] = useState<Station[]>([]),
    [manualStation, setManualStation] = useState<{
      key: string;
      value: string;
    } | null>(null),
    [year, setYear] = useState(""),
    [end, setEnd] = useState("");
  const [months, setMonths] = useState<WeatherMonth[]>([]),
    [busy, setBusy] = useState(false),
    [historyError, setHistoryError] = useState(false);
  const nearest = location
    ? stations.reduce<Station | null>(
        (best, candidate) =>
          !best || distanceKm(location, candidate) < distanceKm(location, best)
            ? candidate
            : best,
        null,
      )
    : null;
  const station =
    manualStation?.key === selectionKey
      ? manualStation.value
      : (nearest?.stationId ?? "100971");
  useEffect(() => {
    const abort = new AbortController();
    fetch("/api/weather-preview/history", { signal: abort.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((value) => {
        const d = value as {
          available: boolean;
          stations: Station[];
          end: string;
        };
        if (!d.available) throw Error();
        setStations(d.stations);
        setEnd(d.end);
        setYear((previous) => previous || d.end.slice(0, 4));
      })
      .catch(() => {
        if (!abort.signal.aborted) setHistoryError(true);
      });
    return () => abort.abort();
  }, []);
  useEffect(() => {
    const abort = new AbortController();
    if (!stations.length || !year || selectionPending) return;
    async function load() {
      setBusy(true);
      setHistoryError(false);
      try {
        const r = await fetch(
          `/api/weather-preview/history?station=${station}&year=${year}`,
          { signal: abort.signal },
        );
        if (!r.ok) throw Error();
        const d = (await r.json()) as {
          available: boolean;
          months: WeatherMonth[];
          end: string;
        };
        if (!d.available) throw Error();
        if (!abort.signal.aborted) {
          setMonths(d.months);
          setEnd(d.end);
        }
      } catch {
        if (!abort.signal.aborted) {
          setMonths([]);
          setHistoryError(true);
        }
      } finally {
        if (!abort.signal.aborted) setBusy(false);
      }
    }
    void load();
    return () => abort.abort();
  }, [station, year, stations.length, selectionPending]);
  const selected = stations.find((s) => s.stationId === station);
  const n = (v: number | null) =>
    v === null
      ? tr("Not available")
      : new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(v);
  return (
    <>
      <section
        className="weather-card weather-history-section"
        aria-labelledby="weather-history-title"
      >
        <h2 id="weather-history-title">
          {tr("Weather history across Finland")}
        </h2>
        <p className="comparison-note">
          {tr(
            "Measured station data, not municipality averages. Compare the same month across years; historical weather is not a prediction.",
          )}
        </p>
        {location && selected && (
          <p className="comparison-note">
            {selected.name} ·{" "}
            {new Intl.NumberFormat(locale, {
              style: "unit",
              unit: "kilometer",
              maximumFractionDigits: 1,
            }).format(distanceKm(location, selected))}
            .{" "}
            {tr(
              "Nearest station is not necessarily representative of your area; coverage varies by measurement.",
            )}
          </p>
        )}
        <div className="weather-controls">
          <label>
            {tr("Observation station")}
            <SearchableSelect
              value={station}
              onChange={(e) =>
                setManualStation({ key: selectionKey, value: e.target.value })
              }
            >
              {stations.map((s) => (
                <option value={s.stationId} key={s.stationId}>
                  {s.name} — {s.region}
                </option>
              ))}
            </SearchableSelect>
          </label>
          <label>
            {tr("History year")}
            <SearchableSelect
              value={year}
              onChange={(e) => setYear(e.target.value)}
            >
              <option value="2025">2025</option>
              <option value="2026">2026</option>
            </SearchableSelect>
          </label>
        </div>
        <p className="comparison-note">
          {selected?.name} · {tr("Latest captured day")}: {end || "—"}.{" "}
          {tr("Recent days may be incomplete or corrected later.")}
        </p>
        {busy || selectionPending ? (
          <div
            className="weather-skeleton"
            role="status"
            aria-label={tr("Loading weather and warnings…")}
          >
            <span />
            <span />
          </div>
        ) : historyError || !months.length ? (
          <p role="status">
            {tr("No history is available for this selection.")}
          </p>
        ) : (
          <>
            <WeatherHistoryChart months={months} />
            <div
              className="weather-history-scroll"
              tabIndex={0}
              role="region"
              aria-label={tr("Weather history across Finland")}
            >
              <table>
                <caption className="comparison-note">
                  {tr(
                    "Each measurement shows available days out of calendar days. Incomplete months are not full-month totals.",
                  )}
                </caption>
                <thead>
                  <tr>
                    {[
                      "Month",
                      "Mean temperature",
                      "Recorded rainfall",
                      "Maximum snow depth",
                    ].map((k) => (
                      <th scope="col" key={k}>
                        {tr(k)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {months.map((m) => {
                    const [y, mo] = m.month.split("-").map(Number),
                      days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
                    return (
                      <tr key={m.month}>
                        <th scope="row">
                          {new Intl.DateTimeFormat(locale, {
                            month: "long",
                            year: "numeric",
                            timeZone: "UTC",
                          }).format(new Date(m.month + "-01"))}
                        </th>
                        <td>
                          {n(m.mean)}
                          {m.mean !== null ? " °C" : ""}
                          <small>
                            {m.temperatureDays}/{days} {tr("days")}
                          </small>
                        </td>
                        <td>
                          {m.rain === null
                            ? tr("Not available")
                            : (m.traceDays ? "≥ " : "") + n(m.rain) + " mm"}
                          <small>
                            {m.rainDays}/{days} {tr("days")}
                            {m.traceDays > 0
                              ? ` · ${m.traceDays} ${tr("trace-rain days")}`
                              : ""}
                          </small>
                        </td>
                        <td>
                          {n(m.maxSnow)}
                          {m.maxSnow !== null ? " cm" : ""}
                          <small>
                            {m.snowDays}/{days} {tr("days")}
                          </small>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
        <details className="comparison-note">
          <summary>{tr("How to read these observations")}</summary>
          <p>
            {tr(
              "Trace rain is less than 0.1 mm per day; rainfall totals with traces are lower bounds. Zero snow depth can include snow nearby. Missing observations are never counted as zero. FMI reporting days differ by measurement.",
            )}
          </p>
          <p>
            {tr(
              "Source: Finnish Meteorological Institute, CC BY 4.0. Values are selected and reformatted by Suomihaku.",
            )}
          </p>
        </details>
      </section>
    </>
  );
}
