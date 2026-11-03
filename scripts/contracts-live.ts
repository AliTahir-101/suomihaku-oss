// Explicit opt-in diagnostic only. Never imported by tests/CI/Workers; no DB,
// persistence, email, provider discovery, redirects or response-body logging.
import fields from "../tests/fixtures/refresh-contracts/fields.json";
import {
  statfinContracts,
  statfinUrl,
  fieldNames,
  fieldDiff,
  xmlObject,
} from "./refresh-contracts";
import { boundedBody } from "../src/lib/auth-policy";
import { parseStatFin } from "../src/lib/statistics/parse";
import { object, strings } from "../src/lib/statistics/catalogue";
import {
  entities,
  normalizeEntity,
  archivedIdentity,
  nationalQuery,
} from "../src/lib/ptv/national-contract";
import { parseHistory } from "../src/lib/weather/history-parse";
import { sources } from "../src/lib/brain/ingestion/policy";
import { checkRobots } from "../src/lib/brain/ingestion/fetch";

if (process.env.CI) throw Error("LIVE_CONTRACTS_DISABLED_IN_CI");
const allowed = new Set([
  ...statfinContracts.map(statfinUrl),
  ...entities.flatMap((e) =>
    ["search", "archived"].map(
      (kind) =>
        `https://api-gw.palvelutietovaranto.suomi.fi/api/v12/${e}/${kind}`,
    ),
  ),
  "https://opendata.fmi.fi/wfs",
  ...sources.map((s) => s.root + "/robots.txt"),
]);
async function read(url: URL, body?: unknown, keyed = false) {
  if (!allowed.has(url.origin + url.pathname) || url.username || url.password)
    throw Error("CONTRACT_URL");
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(keyed ? { "x-api-key": process.env.PTV_API_KEY! } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw Error("CONTRACT_HTTP");
  }
  return boundedBody(response, 2 * 1024 * 1024);
}
function compare(source: string, expected: string[], actual: unknown) {
  const diff = fieldDiff(expected, fieldNames(actual));
  console.log(JSON.stringify({ source, ...diff }));
  // Diffs are review signals, including legitimate optional fields absent from
  // a tiny sample. They never rewrite baselines or approve a production import.
  if (diff.missing.length || diff.addedCount) process.exitCode = 1;
}
async function probe(source: string, work: () => Promise<void>) {
  try {
    await work();
  } catch {
    console.error(JSON.stringify({ source, error: "CONTRACT_CHECK_FAILED" }));
    process.exitCode = 1;
  }
  await new Promise((resolve) => setTimeout(resolve, 3100));
}
for (const c of statfinContracts)
  await probe("statfin:" + c.table, async () => {
    const url = new URL(statfinUrl(c));
    const metadata = object(parseStatFin(await read(url)));
    const baseline = fields[c.table].metadata ?? fields["11ra"].metadata;
    compare("statfin:" + c.table + ":metadata", baseline, metadata);
    if (!Array.isArray(metadata.variables) || metadata.variables.length > 12)
      throw Error("CONTRACT_SCHEMA");
    const query = metadata.variables.map((v) => {
      const item = object(v),
        values = strings(item.values);
      if (!values.length || typeof item.code !== "string")
        throw Error("CONTRACT_SCHEMA");
      return {
        code: item.code,
        selection: { filter: "item", values: [values.at(-1)!] },
      };
    });
    compare(
      "statfin:" + c.table + ":data",
      fields[c.table].data,
      parseStatFin(
        await read(url, { query, response: { format: "json-stat2" } }),
      ),
    );
  });
for (const entity of entities)
  for (const kind of ["search", "archived"] as const) {
    const source = "ptv:" + entity + ":" + kind;
    if (!process.env.PTV_API_KEY) {
      console.log(JSON.stringify({ source, skipped: "PTV_API_KEY not set" }));
      continue;
    }
    await probe(source, async () => {
      const url = nationalQuery(entity, 1);
      url.searchParams.set("pageSize", "1");
      if (kind === "archived") {
        url.pathname = url.pathname.replace(/search$/, "archived");
        url.searchParams.set(
          "archivedAtOrAfter",
          new Date(Date.now() - 7 * 86400000).toISOString(),
        );
      }
      const data = object(JSON.parse(await read(url, undefined, true)));
      if (
        !Array.isArray(data.items) ||
        data.items.length > 1 ||
        data.page !== 1 ||
        data.pageSize !== 1 ||
        !Number.isInteger(data.totalItems)
      )
        throw Error("CONTRACT_SCHEMA");
      for (const item of data.items) {
        if (kind === "search") normalizeEntity(entity, item);
        else archivedIdentity(entity, item);
      }
      compare(
        source,
        fields.ptv[entity][kind].filter((f) =>
          data.items instanceof Array && data.items.length
            ? true
            : !f.startsWith("items[]."),
        ),
        data,
      );
      if (!data.items.length)
        console.log(
          JSON.stringify({
            source,
            coverage: "empty page; item contract unverified",
          }),
        );
    });
  }
await probe("fmi:daily", async () => {
  const day = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
  const url = new URL("https://opendata.fmi.fi/wfs");
  url.search = new URLSearchParams({
    service: "WFS",
    version: "2.0.0",
    request: "getFeature",
    storedquery_id: "fmi::observations::weather::daily::multipointcoverage",
    fmisid: "100971",
    starttime: day + "T00:00:00Z",
    endtime: day + "T23:59:59Z",
    parameters: "tday,tmin,tmax,rrday,snow",
  }).toString();
  const xml = await read(url);
  parseHistory(xml, day, day);
  compare("fmi:daily", fields.fmi, xmlObject(xml));
});
for (const source of sources)
  await probe("web:" + source.id + ":robots", async () => {
    const text = await read(new URL(source.root + "/robots.txt"));
    if (!/^user-agent\s*:/im.test(text)) throw Error("CONTRACT_SCHEMA");
    // Policy rejection is a result, not permission to crawl around it.
    let rootPermitted = true;
    try {
      checkRobots(text, source.root + "/");
    } catch {
      rootPermitted = false;
    }
    console.log(
      JSON.stringify({
        source: "web:" + source.id + ":robots",
        directives: [
          ...new Set(
            text
              .split(/\r?\n/)
              .map((l) => l.split(":")[0].toLowerCase())
              .filter((k) =>
                [
                  "user-agent",
                  "allow",
                  "disallow",
                  "sitemap",
                  "crawl-delay",
                ].includes(k),
              ),
          ),
        ].sort(),
        rootPermitted,
      }),
    );
  });
