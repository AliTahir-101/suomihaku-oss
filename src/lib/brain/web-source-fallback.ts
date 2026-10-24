import type { BrainLanguage } from "./answer";
import type { ChatResult } from "./chat-result";
import type { WebEvidence } from "./web-search";
import { publisher, sourcePolicy } from "./web-policy";
import { webCopy, combineAnswers } from "./web-answer";

export const sourceFallbackCopy = {
  en: {
    fetch:
      "I found relevant official pages, but could not read their contents. This may be due to access restrictions or a temporary fetch failure. You can open the sources below.",
    title: "Official sources to check",
    policy:
      "I found official sources. For these sources, I can show original excerpts and links, but cannot currently explain them in my own words. Excerpts stay in their original language and may not cover your whole question.",
    generation:
      "I found official sources, but could not finish preparing an answer. You can read them below or try again.",
    validation:
      "I found official sources, but could not verify that my draft answered your question accurately. I have not shown the unverified answer. Please check the sources below.",
    passage:
      "I found official pages, but could not extract a passage that answers your question. Please check the sources below.",
    quote: "Original excerpt",
  },
  fi: {
    fetch:
      "Löysin aiheeseen liittyviä virallisia sivuja, mutta en voinut lukea niiden sisältöä. Syynä voi olla käyttörajoitus tai tilapäinen hakuvirhe. Voit avata alla olevat lähteet.",
    title: "Tarkista viralliset lähteet",
    policy:
      "Löysin virallisia lähteitä. Voin näyttää näistä lähteistä alkuperäisiä katkelmia ja linkkejä, mutta en tällä hetkellä selittää niitä omin sanoin. Katkelmat ovat alkuperäisellä kielellä eivätkä välttämättä vastaa koko kysymykseesi.",
    generation:
      "Löysin virallisia lähteitä, mutta vastauksen laatiminen ei onnistunut. Voit lukea lähteet alta tai yrittää uudelleen.",
    validation:
      "Löysin virallisia lähteitä, mutta en voinut varmistaa, että vastausluonnokseni vastasi kysymykseesi oikein. Varmistamatonta vastausta ei näytetä. Tarkista alla olevat lähteet.",
    passage:
      "Löysin virallisia sivuja, mutta en saanut poimittua kysymykseesi vastaavaa katkelmaa. Tarkista alla olevat lähteet.",
    quote: "Alkuperäinen katkelma",
  },
  sv: {
    fetch:
      "Jag hittade relevanta officiella sidor, men kunde inte läsa innehållet. Det kan bero på åtkomstbegränsningar eller ett tillfälligt hämtningsfel. Du kan öppna källorna nedan.",
    title: "Officiella källor att kontrollera",
    policy:
      "Jag hittade officiella källor. För dessa källor kan jag visa originalutdrag och länkar, men kan för närvarande inte förklara dem med egna ord. Utdragen visas på originalspråket och kanske inte besvarar hela din fråga.",
    generation:
      "Jag hittade officiella källor, men kunde inte färdigställa ett svar. Du kan läsa dem nedan eller försöka igen.",
    validation:
      "Jag hittade officiella källor, men kunde inte verifiera att mitt utkast besvarade din fråga korrekt. Det overifierade svaret visas inte. Kontrollera källorna nedan.",
    passage:
      "Jag hittade officiella sidor, men kunde inte hämta ett avsnitt som besvarar din fråga. Kontrollera källorna nedan.",
    quote: "Originalutdrag",
  },
  ru: {
    fetch:
      "Найдены подходящие официальные страницы, но прочитать их содержимое не удалось. Причиной могут быть ограничения доступа или временный сбой загрузки. Вы можете открыть источники ниже.",
    title: "Официальные источники для проверки",
    policy:
      "Найдены официальные источники. Для этих источников я могу показать оригинальные выдержки и ссылки, но пока не могу изложить их своими словами. Выдержки остаются на языке оригинала и могут не отвечать на весь ваш вопрос.",
    generation:
      "Найдены официальные источники, но подготовить ответ не удалось. Вы можете прочитать их ниже или повторить попытку.",
    validation:
      "Найдены официальные источники, но не удалось подтвердить точность подготовленного ответа на ваш вопрос. Непроверенный ответ не показан. Проверьте источники ниже.",
    passage:
      "Найдены официальные страницы, но извлечь фрагмент, отвечающий на ваш вопрос, не удалось. Проверьте источники ниже.",
    quote: "Оригинальная выдержка",
  },
} as const;
export type SourceFallbackReason =
  "policy" | "generation" | "validation" | "passage" | "fetch";
