import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
Object.assign(process.env, parseEnv(readFileSync(".env.local", "utf8")));
if (
  process.env.APP_ENV !== "local" ||
  process.env.BRAIN_CHAT_PROVIDER !== "ollama"
)
  throw Error("LOCAL_ONLY");
const { narratedWebAnswer } = await import("../src/lib/brain/web-narrator");
const { narrationCopy } = await import("../src/lib/brain/web-narration");
const cases = [
  [
    "en",
    "I need a tax card",
    "Doing it online isn't an option for me. How else?",
    "tax card",
  ],
  [
    "fi",
    "Tarvitsen verokortin",
    "Verkossa asiointi ei onnistu. Onko muuta tapaa?",
    "tax card",
  ],
  [
    "en",
    "How can I apply for a Kela card?",
    "Different question: how do I report my new address?",
    "change of address",
  ],
  [
    "fi",
    "Miten haen Kela-korttia?",
    "Vaihdetaan aihetta: miten ilmoitan uuden osoitteeni?",
    "change of address",
  ],
  [
    "sv",
    "Hur ansöker jag om FPA-kort?",
    "En annan fråga: hur meddelar jag min nya adress?",
    "change of address",
  ],
  [
    "ru",
    "Как подать заявление на карту Kela?",
    "Другой вопрос: как сообщить о новом адресе?",
    "change of address",
  ],
] as const;
for (const [language, first, current, service] of cases) {
  const quote =
    service === "tax card"
      ? "You can request a tax card in MyTax. If you cannot use MyTax, contact the Tax Administration for help."
      : "You can submit a change of address online. If you cannot use the online service, use the paper notification form.";
  const url =
    service === "tax card"
      ? "https://official-search.example.test/en/individuals/tax_card/"
      : "https://www.suomi.fi/guides/change-address";
  const result = await narratedWebAnswer(
    [
      {
        url,
        title: service,
        quote,
        passages: [quote],
        retrievedAt: "2026-10-17",
        sourceUpdatedAt: null,
      },
    ],
    [
      { role: "user", content: first },
      {
        role: "assistant",
        content: "Please check the official application guidance.",
      },
      { role: "user", content: current },
    ],
    {
      route: "web",
      query: service,
      terms: service.split(" "),
      service,
      action: true,
      statisticsQuestion: "",
    },
    language,
    AbortSignal.timeout(30000),
    true,
  );
  const passed =
    result.markdown.startsWith("## " + narrationCopy[language].title) &&
    !(
      language === "fi" &&
      service === "tax card" &&
      /Verohallit|hakea verokorttia OmaVerosta/iu.test(result.markdown)
    );
  if (!passed) process.exitCode = 1;
  console.log(
    JSON.stringify({ language, current, passed, answer: result.markdown }),
  );
}
