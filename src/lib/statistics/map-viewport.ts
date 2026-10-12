export type MapView = { x: number; y: number; scale: number };
// Give the national outline 8% more breathing room while keeping its centre.
// This padded extent is the new 100% view, including Reset and zoom limits.
export const mapWidth = 444 / 0.92,
  mapHeight = 770 / 0.92;
export const mapHome: MapView = {
  x: 217 - mapWidth / 2,
  y: 380 - mapHeight / 2,
  scale: 1,
};
export function boundMap(view: MapView): MapView {
  const scale = Math.max(1, Math.min(16, view.scale));
  if (scale === 1) return { ...mapHome };
  return {
    scale,
    x: Math.max(
      mapHome.x,
      Math.min(mapHome.x + mapWidth - mapWidth / scale, view.x),
    ),
    y: Math.max(
      mapHome.y,
      Math.min(mapHome.y + mapHeight - mapHeight / scale, view.y),
    ),
  };
}
export function zoomMap(
  view: MapView,
  factor: number,
  anchor = {
    x: view.x + mapWidth / view.scale / 2,
    y: view.y + mapHeight / view.scale / 2,
  },
) {
  const scale = Math.max(1, Math.min(16, view.scale * factor));
  return boundMap({
    scale,
    x: anchor.x - ((anchor.x - view.x) * view.scale) / scale,
    y: anchor.y - ((anchor.y - view.y) * view.scale) / scale,
  });
}

export function wantsMapWheel(event: { ctrlKey: boolean; metaKey: boolean }) {
  return event.ctrlKey || event.metaKey;
}
