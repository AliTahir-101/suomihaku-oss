export type DemographicKind = "age" | "language";
export const ageIndicators = [
  { code: "vaesto_alle15_p", label: "Under 15" },
  { code: "vaesto_15_64_p", label: "Ages 15–64" },
  { code: "vaesto_yli64_p", label: "Ages 65+" },
] as const;
export const languageIndicators = [
  { code: "vaesto_kieli_fi", label: "Finnish" },
  { code: "vaesto_kieli_sv", label: "Swedish" },
  { code: "vaesto_kieli_se", label: "Sámi" },
  { code: "vaesto_kieli_ulk", label: "Other mother tongues" },
] as const;
export const demographicJobs = {
  age: "statfin-age-import",
  language: "statfin-language-import",
} as const;
export function measureCodes(scope: string): string[] {
  if (scope === "age") return ageIndicators.map((i) => i.code);
  if (scope === "language")
    return ["vaerak-vaesto", ...languageIndicators.map((i) => i.code)];
  return ["vaerak-vaesto"];
}
export function isAgeMeasure(code: string) {
  return ageIndicators.some((i) => i.code === code);
}
