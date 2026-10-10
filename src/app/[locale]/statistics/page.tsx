import { notFound } from "next/navigation";
import { ComingSoon } from "@/components/coming-soon";
import { isLocale } from "@/lib/i18n";
export const metadata = { title: "Statistics" };
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <ComingSoon kind="statistics" locale={locale} />;
}
