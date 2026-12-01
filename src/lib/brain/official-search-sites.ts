export const OFFICIAL_SEARCH_PLACEHOLDER_ORIGIN =
  "https://official-search.example.test";

export type OfficialSearchSite = {
  publisher: string;
  mode: "adapt" | "quote";
  license?: string | null;
};

function parseHttpsOrigin(value: string, label: string): URL {
  let u: URL;
  try {
    u = new URL(value);
  } catch {
    throw Error(`${label}_URL`);
  }
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    u.port ||
    u.search ||
    u.hash ||
    (u.pathname !== "/" && u.pathname !== "")
  )
    throw Error(`${label}_URL`);
  return new URL(u.origin);
}

export function officialSearchPublicOrigins(
  env: Record<string, string | undefined> = process.env,
): { baseUrl: URL; pageBase: URL; sourceName: string } | null {
  const raw =
    env.OFFICIAL_SEARCH_API_BASE_URL?.trim() ||
    env.NEXT_PUBLIC_OFFICIAL_SEARCH_PAGE_BASE_URL?.trim() ||
    "";
  if (!raw) return null;
  const baseUrl = parseHttpsOrigin(
    env.OFFICIAL_SEARCH_API_BASE_URL?.trim() || raw,
    "OFFICIAL_SEARCH_BASE",
  );
  const pageRaw =
    env.OFFICIAL_SEARCH_PAGE_BASE_URL?.trim() ||
    env.NEXT_PUBLIC_OFFICIAL_SEARCH_PAGE_BASE_URL?.trim() ||
    raw;
  const pageBase = parseHttpsOrigin(pageRaw, "OFFICIAL_SEARCH_PAGE");
  const sourceName =
    env.NEXT_PUBLIC_OFFICIAL_SEARCH_SOURCE_NAME?.trim() ||
    env.OFFICIAL_SEARCH_SOURCE_NAME?.trim() ||
    "Official search";
  return { baseUrl, pageBase, sourceName };
}

export function officialSearchSiteEntries(
  env: Record<string, string | undefined> = process.env,
): Record<string, OfficialSearchSite> {
  const cfg = officialSearchPublicOrigins(env);
  if (!cfg) return {};
  const extra = (env.NEXT_PUBLIC_OFFICIAL_SEARCH_HOSTS ?? "")
    .split(",")
    .map((h) => h.trim())
    .filter(Boolean);
  const hosts = new Set([cfg.pageBase.hostname, cfg.baseUrl.hostname, ...extra]);
  return Object.fromEntries(
    [...hosts].map((host) => [
      host,
      { publisher: cfg.sourceName, mode: "adapt" as const },
    ]),
  );
}

export function officialSearchIngestSource(
  env: Record<string, string | undefined> = process.env,
) {
  const cfg = officialSearchPublicOrigins(env);
  if (!cfg) return null;
  return {
    id: "official-search",
    name: cfg.sourceName,
    hosts: [...new Set([cfg.pageBase.hostname, cfg.baseUrl.hostname])],
    root: cfg.pageBase.origin,
  };
}

export function officialSearchLabel(
  url: string,
  env: Record<string, string | undefined> = process.env,
): string | null {
  try {
    const host = new URL(url).hostname;
    const entries = officialSearchSiteEntries(env);
    return Object.hasOwn(entries, host) ? entries[host].publisher : null;
  } catch {
    return null;
  }
}
