import { EconomyExportUnavailable } from "./comparison-workspace";
import places from "@/lib/statistics/municipalities-2026.json";
import { serverLocale } from "@/lib/i18n-server";
import { withDatabase } from "@/lib/db";
import { readEnvironment } from "@/lib/config";
import { readEconomy } from "@/lib/statistics/read-economy";
import { EconomyCharts } from "./economy-charts";
import { getTranslator } from "@/lib/i18n-server";
export async function EconomySection({
  codes,
  referenceYear,
}: {
  codes: string[];
  referenceYear: string;
}) {
  const tr = await getTranslator();
  const locale = await serverLocale();
  const names = Object.fromEntries(
    places.areas
      .filter((p) => codes.includes(p.code))
      .map((p) => [p.code, locale === "sv" ? p.nameSv : p.name]),
  );
  try {
    const snapshots = await withDatabase((db) =>
      readEconomy(db, readEnvironment(process.env).sourceMode, codes),
    );
    return (
      <EconomyCharts
        referenceYear={referenceYear}
        names={names}
        codes={codes}
        snapshots={snapshots.filter((s) => s !== null)}
      />
    );
  } catch {
    return (
      <p role="status">
        <EconomyExportUnavailable />
        {tr("Employment and housing data are temporarily unavailable.")}
      </p>
    );
  }
}
