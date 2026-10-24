import { robotsPolicy } from "./web-robots";
import { sourceRenderTranslation } from "./source-render-actions";
import { readableUrl as officialUrl, limitedText } from "./web-policy";
import { fetchOfficialPage } from "../../workers/brain-fetch";
import type { WebPage } from "./web-search";

// Render reviewed pages with same-origin static assets; exclude third-party trackers and API requests.
export async function cloudflareBrowserRead(
  value: string,
  account: string,
  token: string,
  parent: AbortSignal,
  reserve: () => Promise<void | ((usedMs: number | null) => Promise<void>)>,
  fetcher: typeof fetch = fetch,
  interactive?: (url: string, translation: string, signal: AbortSignal) => Promise<WebPage>,
): Promise<WebPage> {
  officialUrl(value);
  if (!/^[a-f0-9]{32}$/i.test(account) || !token) throw Error("WEB_CONFIG");
  const signal = AbortSignal.any([parent, AbortSignal.timeout(45000)]);
  // Resolve only approved redirects and honour robots/source restrictions first.
  const pace = async (origin: string, delay: number, s: AbortSignal) => {
    const { reserveCrawl } = await import("./web-crawl-spacing");
    await reserveCrawl(origin, delay, s);
  };
  const checked = await fetchOfficialPage(value, signal, fetcher, pace);
  const url = officialUrl(checked.url).href;
  if (checked.delayMs) await pace(new URL(url).origin, checked.delayMs, signal);
  // This exact public UI dictionary is required for Suomi.fi hydration.
  // No general API access, authentication or tracker requests are allowed.
  const translation = sourceRenderTranslation(url, checked.html);
  if (translation) {
    const robots = await fetcher(new URL("/robots.txt", url), { redirect: "error", signal, headers: { "User-Agent": "SuomihakuBot" } });
    if (robots.status !== 404) {
      if (!robots.ok) { await robots.body?.cancel(); throw Error("WEB_ROBOTS_UNAVAILABLE"); }
      const policy = robotsPolicy(await limitedText(robots, 64000, signal), new URL(translation).pathname);
      if (!policy.allowed) throw Error("WEB_ROBOTS_DISALLOWED");
      if (policy.delayMs) await pace(new URL(url).origin, policy.delayMs, signal);
    } else await robots.body?.cancel();
  }
  const settle = await reserve();
  signal.throwIfAborted();
  if (translation && interactive) return interactive(url, translation, signal);
  const response = await fetcher(
    `https://api.cloudflare.com/client/v4/accounts/${account}/browser-rendering/content?cacheTTL=0`,
    {
      method: "POST",
      redirect: "error",
      signal,
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        url,
        setJavaScriptEnabled: true,
        allowRequestPattern: [
          ...(translation ? ["^" + translation.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$"] : []),
          "^" + url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$",
          "^" +
            new URL(url).origin.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") +
            "/[^?#]*\\.(?:js|css)(?:\\?[^#]*)?$",
        ],
        allowResourceTypes: ["document", "script", "stylesheet", ...(translation ? ["fetch"] : [])],
        gotoOptions: { waitUntil: "networkidle2", timeout: 15000 },
        actionTimeout: 15000,
      }),
    },
  );
  const usage = response.headers.get("X-Browser-Ms-Used");
  if (settle)
    await settle(
      usage !== null &&
        /^\d+$/.test(usage) &&
        Number.isSafeInteger(Number(usage))
        ? Number(usage)
        : null,
    );
  if (!response.ok) {
    await response.body?.cancel();
    throw Error(`WEB_BROWSER_${response.status}`);
  }
  const data = JSON.parse(await limitedText(response, 700000, signal));
  if (
    data.success !== true ||
    typeof data.result !== "string" ||
    data.result.length > 500000
  )
    throw Error("WEB_BROWSER_RESPONSE");
  if (
    data.meta?.status === 403 ||
    data.meta?.headers?.["cf-mitigated"] === "challenge"
  )
    throw Error("WEB_BROWSER_ACCESS_DENIED");
  if (
    !data.meta?.finalUrl ||
    officialUrl(data.meta.finalUrl).href !== url ||
    data.meta.status !== 200
  )
    throw Error("WEB_BROWSER_DESTINATION");
  if (
    /noai|nosnippet/i.test(JSON.stringify(data.meta.headers ?? {})) ||
    /<meta[^>]*(?:noai|nosnippet)/i.test(data.result)
  )
    throw Error("WEB_POLICY");
  return { url, html: data.result, retrievedAt: new Date().toISOString() };
}
