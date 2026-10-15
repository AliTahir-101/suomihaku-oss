import { XMLParser, XMLValidator } from "fast-xml-parser";
export type HistoryStation = {
  id: string;
  name: string;
  region: string;
  latitude: number;
  longitude: number;
};
export type HistoryRow = {
  station: string;
  day: string;
  mean: number | null;
  minimum: number | null;
  maximum: number | null;
  rain: number | null;
  snow: number | null;
};
export type HistoryChunk = {
  start: string;
  end: string;
  stations: HistoryStation[];
  rows: HistoryRow[];
};
export function parseHistory(
  input: string,
  start: string,
  end: string,
): HistoryChunk {
  if (
    new TextEncoder().encode(input).length > 4000000 ||
    /<!DOCTYPE|<!ENTITY/i.test(input) ||
    XMLValidator.validate(input) !== true
  )
    throw Error("HISTORY_XML");
  const parsed: unknown = new XMLParser({
    removeNSPrefix: true,
    ignoreAttributes: false,
    parseTagValue: false,
  }).parse(input);
  const found = (key: string) => {
    const matches: unknown[] = [];
    const walk = (node: unknown, depth = 0) => {
      if (depth > 40) throw Error("HISTORY_DEPTH");
      if (!node || typeof node !== "object") return;
      for (const [k, v] of Object.entries(node)) {
        if (k === key) matches.push(...(Array.isArray(v) ? v : [v]));
        if (Array.isArray(v)) v.forEach((x) => walk(x, depth + 1));
        else walk(v, depth + 1);
      }
    };
    walk(parsed);
    return matches;
  };
  const obj = (v: unknown) => v as Record<string, unknown>;
  const text = (v: unknown): string => {
    const s = typeof v === "object" && v ? obj(v)["#text"] : v;
    if (typeof s !== "string") throw Error("HISTORY_TEXT");
    return s;
  };
  const root = obj(found("FeatureCollection")[0]);
  if (!root || root["@_numberMatched"] !== root["@_numberReturned"])
    throw Error("HISTORY_PARTIAL");
  if (
    JSON.stringify(found("field").map((f) => obj(f)["@_name"])) !==
    JSON.stringify(["tday", "tmin", "tmax", "rrday", "snow"])
  )
    throw Error("HISTORY_FIELDS");
  const points = new Map(
    found("Point").map((p) => [
      obj(p)["@_id"],
      text(obj(p).pos).trim().split(/\s+/).map(Number),
    ]),
  );
  const stations = found("Location").map((l) => {
    const loc = obj(l),
      names = Array.isArray(loc.name) ? loc.name : [loc.name];
    const name = names.find((n) =>
      String(obj(n)["@_codeSpace"]).endsWith("/name"),
    );
    const point = points.get(
      String(obj(loc.representativePoint)["@_href"]).slice(1),
    );
    if (
      !point ||
      point.length !== 2 ||
      !point.every(Number.isFinite) ||
      point[0] < 59 ||
      point[0] > 71 ||
      point[1] < 19 ||
      point[1] > 32
    )
      throw Error("HISTORY_COORDINATES");
    return {
      id: text(loc.identifier),
      name: text(name),
      region: loc.region ? text(loc.region) : "",
      latitude: point[0],
      longitude: point[1],
    };
  });
  if (
    !stations.length ||
    stations.length > 500 ||
    new Set(stations.map((s) => s.id)).size !== stations.length
  )
    throw Error("HISTORY_STATIONS");
  const lookup = new Map(
    stations.map((s) => [`${s.latitude},${s.longitude}`, s.id]),
  );
  if (lookup.size !== stations.length) throw Error("HISTORY_COLOCATED");
  const positions = text(found("positions")[0])
    .trim()
    .split(/\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const values = text(found("doubleOrNilReasonTupleList")[0])
    .trim()
    .split(/\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (
    !values.length ||
    values.length > 20000 ||
    positions.length !== values.length
  )
    throw Error("HISTORY_ROWS");
  const seen = new Set<string>();
  const rows = values.map((v, i) => {
    const position = positions[i].split(/\s+/).map(Number),
      raw = v.split(/\s+/);
    if (
      position.length !== 3 ||
      !position.every(Number.isFinite) ||
      raw.length !== 5
    )
      throw Error("HISTORY_DIMENSIONS");
    const station = lookup.get(`${position[0]},${position[1]}`),
      day = new Date(position[2] * 1000).toISOString().slice(0, 10);
    if (!station || day < start || day > end || seen.has(station + day))
      throw Error("HISTORY_DATE");
    seen.add(station + day);
    const nums = raw.map((x, n) => {
      const value = x === "NaN" ? null : Number(x);
      if (
        value !== null &&
        (!Number.isFinite(value) ||
          (n < 3
            ? value < -100 || value > 65
            : value !== -1 && (value < 0 || value > 2000)))
      )
        throw Error("HISTORY_VALUE");
      return value;
    });
    return {
      station,
      day,
      mean: nums[0],
      minimum: nums[1],
      maximum: nums[2],
      rain: nums[3],
      snow: nums[4],
    };
  });
  return { start, end, stations, rows };
}
