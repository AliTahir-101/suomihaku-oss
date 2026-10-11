import { localeMessages } from "@/lib/translate";
import { LanguageProvider } from "@/components/language-provider";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Shell } from "@/components/shell";
import { isLocale, locales } from "@/lib/i18n";
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}
export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <LanguageProvider locale={locale} messages={localeMessages(locale)}>
      <Shell locale={locale}>{children}</Shell>
    </LanguageProvider>
  );
}
