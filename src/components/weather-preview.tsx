"use client";
import { useEffect, useRef, useState } from "react";
import { WeatherForecastChart } from "./weather-forecast-chart";
import { WeatherHistoryPreview } from "./weather-history-preview";
import { useLocale, useTranslation } from "./language-provider";
import { SearchableSelect } from "./searchable-select";
import {
  freshness,
  forecastWindow,
  pilotPlaces,
  weatherPlaces,
  visibleWarnings,
  warningState,
  type Place,
  type WeatherResponse,
  type Snapshot,
  type Forecast,
} from "@/lib/weather/model";
import type { Coordinates } from "@/lib/weather/location";
export function WeatherPreview({ preview = true }: { preview?: boolean }) {
  const tr = useTranslation(),
    locale = useLocale();
  const [panel, setPanel] = useState("forecast");
  const [place, setPlace] = useState<Place>("helsinki");
  const [result, setResult] = useState<WeatherResponse | null>(null);
  const [loading, setLoading] = useState(false),
    [failed, setFailed] = useState(false);
  const [now, setNow] = useState(0),
    [request, setRequest] = useState(0);
  const [scenario, setScenario] = useState("live");
  const [location, setLocation] = useState<Coordinates | null>(null),
    [locationForecast, setLocationForecast] = useState<
      | (Snapshot<Forecast> &
          Pick<WeatherResponse, "warnings" | "warningRegion">)
      | null
    >(null),
    [locBusy, setLocBusy] = useState(false),
    [locError, setLocError] = useState(false),
    [accuracy, setAccuracy] = useState<number | null>(null);
  const controller = useRef<AbortController | null>(null),
    generation = useRef(0);
  useEffect(
    () => () => {
      generation.current++;
      controller.current?.abort();
    },
    [],
  );

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 15_000);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", tick);
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    let retry: ReturnType<typeof setTimeout> | undefined;
    async function load(retried = false) {
      let missing = false;
      setLoading(true);
      setFailed(false);

      try {
        const response = await fetch(`/api/weather-preview?place=${place}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) throw Error("unavailable");
        const data: WeatherResponse = await response.json();
        if (data.place !== place || data.mode !== "live")
          throw Error("invalid");
        if (!controller.signal.aborted) {
          setResult(data);
          missing = !data.forecast.data;
          setNow(Date.now());
        }
      } catch {
        if (!controller.signal.aborted) {
          missing = true;
          setFailed(true);
          setResult((previous) =>
            previous
              ? {
                  ...previous,
                  forecast: { ...previous.forecast, failed: true },
                  warnings: { ...previous.warnings, failed: true },
                }
              : null,
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          if (missing && !retried)
            retry = setTimeout(() => void load(true), 65_000);
        }
      }
    }
    void load();
    return () => {
      controller.abort();
      clearTimeout(retry);
    };
  }, [place, request]);
  function locate() {
    const id = ++generation.current;
    controller.current?.abort();
    controller.current = new AbortController();
    const signal = controller.current.signal;
    setLocBusy(true);
    setLocError(false);

    if (!navigator.geolocation) {
      setLocError(true);
      setLocBusy(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        void (async () => {
          if (id !== generation.current) return;
          const point = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };

          try {
            const r = await fetch("/api/weather-preview/location", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ...point,
                accuracy: position.coords.accuracy,
              }),
              signal,
            });
            if (!r.ok) throw Error();
            const d = (await r.json()) as Snapshot<Forecast> &
              Pick<WeatherResponse, "warnings" | "warningRegion">;
            if (!d.data) throw Error();
            if (id === generation.current) {
              setLocationForecast(d);
              setPanel("forecast");
              setLocation((previous) =>
                previous?.latitude === point.latitude &&
                previous.longitude === point.longitude
                  ? previous
                  : point,
              );
              setAccuracy(position.coords.accuracy);
              setNow(Date.now());
            }
          } catch {
            if (id === generation.current && !signal.aborted) {
              setLocError(true);
              setLocationForecast((previous) =>
                previous ? { ...previous, failed: true } : null,
              );
            }
          } finally {
            if (id === generation.current) setLocBusy(false);
          }
        })();
      },
      () => {
        if (id === generation.current) {
          setLocError(true);
          setLocBusy(false);
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }
  const data =
    result?.place === place && scenario !== "missing" ? result : null;
  const forecast =
      scenario === "missing"
        ? undefined
        : location
          ? locationForecast
          : data?.forecast,
    warnings = location ? locationForecast?.warnings : data?.warnings;
  const region = location
    ? locationForecast?.warningRegion
    : data?.warningRegion === undefined
      ? { code: pilotPlaces[place].region, name: pilotPlaces[place].regionName }
      : data.warningRegion;
  const simulatedNow = scenario === "stale" ? now + 35 * 60_000 : now;
  const forecastState = forecast?.data
    ? freshness(
        forecast.checked,
        simulatedNow,
        30 * 60_000,
        2 * 3600_000,
        forecast.failed,
      )
    : "unavailable";
  const alertsState =
    region && warnings
      ? warningState(warnings, scenario === "stale" ? now + 10 * 60_000 : now)
      : "unavailable";
  const points =
    forecastState === "unavailable"
      ? []
      : forecastWindow(forecast?.data?.points ?? [], now);
  const alerts = visibleWarnings(
    warnings?.data ?? null,
    region?.code ?? "",
    locale,
    now,
  );
  const format = (iso: string | number) =>
    new Intl.DateTimeFormat(locale, {
      timeZone: "Europe/Helsinki",
      hourCycle: "h23",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  const label = (state: string) =>
    tr(
      state === "fresh"
        ? "Recently checked"
        : state === "stale"
          ? "Older data — check FMI"
          : "Cannot confirm current data",
    );
  return (
    <>
      {preview && <p className="eyebrow">{tr("LOCAL PROTOTYPE")}</p>}
      <h1>{tr("Weather for your day")}</h1>
      <p className="lead">
        {tr(
          "A short forecast and regional warnings, with clear times and sources.",
        )}
      </p>
      <div className="weather-controls weather-location-controls">
        <label>
          {tr("Municipality")}
          <SearchableSelect
            value={location ? "location" : place}
            onChange={(e) => {
              if (e.target.value === "location") {
                locate();
                return;
              }
              generation.current++;
              controller.current?.abort();
              setLocation(null);
              setLocationForecast(null);
              setLocBusy(false);
              setLocError(false);
              setAccuracy(null);
              setPlace(e.target.value as Place);
            }}
          >
            <option value="location">{tr("Weather near me")}</option>
            {weatherPlaces.map((p) => (
              <option
                value={
                  (
                    {
                      KU091: "helsinki",
                      KU179: "jyvaskyla",
                      KU698: "rovaniemi",
                    } as Record<string, string>
                  )[p.code] ?? p.code
                }
                key={p.code}
              >
                {p.name}
              </option>
            ))}
          </SearchableSelect>
        </label>
        <button
          className="primary-button"
          disabled={loading || locBusy}
          onClick={() => (location ? locate() : setRequest((v) => v + 1))}
        >
          {tr(locBusy ? "Finding your forecast…" : "Check for updates")}
        </button>
      </div>
      <p className="comparison-note">
        {tr(
          "Location is sent to FMI only when you ask. It is not saved to your profile or browser storage. Forecasts are model estimates, not measurements at your address.",
        )}
      </p>
      <div role="status">
        {locError &&
          tr(
            "Location forecast unavailable. Allow location access or use the location selector above. This preview covers Finland.",
          )}
      </div>
      {location && (
        <p className="comparison-note">
          {tr(
            "Near-me forecasts use a shared nearby point, up to about 1.3 km away. Precise device coordinates are not saved.",
          )}
        </p>
      )}
      {location && accuracy !== null && (
        <p className="comparison-note">
          {tr("Weather near me")} · {tr("Device location accuracy")}: ±
          {Math.round(accuracy)} m
        </p>
      )}
      <p className="comparison-note">
        {tr(
          "Forecasts describe the selected place, not the whole municipality. Warnings cover wider areas. Times are Helsinki time.",
        )}
      </p>
      <div aria-live="polite" className="comparison-note">
        {loading
          ? tr("Loading weather and warnings…")
          : failed
            ? tr("Weather could not be loaded. Check FMI directly.")
            : ""}
      </div>
      {loading && !data ? (
        <div className="weather-skeleton" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      ) : (
        <div className="weather-panels weather-card">
          <div
            className="weather-tabs"
            role="tablist"
            aria-label={tr("Weather for your day")}
          >
            {["forecast", "warnings"].map((id, i) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`weather-tab-${id}`}
                aria-selected={panel === id}
                aria-controls={`weather-panel-${id}`}
                tabIndex={panel === id ? 0 : -1}
                onClick={() => setPanel(id)}
                onKeyDown={(event) => {
                  if (
                    !["ArrowLeft", "ArrowRight", "Home", "End"].includes(
                      event.key,
                    )
                  )
                    return;
                  event.preventDefault();
                  const next =
                    event.key === "Home"
                      ? "forecast"
                      : event.key === "End"
                        ? "warnings"
                        : i === 0
                          ? "warnings"
                          : "forecast";
                  setPanel(next);
                  document.getElementById(`weather-tab-${next}`)?.focus();
                }}
              >
                {tr(id === "forecast" ? "Next 24 hours" : "Regional warnings")}
                {id === "warnings" && (
                  <span className="weather-tab-status">
                    {alertsState === "fresh"
                      ? alerts.length
                      : label(alertsState)}
                  </span>
                )}
              </button>
            ))}
          </div>
          <section
            className="weather-tab-panel"
            role="tabpanel"
            id="weather-panel-forecast"
            hidden={panel !== "forecast"}
            tabIndex={0}
            aria-labelledby="weather-tab-forecast"
          >
            <div className="weather-card-title">
              <h2 id="forecast-title">{tr("Next 24 hours")}</h2>
              <span className={`weather-state ${forecastState}`}>
                {label(forecastState)}
              </span>
            </div>
            <p>
              {location ? tr("Weather near me") : pilotPlaces[place].name} ·{" "}
              {tr("Forecast, not an observation")}
            </p>
            <p className="comparison-note">
              {tr("Time in Finland")}: {now ? format(now) : "—"}.{" "}
              {tr(
                "Hourly forecasts include the current hour when available. These are model estimates, not live observations.",
              )}
            </p>
            {points.length ? (
              <WeatherForecastChart points={points} now={now} />
            ) : (
              <p>{tr("No usable forecast is available for this period.")}</p>
            )}
            {forecast?.data && forecast.failed && (
              <p className="comparison-note" role="status">
                {tr(
                  "Showing saved results. The latest update could not be retrieved.",
                )}
              </p>
            )}
            {forecast?.checked && (
              <p className="comparison-note">
                {tr("Last successful check")}: {format(forecast.checked)}
              </p>
            )}
            {forecast?.data && (
              <p className="comparison-note">
                {tr("Forecast point")}: {forecast.data.latitude.toFixed(3)},{" "}
                {forecast.data.longitude.toFixed(3)}
              </p>
            )}
          </section>
          <section
            className="weather-tab-panel"
            role="tabpanel"
            id="weather-panel-warnings"
            hidden={panel !== "warnings"}
            tabIndex={0}
            aria-labelledby="weather-tab-warnings"
          >
            <div className="weather-card-title">
              <h2 id="warnings-title">{tr("Regional warnings")}</h2>
              <span className={`weather-state ${alertsState}`}>
                {label(alertsState)}
              </span>
            </div>
            <p>
              {region
                ? region.name
                : tr(
                    "Warning region could not be confirmed. Check FMI’s official map for your location.",
                  )}
            </p>
            {alertsState !== "fresh" && (
              <p className="weather-caution">
                {tr(
                  "We cannot confirm current warnings. Check FMI before making weather-sensitive plans.",
                )}
              </p>
            )}
            {alertsState === "fresh" && alerts.length === 0 && (
              <p>
                {tr(
                  "No matching regional warnings in this feed. Local and marine warnings may differ; check the full FMI map.",
                )}
              </p>
            )}
            {alertsState !== "unavailable" &&
              alerts.map((w) => (
                <details className="weather-alert" key={w.id}>
                  <summary>
                    <span>
                      {alertsState === "stale"
                        ? tr("Previously reported")
                        : Date.parse(w.onset) > now
                          ? tr("Upcoming")
                          : tr("In effect")}
                    </span>{" "}
                    — {w.headline}
                  </summary>
                  <p>{w.description}</p>
                  <p>
                    {format(w.onset)} – {format(w.expires)}
                  </p>
                  <p className="comparison-note">{w.areas.join(", ")}</p>
                </details>
              ))}
            {locale === "ru" && (
              <p className="comparison-note">
                {tr(
                  "FMI warning text is shown in English; Russian is not supplied by this feed.",
                )}
              </p>
            )}
            {warnings?.checked && (
              <p className="comparison-note">
                {tr("Last successful check")}: {format(warnings.checked)}
              </p>
            )}
            {warnings?.data && (
              <p className="comparison-note">
                {tr("Feed published")}: {format(warnings.data.published)}
              </p>
            )}
            <a
              href="https://en.ilmatieteenlaitos.fi/warnings"
              target="_blank"
              rel="noopener noreferrer"
            >
              {tr("Open the official warning map")} ↗
            </a>
          </section>
        </div>
      )}
      <WeatherHistoryPreview
        selectionPending={!location && !data && !failed}
        location={location ?? data?.forecast.data ?? null}
        selectionKey={
          location
            ? `location:${location.latitude},${location.longitude}`
            : place
        }
      />
      <p className="comparison-note">
        {tr(
          "Source: Finnish Meteorological Institute, CC BY 4.0. Values are selected and reformatted by Suomihaku.",
        )}{" "}
        <a href="https://en.ilmatieteenlaitos.fi/open-data-licence">
          {tr("Data licence")}
        </a>
      </p>
      <p className="comparison-note">
        {tr(
          "No automatic network polling. Warnings are reused for up to 5 minutes; forecasts for up to 30 minutes. Check again or reload for updates.",
        )}
      </p>
      {preview && (
        <details className="weather-review">
          <summary>{tr("Preview freshness states")}</summary>
          <label>
            {tr("Review scenario")}
            <SearchableSelect
              value={scenario}
              onChange={(e) => setScenario(e.target.value)}
            >
              <option value="live">{tr("Live FMI response")}</option>
              <option value="stale">{tr("Simulate older data")}</option>
              <option value="missing">{tr("Simulate unavailable data")}</option>
            </SearchableSelect>
          </label>
          {scenario !== "live" && (
            <p role="status">
              {tr(
                "Simulated display state — this does not change the FMI data.",
              )}
            </p>
          )}
        </details>
      )}
    </>
  );
}
