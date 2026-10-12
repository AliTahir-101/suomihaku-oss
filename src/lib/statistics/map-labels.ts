type Area = { code: string; name: string; nameSv: string; path: string };
/** Scan the bundled absolute polygon rings using even/odd fill, including holes.
 * The widest interior horizontal segment provides a stable, on-land label anchor. */
function anchor(path: string) {
  const rings = path
    .split("M")
    .filter(Boolean)
    .map((ring) =>
      [...ring.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((p) => [
        Number(p[1]),
        Number(p[2]),
      ]),
    );
  const ys = rings.flatMap((ring) => ring.map((p) => p[1]));
  const top = Math.min(...ys),
    bottom = Math.max(...ys);
  let best = { x: 0, y: 0, width: 0 };
  for (const fraction of [0.5, 0.35, 0.65, 0.2, 0.8]) {
    const y = top + (bottom - top) * fraction;
    const crossings: number[] = [];
    for (const ring of rings)
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i],
          b = ring[(i + 1) % ring.length];
        if (a[1] > y !== b[1] > y)
          crossings.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
      }
    crossings.sort((a, b) => a - b);
    for (let i = 0; i + 1 < crossings.length; i += 2) {
      const width = crossings[i + 1] - crossings[i];
      if (width > best.width)
        best = { x: (crossings[i] + crossings[i + 1]) / 2, y, width };
    }
  }
  return best;
}
// Geometry is static: don't recompute anchors when a filter changes.
const cached = new WeakMap<Area[], Array<Area & ReturnType<typeof anchor>>>();
export function municipalityLabels(areas: Area[], selected: string, zoom = 1) {
  let candidates = cached.get(areas);
  if (!candidates) {
    candidates = areas.map((a) => ({ ...a, ...anchor(a.path) }));
    cached.set(areas, candidates);
  }
  const result: typeof candidates = [];
  for (const area of [...candidates].sort(
    (a, b) =>
      Number(b.code === selected) - Number(a.code === selected) ||
      b.width - a.width ||
      a.code.localeCompare(b.code),
  )) {
    const halfWidth =
      (Math.max(area.name.length, area.nameSv.length) * 6.6 + 3) / zoom;
    if (area.width <= 0) continue;
    if (
      result.some(
        (other) =>
          Math.abs(other.y - area.y) < 26 / zoom &&
          Math.abs(other.x - area.x) <
            halfWidth +
              (Math.max(other.name.length, other.nameSv.length) * 6.6 + 3) /
                zoom,
      )
    )
      continue;
    result.push(area);
  }
  return result;
}
