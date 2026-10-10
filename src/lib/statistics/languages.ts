export const languageJob = "statfin-languages-import";
export const namedLanguages = [
  { code: "fi", label: "Finnish" },
  { code: "sv", label: "Swedish" },
  { code: "se", label: "Sámi" },
  { code: "ru", label: "Russian" },
  { code: "et", label: "Estonian" },
  { code: "uk", label: "Ukrainian" },
  { code: "ar", label: "Arabic" },
  { code: "en", label: "English" },
  { code: "so", label: "Somali" },
  { code: "fa", label: "Persian / Farsi" },
  { code: "zh", label: "Chinese" },
  { code: "sq", label: "Albanian" },
  { code: "ku", label: "Kurdish" },
  { code: "ur", label: "Urdu" },
  { code: "hi", label: "Hindi" },
] as const;
export const languageCodes = [
  "SSS",
  "02",
  ...namedLanguages.map((l) => l.code),
];
export type LanguageSnapshot = {
  versionId: string;
  sourceMode: string;
  sourceUpdatedAt: string;
  retrievedAt: string;
  lastCheckedAt: string | null;
  years: string[];
  cells: Record<string, Record<string, Array<[string | null, string]>>>;
};
export function languageCell(
  s: LanguageSnapshot | null,
  area: string,
  year: string,
  code: string,
): [string | null, string] {
  if (!s) return [null, "missing"];
  const i = s.years.indexOf(year);
  return i < 0
    ? [null, "missing"]
    : (s.cells[area]?.[code]?.[i] ?? [null, "missing"]);
}
export function languageShare(
  s: LanguageSnapshot | null,
  area: string,
  year: string,
  code: string,
) {
  const [value, status] = languageCell(s, area, year, code);
  const [total] = languageCell(s, area, year, "SSS");
  return value === null ||
    status !== "observed" ||
    total === null ||
    Number(total) === 0
    ? null
    : (100 * Number(value)) / Number(total);
}
export function languageDisplay(
  s: LanguageSnapshot | null,
  area: string,
  year: string,
  code: string,
) {
  const [value, status] = languageCell(s, area, year, code);
  return status === "suppressed"
    ? "Withheld"
    : value === null
      ? "Unavailable"
      : Number(value).toLocaleString("en-GB");
}
