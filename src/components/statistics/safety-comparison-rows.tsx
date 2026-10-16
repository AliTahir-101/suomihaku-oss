import { getTranslator, serverLocale } from "@/lib/i18n-server";
import { safetyMetrics, safetySource } from "@/lib/statistics/safety";
import { safetyCell, type SafetyData } from "@/lib/statistics/read-safety";
export async function SafetyComparisonRows({
  codes,
  year,
  measures,
  data,
}: {
  codes: string[];
  year: string;
  measures: string[];
  data: SafetyData;
}) {
  const tr = await getTranslator(),
    locale = await serverLocale();
  const count = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }),
    rate = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  return (
    <>
      {safetyMetrics
        .filter((m) => measures.includes(m.code))
        .map((m) => (
          <tr key={m.code} data-safety-measure={m.code}>
            <th scope="row">
              {tr(m.label)}
              <details className="weather-cell-details">
                <summary>{tr("Source and coverage")}</summary>
                <small>
                  {year} · {tr("Statistics Finland")}
                </small>
                <small>
                  {tr(
                    m.scope === "crime"
                      ? "Offences reported in this year, by place of offence. Rates use the source population; not personal risk."
                      : "Police-reported road accidents. Counts refer to the accident location, not residents. Unreported injuries are not fully covered.",
                  )}
                </small>
                <small>
                  {tr("Source updated")}:{" "}
                  {data
                    ?.find((s) => s?.scope === m.scope)
                    ?.updated.slice(0, 10) ?? tr("Unavailable")}
                </small>
                <a
                  href={safetySource(m.scope)}
                  target="_blank"
                  rel="noreferrer"
                >
                  {tr("Statistics Finland")}
                </a>
              </details>
            </th>
            {codes.map((code) => {
              const cell = safetyCell(data, m.scope, code, m.code),
                n = safetyCell(data, m.scope, code, m.code + "-count"),
                primary = m.scope === "crime" ? n : cell;
              return (
                <td key={code}>
                  <strong>
                    {primary.value === null
                      ? tr("Unavailable")
                      : count.format(Number(primary.value))}
                  </strong>
                  {m.scope === "crime" && cell.value !== null && (
                    <small>
                      {rate.format(Number(cell.value))} ·{" "}
                      {tr("Per 1,000 residents")}
                    </small>
                  )}
                  {cell.status === "preliminary" && (
                    <small>{tr("Preliminary")}</small>
                  )}
                  {primary.value === null && (
                    <small>
                      {tr("Not available in this imported snapshot; not zero.")}
                    </small>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
    </>
  );
}
