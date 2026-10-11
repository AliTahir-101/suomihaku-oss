import fi from "./messages/fi.json" with { type: "json" };
import sv from "./messages/sv.json" with { type: "json" };
import ru from "./messages/ru.json" with { type: "json" };
import type { Locale } from "./i18n";
import { createTranslator } from "./translation-core";
export { preferredLocale } from "./translation-core";
const messages: Partial<Record<Locale, Record<string, string>>> = {
  fi,
  sv,
  ru,
};
export function localeMessages(
  locale: Locale,
): Readonly<Record<string, string>> {
  return messages[locale] ?? {};
}
export function translator(locale: Locale) {
  return createTranslator(localeMessages(locale));
}
