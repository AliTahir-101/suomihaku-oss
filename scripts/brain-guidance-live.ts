import { readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
Object.assign(process.env, parseEnv(readFileSync(".env.local", "utf8")));
if (
  process.env.APP_ENV !== "local" ||
  process.env.BRAIN_CHAT_PROVIDER !== "ollama"
)
  throw Error("LOCAL_ONLY");
const { maybeOfficialWeb } = await import("../src/lib/brain/web-pilot");
const result = await maybeOfficialWeb(
  [
    {
      role: "user",
      content:
        "do i need to subscribe for yel if my annual salary is 10k euros?",
    },
  ],
  "en",
  AbortSignal.timeout(25000),
  true,
);
writeFileSync(
  "artifacts/brain-guidance-live.json",
  JSON.stringify(result, null, 2),
);
console.log(
  JSON.stringify({
    sources: result?.sources.length,
    markdown: result?.markdown,
  }),
);
