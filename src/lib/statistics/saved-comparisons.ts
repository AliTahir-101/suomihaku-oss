export const savedComparisonKey = "suomihaku:comparisons:v1";
export const savedComparisonLimit = 10;
export type SavedComparison = { name: string; query: string; savedAt: string };
const patterns: Record<string, RegExp> = {
  areas: /^KU\d{3}(,KU\d{3}){1,3}$/,
  year: /^20\d{2}$/,
  measures: /^(?:[a-z0-9_-]+(?:,[a-z0-9_-]+){0,9})?$/,
  languages: /^(?:[a-z]{2,3}(?:,[a-z]{2,3}){0,4})?$/,
  employment: /^tyokay-(tyollisyysaste|tyottomyysaste)$/,
  rooms: /^[123]$/,
  quarter: /^20\d{2}Q[1-4]$/,
};
/** Only local comparison filters are stored, never arbitrary navigation destinations. */
export function safeComparisonQuery(input: string): string | null {
  if (input.length > 1500) return null;
  const q = new URLSearchParams(input),
    clean = new URLSearchParams();
  if (!q.has("areas")) return null;
  for (const [key, value] of q) {
    if (!patterns[key]?.test(value) || q.getAll(key).length !== 1) return null;
    clean.set(key, value);
  }
  if (
    new Set(q.get("areas")!.split(",")).size !==
    q.get("areas")!.split(",").length
  )
    return null;
  clean.sort();
  return clean.toString();
}
export function readSavedComparisons(raw: string | null): SavedComparison[] {
  if (!raw || raw.length > 24000) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data) || data.length > savedComparisonLimit) return [];
    return data.flatMap((item) => {
      if (
        !item ||
        typeof item !== "object" ||
        typeof item.name !== "string" ||
        !item.name.trim() ||
        item.name.length > 80 ||
        typeof item.query !== "string" ||
        typeof item.savedAt !== "string" ||
        !Number.isFinite(Date.parse(item.savedAt))
      )
        return [];
      const query = safeComparisonQuery(item.query);
      return query ? [{ name: item.name, query, savedAt: item.savedAt }] : [];
    });
  } catch {
    return [];
  }
}
