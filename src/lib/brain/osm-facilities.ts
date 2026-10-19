import places from "../weather/places-2026.json";
export const facilityTags = {
  hospital: '["amenity"="hospital"]',
  clinic: '["amenity"="clinic"]',
  school: '["amenity"="school"]',
  library: '["amenity"="library"]',
  pharmacy: '["amenity"="pharmacy"]',
  kindergarten: '["amenity"="kindergarten"]',
  university: '["amenity"="university"]',
  fire_station: '["amenity"="fire_station"]',
  police: '["amenity"="police"]',
  supermarket: '["shop"="supermarket"]',
} as const;
export type FacilityCategory = keyof typeof facilityTags;
export function facilitySelection(raw: unknown) {
  if (!raw || typeof raw !== "object") throw Error("OSM_SELECTION");
  const r = raw as Record<string, unknown>;
  const place = places.find((p) =>
    [p.code, p.name, p.nameSv].includes(String(r.municipality)),
  );
  if (!place || !Object.hasOwn(facilityTags, String(r.category)))
    throw Error("OSM_SELECTION");
  return { place, category: r.category as FacilityCategory };
}
export function facilityQuery(raw: unknown) {
  const { place, category } = facilitySelection(raw);
  // ref is the official three-digit municipality code; never interpolate model text.
  return `[out:json][timeout:12][maxsize:33554432];rel["boundary"="administrative"]["admin_level"="8"]["ref"="${place.code.slice(2)}"];map_to_area->.municipality;.municipality out ids;nwr(area.municipality)${facilityTags[category]};out center tags 501;`;
}
type Element = {
  type: string;
  id: number;
  tags?: Record<string, string>;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
};
export function facilityInventory(raw: unknown) {
  const r = raw as {
    elements?: Element[];
    remark?: string;
    osm3s?: { timestamp_osm_base?: string };
  };
  if (!r || r.remark || !Array.isArray(r.elements))
    throw Error("OSM_INCOMPLETE_RESPONSE");
  const boundaries = r.elements.filter((e) => e.type === "area");
  if (boundaries.length !== 1) throw Error("OSM_BOUNDARY_UNAVAILABLE");
  const rows = r.elements.filter((e) =>
    ["node", "way", "relation"].includes(e.type),
  );
  const seen = new Set<string>();
  const sites = rows
    .slice(0, 500)
    .filter((e) => {
      if (!Number.isSafeInteger(e.id) || e.id <= 0) throw Error("OSM_RESPONSE");
      const key = `${e.type}/${e.id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((e) => ({
      osmId: `${e.type}/${e.id}`,
      lat: Number.isFinite(e.lat ?? e.center?.lat) && Math.abs((e.lat ?? e.center?.lat)!) <= 90 && Number.isFinite(e.lon ?? e.center?.lon) && Math.abs((e.lon ?? e.center?.lon)!) <= 180 ? (e.lat ?? e.center!.lat) : null,
      lon: Number.isFinite(e.lat ?? e.center?.lat) && Math.abs((e.lat ?? e.center?.lat)!) <= 90 && Number.isFinite(e.lon ?? e.center?.lon) && Math.abs((e.lon ?? e.center?.lon)!) <= 180 ? (e.lon ?? e.center!.lon) : null,
      approximate: e.type !== "node",
      name: (e.tags?.name ?? "").slice(0, 150),
      operator: (e.tags?.operator ?? "").slice(0, 150),
      ownership:
        e.tags?.["operator:type"] === "public"
          ? "public"
          : e.tags?.["operator:type"] === "private"
            ? "private"
            : "unknown",
    }));
  return {
    snapshot: r.osm3s?.timestamp_osm_base ?? null,
    truncated: rows.length > 500,
    mappedObjects: sites.length,
    public: sites.filter((s) => s.ownership === "public").length,
    private: sites.filter((s) => s.ownership === "private").length,
    unknown: sites.filter((s) => s.ownership === "unknown").length,
    sites: sites.slice(0, 20),
    coverage:
      "OpenStreetMap community mapping, NOT an official or exhaustive facility inventory. Counts are matching mapped objects, not verified unique sites: node/way/relation duplicates may remain. Public/private describes explicit operator:type only, not verified legal ownership. Operating status is not verified and tags may be outdated. Missing tags are unknown; zero mapped objects does not mean no facilities. Examples limited to 20. Do not call these complete hospital or facility totals. © OpenStreetMap contributors, ODbL https://www.openstreetmap.org/copyright",
  };
}
