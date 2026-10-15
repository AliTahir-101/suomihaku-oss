import { notFound, redirect } from "next/navigation";
import { MunicipalityPicker } from "@/components/statistics/municipality-picker";
import places from "@/lib/statistics/municipalities-2026.json";
import { isLocale } from "@/lib/i18n";
import { getTranslator, serverLocale } from "@/lib/i18n-server";
import { pageMetadata } from "@/lib/site-metadata";
export async function generateMetadata() {
  return pageMetadata("/en/municipalities", await serverLocale());
}
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ area?: string | string[] }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { area } = await searchParams;
  if (area !== undefined) {
    if (typeof area !== "string" || !places.areas.some((p) => p.code === area))
      notFound();
    redirect(`/${locale}/municipalities/${area}`);
  }
  const tr = await getTranslator();
  return (
    <section className="container statistics-page">
      <header className="statistics-intro">
        <h1>{tr("Municipality overviews")}</h1>
        <p>{tr("Explore people, work, housing and services in one place.")}</p>
      </header>
      <MunicipalityPicker
        locale={locale}
        places={places.areas.map((p) => ({
          code: p.code,
          name: locale === "sv" ? p.nameSv : p.name,
        }))}
      />
    </section>
  );
}
