import { municipalSources } from "./municipal-sources";
import { officialUrl } from "../web-policy";
import { officialSearchIngestSource } from "../official-search-sites";
import { cachePermitted } from "../web-cache-policy";
import { assertEmbeddingConfig } from "../embedding-contract";
export const ingestionJob = "brain-source-ingestion";
export const MAX_BROWSER_MS = 8 * 3600000;
export const BROWSER_RESERVATION_MS = 60000;
export const sources = [
  ...municipalSources,
  {
    id: "infofinland",
    name: "InfoFinland",
    hosts: ["infofinland.fi", "www.infofinland.fi"],
    root: "https://infofinland.fi",
  },
  {
    id: "kela",
    name: "Kela",
    hosts: ["www.kela.fi", "kela.fi"],
    root: "https://www.kela.fi",
  },
  {
    id: "suomi",
    name: "Suomi.fi",
    hosts: ["www.suomi.fi"],
    root: "https://www.suomi.fi",
  },
];
function allSources() {
  const extra = officialSearchIngestSource();
  return extra ? [...sources, extra] : sources;
}
export type IngestSource = (typeof sources)[number] | NonNullable<ReturnType<typeof officialSearchIngestSource>>;
export function sourceFor(id: string): IngestSource {
  const source = allSources().find((s) => s.id === id);
  if (!source) throw Error("INGEST_SOURCE");
  return source;
}
export function ingestUrl(
  value: string,
  source: IngestSource,
  kind: "robots" | "sitemap" | "page",
) {
  if (value.length > 1500 || /[\s\\]|%(?:2e|2f|5c|00|25)/i.test(value))
    throw Error("INGEST_URL");
  const u = new URL(value);
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    u.port ||
    u.hash ||
    !(source.hosts as readonly string[]).includes(u.hostname)
  )
    throw Error("INGEST_URL");
  if (kind === "robots") {
    if (u.pathname !== "/robots.txt" || u.search) throw Error("INGEST_URL");
  } else if (kind === "sitemap") {
    // Liferay uses query strings on child sitemap URLs. Never allow queries on arbitrary pages.
    if (
      !/(?:sitemap[^/]*|[^/]+\.xml(?:\.gz)?)$/i.test(u.pathname) ||
      /(?:login|auth|api|search)\//i.test(u.pathname)
    )
      throw Error("INGEST_URL");
  } else {
    officialUrl(u.href);
    if (!cachePermitted(u.href)) throw Error("SOURCE_STORAGE_NOT_APPROVED");
  }
  return u.href;
}
export function lastmod(value: unknown): Date | null {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(
      value,
    )
  )
    return null;
  const d = new Date(value);
  if (
    !Number.isFinite(d.getTime()) ||
    (d.toISOString().slice(0, 10) !== value.slice(0, 10) && value.length === 10)
  )
    return null;
  return d;
}
export function localIngestion() {
  if (process.env.APP_ENV !== "local") throw Error("INGEST_LOCAL_ONLY");
  // One embedding profile everywhere: ingestion must use the same validated
  // Cloudflare Qwen vector space as search, or it fails loudly here.
  assertEmbeddingConfig(process.env);
}
