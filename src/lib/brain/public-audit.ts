import audit from "./public-data-audit.json";
import dictionary from "./data-dictionary.json";
import datasets from "./public-datasets.json";
import type { BrainLanguage } from "./answer";
export function checkPublicAudit() {
  const tables = audit.tables as Record<
    string,
    { view: string | null; reason: string; columns: Record<string, string> }
  >;
  if (
    Object.keys(tables).sort().join() !==
    Object.keys(dictionary.tables).sort().join()
  )
    throw Error("PUBLIC_AUDIT_DRIFT");
  for (const [name, table] of Object.entries(dictionary.tables)) {
    const decision = tables[name];
    if (
      Object.keys(decision.columns).sort().join() !==
      Object.keys(table.columns).sort().join()
    )
      throw Error("PUBLIC_AUDIT_DRIFT");
    if (
      table.access === "private" &&
      (decision.view ||
        Object.values(decision.columns).some((v) => v !== "excluded"))
    )
      throw Error("PRIVATE_DATA_ACCESS");
  }
  return {
    tables: Object.keys(tables).length,
    fields: Object.values(tables).reduce(
      (n, t) => n + Object.keys(t.columns).length,
      0,
    ),
    datasets: Object.keys(datasets).length,
  };
}
export function publicDatasetContext(dataset: string, language: BrainLanguage) {
  if (!Object.hasOwn(datasets, dataset)) throw Error("UNREVIEWED_DATASET");
  const notice = {
    en: "Published source data only. Missing is not zero. Use the stated period, units and coverage; descriptions are context, not evidence of a numeric answer.",
    fi: "Vain julkaistuja lähdetietoja. Puuttuva tieto ei ole nolla. Käytä ilmoitettua ajanjaksoa, yksikköä ja kattavuutta; kuvaukset eivät todista lukuarvoa.",
    sv: "Endast publicerade källuppgifter. Saknade uppgifter är inte noll. Använd angiven period, enhet och täckning; beskrivningar bevisar inte ett siffervärde.",
    ru: "Только опубликованные данные источника. Отсутствие данных не означает ноль. Учитывайте период, единицы и покрытие; описания не подтверждают числовой ответ.",
  }[language];
  if (!notice) throw Error("INVALID_LANGUAGE");
  return {
    id: `public-dataset:${dataset}`,
    language,
    ...datasets[dataset as keyof typeof datasets],
    notice,
    view: "brain.statistics",
    dimensions: [
      "area_code",
      "period",
      "measure_code",
      "language_code",
      "country_code",
      "age_code",
    ],
    queryContract:
      "compilePublicStatistics: exact dataset and dimension filters, parameterized SQL, 128 rows plus overflow sentinel. No arbitrary SQL.",
    chatStatus: ["birth-regions", "national-population", "language-groups"].includes(datasets[dataset as keyof typeof datasets].topic) ? "catalogue-only" : "local-review",
  };
}
