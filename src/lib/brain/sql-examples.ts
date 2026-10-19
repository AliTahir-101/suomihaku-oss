/** Reviewed planner context, never executable model output or answer evidence. */
export const sqlExamples = [
  {
    id: "population-year", complexity: "simple", tool: "compare_population",
    description: "One municipality and explicit year. Preserve missing status and publication identity; value is text in this view.",
    parameters: ["municipality code", "year"], values: ["KU179", "2025"], maxRows: 1,
    sql: `SELECT p.area_code AS area_code, p.period AS period, p.value AS population, p.status AS status, p.version_id AS version_id
FROM brain.population AS p
WHERE p.area_code = $1::text AND p.period = $2::text
ORDER BY p.version_id LIMIT 1`,
  },
  {
    id: "population-latest", complexity: "simple", tool: "compare_population",
    description: "Latest published period, not the current calendar year. Report the returned period even when its value is missing.",
    parameters: ["municipality code"], values: ["KU179"], maxRows: 1,
    sql: `SELECT p.area_code AS area_code, p.period AS period, p.value AS population, p.status AS status, p.source_updated_at AS source_updated_at
FROM brain.population AS p WHERE p.area_code = $1::text
ORDER BY p.period DESC, p.version_id LIMIT 1`,
  },
  {
    id: "population-ranking", complexity: "intermediate", tool: "compare_population",
    description: "Rank only the selected municipalities at one common year. Numeric cast prevents text ordering. Missing values are excluded, never zero. This is not a nationwide ranking.",
    parameters: ["validated municipality codes (1–4)", "year"], values: [["KU091", "KU179", "KU837"], "2025"], maxRows: 4,
    sql: `SELECT p.area_code AS area_code, p.period AS period, p.value::numeric AS population, p.version_id AS version_id
FROM brain.population AS p
WHERE p.area_code = ANY($1::text[]) AND p.period = $2::text AND p.status = 'observed' AND p.value IS NOT NULL
ORDER BY p.value::numeric DESC, p.area_code ASC LIMIT 4`,
  },
  {
    id: "population-year-change", complexity: "advanced", tool: "compare_population",
    description: "Join precisely the preceding year, same published version and classification. Keep absent or suppressed previous values null; zero denominator yields null growth. Never use LAG across a gap as previous-year change.",
    parameters: ["validated municipality codes (1–4)", "year"], values: [["KU091", "KU179"], "2025"], maxRows: 4,
    sql: `SELECT c.area_code AS area_code, c.period AS period, c.value AS population, c.status AS status, c.version_id AS version_id,
CASE WHEN c.status = 'observed' AND p.status = 'observed' THEN c.value::numeric - p.value::numeric END AS change_people,
CASE WHEN c.status = 'observed' AND p.status = 'observed' THEN 100 * (c.value::numeric - p.value::numeric) / NULLIF(p.value::numeric, 0) END AS growth_percent
FROM brain.population AS c
LEFT JOIN brain.population AS p ON p.area_code = c.area_code AND p.version_id = c.version_id
AND p.classification IS NOT DISTINCT FROM c.classification AND p.period = (($2::integer - 1)::text)
WHERE c.area_code = ANY($1::text[]) AND c.period = $2::text
ORDER BY c.area_code ASC LIMIT 4`,
  },
] as const;
