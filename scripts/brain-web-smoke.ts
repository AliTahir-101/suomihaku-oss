import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
Object.assign(process.env, parseEnv(readFileSync(".env.local", "utf8")));
async function main() {
  const { reserveWebSearch } = await import("../src/lib/brain/web-budget");
  const { braveSearch } = await import("../src/lib/brain/web-search");
  const { officialHits } = await import("../src/lib/brain/web-policy");
  const { cloudflareBrowserRead } =
    await import("../src/lib/brain/web-browser");
  const signal = AbortSignal.timeout(30000);
  await reserveWebSearch();
  const hits = officialHits(
    await braveSearch(
      "Kela card how to apply",
      process.env.BRAVE_SEARCH_API_KEY!,
      signal,
    ),
  );
  console.log(JSON.stringify({ stage: "brave", officialResults: hits.length }));
  const hit = hits.find((h) => new URL(h.url).hostname.endsWith("kela.fi"));
  if (!hit) throw Error("NO_KELA_RESULT");
  const page = await cloudflareBrowserRead(
    hit.url,
    process.env.CLOUDFLARE_BROWSER_ACCOUNT_ID!,
    process.env.CLOUDFLARE_BROWSER_API_TOKEN!,
    signal,
    () => reserveWebSearch("browser"),
  );
  console.log(
    JSON.stringify({
      stage: "cloudflare",
      url: page.url,
      htmlCharacters: page.html.length,
    }),
  );
}
main().catch((e) => {
  console.error({
    stage: "failed",
    code: /^[A-Z_0-9]+$/.test(e.message) ? e.message : e.name,
  });
  process.exitCode = 1;
});
