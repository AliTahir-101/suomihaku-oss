import { validateTool } from "./tools";
import type { BrainLanguage } from "./answer";
export function planGuidedQuestion(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw Error("INVALID_QUESTION");
  const value = input as Record<string, unknown>;
  if (
    Object.keys(value).some(
      (k) => !["topic", "areas", "year", "language"].includes(k),
    )
  )
    throw Error("UNSUPPORTED_QUESTION_FIELD");
  if (!["population", "weather"].includes(String(value.topic)))
    throw Error("CHOOSE_SUPPORTED_TOPIC");
  if (!["fi", "sv", "en", "ru"].includes(String(value.language)))
    throw Error("CHOOSE_LANGUAGE");
  const tool =
    value.topic === "population" ? "compare_population" : "compare_weather";
  const call = validateTool(tool, { areas: value.areas, year: value.year });
  return { ...call, language: value.language as BrainLanguage };
}
