import {
  readableUrl as officialUrl,
  limitedText,
} from "../lib/brain/web-policy";
import { robotsPolicy } from "../lib/brain/web-robots";
export async function fetchOfficialPage(
  value: string,
  signal: AbortSignal,
  fetcher: typeof fetch = fetch,
  pace?: (
    origin: string,
    delayMs: number,
    signal: AbortSignal,
  ) => Promise<void>,
) {
  let url = officialUrl(value);
  for (let hop = 0; hop < 2; hop++) {
    const robots = await fetcher(new URL("/robots.txt", url), {
      redirect: "error",
      signal,
      headers: { "User-Agent": "SuomihakuBot" },
    });
    let delayMs = 0;
    if (robots.status !== 404) {
      if (!robots.ok) {
        await robots.body?.cancel();
        throw Error("WEB_ROBOTS_UNAVAILABLE");
      }
      const policy = robotsPolicy(
        await limitedText(robots, 64000, signal),
        url.pathname,
      );
      if (!policy.allowed) throw Error("WEB_ROBOTS_DISALLOWED");
      delayMs = policy.delayMs;
    } else await robots.body?.cancel();
    if (delayMs) {
      if (!pace) throw Error("WEB_CRAWL_SCHEDULER_REQUIRED");
      await pace(url.origin, delayMs, signal);
    }
    const r = await fetcher(url, {
      redirect: "manual",
      signal,
      headers: { "User-Agent": "SuomihakuBot", Accept: "text/html" },
    });
    if ([301, 302, 303, 307, 308].includes(r.status)) {
      const next = r.headers.get("location");
      await r.body?.cancel();
      if (!next || hop > 0 || /[\s\\]/.test(next)) throw Error("WEB_REDIRECT");
      url = officialUrl(new URL(next, url).href);
      continue;
    }
    if (!r.ok || !(r.headers.get("content-type") ?? "").includes("text/html")) {
      await r.body?.cancel();
      throw Error("WEB_CONTENT");
    }
    const html = await limitedText(r, 500000, signal);
    if (
      /<meta[^>]+(?:name=["'](?:robots|suomihakubot)["'])[^>]+content=["'][^"']*(?:nosnippet|noai)/i.test(
        html,
      ) ||
      /noai|nosnippet/i.test(r.headers.get("x-robots-tag") ?? "")
    )
      throw Error("WEB_POLICY");
    return {
      url: url.href,
      html,
      delayMs,
      retrievedAt: new Date().toISOString(),
    };
  }
  throw Error("WEB_REDIRECT");
}
export default {
  async fetch(request: Request, env: BrainFetchEnv) {
    const host = new URL(request.url).hostname;
    if (
      env.LOCAL_PREVIEW !== "true" ||
      !["127.0.0.1", "localhost"].includes(host)
    )
      return new Response(null, { status: 404 });
    if (
      request.method !== "POST" ||
      request.headers.has("origin") ||
      !env.FETCH_TOKEN ||
      request.headers.get("authorization") !== `Bearer ${env.FETCH_TOKEN}`
    )
      return new Response(null, { status: 403 });
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(8000)]);
    try {
      const input = JSON.parse(await limitedText(request, 2000, signal));
      if (typeof input.url !== "string") throw Error("WEB_INPUT");
      return Response.json(await fetchOfficialPage(input.url, signal), {
        headers: { "Cache-Control": "no-store" },
      });
    } catch {
      return Response.json(
        { error: "source_unavailable" },
        { status: 422, headers: { "Cache-Control": "no-store" } },
      );
    }
  },
};
