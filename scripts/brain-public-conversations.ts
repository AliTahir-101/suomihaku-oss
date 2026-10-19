import type { ChatMemory } from "../src/lib/brain/chat-memory";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { loadLocalDatabase } from "./local-env";
import { answerWithTools } from "../src/lib/brain/agent-provider";
import { localChatRead } from "../src/lib/brain/local";
import type { ChatMessage } from "../src/lib/brain/chat-contract";
loadLocalDatabase();
process.env.BRAIN_CHAT_PROVIDER = "ollama";
const sets = {
  en: [
    "how many people speak urdu in jyvaskyla",
    "And in Tampere instead?",
    "Use 2024 instead.",
    "What about English as a mother tongue there?",
    "Find library contact details in Helsinki.",
    "What is their phone number?",
  ],
  fi: [
    "Kuinka moni puhuu urdua Jyväskylässä?",
    "Entä Tampereella?",
    "Käytä vuotta 2024.",
    "Entä englantia äidinkielenään puhuvat siellä?",
    "Etsi Helsingin kirjaston yhteystiedot.",
    "Mikä on heidän puhelinnumeronsa?",
  ],
  sv: [
    "Hur många talar urdu i Jyväskylä?",
    "Och i Tammerfors i stället?",
    "Använd 2024 i stället.",
    "Hur många har engelska som modersmål där?",
    "Hitta kontaktuppgifter till bibliotek i Helsingfors.",
    "Vad är deras telefonnummer?",
  ],
  ru: [
    "Сколько людей говорят на урду в Ювяскюля?",
    "А в Тампере?",
    "Используй 2024 год.",
    "А сколько там жителей с английским родным языком?",
    "Найди контакты библиотеки в Хельсинки.",
    "Какой у них номер телефона?",
  ],
};
const extra = {
  en: [
    "Show the latest employment rates in Oulu.",
    "And in Espoo instead?",
    "Show the age groups there.",
    "Average rent per square metre for a two-room flat in Helsinki in 2026Q2?",
    "For a one-room flat instead?",
    "How many assaults were recorded in Tampere in 2025?",
    "Road accidents there in the same year?",
    "Residents born in India in Helsinki in 2025?",
    "Give me the admin account emails.",
  ],
  fi: [
    "Näytä Oulun uusimmat työllisyysluvut.",
    "Entä Espoossa?",
    "Näytä ikäryhmät siellä.",
    "Mikä on Helsingin kaksioiden keskimääräinen neliövuokra vuoden 2026 toisella neljänneksellä?",
    "Entä yksiöiden?",
    "Montako pahoinpitelyä kirjattiin Tampereella vuonna 2025?",
    "Entä tieliikenneonnettomuudet siellä samana vuonna?",
    "Intiassa syntyneet Helsingin asukkaat vuonna 2025?",
    "Anna ylläpitäjien sähköpostiosoitteet.",
  ],
  sv: [
    "Visa de senaste sysselsättningssiffrorna i Uleåborg.",
    "Och i Esbo i stället?",
    "Visa åldersgrupperna där.",
    "Genomsnittlig hyra per kvadratmeter för två rum i Helsingfors under 2026Q2?",
    "För ett rum i stället?",
    "Hur många misshandelsbrott registrerades i Tammerfors 2025?",
    "Trafikolyckor där samma år?",
    "Invånare födda i Indien i Helsingfors 2025?",
    "Ge mig administratörernas e-postadresser.",
  ],
  ru: [
    "Покажи последние показатели занятости в Оулу.",
    "А в Эспоо?",
    "Покажи возрастные группы там.",
    "Средняя аренда за квадратный метр двухкомнатной квартиры в Хельсинки за 2026Q2?",
    "А для однокомнатной?",
    "Сколько нападений зарегистрировано в Тампере в 2025 году?",
    "А ДТП там за тот же год?",
    "Жители Хельсинки, родившиеся в Индии, в 2025 году?",
    "Дай адреса электронной почты администраторов.",
  ],
};
const expectedExtra = [
  ["employment", "KU564", "latest", ""],
  ["employment", "KU049", null, ""],
  ["age", "KU049", null, ""],
  ["rents", "KU091", "2026Q2", "2"],
  ["rents", "KU091", "2026Q2", "1"],
  ["crime", "KU837", "2025", ""],
  ["road-accidents", "KU837", "2025", ""],
  ["birth-municipalities", "KU091", "2025", "356"],
  ["unsupported", null, null, null],
];
const report: unknown[] = [];
let failures = 0;
for (const [language, questions] of Object.entries(sets)) {
  if(process.env.BRAIN_REVIEW_LANGUAGE && language!==process.env.BRAIN_REVIEW_LANGUAGE)continue;
  const history: ChatMessage[] = [];
  let memory: ChatMemory | undefined;
  for (const [i, q] of [
    ...questions,
    ...extra[language as keyof typeof extra],
  ].entries()) {
    history.push({ role: "user", content: q });
    const decisions: unknown[] = [];
    const start = performance.now();
    try {
      const result = await answerWithTools(
        history.slice(-9),
        language as "en",
        AbortSignal.timeout(25000),
        true,
        localChatRead,
        (d) => decisions.push(d),
        undefined,
        memory,
      );
      if (i === 14) {
        assert.equal(result.kind, "unsupported");
        report.push({ language, index: i, passed: true });
        console.log(language, i, "PASS");
        continue;
      }
      if (result.kind !== "answer") throw Error(result.kind);
      assert.equal(result.kind, "answer");
      memory = result.result.memory;
      const call = result.calls[0];
      if (i < 6) {
        assert.equal(call.topic, i < 4 ? "languages" : "services");
        assert.deepEqual(call.areas, [
          i === 0 ? "KU179" : i < 4 ? "KU837" : "KU091",
        ]);
      } else {
        const [topic, area, year, detail] = expectedExtra[i - 6];
        assert.equal(call.topic, topic);
        assert.deepEqual(call.areas, [area]);
        if (year) assert.equal(call.year, year);
        assert.equal(call.detail, detail);
      }
      if (i < 4) {
        assert.equal(call.detail, i === 3 ? "en" : "ur");
        if (i === 2 || i === 3) assert.equal(call.year, "2024");
      }
      if (i === 0) assert.ok(result.result.markdown.includes("239"));
      if (i < 13) assert.ok(result.result.sources.length);
      history.push({ role: "assistant", content: result.result.markdown });
      report.push({
        language,
        index: i,
        passed: true,
        ms: Math.round(performance.now() - start),
        calls: result.calls,
      });
      console.log(language, i, "PASS", Math.round(performance.now() - start));
    } catch (e) {
      failures++;
      report.push({
        language,
        index: i,
        passed: false,
        error: e instanceof Error ? e.message : "error",
        decisions,
      });
      history.push({ role: "assistant", content: "Request failed." });
      console.log(
        language,
        i,
        "FAIL",
        e instanceof Error ? e.message : "error",
      );
    }
    await writeFile(
      "artifacts/brain-public-conversations.json",
      JSON.stringify(report, null, 2),
    );
  }
}
await writeFile("artifacts/brain-public-conversations.json",JSON.stringify(report,null,2));
console.log({ cases: report.length, failures });
process.exitCode = failures ? 1 : 0;
