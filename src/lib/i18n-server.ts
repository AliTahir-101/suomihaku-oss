import "server-only";
import { headers } from "next/headers";
import { translator } from "./translate";
import { isLocale } from "./i18n";
export async function serverLocale() {
  const value = (await headers()).get("x-suomihaku-locale");
  return value && isLocale(value) ? value : "en";
}
export async function getTranslator() {
  return translator(await serverLocale());
}
