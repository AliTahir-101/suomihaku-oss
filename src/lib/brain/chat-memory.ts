import { checkedCriteriaPlan, type CriteriaPlan } from "./criteria-plan";
import type { AnnualComparison } from "./public-chat-contract";
import { publicSelection, isPublicTopic } from "./public-chat-contract";
import { validateTool } from "./tool-contract";
export type ChatMemory = {
  version: 1;
  criteria?: CriteriaPlan;
  summary: string;
  selections: (AnnualComparison & {
    topic: string;
    areas: string[];
    year: string;
    detail?: string;
  })[];
};
export function readChatMemory(raw: unknown): ChatMemory | undefined {
  if (raw === undefined) return undefined;
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("MEMORY");
  const m = raw as ChatMemory;
  if (
    ![
      "selections,summary,version",
      "criteria,selections,summary,version",
    ].includes(Object.keys(m).sort().join()) ||
    m.version !== 1 ||
    typeof m.summary !== "string" ||
    m.summary.length > 1200 ||
    !Array.isArray(m.selections) ||
    m.selections.length > 2
  )
    throw Error("MEMORY");
  const selections = m.selections.map((s) => {
    if (!s || typeof s !== "object") throw Error("MEMORY");
    if (isPublicTopic(s.topic)) return publicSelection(s);
    if (
      !["population", "weather"].includes(s.topic) ||
      Object.keys(s).sort().join() !== "areas,topic,year"
    )
      throw Error("MEMORY");
    const checked = validateTool(
      s.topic === "population" ? "compare_population" : "compare_weather",
      { areas: s.areas, year: s.year },
    );
    return {
      topic: s.topic,
      areas: [...checked.input.areas],
      year: checked.input.year,
    };
  });
  return {
    version: 1,
    summary: m.summary,
    selections,
    ...(m.criteria === undefined
      ? {}
      : { criteria: checkedCriteriaPlan(m.criteria) }),
  };
}
