export type DirectoryCacheOutcome =
  "hit" | "miss" | "expired" | "invalid" | "read_error" | "bypass";
export type DirectoryCacheWrite =
  "not_attempted" | "stored" | "oversized" | "error";
export type DirectoryBypass =
  "none" | "search" | "related" | "deep_page" | "runtime_unavailable";
export type DirectoryMeasurement = {
  event: "public_directory_cache";
  schema: 1;
  outcome: DirectoryCacheOutcome;
  write: DirectoryCacheWrite;
  bypass: DirectoryBypass;
  readerFailed: boolean;
  durationMs: number;
};
export function directoryBypass(
  search: boolean,
  related: boolean,
  page: number,
): DirectoryBypass {
  return search
    ? "search"
    : related
      ? "related"
      : page > 50
        ? "deep_page"
        : "none";
}
// One small event per directory read; existing Worker head sampling remains in effect.
// Never accept query text, IDs, URLs, database rows or exception objects here.
export function reportDirectoryMeasurement(event: DirectoryMeasurement) {
  if (process.env.APP_ENV !== "production") return;
  console.info(
    JSON.stringify({
      event: event.event,
      schema: 1,
      outcome: event.outcome,
      write: event.write,
      bypass: event.bypass,
      readerFailed: event.readerFailed,
      durationMs: event.durationMs,
    }),
  );
}
