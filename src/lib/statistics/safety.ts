export const safetyScopes = ["crime", "road-accidents"] as const;
export type SafetyScope = (typeof safetyScopes)[number];
export const isSafety = (s: string): s is SafetyScope =>
  (safetyScopes as readonly string[]).includes(s);
export const safetyTables = {
  crime: "13h4",
  "road-accidents": "12qh",
} as const;
export const safetyKey = (s: SafetyScope) => `safety-preview-${s}-live`;
export const safetyMetrics = [
  {
    code: "crime-theft",
    label: "Recorded theft offences",
    scope: "crime",
    sourceCode: "101T103",
  },
  {
    code: "crime-robbery",
    label: "Recorded robbery offences",
    scope: "crime",
    sourceCode: "121T122",
  },
  {
    code: "crime-assault",
    label: "Recorded assault offences",
    scope: "crime",
    sourceCode: "211T213",
  },
  {
    code: "crime-damage",
    label: "Recorded property damage offences",
    scope: "crime",
    sourceCode: "131T132",
  },
  {
    code: "road-accidents",
    label: "Road accidents involving injury or death",
    scope: "road-accidents",
    sourceCode: "konn",
  },
  {
    code: "road-injured",
    label: "People injured in road accidents",
    scope: "road-accidents",
    sourceCode: "ton-louk",
  },
  {
    code: "road-deaths",
    label: "Road accident fatalities",
    scope: "road-accidents",
    sourceCode: "ton-kuol",
  },
] as const;
export const safetySource = (s: SafetyScope) =>
  `https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__${s === "crime" ? "rpk" : "ton"}/${safetyTables[s]}.px/`;
export const safetyClassification = (s: SafetyScope) =>
  s === "crime" ? "alue_28_20210101" : "alue_23_20260101";
export const safetyYears = ["2020", "2021", "2022", "2023", "2024", "2025"];

export const safetyJob = (s: SafetyScope) => `statfin-${s}-import`;
