import {
  officialSearchPublicOrigins,
  type OfficialSearchSite,
} from "./official-search-sites";

export type { OfficialSearchSite };
export {
  OFFICIAL_SEARCH_PLACEHOLDER_ORIGIN,
  officialSearchSiteEntries,
  officialSearchIngestSource,
  officialSearchLabel,
  officialSearchPublicOrigins,
} from "./official-search-sites";

export type OfficialSearchConfig = {
  baseUrl: URL;
  searchPath: string;
  apiKey: string | null;
  apiKeyHeader: string;
  sourceName: string;
  queryParam: string;
  languageParam: string;
  pageParam: string;
  pageSizeParam: string;
  pageSize: string;
  pageBase: URL;
};

function cleanPath(value: string, fallback: string): string {
  const path = (value || fallback).trim() || fallback;
  if (
    !path.startsWith("/") ||
    path.includes("?") ||
    path.includes("#") ||
    /[\\\s]/.test(path)
  )
    throw Error("OFFICIAL_SEARCH_PATH");
  return path.replace(/\/+$/, "") || "/";
}

export function officialSearchConfig(
  env: Record<string, string | undefined> = process.env,
): OfficialSearchConfig | null {
  const publicOrigins = officialSearchPublicOrigins(env);
  if (!publicOrigins) return null;
  if (!env.OFFICIAL_SEARCH_API_BASE_URL?.trim()) return null;
  return {
    baseUrl: publicOrigins.baseUrl,
    searchPath: cleanPath(env.OFFICIAL_SEARCH_API_PATH ?? "", "/search"),
    apiKey: env.OFFICIAL_SEARCH_API_KEY?.trim() || null,
    apiKeyHeader: env.OFFICIAL_SEARCH_API_KEY_HEADER?.trim() || "Authorization",
    sourceName: publicOrigins.sourceName,
    queryParam: env.OFFICIAL_SEARCH_API_QUERY_PARAM?.trim() || "q",
    languageParam: env.OFFICIAL_SEARCH_API_LANGUAGE_PARAM?.trim() || "language",
    pageParam: env.OFFICIAL_SEARCH_API_PAGE_PARAM?.trim() || "page",
    pageSizeParam: env.OFFICIAL_SEARCH_API_PAGE_SIZE_PARAM?.trim() || "pageSize",
    pageSize: env.OFFICIAL_SEARCH_API_PAGE_SIZE?.trim() || "3",
    pageBase: publicOrigins.pageBase,
  };
}

export function officialSearchEnabled(
  env: Record<string, string | undefined> = process.env,
) {
  return officialSearchConfig(env) !== null;
}

export function officialSearchRequestHeaders(cfg: OfficialSearchConfig) {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (cfg.apiKey) {
    const header = cfg.apiKeyHeader || "Authorization";
    headers[header] =
      header.toLowerCase() === "authorization" && !/^bearer /i.test(cfg.apiKey)
        ? `Bearer ${cfg.apiKey}`
        : cfg.apiKey;
  }
  return headers;
}

export function officialSearchPageUrl(
  value: string,
  env: Record<string, string | undefined> = process.env,
): URL {
  const cfg = officialSearchConfig(env);
  if (!cfg) throw Error("OFFICIAL_SEARCH_DISABLED");
  if (/\\|[\u0000-\u0020]/.test(value) || value.split(/[?#]/, 1)[0].includes("%"))
    throw Error("OFFICIAL_SEARCH_URL");
  const u = new URL(value, cfg.pageBase);
  const allowed = new Set([cfg.pageBase.hostname, cfg.baseUrl.hostname]);
  if (
    u.protocol !== "https:" ||
    !allowed.has(u.hostname) ||
    u.username ||
    u.password ||
    u.port ||
    u.hash ||
    u.search ||
    /%|\\/.test(u.pathname) ||
    u.pathname === cfg.searchPath ||
    u.pathname.startsWith(`${cfg.searchPath}/`)
  )
    throw Error("OFFICIAL_SEARCH_URL");
  return u;
}

export function officialSearchEndpoint(cfg: OfficialSearchConfig): URL {
  return new URL(cfg.searchPath, cfg.baseUrl.origin + "/");
}
