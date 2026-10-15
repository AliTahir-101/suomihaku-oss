export type Coordinates = { latitude: number; longitude: number };
export function coordinates(value: unknown): Coordinates {
  if (!value || typeof value !== "object") throw Error("LOCATION");
  const { latitude, longitude } = value as Coordinates;
  if (
    typeof latitude !== "number" ||
    typeof longitude !== "number" ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < 59 ||
    latitude > 70.2 ||
    longitude < 19 ||
    longitude > 32
  )
    throw Error("LOCATION");
  // Five decimals retains roughly metre-level coordinates; not a city-centre substitution.
  return {
    latitude: Number(latitude.toFixed(5)),
    longitude: Number(longitude.toFixed(5)),
  };
}
export function distanceKm(a: Coordinates, b: Coordinates) {
  const rad = Math.PI / 180,
    dlat = (b.latitude - a.latitude) * rad,
    dlon = (b.longitude - a.longitude) * rad;
  const h =
    Math.sin(dlat / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(dlon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}

// Shared forecast points, not FMI model-grid identifiers. Maximum rounding offset
// in Finland is about 1.25 km; exact device coordinates are never persisted.
export function forecastArea(value: unknown): Coordinates {
  const point = coordinates(value);
  return {
    latitude: Number((Math.round(point.latitude * 50) / 50).toFixed(2)),
    longitude: Number((Math.round(point.longitude * 50) / 50).toFixed(2)),
  };
}
