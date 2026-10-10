// Explicit maintenance command. Input is a downloaded official WFS capture, never a user URL.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const raw = readFileSync(process.argv[2], "utf8"),
  data = JSON.parse(raw);
if (
  data.type !== "FeatureCollection" ||
  data.features.length !== 308 ||
  data.numberReturned !== 308 || data.totalFeatures !== 308 || data.crs?.properties?.name !== "urn:ogc:def:crs:EPSG::3067"
)
  throw Error("Boundary coverage changed");
const features = data.features;
const seen = new Set(),
  points = [];
for (const f of features) {
  if (
    !/^\d{3}$/.test(f.properties.kunta) ||
    f.properties.vuosi !== 2026 ||
    seen.has(f.properties.kunta)
  )
    throw Error("Invalid municipality");
  seen.add(f.properties.kunta);
  const polygons =
    f.geometry.type === "Polygon"
      ? [f.geometry.coordinates]
      : f.geometry.type === "MultiPolygon"
        ? f.geometry.coordinates
        : null;
  if (!polygons) throw Error("Invalid geometry");
  for (const polygon of polygons)
    for (const ring of polygon)
      for (const p of ring) {
        if (p.length !== 2 || !p.every(Number.isFinite))
          throw Error("Invalid coordinate");
        points.push(p);
      }
}
const minX = Math.min(...points.map((p) => p[0])),
  maxX = Math.max(...points.map((p) => p[0])),
  minY = Math.min(...points.map((p) => p[1])),
  maxY = Math.max(...points.map((p) => p[1]));
const scale = 760 / (maxY - minY),
  width = Math.ceil((maxX - minX) * scale);
const output = {
  classification: "2026",
  width,
  height: 760,
  source: "https://geo.stat.fi/geoserver/tilastointialueet/wfs",
  layer: "tilastointialueet:kunta4500k_2026",
  licence: "CC BY 4.0",
  sourceSha256: createHash("sha256").update(raw).digest("hex"),
  areas: features
    .map((f) => {
      const polygons =
        f.geometry.type === "Polygon"
          ? [f.geometry.coordinates]
          : f.geometry.coordinates;
      const path = polygons
        .flatMap((p) =>
          p.map(
            (r) =>
              r
                .map(
                  (v, i) =>
                    (i ? "L" : "M") +
                    ((v[0] - minX) * scale).toFixed(1) +
                    "," +
                    ((maxY - v[1]) * scale).toFixed(1),
                )
                .join("") + "Z",
          ),
        )
        .join("");
      return {
        code: "KU" + f.properties.kunta,
        name: f.properties.name,
        nameSv: f.properties.namn,
        path,
      };
    })
    .sort((a, b) => a.code.localeCompare(b.code)),
};
writeFileSync(
  "src/lib/statistics/municipalities-2026.json",
  JSON.stringify(output),
);
console.log(
  JSON.stringify({
    municipalities: output.areas.length,
    bytes: JSON.stringify(output).length,
    sourceSha256: output.sourceSha256,
  }),
);