const plain = (s: string) =>
  s.replace(/[\\`*_[\]<>#|~]/g, "\\$&").replace(/[\r\n]+/g, " ");
// Do not leave a clipped obligation such as "You must" at the end of an excerpt.
export function completeExcerpt(text: string): string | null {
  const end = [...text.matchAll(/[.!?。！？](?=\s|$)/gu)].at(-1);
  return end ? text.slice(0, end.index! + end[0].length).trim() : null;
}
// Policy controls whether text may enter generation. It must not erase provenance.
export function sourceFallback(
  rows: WebEvidence[],
  language: BrainLanguage,
  reason: SourceFallbackReason,
): ChatResult {
  const c = sourceFallbackCopy[language];
  const secondary = rows.some((r) => sourcePolicy(r.url).kind !== "official");
  if (!rows.length) return { markdown: webCopy[language].empty, sources: [] };
  if (secondary && rows.some((r) => sourcePolicy(r.url).kind === "official"))
    return combineAnswers(
      sourceFallback(
        rows.filter((r) => sourcePolicy(r.url).kind === "official"),
        language,
        reason,
      ),
      sourceFallback(
        rows.filter((r) => sourcePolicy(r.url).kind !== "official"),
        language,
        reason,
      ),
    );
  const excerpts = reason === "validation" && rows.some(r => r.scopeVerified && r.savedState !== "stale" && r.quote && r.passages?.includes(r.quote) && completeExcerpt(r.quote) && sourcePolicy(r.url).kind === "official" && sourcePolicy(r.url).mode === "adapt");
  const excerptNotice = {
    en: "Partial information from the source: I could not verify a complete answer. The original passages below matched your question, but may not cover every step or your circumstances. They remain in the source language; check the linked page and its date before relying on them.",
    fi: "Osittaista tietoa lähteestä: en voinut varmistaa kattavaa vastausta. Alla olevat alkuperäiset katkelmat liittyvät kysymykseesi, mutta eivät välttämättä kata kaikkia vaiheita tai tilannettasi. Katkelmat ovat lähteen kielellä. Tarkista linkitetty sivu ja sen päiväys ennen tietojen käyttöä.",
    sv: "Delvis information från källan: jag kunde inte verifiera ett fullständigt svar. Originalutdragen nedan är relevanta för frågan men kanske inte täcker alla steg eller din situation. De visas på källans språk. Kontrollera den länkade sidan och dess datum innan du förlitar dig på dem.",
    ru: "Частичная информация из источника: полный ответ проверить не удалось. Оригинальные выдержки ниже соответствуют вопросу, но могут охватывать не все шаги или обстоятельства вашей ситуации. Они приведены на языке источника. Проверьте страницу по ссылке и её дату, прежде чем полагаться на эти сведения.",
  }[language];
  return {
    markdown:
      `## ${secondary ? secondaryReferenceCopy[language].title : c.title}\n\n${secondary ? secondaryReferenceCopy[language].note + (reason === "policy" ? "" : " " + secondaryFailureCopy[language][reason === "fetch" ? "passage" : reason]) : excerpts ? excerptNotice : c[reason]}\n\n` +
      rows
        .map((r, i) => {
          const link = `**${plain(publisher(r.url))}${sourcePolicy(r.url).kind === "official" ? "" : " — " + secondaryReferenceCopy[language].label} — ${plain(r.title)}** [${i + 1}](#source-${i + 1})`;
          // A failed model draft stays hidden. Only the exact scope-checked saved passage
          // can be shown as an explicitly partial original excerpt.
          return (reason === "policy" || (excerpts && r.scopeVerified && r.savedState !== "stale" && r.quote && r.passages?.includes(r.quote) && completeExcerpt(r.quote) && sourcePolicy(r.url).mode === "adapt")) &&
            sourcePolicy(r.url).kind === "official" &&
            r.quote
            ? `${link}\n\n${c.quote}:\n\n> ${plain(reason === "validation" ? completeExcerpt(r.quote)! : r.quote)}${["infofinland.fi","www.infofinland.fi","www.suomi.fi"].includes(new URL(r.url).hostname) ? "\n\n[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)" : ""}`
            : link;
        })
        .join("\n\n"),
    sources: rows.map((r) => ({
      url: r.url,
      version: "web-pilot",
      period: webCopy[language].date,
      retrievedAt: r.retrievedAt,
    })),
  };
}

const secondaryReferenceCopy = {
  en: {
    title: "Further sources",
    label: "Non-official source",
    note: "These references are provided for background. They have not been verified as official guidance and are not used to determine requirements or eligibility.",
  },
  fi: {
    title: "Lisälähteet",
    label: "Ei viranomaislähde",
    note: "Nämä lähteet on annettu taustatiedoksi. Niitä ei ole varmennettu viranomaisohjeiksi eikä niitä käytetä vaatimusten tai etuusoikeuden määrittämiseen.",
  },
  sv: {
    title: "Ytterligare källor",
    label: "Inte en myndighetskälla",
    note: "Dessa källor ges som bakgrund. De har inte verifierats som myndighetsvägledning och används inte för att fastställa krav eller rätt till förmåner.",
  },
  ru: {
    title: "Дополнительные источники",
    label: "Не государственный источник",
    note: "Эти ссылки приведены для справки. Они не проверены как официальные инструкции и не используются для определения требований или права на получение услуг.",
  },
} as const;

const secondaryFailureCopy = {
  en: {
    generation: "I could not finish preparing an answer.",
    validation:
      "I could not verify the accuracy of the draft, so it is not shown.",
    passage: "I could not extract a passage answering your question.",
  },
  fi: {
    generation: "Vastauksen laatiminen ei onnistunut.",
    validation:
      "En voinut varmistaa luonnoksen tarkkuutta, joten sitä ei näytetä.",
    passage: "En saanut poimittua kysymykseesi vastaavaa katkelmaa.",
  },
  sv: {
    generation: "Jag kunde inte färdigställa ett svar.",
    validation:
      "Jag kunde inte verifiera utkastets korrekthet, så det visas inte.",
    passage: "Jag kunde inte hämta ett avsnitt som besvarar din fråga.",
  },
  ru: {
    generation: "Не удалось подготовить ответ.",
    validation:
      "Не удалось подтвердить точность черновика, поэтому он не показан.",
    passage: "Не удалось извлечь фрагмент, отвечающий на ваш вопрос.",
  },
} as const;

// Missing extracted text is not a licence restriction. Inspect usable content first.
export function emptyEvidenceReason(rows: WebEvidence[]): "fetch" | "passage" | "policy" {
  if (rows.some(row => row.savedState === "stale")) return "fetch";
  if (rows.some(row => sourcePolicy(row.url).mode !== "adapt" && (row.quote || row.passages?.length))) return "policy";
  return "passage";
}
