import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { withDatabase } from "@/lib/db";
import { readEnvironment } from "@/lib/config";
import { readConnected } from "@/lib/statistics/read-connected";
import classifications from "@/lib/ptv/area-labels.json";
import boundaries from "@/lib/statistics/municipalities-2026.json";
import { ConnectedDashboard } from "@/components/statistics/connected-dashboard";
export const dynamic = "force-dynamic";
export const metadata = { title: "Connected Finland" };
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ area?: string | string[] }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const code = query.area ?? "KU091";
  const area = boundaries.areas.find((a) => a.code === code);
  if (!area) notFound();
  let data;
  try {
    data = await withDatabase((db) =>
      readConnected(
        db,
        readEnvironment(process.env).sourceMode,
        area.code,
        area.name,
        locale,
      ),
    );
  } catch {
    return (
      <section className="container secondary-page">
        <h1>Connected Finland</h1>
        <p>Data is temporarily unavailable. Please try again shortly.</p>
      </section>
    );
  }
  return (
    <section className="container connected-page">
      <header>
        <p className="eyebrow">FOLLOW YOUR CURIOSITY</p>
        <h1>
          Connected Finland<span>.</span>
        </h1>
        <p>
          One place. Many perspectives. Follow a connection to explore its
          people and ways to get help.
        </p>
        <a className="text-link" href={"/" + locale + "/statistics"}>
          ← Map and statistics
        </a>
      </header>
      <ConnectedDashboard
        data={data}
        locale={locale}
        areas={boundaries.areas.map((a) => {
          const region = classifications["region-codes"].find(
            (r) => r.isValid && r.municipalities.includes(a.code.slice(2)),
          );
          return {
            code: a.code,
            name: a.name,
            regionCode: region?.code ?? "",
            regionName: region?.name.en ?? "",
          };
        })}
      />
    </section>
  );
}
