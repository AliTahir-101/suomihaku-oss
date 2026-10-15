import boundaries from "./regions-2026.json";
import type { Coordinates } from "./location";
export type WarningRegion = { code: string; name: string; nameSv?: string };
function inRing(lon: number, lat: number, ring: number[][]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x, y] = ring[i],
      [px, py] = ring[j];
    if (y > lat !== py > lat && lon < ((px - x) * (lat - y)) / (py - y) + x)
      inside = !inside;
  }
  return inside;
}
function match(point: Coordinates) {
  return boundaries.regions.filter((r) =>
    r.polygons.some(
      (p) =>
        inRing(point.longitude, point.latitude, p[0]) &&
        !p.slice(1).some((h) => inRing(point.longitude, point.latitude, h)),
    ),
  );
}
export function warningRegion(
  point: Coordinates,
  accuracy = 0,
): WarningRegion | null {
  if (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 10000)
    return null;
  const matches = match(point);
  if (matches.length !== 1) return null;
  // Simplified official boundaries are unsuitable for precise boundary claims.
  // Fail closed near a boundary or when the device accuracy crosses it.
  const metres = Math.max(1000, accuracy);
  for (let bearing = 0; bearing < 8; bearing++) {
    const angle = (bearing * Math.PI) / 4;
    const sample = match({
      latitude: point.latitude + (Math.sin(angle) * metres) / 111320,
      longitude:
        point.longitude +
        (Math.cos(angle) * metres) /
          (111320 * Math.cos((point.latitude * Math.PI) / 180)),
    });
    if (sample.length !== 1 || sample[0].code !== matches[0].code) return null;
  }
  const { code, name, nameSv } = matches[0];
  return { code, name, nameSv };
}
