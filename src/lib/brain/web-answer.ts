import type { BrainLanguage } from "./answer";
import type { ChatResult } from "./chat-result";
import type { WebEvidence } from "./web-search";
import { publisher } from "./web-policy";
export const webCopy = {
  en: {
    narrationFailed:
      "I could not reliably paraphrase this guidance. Here are the original source passages instead.",
    throttled:
      "The search provider is currently limiting requests. Please try again later. Statistics are still available.",
    budget:
      "The web-search pilot has reached its request allowance. Statistics and published service searches remain available.",
    provider:
      "The web-search provider could not complete this request. Please try again shortly. This does not mean your question is unsupported.",
    clarify:
      "Which authority or service do you mean? For example, do you mean DVV (the Digital and Population Data Services Agency), or something else?",
    partial:
      "This is only part of the guidance. I have not verified a complete checklist of obligations. Requirements may depend on your circumstances; check the linked authority instructions.",
    databaseMissing:
      "I could not verify the database part of your question. The guidance below does not replace that missing information.",
    title: "What to do",
    intro:
      "The following instructions come directly from the linked authority. Check the full guidance for conditions that apply to you.",
    quote: "Original quotation",
    missing:
      "I found an official page, but could not verify a passage answering your question. Please open the source.",
    empty:
      "I could not verify an official source that answers this question. I do not have enough evidence to give instructions.",
    date: "Page date: not verified",
    retrieved: "Retrieved",
    config:
      "The admin web-search pilot is not connected yet. Brave and Cloudflare Browser Rendering credentials are required.",
    limited:
      "The web-search pilot is temporarily unavailable or its request allowance is used up. I cannot verify fresh guidance right now.",
    personal:
      "I can help find official guidance and contact details, but cannot decide your personal eligibility, tax amount, diagnosis or legal outcome.",
  },
  fi: {
    narrationFailed:
      "En pystynyt selittämään ohjetta luotettavasti omin sanoin. Tässä ovat alkuperäiset lähdekatkelmat.",
    throttled:
      "Hakupalvelu rajoittaa parhaillaan pyyntöjä. Yritä myöhemmin uudelleen. Tilastot ovat edelleen käytettävissä.",
    budget:
      "Verkkohakupilotin hakuraja on täynnä. Tilastot ja julkaistujen palvelujen haku ovat edelleen käytettävissä.",
    provider:
      "Verkkohakupalvelu ei voinut suorittaa pyyntöä. Yritä pian uudelleen. Tämä ei tarkoita, ettei kysymystäsi tueta.",
    clarify:
      "Mitä viranomaista tai palvelua tarkoitat? Tarkoitatko esimerkiksi Digi- ja väestötietovirastoa (DVV) vai jotain muuta?",
    partial:
      "Tämä on vain osa ohjeista. En ole varmistanut kattavaa luetteloa velvollisuuksista. Vaatimukset voivat riippua tilanteestasi; tarkista linkitetyt viranomaisohjeet.",
    databaseMissing:
      "En voinut varmistaa kysymyksen tietokantaosuutta. Alla olevat ohjeet eivät korvaa puuttuvia tietoja.",
    title: "Viralliset ohjeet",
    intro:
      "Tässä on aiheeseen liittyviä alkuperäisiä lainauksia virallisista lähteistä. Tarkista koko ohje ja ehdot ennen hakemista. Lähdeteksti näytetään alkuperäisellä kielellä.",
    quote: "Alkuperäinen lainaus",
    missing:
      "Löysin virallisen sivun, mutta en voinut varmistaa kysymykseesi vastaavaa kohtaa. Avaa lähde.",
    empty:
      "En löytänyt varmennettua virallista lähdettä, joka vastaisi kysymykseen. Tietoa ei ole riittävästi ohjeiden antamiseen.",
    date: "Sivun päivämäärä: ei varmennettu",
    retrieved: "Haettu",
    config:
      "Ylläpidon verkkohakupilottia ei ole vielä yhdistetty. Tarvitaan Brave API -avain ja paikallinen Cloudflare-hakija.",
    limited:
      "Verkkohakupilotti ei ole tilapäisesti käytettävissä tai sen hakuraja on täynnä. En voi nyt varmistaa ajantasaisia ohjeita.",
    personal:
      "Voin etsiä virallisia ohjeita ja yhteystietoja, mutta en ratkaista henkilökohtaista etuusoikeutta, veron määrää, diagnoosia tai oikeudellista lopputulosta.",
  },
  sv: {
    narrationFailed:
      "Jag kunde inte återge vägledningen tillförlitligt med egna ord. Här är originalutdragen i stället.",
    throttled:
      "Söktjänsten begränsar för närvarande antalet anrop. Försök igen senare. Statistiken är fortfarande tillgänglig.",
    budget:
      "Webbsökpiloten har nått sin anropsgräns. Statistik och sökning efter publicerade tjänster är fortfarande tillgängliga.",
    provider:
      "Webbsöktjänsten kunde inte slutföra begäran. Försök igen om en stund. Det betyder inte att din fråga saknar stöd.",
    clarify:
      "Vilken myndighet eller tjänst menar du? Menar du till exempel Myndigheten för digitalisering och befolkningsdata (DVV), eller något annat?",
    partial:
      "Detta är bara en del av vägledningen. Jag har inte verifierat en fullständig lista över skyldigheter. Kraven kan bero på din situation; kontrollera myndighetens länkade anvisningar.",
    databaseMissing:
      "Jag kunde inte verifiera databasdelen av frågan. Vägledningen nedan ersätter inte den information som saknas.",
    title: "Officiella anvisningar",
    intro:
      "Här är relevanta originalcitat från officiella källor. Kontrollera hela anvisningen och villkoren innan du ansöker. Källtexten visas på originalspråket.",
    quote: "Originalcitat",
    missing:
      "Jag hittade en officiell sida, men kunde inte verifiera ett avsnitt som besvarar frågan. Öppna källan.",
    empty:
      "Jag kunde inte verifiera en officiell källa som besvarar frågan. Underlaget räcker inte för att ge anvisningar.",
    date: "Sidans datum: inte verifierat",
    retrieved: "Hämtat",
    config:
      "Administratörens webbsökpilot är inte ansluten ännu. En Brave API-nyckel och den lokala Cloudflare-hämtaren behövs.",
    limited:
      "Webbsökpiloten är tillfälligt otillgänglig eller har nått sin sökgräns. Jag kan inte verifiera aktuell vägledning nu.",
    personal:
      "Jag kan hitta officiella anvisningar och kontaktuppgifter, men inte avgöra personlig rätt till förmåner, skattebelopp, diagnos eller rättsligt utfall.",
  },
  ru: {
    narrationFailed:
      "Не удалось надёжно изложить рекомендации своими словами. Ниже приведены оригинальные выдержки из источников.",
    throttled:
      "Поисковый сервис сейчас ограничивает запросы. Попробуйте позже. Статистика по-прежнему доступна.",
    budget:
      "Лимит запросов веб-поиска исчерпан. Статистика и поиск опубликованных услуг по-прежнему доступны.",
    provider:
      "Сервис веб-поиска не смог выполнить запрос. Попробуйте чуть позже. Это не означает, что ваш вопрос не поддерживается.",
    clarify:
      "Какое ведомство или услугу вы имеете в виду? Например, DVV (Агентство цифровой информации и учёта населения) или что-то другое?",
    partial:
      "Это лишь часть инструкций. Полный список обязанностей не проверен. Требования могут зависеть от вашей ситуации; проверьте инструкции ведомства по ссылкам.",
    databaseMissing:
      "Не удалось проверить часть вопроса, относящуюся к базе данных. Инструкции ниже не заменяют отсутствующие сведения.",
    title: "Официальные инструкции",
    intro:
      "Ниже приведены подходящие цитаты из официальных источников. Перед подачей заявления прочитайте полные инструкции и условия. Текст источника показан на языке оригинала.",
    quote: "Цитата из оригинала",
    missing:
      "Найдена официальная страница, но подтвердить фрагмент, отвечающий на вопрос, не удалось. Откройте источник.",
    empty:
      "Не удалось подтвердить официальный источник, отвечающий на этот вопрос. Недостаточно данных для предоставления инструкций.",
    date: "Дата страницы: не подтверждена",
    retrieved: "Получено",
    config:
      "Поиск для администратора ещё не подключён. Нужны ключ Brave API и локальный обработчик Cloudflare.",
    limited:
      "Веб-поиск временно недоступен или лимит запросов исчерпан. Сейчас я не могу проверить актуальные инструкции.",
    personal:
      "Я могу найти официальные инструкции и контакты, но не могу определить ваше право на пособие, сумму налога, диагноз или юридический исход.",
  },
} as const;
const escape = (s: string) =>
  s.replace(/[\\`*_[\]<>#|~]/g, "\\$&").replace(/[\r\n]+/g, " ");
export function webAnswer(
  rows: WebEvidence[],
  language: BrainLanguage,
  overview = false,
): ChatResult {
  const c = webCopy[language];
  rows = rows.filter((r) => !!r.quote && r.savedState !== "stale");
  if (!rows.length) return { markdown: c.empty, sources: [] };
  return {
    markdown:
      `## ${c.title}\n\n${overview ? c.partial : c.intro}\n\n` +
      rows
        .map(
          (r, i) =>
            `${i + 1}. **${escape(publisher(r.url))}**\n\n   > ${escape(r.quote!)} [${i + 1}](#source-${i + 1})`,
        )
        .join("\n\n"),
    sources: rows.map((r) => ({
      url: r.url,
      version: "web-pilot",
      period: c.date,
      retrievedAt: r.retrievedAt,
    })),
  };
}
export function combineAnswers(
  first: ChatResult,
  second: ChatResult,
): ChatResult {
  const offset = first.sources.length;
  const shifted = second.markdown.replace(
    /\[(\d+)\]\(#source-(\d+)\)/g,
    (_, label, id) =>
      `[${Number(label) + offset}](#source-${Number(id) + offset})`,
  );
  return {
    markdown: first.markdown + "\n\n" + shifted,
    sources: [...first.sources, ...second.sources],
    memory: first.memory,
    ...(first.tables?.length || second.tables?.length
      ? { tables: [...(first.tables ?? []), ...(second.tables ?? [])] }
      : {}),
  };
}
