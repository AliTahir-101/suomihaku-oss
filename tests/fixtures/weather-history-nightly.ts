import type {
  HistoryChunk,
  HistoryStation,
} from "../../src/lib/weather/history-parse";

export const historyStations: HistoryStation[] = Array.from(
  { length: 270 },
  (_, i) => ({
    id: String(100000 + i),
    name: `Fixture station ${i}`,
    region: "Fixture",
    latitude: 60 + i / 100,
    longitude: 24 + i / 100,
  }),
);
export function nightlyChunk(
  start: string,
  end: string,
  stationCount = 242,
  missingEnd = false,
): HistoryChunk {
  const stations = historyStations.slice(0, stationCount);
  return {
    start,
    end,
    stations,
    rows: stations.flatMap((station) =>
      Array.from(
        { length: (Date.parse(end) - Date.parse(start)) / 86400000 + 1 },
        (_, i) => {
          const day = new Date(Date.parse(start) + i * 86400000)
            .toISOString()
            .slice(0, 10);
          const missing = missingEnd && day === end;
          return {
            station: station.id,
            day,
            mean: missing ? null : 3,
            minimum: missing ? null : -2,
            maximum: missing ? null : 7,
            rain: missing ? null : 0,
            snow: -1,
          };
        },
      ),
    ),
  };
}
// Like fmi-history-local: contiguous <=31-day captures, stations accumulated
// across all captures, and one period per capture even if coordinates match.
export function initialHistoryChunks(recentCount = 242): HistoryChunk[] {
  const chunks: HistoryChunk[] = [];
  for (let start = "2025-01-01"; start <= "2026-10-14";) {
    const candidate = new Date(Date.parse(start) + 30 * 86400000)
      .toISOString()
      .slice(0, 10);
    const end = candidate < "2026-10-14" ? candidate : "2026-10-14";
    chunks.push(
      nightlyChunk(start, end, start < "2026-08-01" ? 270 : recentCount),
    );
    start = new Date(Date.parse(end) + 86400000).toISOString().slice(0, 10);
  }
  return chunks;
}
