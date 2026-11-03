import { refreshDiagnostics } from "../refresh-diagnostics";
import { boundedBody } from "../auth-policy";
import { parseStatFin } from "./parse";
import { endpoint } from "./catalogue";
export function transport(
  reserve: () => Promise<void>,
  deadline: number,
  fetcher: typeof fetch = fetch,
  table:
    | "11ra"
    | "11rm"
    | "11a9"
    | "11rp"
    | "11rq"
    | "115x"
    | "15fa"
    | "13h4"
    | "12qh"
    | "15fc" = "11ra",
) {
  let requests = 0;
  return async (query?: unknown): Promise<unknown> => {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (++requests > (table === "11rm" ? 24 : 12) || Date.now() >= deadline)
        throw new Error("RUN_BUDGET");
      await reserve();
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new Error("RUN_BUDGET");
      let response: Response;
      try {
        response = await fetcher(
          table === "13h4" || table === "12qh"
            ? `https://pxdata.stat.fi/PxWeb/api/v1/en/StatFin/${table === "13h4" ? "rpk" : "ton"}/${table}.px`
            : table === "115x"
              ? "https://pxdata.stat.fi/PxWeb/api/v1/en/StatFin/tyokay/115x.px"
              : ["15fa", "15fc"].includes(table)
                ? `https://pxdata.stat.fi/PxWeb/api/v1/en/StatFin/asvu/${table}.px`
                : table === "11a9"
                  ? "https://pxdata.stat.fi/PxWeb/api/v1/en/StatFin/muutl/11a9.px"
                  : endpoint.replace("11ra.px", table + ".px"),
          {
            method: query ? "POST" : "GET",
            redirect: "manual",
            cache: "no-store",
            headers: query ? { "Content-Type": "application/json" } : undefined,
            body: query ? JSON.stringify(query) : undefined,
            signal: AbortSignal.timeout(Math.min(15000, remaining)),
          },
        );
      } catch (error) {
        console.error(
          JSON.stringify({
            event: "statfin-network-error",
            ...refreshDiagnostics(error),
          }),
        );
        if (attempt === 2) throw new Error("SOURCE_NETWORK", { cause: error });
        continue;
      }
      if (response.ok)
        return parseStatFin(
          await boundedBody(response, 2 * 1024 * 1024),
        ) as unknown;
      const retry = response.headers.get("retry-after");
      await response.body?.cancel();
      if (response.status !== 429 && response.status < 500)
        throw new Error("SOURCE_HTTP");
      if (attempt === 2) throw new Error("SOURCE_RETRY_EXHAUSTED");
      const delay = retry
        ? /^\d+$/.test(retry)
          ? Number(retry) * 1000
          : Date.parse(retry) - Date.now()
        : 1000 * (attempt + 1) + Math.floor(Math.random() * 250);
      if (
        !Number.isFinite(delay) ||
        Date.now() + Math.max(0, delay) >= deadline
      )
        throw new Error("SOURCE_DEFERRED");
      await new Promise((resolve) => setTimeout(resolve, Math.max(0, delay)));
    }
    throw new Error("SOURCE_RETRY_EXHAUSTED");
  };
}
