import { parseForecast, parseWarnings } from "./parse";
import { pilotPlaces, forecastQueryWindow } from "./model";
import { coordinates, distanceKm, type Coordinates } from "./location";
export async function fetchXml(
  url: URL,
  maxBytes = 2_000_000,
  timeout = 12_000,
): Promise<string> {
  if (
    url.protocol !== "https:" ||
    !["alerts.fmi.fi", "opendata.fmi.fi"].includes(url.hostname) ||
    url.username ||
    url.password ||
    url.port
  )
    throw Error("FMI_URL");
  const response = await fetch(url, {
    redirect: "manual",
    cache: "no-store",
    signal: AbortSignal.timeout(timeout),
    headers: { Accept: "application/xml, text/xml" },
  });
  if (!response.ok || !/xml/i.test(response.headers.get("content-type") ?? ""))
    throw Error("FMI_HTTP");
  const reader = response.body?.getReader();
  if (!reader) throw Error("FMI_EMPTY");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw Error("FMI_BYTES");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    bytes.set(c, offset);
    offset += c.length;
  }
  return new TextDecoder().decode(bytes);
}

export async function loadWarnings() {
  return parseWarnings(
    await fetchXml(new URL("https://alerts.fmi.fi/cap/feed/atom_en-GB.xml")),
  );
}
export async function loadForecast(input: string | Coordinates) {
  const url = new URL("https://opendata.fmi.fi/wfs");
  const point = typeof input === "string" ? null : coordinates(input);
  if (typeof input === "string" && !Object.hasOwn(pilotPlaces, input))
    throw Error("PLACE");
  url.search = new URLSearchParams({
    service: "WFS",
    version: "2.0.0",
    request: "getFeature",
    storedquery_id: "fmi::forecast::harmonie::surface::point::simple",
    ...(point
      ? { latlon: `${point.latitude},${point.longitude}` }
      : { place: pilotPlaces[input as string].name }),
    parameters: "temperature,windspeedms,smartsymbol,precipitation1h",
    ...forecastQueryWindow(),
    maxlocations: "1",
    timestep: "60",
  }).toString();
  const forecast = parseForecast(await fetchXml(url));
  if (point && distanceKm(point, forecast) > 0.1)
    throw Error("FMI_LOCATION_MISMATCH");
  return forecast;
}
