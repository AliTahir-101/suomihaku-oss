import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { parseEnv } from "node:util";
Object.assign(process.env, parseEnv(readFileSync(".env.local", "utf8")));
if (
  process.env.APP_ENV !== "local" ||
  process.env.BRAIN_CHAT_PROVIDER !== "ollama"
)
  throw Error("LOCAL_ONLY");
const { cloudflareBrowserRead } = await import("../src/lib/brain/web-browser");
const { reserveWebSearch } = await import("../src/lib/brain/web-budget");
const { guidanceContext } = await import("../src/lib/brain/web-sections");
const { narratedWebAnswer } = await import("../src/lib/brain/web-narrator");
const { structuredChat } = await import("../src/lib/brain/chat-provider");
const path = "artifacts/brain-yel-page.json";
const url =
  "https://www.suomi.fi/company/starting-a-business/establishing-a-company-in-finland/guide/insurance-for-entrepreneurs/the-self-employed-persons-pension-insurance";
const page = existsSync(path)
  ? JSON.parse(readFileSync(path, "utf8"))
  : await cloudflareBrowserRead(
      url,
      process.env.CLOUDFLARE_BROWSER_ACCOUNT_ID!,
      process.env.CLOUDFLARE_BROWSER_API_TOKEN!,
      AbortSignal.timeout(15000),
      () => reserveWebSearch("browser"),
    );
writeFileSync(path, JSON.stringify(page));
const passages = guidanceContext(page.html, [
  "YEL",
  "insurance",
  "salary",
  "requirements",
]);
console.log(JSON.stringify({ passages }));
for (const [language, q] of [
  ["en", "Do I need YEL if my annual salary is 10k euros?"],
  ["fi", "Tarvitsenko YEL-vakuutuksen, jos vuosipalkkani on 10000 euroa?"],
  ["sv", "Behöver jag YEL om min årslön är 10000 euro?"],
  ["ru", "Нужна ли мне страховка YEL, если годовая зарплата 10000 евро?"],
] as const) {
  if (process.argv.includes("--en") && language !== "en") continue;
  const answer = await narratedWebAnswer(
    [
      {
        url,
        title: "Self-employed pension insurance",
        quote: passages[0],
        passages,
        retrievedAt: page.retrievedAt,
        sourceUpdatedAt: null,
      },
    ],
    [{ role: "user", content: q }],
    {
      route: "web",
      query: "YEL insurance requirements",
      terms: ["YEL", "insurance"],
      action: false,
      statisticsQuestion: "",
    },
    language,
    AbortSignal.timeout(45000),
    true,
    async (...args) => {
      const raw = await structuredChat(...args);
      console.log(JSON.stringify({ language, raw }));
      return raw;
    },
  );
  console.log(JSON.stringify({ language, answer }));
}
