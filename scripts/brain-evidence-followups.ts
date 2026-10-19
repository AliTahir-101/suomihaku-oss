import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
Object.assign(process.env, parseEnv(readFileSync(".env.local", "utf8")));
if (
  process.env.APP_ENV !== "local" ||
  process.env.BRAIN_CHAT_PROVIDER !== "ollama"
)
  throw Error("LOCAL_ONLY");
const { structuredChat } = await import("../src/lib/brain/chat-provider");
const { narratedWebAnswer } = await import("../src/lib/brain/web-narrator");
for (const [language, first, next] of [
  [
    "en",
    "How do I get a tax card?",
    "I cannot use the online service. What can I do?",
  ],
  [
    "fi",
    "Miten saan verokortin?",
    "En voi käyttää verkkopalvelua. Mitä voin tehdä?",
  ],
  [
    "sv",
    "Hur får jag ett skattekort?",
    "Jag kan inte använda e-tjänsten. Vad kan jag göra?",
  ],
  [
    "ru",
    "Как получить налоговую карту?",
    "Я не могу использовать онлайн-сервис. Что делать?",
  ],
] as const) {
  const quote =
    "You can request a tax card in MyTax. If you cannot use MyTax, contact the Tax Administration for help.";
  const answer = await narratedWebAnswer(
    [
      {
        url: "https://official-search.example.test/en/individuals/tax_card/",
        title: "Tax card fixture",
        quote,
        passages: [quote],
        retrievedAt: "2026-10-17",
        sourceUpdatedAt: null,
      },
    ],
    [
      { role: "user", content: first },
      { role: "assistant", content: "You can request a tax card in MyTax." },
      { role: "user", content: next },
    ],
    {
      route: "web",
      query: "tax card help",
      terms: ["tax", "card"],
      action: true,
      statisticsQuestion: "",
      service: "tax card",
    },
    language,
    AbortSignal.timeout(25000),
    true,
    async (...args) => {
      try {
        const raw = await structuredChat(...args);
        console.log(JSON.stringify({ language, raw }));
        return raw;
      } catch (error) {
        console.log(
          JSON.stringify({
            language,
            error: error instanceof Error ? error.message : "failed",
          }),
        );
        throw error;
      }
    },
  );
  const passed =
    answer.markdown.startsWith(
      "## " +
        (
          {
            en: "Your next steps",
            fi: "Seuraavat vaiheet",
            sv: "Nästa steg",
            ru: "Следующие шаги",
          } as const
        )[language],
    ) && !answer.markdown.includes("> ");
  if (!passed) process.exitCode = 1;
  console.log(JSON.stringify({ language, passed, answer }));
}
