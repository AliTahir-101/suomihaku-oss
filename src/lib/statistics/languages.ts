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
  catalogue?: Array<{ code: string; label: string }>;
  completeClassification?: boolean;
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

/** Named languages present anywhere in this published snapshot; exclude aggregate codes. */
export function snapshotLanguages(snapshot: LanguageSnapshot | null) {
  if (snapshot?.catalogue) return snapshot.catalogue;
  const codes = new Set(
    Object.values(snapshot?.cells ?? {}).flatMap((area) => Object.keys(area)),
  );
  const names = new Intl.DisplayNames(["en"], { type: "language" });
  return [...codes]
    .filter((code) => /^[a-z]{2,3}$/.test(code))
    .map((code) => ({
      code,
      label:
        namedLanguages.find((l) => l.code === code)?.label ??
        names.of(code) ??
        code,
    }))
    .sort((a, b) => a.label.localeCompare(b.label, "en"));
}
export function rankedLanguages(
  snapshot: LanguageSnapshot | null,
  area: string,
  year: string,
  languages = snapshotLanguages(snapshot),
) {
  return languages
    .map((language) => ({
      ...language,
      value: languageShare(snapshot, area, year, language.code),
    }))
    .filter(
      (language): language is typeof language & { value: number } =>
        language.value !== null && language.value > 0,
    )
    .sort((a, b) => b.value - a.value || a.code.localeCompare(b.code));
}
