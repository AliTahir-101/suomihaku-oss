"use client";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Locale } from "@/lib/i18n";
import { createTranslator } from "@/lib/translation-core";
const emptyMessages: Readonly<Record<string, string>> = {};
const Context = createContext({
  locale: "en" as Locale,
  messages: emptyMessages,
});
export function LanguageProvider({
  locale,
  messages,
  children,
}: {
  locale: Locale;
  messages: Readonly<Record<string, string>>;
  children: ReactNode;
}) {
  const value = useMemo(() => ({ locale, messages }), [locale, messages]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useLocale() {
  return useContext(Context).locale;
}
export function useTranslation() {
  const { messages } = useContext(Context);
  return useMemo(() => createTranslator(messages), [messages]);
}
