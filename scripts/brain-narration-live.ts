import { readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
Object.assign(process.env, parseEnv(readFileSync(".env.local", "utf8")));
const { maybeOfficialWeb } = await import("../src/lib/brain/web-pilot");
const output = [];
for (const question of [
  "How can I get a Kela card?",
  "How do I request a tax card?",
]) {
  const answer = await maybeOfficialWeb(
    [{ role: "user", content: question }],
    "en",
    AbortSignal.timeout(25000),
    true,
  );
  const row = { question, answer };
  output.push(row);
  console.log(JSON.stringify(row));
}
writeFileSync(
  "artifacts/brain-narration-live.json",
  JSON.stringify(output, null, 2),
);
