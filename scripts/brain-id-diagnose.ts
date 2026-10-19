import { readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
Object.assign(process.env, parseEnv(readFileSync(".env.local", "utf8")));
if (process.env.APP_ENV !== "local") throw Error("LOCAL_ONLY");
const { planOfficialWeb } = await import("../src/lib/brain/web-planner");
const { runWebSearch } = await import("../src/lib/brain/web-search");
const { serperSearch, createFallbackSearch } =
  await import("../src/lib/brain/web-fallback");
const { braveSearch } = await import("../src/lib/brain/web-search");
const { cloudflareBrowserRead } = await import("../src/lib/brain/web-browser");
const { reserveWebSearch } = await import("../src/lib/brain/web-budget");
const messages = [
  {
    role: "user" as const,
    content: "what things i need before applying for finland id card?",
  },
];
const signal = AbortSignal.timeout(60000);
const plan = await planOfficialWeb(messages, signal, true);
console.log(JSON.stringify({ plan }));
const search = createFallbackSearch(
  (q, s) => serperSearch(q, process.env.SERPER_API_KEY!, s),
  (q, s) => braveSearch(q, process.env.BRAVE_SEARCH_API_KEY!, s),
  reserveWebSearch,
);
const rows = await runWebSearch(plan, signal, {
  reserve: reserveWebSearch,
  search: async (q, s) => {
    const raw = await search(q, s);
    console.log(JSON.stringify({ query: q, results: raw }));
    return raw;
  },
  read: async (url, s) => {
    try {
      const page = await cloudflareBrowserRead(
        url,
        process.env.CLOUDFLARE_BROWSER_ACCOUNT_ID!,
        process.env.CLOUDFLARE_BROWSER_API_TOKEN!,
        s,
        () => reserveWebSearch("browser"),
      );
      writeFileSync(
        "artifacts/brain-id-page-" + Date.now() + ".json",
        JSON.stringify(page),
      );
      console.log(
        JSON.stringify({ url, status: "read", bytes: page.html.length }),
      );
      return page;
    } catch (e) {
      console.log(
        JSON.stringify({
          url,
          error: e instanceof Error ? e.message : "failed",
        }),
      );
      throw e;
    }
  },
});
console.log(
  JSON.stringify({
    evidence: rows.map((r) => ({ url: r.url, quote: r.quote })),
  }),
);

writeFileSync(
  "artifacts/brain-id-evidence.json",
  JSON.stringify({ plan, rows, messages }),
);
