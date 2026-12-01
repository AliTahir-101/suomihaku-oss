import type { BrainLanguage } from "./answer";
import type { ChatResult } from "./chat-result";
import type { OfficialSearchEvidence } from "./official-search";
import { officialSearchConfig } from "./official-search-config";

export function officialSearchCopy(
  language: BrainLanguage,
  env: Record<string, string | undefined> = process.env,
) {
  const source =
    officialSearchConfig(env)?.sourceName ??
    env.OFFICIAL_SEARCH_SOURCE_NAME?.trim() ??
    "Official search";
  return {
    en: {
      title: `Guidance from ${source}`,
      intro:
        "These official pages may help. This pilot shows short original excerpts, not a personal assessment. Read the full guidance before acting.",
      quote: `Original quotation — ${source}`,
      date: "Date reported by search (not a validity date)",
      checked: "Retrieved",
      unknown: "Not provided",
      absent:
        "A reliable excerpt was unavailable. Open the source for the full guidance.",
      empty: `I could not retrieve suitable current guidance from ${source}. Please check the official source directly; I cannot confirm the answer from the available evidence.`,
      personal: `I can find general guidance from ${source}, but cannot calculate your personal case or decide your individual situation. Please ask about a general topic without personal details.`,
    },
    fi: {
      title: `Ohjeita lähteestä ${source}`,
      intro:
        "Näistä virallisista sivuista voi olla apua. Pilotti näyttää lyhyitä alkuperäisiä lainauksia, ei henkilökohtaista neuvontaa. Lue koko ohje ennen toimimista.",
      quote: `Alkuperäinen lainaus — ${source}`,
      date: "Haun ilmoittama päivämäärä (ei voimassaolopäivä)",
      checked: "Haettu",
      unknown: "Ei ilmoitettu",
      absent:
        "Luotettavaa lainausta ei ollut saatavilla. Avaa lähde ja lue koko ohje.",
      empty: `Sopivaa ajantasaista ohjetta lähteestä ${source} ei voitu hakea. Tarkista virallinen lähde; aineisto ei riitä vastauksen varmistamiseen.`,
      personal: `Voin etsiä yleisiä ohjeita lähteestä ${source}, mutta en ratkaista yksittäistä tapaustasi. Kysy yleisestä aiheesta ilman henkilötietoja.`,
    },
    sv: {
      title: `Anvisningar från ${source}`,
      intro:
        "Dessa officiella sidor kan vara till hjälp. Piloten visar korta originalcitat, inte personlig rådgivning. Läs hela anvisningen innan du agerar.",
      quote: `Originalcitat — ${source}`,
      date: "Datum från sökningen (inte ett giltighetsdatum)",
      checked: "Hämtat",
      unknown: "Inte angivet",
      absent:
        "Ett tillförlitligt citat saknas. Öppna källan för hela anvisningen.",
      empty: `Det gick inte att hämta lämpliga aktuella anvisningar från ${source}. Kontrollera den officiella källan; underlaget räcker inte för att bekräfta svaret.`,
      personal: `Jag kan hitta allmänna anvisningar från ${source}, men inte avgöra ditt enskilda fall. Fråga om ett allmänt ämne utan personuppgifter.`,
    },
    ru: {
      title: `Инструкции источника ${source}`,
      intro:
        "Эти официальные страницы могут помочь. Пилот показывает короткие цитаты из оригинала, а не индивидуальную консультацию. Перед принятием решений прочитайте полную инструкцию.",
      quote: `Цитата из оригинала — ${source}`,
      date: "Дата из поиска (не дата действия инструкции)",
      checked: "Получено",
      unknown: "Не указана",
      absent:
        "Надёжная цитата недоступна. Откройте источник, чтобы прочитать полную инструкцию.",
      empty: `Не удалось получить подходящие актуальные инструкции из источника ${source}. Проверьте официальный источник: имеющихся данных недостаточно для подтверждения ответа.`,
      personal: `Я могу найти общие инструкции источника ${source}, но не могу решить индивидуальный случай. Задайте общий вопрос без персональных данных.`,
    },
  }[language];
}

function escape(value: string) {
  return value.replace(/[\\`*_[\]<>#|~]/g, "\\$&");
}

export function officialSearchAnswer(
  evidence: OfficialSearchEvidence[],
  language: BrainLanguage,
  personal = false,
  env: Record<string, string | undefined> = process.env,
): ChatResult {
  const c = officialSearchCopy(language, env);
  if (personal || !evidence.length)
    return { markdown: personal ? c.personal : c.empty, sources: [] };
  return {
    markdown:
      `## ${c.title}\n\n${c.intro}\n\n` +
      evidence
        .map(
          (s, i) =>
            `### ${escape(s.title)}\n\n${s.quote ? `${c.quote}:\n\n> ${escape(s.quote)}` : c.absent} [${i + 1}](#source-${i + 1})\n\n${c.date}: **${s.date ?? c.unknown}** · ${c.checked}: **${s.retrievedAt.slice(0, 10)}**`,
        )
        .join("\n\n"),
    sources: evidence.map((s) => ({
      url: s.url,
      version: `official-search-${s.id}`,
      period: s.date ?? c.unknown,
      retrievedAt: s.retrievedAt,
    })),
  };
}
