import { isLocale, type Locale } from "./i18n";
export function createTranslator(dictionary: Readonly<Record<string, string>>) {
  return (
    text: string,
    values: Record<string, string | number> = {},
  ): string => {
    const message = Object.hasOwn(dictionary, text) ? dictionary[text] : text;
    return message.replace(/\{(\w+)\}/g, (token, key: string) =>
      Object.hasOwn(values, key) ? String(values[key]) : token,
    );
  };
}
export function preferredLocale(saved?: string, accept = ""): Locale {
  if (saved && isLocale(saved)) return saved;
  const choices = accept
    .split(",")
    .map((entry, index) => {
      const [tag, ...parameters] = entry.trim().split(";");
      const q = parameters.find((p) => p.trim().startsWith("q="));
      return {
        locale: tag.toLowerCase().split("-")[0],
        weight: q ? Number(q.trim().slice(2)) : 1,
        index,
      };
    })
    .filter((x) => Number.isFinite(x.weight) && x.weight > 0 && x.weight <= 1)
    .sort((a, b) => b.weight - a.weight || a.index - b.index);
  return (choices.find((x) => isLocale(x.locale))?.locale as Locale) ?? "en";
}
