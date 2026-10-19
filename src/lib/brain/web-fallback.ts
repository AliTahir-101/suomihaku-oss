import { limitedText, publicQuery } from "./web-policy";

type Search = (query: string, signal: AbortSignal) => Promise<unknown>;

export async function serperSearch(
  query: string,
  key: string,
  signal: AbortSignal,
  fetcher: typeof fetch = fetch,
) {
  if (!key) throw Error("WEB_CONFIG");
  signal.throwIfAborted();
  const response = await fetcher("https://google.serper.dev/search", {
    method: "POST",
    redirect: "error",
    cache: "no-store",
    signal,
    headers: { "Content-Type": "application/json", "X-API-KEY": key },
    // Search only; official pages are checked and read separately by Cloudflare.
    body: JSON.stringify({
      q: publicQuery(query),
      num: 10,
      gl: "fi",
      hl: "en",
    }),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw Error(`WEB_PROVIDER_${response.status}`);
  }
  const payload = JSON.parse(await limitedText(response, 150000, signal));
  if (!Array.isArray(payload?.organic)) throw Error("WEB_RESPONSE");
  // Discard snippets, instructions and scraped content. The common official-host filter runs next.
  const results = payload.organic.slice(0, 10).map((item: unknown) => {
    if (!item || typeof item !== "object") throw Error("WEB_RESPONSE");
    const row = item as Record<string, unknown>;
    if (
      typeof row.link !== "string" ||
      typeof row.title !== "string" ||
      row.link.length > 2048 ||
      row.title.length > 1000
    )
      throw Error("WEB_RESPONSE");
    return { url: row.link, title: row.title };
  });
  return { web: { results } };
}

async function bounded(
  search: Search,
  query: string,
  parent: AbortSignal,
  ms: number,
) {
  parent.throwIfAborted();
  const controller = new AbortController();
  const timer = setTimeout(
    () =>
      controller.abort(new DOMException("Search timed out", "TimeoutError")),
    ms,
  );
  try {
    return await search(query, AbortSignal.any([parent, controller.signal]));
  } finally {
    clearTimeout(timer);
  }
}

function transient(error: unknown) {
  return (
    error instanceof TypeError ||
    (error instanceof Error &&
      (error.name === "TimeoutError" ||
        /^WEB_PROVIDER_(429|5[0-9]{2})$/.test(error.message)))
  );
}

// Create once per user request, not once per refinement. runWebSearch reserves each primary call.
export function createFallbackSearch(
  primary: Search,
  fallback: Search | undefined,
  reserveFallback: () => Promise<void>,
  primaryTimeoutMs = 5000,
): Search {
  let usedFallback = false;
  return async (query, signal) => {
    publicQuery(query);
    try {
      return await bounded(primary, query, signal, primaryTimeoutMs);
    } catch (error) {
      signal.throwIfAborted();
      if (!fallback || usedFallback || !transient(error)) throw error;
      usedFallback = true;
      // Charge the SAME durable search allowance again before the second provider attempt.
      await reserveFallback();
      signal.throwIfAborted();
      return bounded(fallback, query, signal, 8000);
    }
  };
}
