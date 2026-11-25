import places from "../weather/places-2026.json" with { type: "json" };
import { chatPlan, type ChatMessage } from "./chat-contract";
const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
// Reviewed aliases supplement the official Finnish/Swedish municipality names.
const aliases: Record<string, string[]> = {
  KU179: [
    "Ювяскюля",
    "Йювяскюля",
    "Jyväskylän",
    "Jyväskylässä",
    "Jyväskylään",
    "Jyväskylästä",
  ],
  KU091: ["Хельсинки", "Helsingin", "Helsingissä", "Helsinkiin", "Helsingistä"],
  KU837: ["Тампере", "Tampereen", "Tampereella", "Tampereelle", "Tampereelta"],
  KU049: ["Эспоо", "Espoon", "Espoossa", "Espooseen", "Espoosta"],
  KU853: ["Турку", "Turun", "Turussa", "Turkuun", "Turusta"],
  KU564: ["Оулу", "Oulun", "Oulussa", "Ouluun", "Oulusta"],
};
export function placeMentions(question: string) {
  const text = ` ${normalize(question).replace(/[^\p{L}\p{N}]+/gu, " ")} `;
  return places
    .filter((p) =>
      [p.name, p.nameSv, ...(aliases[p.code] ?? [])].some((name) => {
        const value = normalize(name.trim());
        return value.length > 2 && text.includes(` ${value} `);
      }),
    )
    .map((p) => p.code);
}
// These forms identify an unambiguous single-place question, not arbitrary text.
function singlePlaceQuestion(question: string) {
  let text = normalize(question)
    .trim()
    .replace(/[?.!]+$/u, "");
  const areas = placeMentions(text);
  if (areas.length !== 1) return null;
  const place = places.find((p) => p.code === areas[0])!;
  const names = [place.name, place.nameSv, ...(aliases[place.code] ?? [])]
    .map(normalize)
    .sort((a, b) => b.length - a.length);
  for (const name of names) text = text.replace(name, "{place}");
  return { text, areas };
}
export function placeOnlyFollowup(question: string) {
  const parsed = singlePlaceQuestion(question);
  if (!parsed) return null;
  return /^(?:(?:and(?: in)?|what about|enta|och(?: i)?|а(?: в)?) )?\{place\}$/u.test(
    parsed.text,
  )
    ? parsed.areas
    : null;
}
function municipalityFollowup(question: string) {
  const parsed = singlePlaceQuestion(question);
  if (!parsed) return null;
  return /^(?:(?:what can you tell me about|tell me about|and|kerro|kerro minulle|enta|vad kan du beratta om|beratta om|och|расскажи о|что можешь рассказать о|а в) )?\{place\}$/u.test(
    parsed.text,
  )
    ? parsed.areas
    : null;
}
// Narrow factual forms deliberately exclude definitions, subgroups and forecasts.
export function explicitPopulationQuestion(question: string) {
  const parsed = singlePlaceQuestion(question);
  if (!parsed) return null;
  const { text, areas } = parsed;
  const forms = [
    /^(?:what can you tell me about|tell me about) \{place\}(?:'s)? population$/u,
    /^what is (?:the )?population of \{place\}$/u,
    /^kerro (?:minulle )?\{place\} (?:vaestosta|vakiluvusta)$/u,
    /^mika on \{place\} vakiluku$/u,
    /^vad kan du beratta om (?:befolkningen i \{place\}|\{place\}s befolkning)$/u,
    /^hur stor ar befolkningen i \{place\}$/u,
    /^(?:что можешь рассказать|расскажи) о населении \{place\}$/u,
    /^какое население \{place\}$/u,
  ];
  return forms.some((pattern) => pattern.test(text)) ? areas : null;
}
export function checkedChatPlan(raw: unknown, messages: ChatMessage[]) {
  let plan = chatPlan(raw);
  const mentions = placeMentions(messages.at(-1)?.content ?? "");
  if (plan.topic === "population-definition" || plan.topic === "clarify") {
    const factualAreas = explicitPopulationQuestion(
      messages.at(-1)?.content ?? "",
    );
    if (factualAreas)
      plan = chatPlan({
        topic: "population",
        areas: factualAreas,
        year: "latest",
      });
  }
  // Recover topic from the user's preceding factual request, not from an
  // erroneous assistant definition. Stop at any intervening different topic.
  const followupAreas = municipalityFollowup(messages.at(-1)?.content ?? "");
  if (followupAreas) {
    let populationContext = false;
    for (const message of messages.slice(0, -1).reverse()) {
      if (message.role !== "user") continue;
      if (municipalityFollowup(message.content)) continue;
      populationContext = explicitPopulationQuestion(message.content) !== null;
      break;
    }
    if (populationContext) {
      plan = chatPlan({
        topic: "population",
        areas: followupAreas,
        year: "latest",
      });
    } else if (
      plan.topic === "population-definition" ||
      plan.topic === "weather-definition"
    ) {
      // A place overview is not a definition question. Ask what to look up.
      plan = { topic: "clarify" };
    }
  }
  // Short year changes must not resurrect municipalities from older turns.
  // History remains untrusted: it can select only public, validated tool inputs.
  const yearOnly = normalize(messages.at(-1)?.content ?? "")
    .trim()
    .match(
      /^(?:(?:and|in|and in|enta|enta vuonna|vuonna|och|och ar|ar|а|а в|в)\s+)?(20[0-9]{2})(?:\s+году)?[?.!]?$/u,
    );
  const previousAnswer = messages.at(-2);
  if (
    yearOnly &&
    previousAnswer?.role === "assistant" &&
    (plan.topic === "population" || plan.topic === "weather")
  ) {
    const currentAreas = placeMentions(previousAnswer.content);
    if (currentAreas.length > 0 && currentAreas.length <= 4) {
      plan = chatPlan({
        topic: plan.topic,
        areas: currentAreas,
        year: yearOnly[1],
      });
    }
  }
  // Keep an explicit "latest" request symbolic across follow-ups; the answer's
  // dated snapshot is evidence, not a new user-selected year.
  if (plan.topic === "population") {
    const current = normalize(messages.at(-1)?.content ?? "");
    const relative =
      /previous|last year|edellis|foregaende|aret fore|прошл|предыдущ/u;
    if (!/\b20[0-9]{2}\b/u.test(current) && !relative.test(current)) {
      for (const message of [...messages].reverse()) {
        if (message.role !== "user") continue;
        const text = normalize(message.content);
        if (/\b20[0-9]{2}\b/u.test(text) || relative.test(text)) break;
        if (
          /latest|newest|current|uusin|nykyinen|senaste|nuvarande|последн|текущ/u.test(
            text,
          )
        ) {
          plan = chatPlan({
            topic: "population",
            areas: plan.areas,
            year: "latest",
          });
          break;
        }
      }
    }
  }
  // Never silently answer about a different explicitly named municipality.
  if (
    mentions.length &&
    (plan.topic === "population" || plan.topic === "weather") &&
    mentions.some((code) => !plan.areas?.includes(code))
  )
    return { topic: "clarify" } as const;
  return plan;
}
export const municipalityAliases = Object.entries(aliases)
  .map(([code, names]) => `${code}=${names.join("/")}`)
  .join(";");
