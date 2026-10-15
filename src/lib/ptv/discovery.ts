import type { Prisma } from "@prisma/client";
import taxonomy from "./service-classes.json";
import languages from "./discovery-languages.json";
export const helpCategories = [
  { key: "work", label: "Work and unemployment", root: "P10" },
  { key: "study", label: "Education and training", root: "P6" },
  { key: "family", label: "Services for families", root: "P3" },
  { key: "housing", label: "Housing", root: "P1" },
  { key: "business", label: "Business services", root: "P11" },
  { key: "health", label: "Health services", root: "P5" },
  { key: "support", label: "Social services", root: "P4" },
  { key: "youth", label: "Youth services", root: "P28" },
  { key: "moving", label: "Immigration and emigration", root: "P22" },
] as const;
export const serviceLanguages = languages;
export function discoveryFilters(category: unknown, language: unknown) {
  if (
    category !== undefined &&
    (typeof category !== "string" ||
      (category !== "" && !helpCategories.some((c) => c.key === category)))
  )
    throw Error("PTV_DISCOVERY_FILTER");
  if (
    language !== undefined &&
    (typeof language !== "string" ||
      (language !== "" && !languages.includes(language)))
  )
    throw Error("PTV_DISCOVERY_FILTER");
  return {
    category: typeof category === "string" ? category : "",
    serviceLanguage: typeof language === "string" ? language : "",
  };
}
export function categoryCodes(key: string) {
  const category = helpCategories.find((c) => c.key === key);
  if (!category) return [];
  const uris = new Set(
    taxonomy.items.filter((x) => x.code === category.root).map((x) => x.uri),
  );
  for (let i = 0; i < taxonomy.items.length; i++) {
    const size = uris.size;
    for (const x of taxonomy.items)
      if (x.parentUri && uris.has(x.parentUri)) uris.add(x.uri);
    if (size === uris.size) break;
  }
  return taxonomy.items
    .filter((x) => x.isValid && uris.has(x.uri))
    .map((x) => x.code);
}
export function discoveryWhere(
  category: string,
  language: string,
): Prisma.PtvEntityWhereInput[] {
  discoveryFilters(category, language);
  const filters: Prisma.PtvEntityWhereInput[] = [];
  if (category)
    filters.push({
      OR: categoryCodes(category).map((code) => ({
        payload: { path: ["serviceClasses"], array_contains: [code] },
      })),
    });
  if (language)
    filters.push({
      payload: { path: ["serviceLanguages"], array_contains: [language] },
    });
  return filters;
}
export function serviceLanguageLabel(code: string, locale: string) {
  if (code === "sgn-fi")
    return (
      {
        fi: "Suomalainen viittomakieli",
        sv: "Finländskt teckenspråk",
        ru: "Финский жестовый язык",
      }[locale] ?? "Finnish Sign Language"
    );
  try {
    return (
      new Intl.DisplayNames([locale], { type: "language" }).of(code) ?? code
    );
  } catch {
    return code;
  }
}
