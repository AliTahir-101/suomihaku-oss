import copy from "./moving-journey-copy.json";
import type { BrainLanguage } from "./answer";
import type { ChatMessage } from "./chat-contract";
import type { ChatResult } from "./chat-result";
export type MovingGroup = "general" | "nordic" | "eu" | "other";
const reviewedAt = "2026-10-17T00:00:00.000Z";
const reviewDue = "2026-11-17T00:00:00.000Z";
const paths = {
  general: "moving-to-finland-checklist",
  nordic: "nordic-citizens",
  eu: "eu-citizens/registration-of-an-eu-citizens-right-of-residence",
  other: "non-eu-citizens",
};
const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKC")
    .trim()
    .replace(/[.!?]+$/g, "");
export function movingIntent(s: string) {
  // Recognise the known journey, not arbitrary immigration questions or moves within Finland.
  return /(?:mov(?:e|ed|ing)|relocat(?:e|ed|ing)|newcomer|new)\b.{0,45}\bfinland\b|\bfinland\b.{0,35}(?:moving|registration checklist)|(?:muut(?:an|in|taa|to)|muutt(?:aa|anut|amassa|aminen)).{0,35}suomeen|suomeen.{0,35}(?:muut|muistilista)|flytt.{0,35}(?:till|i) finland|(?:переех|переез|переезд).{0,45}финлянд/iu.test(
    s,
  );
}
function choice(s: string): MovingGroup | null {
  const t = normalize(s);
  if (
    /^(?:eu|eu citizen|i am an eu citizen|olen eu-kansalainen|eu-kansalainen|eu-medborgare|jag är eu-medborgare|ес|гражданин ес|я гражданин ес)$/.test(
      t,
    )
  )
    return "eu";
  if (
    /^(?:nordic|nordic citizen|pohjoismaat|pohjoismaan kansalainen|norden|nordisk medborgare|северные страны)$/.test(
      t,
    )
  )
    return "nordic";
  if (
    /^(?:other|non-eu|non eu|muu|ei-eu|annat|utanför eu|другое|не ес)$/.test(t)
  )
    return "other";
  if (
    /^(?:not sure|prefer not to say|skip|en tiedä|en halua kertoa|vet inte|vill inte säga|не знаю|не хочу отвечать)$/.test(
      t,
    )
  )
    return "general";
  return null;
}
const online =
  /^(?:can i (?:do|apply for) (?:that|it) online|online|voinko (?:tehdä|hakea) (?:sen|sitä) verkossa|verkossa|kan jag (?:göra|ansöka om) (?:det|detta) på nätet|på nätet|можно (?:сделать|подать) (?:это )?онлайн|онлайн)$/iu;
const documents =
  /^(?:what documents (?:do i need|are needed)|documents|mitä asiakirjoja tarvitsen|asiakirjat|vilka dokument behöver jag|dokument|какие документы нужны|документы)$/iu;
export function movingJourney(
  messages: ChatMessage[],
  language: BrainLanguage,
  env: Record<string, string | undefined>,
  admin: boolean,
  now = new Date(),
): ChatResult | null {
  if (!admin || env.APP_ENV !== "local" || env.BRAIN_PREVIEW_ENABLED !== "true")
    return null;
  const current = messages.at(-1)?.content ?? "";
  const previous = messages.at(-2);
  const active =
    previous?.role === "assistant" &&
    Object.values(copy).some((c) =>
      previous.content.startsWith("## " + c.title + "\n"),
    );
  const fresh = movingIntent(current);
  const selected = active ? choice(current) : null;
  const follow =
    active &&
    (online.test(normalize(current)) || documents.test(normalize(current)));
  if (!fresh && selected === null && !follow) return null;
  let group: MovingGroup = selected ?? "general";
  if (follow)
    for (const g of ["nordic", "eu", "other"] as const)
      if (Object.values(copy).some((c) => previous!.content.includes(c[g])))
        group = g;
  const c = copy[language];
  const source = (g: MovingGroup) => ({
    url: `https://infofinland.fi/${language}/moving-to-finland/${paths[g]}`,
    version: "moving-journey-v1",
    period: {
      en: "Publication date not verified",
      fi: "Julkaisupäivää ei ole vahvistettu",
      sv: "Publiceringsdatum inte verifierat",
      ru: "Дата публикации не подтверждена",
    }[language],
    retrievedAt: reviewedAt,
  });
  const sources = [
    source("general"),
    ...(group !== "general" ? [source(group)] : []),
  ];
  const cite = group === "general" ? 1 : 2;
  const footer = `*${c.credit}* [InfoFinland](https://infofinland.fi/${language}/open-data) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)`;
  if (now.getTime() >= Date.parse(reviewDue))
    return {
      markdown: `## ${c.title}\n\n${c.stale} [1](#source-1)\n\n${footer}`,
      sources,
    };
  const extra = follow
    ? documents.test(normalize(current))
      ? c.documents
      : group === "eu"
        ? c.online
        : c.onlineOther
    : "";
  return {
    markdown:
      `## ${c.title}\n\n${c.intro}\n\n` +
      (extra
        ? `${extra} [${documents.test(normalize(current)) ? 1 : cite}](#source-${documents.test(normalize(current)) ? 1 : cite})\n\n`
        : "") +
      `1. ${c[group]} [${cite}](#source-${cite})\n` +
      c.steps.map((text, i) => `${i + 2}. ${text} [1](#source-1)`).join("\n") +
      `\n\n${c.choose}\n\n${footer}`,
    sources,
  };
}
