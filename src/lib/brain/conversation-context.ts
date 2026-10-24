import publicCopy from "./public-chat-copy.json";
import { isPublicTopic } from "./public-chat-contract";
import type { ChatMessage } from "./chat-contract";
import { chatPlan } from "./chat-contract";
import { placeMentions } from "./place-mentions";
// Routing needs selection context, not repeated prose, statistics or source dates.
// This is untrusted conversation data: it never grants tool or database access.
export function routingHistory(messages: ChatMessage[]): ChatMessage[] {
  return messages.map((message) => {
    if (message.role === "user") return message;
    const heading = message.content.match(/^## ([^\n]+)/m)?.[1];
    const year = heading?.match(/ · (20[0-9]{2})(?:\D|$)/)?.[1];
    const areas = [
      ...new Set(
        [...message.content.matchAll(/^### ([^\n]+)/gm)].flatMap((m) =>
          placeMentions(m[1]),
        ),
      ),
    ];
    if (heading && areas.length > 0 && areas.length <= 4) {
      for (const copy of Object.values(publicCopy))
        for (const [topic, title] of Object.entries(copy.titles)) {
          if (!heading.startsWith(title)) continue;
          const suffix = heading.slice(title.length);
          const match = suffix.match(
            /^(?: \((.*?)\))? · (latest|20\d{2}(?:Q[1-4])?)$/,
          );
          if (!match) continue;
          try {
            const selection = chatPlan({
              topic,
              areas,
              year: match[2],
              detail: match[1] ?? "",
            });
            return {
              role: "assistant",
              content: JSON.stringify({ previousDataSelection: selection }),
            };
          } catch {
            /* Untrusted headings never bypass plan validation. */
          }
        }
    }
    if (year && areas.length > 0 && areas.length <= 4) {
      const topic =
        /^(?:Year-end population|Väkiluku vuoden lopussa|Folkmängd vid årets slut|Население на конец года) · /u.test(
          heading!,
        )
          ? "population"
          : /^(?:Recorded weather|Havaittu sää|Observerat väder|Измеренная погода) · /u.test(
                heading!,
              )
            ? "weather"
            : null;
      if (topic)
        return {
          role: "assistant",
          content: JSON.stringify({
            previousDataSelection: { topic, areas, year },
          }),
        };
    }
    // Old or external answer formats cannot be treated as structured state.
    // Preserve bounded clarification text, but strip lengthy explanatory prose.
    return { role: "assistant", content: message.content.slice(0, 320) };
  });
}

// Never promote raw client-supplied assistant text into system instructions.
export function previousSelection(history: ChatMessage[]) {
  for (const message of [...history].reverse()) {
    if (message.role !== "assistant") continue;
    try {
      const raw = JSON.parse(message.content);
      if (Object.keys(raw).join() !== "previousDataSelection") continue;
      const selection = chatPlan(raw.previousDataSelection);
      if (
        selection.topic === "population" ||
        selection.topic === "weather" ||
        isPublicTopic(selection.topic)
      )
        return {
          topic: selection.topic,
          areas: selection.areas,
          year: selection.year,
          ...("detail" in selection ? { detail: selection.detail } : {}),
          ...("comparison" in selection
            ? { comparison: selection.comparison }
            : {}),
          ...("rankBy" in selection ? { rankBy: selection.rankBy } : {}),
        };
    } catch {
      /* Invalid or ordinary prose is not selection metadata. */
    }
  }
  return null;
}

// Explicit relative-place wording must not resurrect a different city from a summary.
export function refersToCurrentPlace(question: string) {
  return (
    !placeMentions(question).length &&
    /(?:^|[^\p{L}])(?:there|that city|that municipality|same city|same municipality|siellä|kyseisen kaupungin|samassa kunnassa|samassa kaupungissa|där|den staden|samma stad|samma kommun|там|этом городе|том же городе)(?:$|[^\p{L}])/iu.test(
      question,
    )
  );
}

export function explicitQuestionConstraints(
  question: string,
  currentAreas: readonly string[] = [],
) {
  const areas = placeMentions(question);
  const years = [...new Set(question.match(/\b20\d{2}(?:Q[1-4])?\b/g) ?? [])];
  const latest =
    /(?:latest|newest|current|uusin|uusimmat|nykyinen|senaste|nuvarande|последн|свеж|текущ)/iu.test(
      question,
    );
  const adding =
    !/(?:\bnot\b|don.t|älä|inte|(?:^|\s)не\s)/iu.test(question) &&
    /(?:compar|next to|\badd\b|vertaa|vertail|lisää|jämför|lägg till|сравн|добав)/iu.test(
      question,
    );
  const combined = [...new Set([...currentAreas, ...areas])];
  return {
    year: !latest && years.length === 1 ? years[0] : undefined,
    comparisonRequested: adding,
    comparisonAreas:
      adding && areas.length && currentAreas.length && combined.length <= 4
        ? combined
        : undefined,
  };
}
