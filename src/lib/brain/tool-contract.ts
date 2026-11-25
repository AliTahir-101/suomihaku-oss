import type { BrainTool } from "./catalogue";
import places from "../weather/places-2026.json" with { type: "json" };
export type ToolInput = { areas: string[]; year: string };
export function validateTool(
  name: unknown,
  input: unknown,
): { name: BrainTool; input: ToolInput } {
  if (name !== "compare_population" && name !== "compare_weather")
    throw Error("UNSUPPORTED_TOOL");
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw Error("INVALID_INPUT");
  const obj = input as Record<string, unknown>;
  if (
    Object.keys(obj).sort().join() !== "areas,year" ||
    !Array.isArray(obj.areas) ||
    obj.areas.length < 1 ||
    obj.areas.length > 4 ||
    new Set(obj.areas).size !== obj.areas.length ||
    obj.areas.some(
      (c) => typeof c !== "string" || !places.some((p) => p.code === c),
    ) ||
    typeof obj.year !== "string" ||
    ((obj.year !== "latest" || name !== "compare_population") &&
      (!/^20[0-9]{2}$/.test(obj.year) ||
        Number(obj.year) < 2020 ||
        Number(obj.year) > new Date().getUTCFullYear()))
  )
    throw Error("INVALID_INPUT");
  return { name, input: { areas: [...obj.areas] as string[], year: obj.year } };
}
