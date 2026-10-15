import { XMLParser, XMLValidator } from "fast-xml-parser";
import type { Forecast, Warning, Warnings } from "./model";
const object = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
const list = (v: unknown): unknown[] =>
  v === undefined ? [] : Array.isArray(v) ? v : [v];
function text(v: unknown, limit = 10000) {
  if (typeof v !== "string" || v.length > limit) throw Error("FMI_SCHEMA");
  return v;
}
function date(v: unknown) {
  const s = text(v, 50);
  if (!Number.isFinite(Date.parse(s))) throw Error("FMI_DATE");
  return s;
}
function xml(input: string) {
  if (
    new TextEncoder().encode(input).length > 2_000_000 ||
    /<!DOCTYPE|<!ENTITY/i.test(input) ||
    XMLValidator.validate(input) !== true
  )
    throw Error("FMI_XML");
  const parser = new XMLParser({
    removeNSPrefix: true,
    ignoreAttributes: false,
    parseTagValue: false,
    parseAttributeValue: false,
  });
  return object(parser.parse(input));
}
export function parseForecast(input: string): Forecast {
  const root = object(xml(input).FeatureCollection);
  const generated = date(root["@_timeStamp"]);
  const members = list(root.member);
  if (
    !members.length ||
    members.length > 104 ||
    Number(root["@_numberMatched"]) !== members.length ||
    Number(root["@_numberReturned"]) !== members.length
  )
    throw Error("FMI_PARTIAL_FORECAST");
  const points = new Map<string, Forecast["points"][number]>();
  let lat = NaN,
    lon = NaN;
  for (const member of members) {
    const row = object(object(member).BsWfsElement),
      time = date(row.Time);
    const position = text(object(object(row.Location).Point).pos)
      .trim()
      .split(/\s+/)
      .map(Number);
    if (
      position.length !== 2 ||
      !position.every(Number.isFinite) ||
      position[0] < 59 ||
      position[0] > 71 ||
      position[1] < 19 ||
      position[1] > 32
    )
      throw Error("FMI_LOCATION");
    if (Number.isFinite(lat) && (lat !== position[0] || lon !== position[1]))
      throw Error("FMI_MULTIPLE_LOCATIONS");
    [lat, lon] = position;
    const parameter = text(row.ParameterName),
      raw = text(row.ParameterValue);
    const value = raw === "NaN" ? null : Number(raw);
    if (value !== null && (!Number.isFinite(value) || raw.trim() === ""))
      throw Error("FMI_VALUE");
    const point = points.get(time) ?? { time, temperature: null, wind: null };
    if (parameter === "temperature") {
      if (value !== null && (value < -100 || value > 65))
        throw Error("FMI_RANGE");
      point.temperature = value;
    } else if (parameter === "windspeedms") {
      if (value !== null && (value < 0 || value > 150))
        throw Error("FMI_RANGE");
      point.wind = value;
    } else if (parameter === "precipitation1h") {
      if (value !== null && (value < 0 || value > 500))
        throw Error("FMI_RANGE");
      point.precipitation = value;
    } else if (parameter === "smartsymbol") {
      if (
        value !== null &&
        (!Number.isInteger(value) || value < 0 || value > 199)
      )
        throw Error("FMI_RANGE");
      point.symbol = value;
    } else throw Error("FMI_PARAMETER");
    points.set(time, point);
  }
  return {
    generated,
    latitude: lat,
    longitude: lon,
    points: [...points.values()].sort(
      (a, b) => Date.parse(a.time) - Date.parse(b.time),
    ),
  };
}
export function parseWarnings(input: string): Warnings {
  const feed = object(xml(input).feed),
    published = date(feed.updated);
  const entries = list(feed.entry);
  if (entries.length > 200) throw Error("FMI_ALERT_LIMIT");
  const items: Warning[] = [],
    removed = new Set<string>();
  for (const entry of entries) {
    const alert = object(object(object(entry).content).alert);
    const id = text(alert.identifier, 250),
      sent = date(alert.sent),
      kind = text(alert.msgType, 30);
    if (alert.status !== "Actual" || alert.scope !== "Public") continue;
    if (!["Alert", "Update", "Cancel"].includes(kind))
      throw Error("FMI_ALERT_TYPE");
    if (typeof alert.references === "string")
      for (const ref of alert.references.trim().split(/\s+/)) {
        const old = ref.split(",")[1];
        if (old) removed.add(old);
      }
    if (kind === "Cancel") {
      removed.add(id);
      continue;
    }
    const infos = list(alert.info);
    if (!infos.length) throw Error("FMI_INFO");
    for (const info of infos) {
      const row = object(info),
        areas = list(row.area).map(object);
      const onset = date(row.onset ?? row.effective ?? sent),
        expires = date(row.expires);
      if (Date.parse(expires) <= Date.parse(onset) || !areas.length)
        throw Error("FMI_VALIDITY");
      items.push({
        id,
        sent,
        language: text(row.language, 20),
        event: text(row.event, 250),
        headline: text(row.headline, 1000),
        description: text(row.description),
        severity: text(row.severity, 30),
        onset,
        expires,
        areas: areas.map((a) => text(a.areaDesc, 1000)),
        regions: areas.flatMap((a) =>
          list(a.geocode)
            .map(object)
            .filter((g) => g.valueName === "ISO 3166-2")
            .map((g) => text(g.value, 30)),
        ),
      });
    }
  }
  return { published, items: items.filter((w) => !removed.has(w.id)) };
}
