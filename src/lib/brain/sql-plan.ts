/** Model output is a typed plan, never executable SQL text. */
import places from "../weather/places-2026.json" with { type: "json" };
const fields = [
  "version_id",
  "source_updated_at",
  "retrieved_at",
  "classification",
  "area_code",
  "period",
  "value",
  "status",
] as const;
export type PopulationPlan = {
  view: "population";
  areas: string[];
  years: string[];
  fields: string[];
};
export function compilePopulationPlan(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("INVALID_SQL_PLAN");
  const p = raw as PopulationPlan;
  if (
    Object.keys(p).sort().join() !== "areas,fields,view,years" ||
    p.view !== "population" ||
    !Array.isArray(p.areas) ||
    !p.areas.length ||
    p.areas.length > 4 ||
    new Set(p.areas).size !== p.areas.length ||
    p.areas.some((a) => !places.some((place) => place.code === a)) ||
    !Array.isArray(p.years) ||
    !p.years.length ||
    p.years.length > 2 ||
    new Set(p.years).size !== p.years.length ||
    p.years.some(
      (y) =>
        typeof y !== "string" ||
        !/^20[0-9]{2}$/.test(y) ||
        +y < 2019 ||
        +y > new Date().getUTCFullYear(),
    ) ||
    !Array.isArray(p.fields) ||
    !p.fields.length ||
    p.fields.length > fields.length ||
    new Set(p.fields).size !== p.fields.length ||
    p.fields.some((f) => !fields.includes(f as (typeof fields)[number]))
  )
    throw Error("INVALID_SQL_PLAN");
  return {
    text: `SELECT ${p.fields.map((field) => `p.${field} AS ${field}`).join(", ")} FROM brain.population AS p WHERE p.area_code=ANY($1::text[]) AND p.period=ANY($2::text[]) ORDER BY p.area_code,p.period LIMIT 9`,
    values: [[...p.areas], [...p.years]],
    maxRows: 8,
  };
}
export const populationFields = [...fields];
