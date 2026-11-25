import places from "../weather/places-2026.json" with { type: "json" };
export const publicTopics = [
  "languages",
  "age",
  "employment",
  "rents",
  "rent-distribution",
  "crime",
  "road-accidents",
  "arrivals",
  "migration-ranking",
  "weather-ranking",
  "birth-municipalities",
  "services",
] as const;
export type PublicTopic = (typeof publicTopics)[number];
export type AnnualComparison = {
  comparison?: "none" | "previous-year";
  rankBy?: "value" | "change" | "percent-change";
};
export type PublicSelection = AnnualComparison & {
  topic: PublicTopic;
  areas: string[];
  year: string;
  detail: string;
};
export function isPublicTopic(topic: unknown): topic is PublicTopic {
  return publicTopics.includes(topic as PublicTopic);
}
export function publicSelection(raw: Record<string, unknown>): PublicSelection {
  if (raw.topic === "weather-ranking") {
    if (
      Object.keys(raw).sort().join() !== "areas,detail,topic,year" ||
      !Array.isArray(raw.areas) ||
      raw.areas.length > 4 ||
      new Set(raw.areas).size !== raw.areas.length ||
      raw.areas.some((a) => !places.some((p) => p.code === a)) ||
      typeof raw.year !== "string" ||
      !/^(latest|20\d{2})$/.test(raw.year) ||
      typeof raw.detail !== "string" ||
      !/^(frost|mean|low|high|rain):(lowest|highest):([1-9]|1[0-9]|20)$/.test(
        raw.detail,
      )
    )
      throw Error("PLAN");
    return {
      topic: "weather-ranking",
      areas: raw.areas as string[],
      year: raw.year,
      detail: raw.detail,
    };
  }
  if (raw.topic === "migration-ranking") {
    if (
      Object.keys(raw).some(
        (k) =>
          ![
            "topic",
            "areas",
            "year",
            "detail",
            "comparison",
            "rankBy",
          ].includes(k),
      ) ||
      (raw.comparison !== undefined &&
        (typeof raw.comparison !== "string" ||
          !["none", "previous-year"].includes(raw.comparison))) ||
      (raw.rankBy !== undefined &&
        (typeof raw.rankBy !== "string" ||
          !["value", "change", "percent-change"].includes(raw.rankBy))) ||
      (raw.rankBy !== undefined &&
        raw.rankBy !== "value" &&
        raw.comparison !== "previous-year") ||
      !Array.isArray(raw.areas) ||
      raw.areas.length !== 0 ||
      typeof raw.year !== "string" ||
      !/^(latest|20\d{2})$/.test(raw.year) ||
      typeof raw.detail !== "string" ||
      !/^(top|bottom):([1-9]|1[0-9]|20)$/.test(raw.detail)
    )
      throw Error("PLAN");
    return {
      topic: "migration-ranking",
      areas: [],
      year: raw.year,
      detail: raw.detail,
      ...(raw.comparison !== undefined
        ? { comparison: raw.comparison as AnnualComparison["comparison"] }
        : {}),
      ...(raw.rankBy !== undefined
        ? { rankBy: raw.rankBy as AnnualComparison["rankBy"] }
        : {}),
    };
  }
  if (
    !isPublicTopic(raw.topic) ||
    Object.keys(raw).some(
      (k) => !["topic", "areas", "year", "detail"].includes(k),
    ) ||
    !Array.isArray(raw.areas) ||
    !raw.areas.length ||
    raw.areas.length > 4 ||
    new Set(raw.areas).size !== raw.areas.length ||
    raw.areas.some((a) => !places.some((p) => p.code === a)) ||
    typeof raw.year !== "string" ||
    !/^(latest|20\d{2}(Q[1-4])?)$/.test(raw.year)
  )
    throw Error("PLAN");
  const detail = raw.detail ?? "";
  if (
    typeof detail !== "string" ||
    detail.length > 100 ||
    /[\r\n\x00-\x1f]/.test(detail)
  )
    throw Error("PLAN");
  if (raw.topic === "languages" && !/^(SSS|02|[a-z]{2,3})$/.test(detail))
    throw Error("PLAN");
  if (
    ["rents", "rent-distribution"].includes(raw.topic) &&
    !/^[123]$/.test(detail)
  )
    throw Error("PLAN");
  if (
    ["arrivals", "birth-municipalities"].includes(raw.topic) &&
    !/^(SSS|[0-9]{3})$/.test(detail)
  )
    throw Error("PLAN");
  if (
    raw.topic === "services" &&
    (!detail.trim() ||
      detail.split("|").length > 3 ||
      detail
        .split("|")
        .some((t) => t.trim().length < 3 || t.trim().length > 60) ||
      raw.areas.length !== 1 ||
      raw.year !== "latest")
  )
    throw Error("PLAN");
  if (
    ![
      "services",
      "languages",
      "rents",
      "rent-distribution",
      "arrivals",
      "birth-municipalities",
    ].includes(raw.topic) &&
    detail !== ""
  )
    throw Error("PLAN");
  if (
    !["rents", "rent-distribution"].includes(raw.topic) &&
    raw.year.includes("Q")
  )
    throw Error("PLAN");
  return {
    topic: raw.topic,
    areas: raw.areas as string[],
    year: raw.year,
    detail,
  };
}
