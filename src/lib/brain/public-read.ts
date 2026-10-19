import datasets from "./public-datasets.json";
import type { Client } from "pg";
import { channelView } from "../ptv/contacts";
import { localized, optionalObject, uuid } from "../ptv/national-contract";
import type { BrainLanguage } from "./answer";
export const publicDatasets = datasets;
export function compilePublicStatistics(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("INVALID_PUBLIC_PLAN");
  const p = raw as Record<string, unknown>;
  const keys = [
    "dataset",
    "areas",
    "periods",
    "measures",
    "languages",
    "countries",
    "ages",
  ];
  if (
    Object.keys(p).sort().join() !== keys.sort().join() ||
    typeof p.dataset !== "string" ||
    !Object.hasOwn(datasets, p.dataset)
  )
    throw Error("INVALID_PUBLIC_PLAN");
  for (const key of keys.filter((k) => k !== "dataset")) {
    const list = p[key];
    if (
      !Array.isArray(list) ||
      !list.length ||
      list.length > (key === "periods" ? 2 : 4) ||
      new Set(list).size !== list.length ||
      list.some((v) => typeof v !== "string" || !/^[\w:-]{1,80}$/.test(v))
    )
      throw Error("INVALID_PUBLIC_PLAN");
  }
  if ((p.periods as string[]).some((v) => !/^20\d{2}(Q[1-4])?$/.test(v)))
    throw Error("INVALID_PUBLIC_PLAN");
  return {
    text: `SELECT dataset_key,version_id,source_url,source_updated_at,retrieved_at,classification,area_code,period,measure_code,language_code,country_code,age_code,value,status,measure_label,unit FROM brain.statistics WHERE dataset_key=$1 AND area_code=ANY($2::text[]) AND period=ANY($3::text[]) AND measure_code=ANY($4::text[]) AND language_code=ANY($5::text[]) AND country_code=ANY($6::text[]) AND age_code=ANY($7::text[]) ORDER BY area_code,period,measure_code,language_code,country_code,age_code LIMIT 129`,
    values: [
      p.dataset,
      p.areas,
      p.periods,
      p.measures,
      p.languages,
      p.countries,
      p.ages,
    ],
    maxRows: 128,
  };
}
export async function readPublicStatistics(
  db: Pick<Client, "query">,
  raw: unknown,
) {
  const plan = compilePublicStatistics(raw);
  const result = await db.query(plan.text, plan.values);
  return {
    rows: result.rows.slice(0, plan.maxRows),
    truncated: result.rows.length > plan.maxRows,
  };
}
/** Four services, five channels each plus an overflow sentinel per parent. */
export async function readPublicServiceContacts(
  db: Pick<Client, "query">,
  serviceIds: string[],
  language: BrainLanguage,
  expectedVersions?: Readonly<Record<string, string>>,
) {
  if (
    !Array.isArray(serviceIds) ||
    !serviceIds.length ||
    serviceIds.length > 4 ||
    new Set(serviceIds).size !== serviceIds.length ||
    !["en", "fi", "sv", "ru"].includes(language)
  )
    throw Error("INVALID_SERVICE_PLAN");
  serviceIds.forEach(uuid);
  const result = await db.query(
    `SELECT selected.id AS requested_service,d.build_id,c.content_id,c.channel_id,c.content AS connection,ch.content AS channel,c.snapshot_published_at FROM unnest($1::text[]) selected(id) JOIN brain.service_directory d ON d.service_id=selected.id LEFT JOIN LATERAL (SELECT content_id,channel_id,content,snapshot_published_at,build_id FROM brain.service_content WHERE entity='connection' AND service_id=selected.id AND build_id=d.build_id ORDER BY content_id LIMIT 6) c ON true LEFT JOIN brain.service_content ch ON ch.entity='service-channel' AND ch.content_id=c.channel_id AND ch.build_id=c.build_id`,
    [serviceIds],
  );
  if (Buffer.byteLength(JSON.stringify(result.rows)) > 128000)
    throw Error("SERVICE_CONTENT_BUDGET");
  return serviceIds.map((id) => {
    const published = result.rows.filter((r) => r.requested_service === id);
    if (
      expectedVersions &&
      (!published.length ||
        published.some((r) => r.build_id !== expectedVersions[id]))
    )
      throw Error("SOURCE_CHANGED");
    const rows = published.filter((r) => r.channel_id);
    return {
      serviceId: id,
      truncated: rows.length > 5,
      channels: rows.slice(0, 5).map((r) => {
        const raw = optionalObject(r.channel),
          connection = optionalObject(r.connection);
        const translated = localized(raw.languageVersions, language),
          override = localized(connection.languageVersions, language);
        const overrideEmails = override.value.contactEmails;
        const emails =
          Array.isArray(overrideEmails) && overrideEmails.length
            ? overrideEmails
            : (translated.value.contactEmails ??
              translated.value.supportEmails ??
              []);
        return {
          ...channelView(raw, connection, language),
          emails,
          channelHours: raw.serviceHours ?? null,
          connectionHours: connection.serviceHours ?? null,
          sourceUpdatedAt: raw.publishedAt ?? null,
          snapshotPublishedAt: r.snapshot_published_at,
          source: `https://www.suomi.fi/services/servicechannels/${r.channel_id}`,
          missingChannel: r.channel === null,
        };
      }),
    };
  });
}
