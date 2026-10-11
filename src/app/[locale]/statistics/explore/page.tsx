import { notFound, redirect } from "next/navigation";
import { isLocale } from "@/lib/i18n";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const input = await searchParams;
  const query = new URLSearchParams();
  if (typeof input.area === "string" && /^KU[0-9]{3}$/.test(input.area))
    query.set("municipality", input.area.slice(2));
  if (typeof input.q === "string") query.set("q", input.q.slice(0, 100));
  if (
    typeof input.related === "string" &&
    /^[a-f0-9-]{36}$/i.test(input.related)
  )
    query.set("related", input.related);
  redirect(
    "/" + locale + "/services" + (query.size ? "?" + query.toString() : ""),
  );
}
