import type { ChatMessage } from "./chat-contract";
// Service identities, not canned answers. Aliases normalize official names across UI languages.
export const webServices = [
  {
    id: "kela-card",
    name: "Kela card",
    authority: "kela",
    aliases:
      /(?:kela|fpa)[ -]?(?:card|kortti|kortin|kort)|карт[ауы]?\s+(?:kela|кела)/iu,
  },
  {
    id: "ehic",
    name: "European Health Insurance Card",
    authority: "kela",
    aliases:
      /european health insurance card|ehic|eurooppalai\w* sairaanhoitokort|europeisk\w* sjukförsäkringskort|европейск\S* карт\S* медицин/iu,
  },
  {
    id: "disability-card",
    name: "EU disability card",
    authority: "kela",
    aliases:
      /disability card|vammaiskort|funktionshinderkort|карт\S* инвалид/iu,
  },
  {
    id: "tax-card",
    name: "tax card",
    authority: "vero",
    aliases: /tax[ -]card|verokort|skattekort|налогов\S* карт/iu,
  },
  {
    id: "passport",
    name: "passport",
    authority: "poliisi",
    aliases: /passport|passi|\bpass(?:et)?\b|паспорт/iu,
  },
  {
    id: "identity-card",
    name: "identity card",
    authority: "poliisi",
    aliases:
      /identity card|id[ -]card|henkilökort|identitetskort|удостоверени\S* личности/iu,
  },
  {
    id: "residence-permit",
    name: "residence permit",
    authority: "migri",
    aliases:
      /residence permit|oleskelulup|uppehållstillstånd|вид\S* на жительство/iu,
  },
  {
    id: "change-address",
    name: "change of address",
    authority: "dvv",
    aliases:
      /change.{0,15}address|address.{0,15}change|muuttoilmoit|adressändring|смен\S* адрес|измен\S* адрес/iu,
  },
] as const;
export type WebService = (typeof webServices)[number];
export function explicitServices(text: string) {
  return webServices.filter((s) => s.aliases.test(text));
}
// Only elliptical follow-ups inherit a service. A new object such as housing allowance must not.
const continuation =
  /^(?:(?:and |what about )?(?:can i apply (?:for it )?online|where (?:do|can) i send (?:it|that application|the application)|what documents (?:do i need|are required)|how much does it cost)|(?:entä )?(?:voinko hakea (?:sitä )?verkossa|mihin lähetän (?:sen )?hakemuksen|mitä asiakirjoja tarvitsen)|(?:och )?(?:kan jag ansöka om det på nätet|vart skickar jag den ansökan|vilka dokument behöver jag)|(?:а )?(?:можно подать заявление онлайн|куда отправить это заявление|какие документы нужны))[?.! ]*$/iu;
export function serviceContext(
  messages: ChatMessage[],
): WebService | undefined {
  const current = messages.at(-1)?.content ?? "";
  const explicit = explicitServices(current);
  if (explicit.length) return explicit.length === 1 ? explicit[0] : undefined;
  const referential =
    /^(?:(?:what if|and if) i (?:cannot|can.t) use (?:the )?(?:online service|e-service)|(?:entä )?jos en voi käyttää verkkopalvelua|(?:och )?om jag inte kan använda e-tjänsten|а если я не могу воспользоваться онлайн-сервисом|(?:do i (?:always need|have) to|must i) show (?:the|that) card(?: at a pharmacy)?|(?:pitääkö|täytyykö) (?:kortti|se) (?:aina )?näyttää(?: apteekissa)?|(?:måste|behöver) jag (?:alltid )?visa (?:kortet|det)(?: på apoteket)?|нужно ли (?:всегда )?показывать (?:карту|её)(?: в аптеке)?)[?.! ]*$/iu;
  if (!continuation.test(current.trim()) && !referential.test(current.trim()))
    return undefined;
  // Stop at a topic change; never resurrect a service through an intervening unrelated question.
  for (const m of messages
    .slice(0, -1)
    .filter((m) => m.role === "user")
    .reverse()) {
    const found = explicitServices(m.content);
    if (found.length) return found.length === 1 ? found[0] : undefined;
    if (
      !continuation.test(m.content.trim()) &&
      !referential.test(m.content.trim())
    )
      return undefined;
  }
  return undefined;
}
export function serviceTask(text: string) {
  if (/pharmac|apteek|apotek|аптек/iu.test(text))
    return "show card at pharmacy";
  if (/show|näytt|visa kort|показыв/iu.test(text))
    return "when card must be shown";
  if (/\bcannot\b|\bcan.t\b|\ben voi\b|\binte kan\b|не могу/iu.test(text))
    return "alternatives when unable to use online service";
  if (/online|verkossa|nätet|онлайн/iu.test(text)) return "apply online";
  if (/renew|uusi|förnya|продл/iu.test(text)) return "renew";
  if (/cost|fee|maks|kost|avgift|стоим|плат/iu.test(text)) return "fees";
  if (/document|asiakirj|dokument|документ/iu.test(text))
    return "required documents";
  if (/lost|stolen|kadonn|varast|tappat|stul|потер|укра/iu.test(text))
    return "lost or stolen";
  if (/send|lähet|skick|отправ/iu.test(text)) return "send application";
  return "application instructions";
}
