import { refreshDiagnostics } from "../refresh-diagnostics";
import { boundedBody } from "../auth-policy";
import { ptvQuery } from "./contract";
import { type PtvWorkBudget, ptvResponseBytes } from "./work-budget";
export function ptvTransport(
  key: string,
  reserve: () => Promise<void>,
  deadline: number,
  fetcher: typeof fetch = fetch,
  query: (page: number) => URL = ptvQuery,
  budget?: PtvWorkBudget,
) {
  if (!key || /[\r\n]/.test(key)) throw Error("PTV_KEY_MISSING");
  let requests = 0,
    bytes = 0;
  return async (page: number): Promise<unknown> => {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (++requests > 24 || Date.now() >= deadline)
        throw Error("PTV_RUN_BUDGET");
      await reserve();
      budget?.beforeRequest();
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw Error("PTV_RUN_BUDGET");
      let response: Response;
      try {
        response = await fetcher(query(page), {
          headers: { "x-api-key": key, Accept: "application/json" },
          redirect: "manual",
          cache: "no-store",
          signal: AbortSignal.timeout(Math.min(15000, remaining)),
        });
      } catch (error) {
        console.error(
          JSON.stringify({
            event: "ptv-network-error",
            ...refreshDiagnostics(error),
          }),
        );
        if (attempt === 2) throw Error("PTV_NETWORK", { cause: error });
        continue;
      }
      if (response.ok) {
        const raw = await boundedBody(response, ptvResponseBytes);
        budget?.received(new TextEncoder().encode(raw).length);
        bytes += new TextEncoder().encode(raw).length;
        if (bytes > 12 * 1024 * 1024) throw Error("PTV_BYTE_BUDGET");
        return JSON.parse(raw);
      }
      const retry = response.headers.get("retry-after");
      await response.body?.cancel();
      if (response.status === 401 || response.status === 403)
        throw Error("PTV_AUTH");
      if (response.status !== 429 && response.status < 500)
        throw Error("PTV_HTTP");
      if (attempt === 2) throw Error("PTV_RETRY_EXHAUSTED");
      const delay = retry
        ? /^\d+$/.test(retry)
          ? Number(retry) * 1000
          : Date.parse(retry) - Date.now()
        : 1000 * (attempt + 1) + Math.floor(Math.random() * 250);
      if (
        !Number.isFinite(delay) ||
        Date.now() + Math.max(0, delay) >= deadline
      )
        throw Error("PTV_DEFERRED");
      await new Promise((r) => setTimeout(r, Math.max(0, delay)));
    }
    throw Error("PTV_RETRY_EXHAUSTED");
  };
}
