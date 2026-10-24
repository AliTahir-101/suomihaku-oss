import type { AnnualComparison } from "./public-chat-contract";
import { chatPlan } from "./chat-contract";
import type { BrainLanguage } from "./answer";
import type { ChatResult } from "./chat-result";
import { runBrainPlan } from "./orchestrator";
export type AgentDecision = {
  action: "tools" | "answer" | "clarify" | "unsupported";
  calls: (AnnualComparison & {
    topic: string;
    areas: string[];
    year: string;
    detail?: string;
  })[];
};
export const agentSchema = {
  type: "object",
  additionalProperties: false,
  required: ["intent", "action", "calls"],
  properties: {
    intent: { type: "string", minLength: 1, maxLength: 160 },
    action: {
      type: "string",
      enum: ["tools", "answer", "clarify", "unsupported"],
    },
    calls: {
      type: "array",
      maxItems: 2,
      items: {
        anyOf: [
          {
            type: "object",
            additionalProperties: false,
            required: ["topic", "areas", "year", "detail"],
            properties: {
              topic: { enum: ["weather-ranking"] },
              areas: { type: "array", maxItems: 4, items: { type: "string" } },
              year: { type: "string", pattern: "^(latest|20[0-9]{2})$" },
              detail: {
                type: "string",
                pattern:
                  "^(frost|mean|low|high|rain):(lowest|highest):([1-9]|1[0-9]|20)$",
              },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: [
              "topic",
              "areas",
              "year",
              "detail",
              "comparison",
              "rankBy",
            ],
            properties: {
              topic: { enum: ["migration-ranking"] },
              comparison: { enum: ["none", "previous-year"] },
              rankBy: {
                enum: ["value", "change", "percent-change"],
                description:
                  "Sorting metric. Use value for top countries by moves, even with change columns. Use change or percent-change ONLY if explicitly asked to order by increase or growth rate. Preserve the prior sort in follow-ups.",
              },
              areas: { type: "array", maxItems: 0, items: { type: "string" } },
              year: { type: "string", pattern: "^(latest|20[0-9]{2})$" },
              detail: {
                type: "string",
                pattern: "^(top|bottom):([1-9]|1[0-9]|20)$",
              },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["topic", "areas", "year", "detail"],
            properties: {
              topic: {
                enum: [
                  "overview",
                  "population",
                  "age",
                  "employment",
                  "crime",
                  "road-accidents",
                ],
              },
              areas: {
                type: "array",
                minItems: 1,
                maxItems: 4,
                items: { type: "string" },
              },
              year: {
                enum: [
                  "latest",
                  "2020",
                  "2021",
                  "2022",
                  "2023",
                  "2024",
                  "2025",
                  "2026",
                ],
              },
              detail: { const: "" },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["topic", "areas", "year", "detail"],
            properties: {
              topic: { enum: ["weather"] },
              areas: {
                type: "array",
                minItems: 1,
                maxItems: 4,
                items: { type: "string" },
              },
              year: {
                enum: ["2020", "2021", "2022", "2023", "2024", "2025", "2026"],
              },
              detail: { const: "" },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["topic", "areas", "year", "detail"],
            properties: {
              topic: { enum: ["population-definition", "weather-definition"] },
              areas: {
                type: "array",
                minItems: 0,
                maxItems: 0,
                items: { type: "string" },
              },
              year: { enum: [""] },
              detail: { const: "" },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["topic", "areas", "year", "detail"],
            properties: {
              topic: { enum: ["languages"] },
              areas: {
                type: "array",
                minItems: 1,
                maxItems: 4,
                items: { type: "string" },
              },
              year: {
                enum: [
                  "latest",
                  "2020",
                  "2021",
                  "2022",
                  "2023",
                  "2024",
                  "2025",
                  "2026",
                ],
              },
              detail: { type: "string", pattern: "^(SSS|02|[a-z]{2,3})$" },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["topic", "areas", "year", "detail"],
            properties: {
              topic: { enum: ["rents", "rent-distribution"] },
              areas: {
                type: "array",
                minItems: 1,
                maxItems: 4,
                items: { type: "string" },
              },
              year: {
                enum: [
                  "latest",
                  "2020",
                  "2021",
                  "2022",
                  "2023",
                  "2024",
                  "2025",
                  "2026",
                  "2020Q1",
                  "2020Q2",
                  "2020Q3",
                  "2020Q4",
                  "2021Q1",
                  "2021Q2",
                  "2021Q3",
                  "2021Q4",
                  "2022Q1",
                  "2022Q2",
                  "2022Q3",
                  "2022Q4",
                  "2023Q1",
                  "2023Q2",
                  "2023Q3",
                  "2023Q4",
                  "2024Q1",
                  "2024Q2",
                  "2024Q3",
                  "2024Q4",
                  "2025Q1",
                  "2025Q2",
                  "2025Q3",
                  "2025Q4",
                  "2026Q1",
                  "2026Q2",
                  "2026Q3",
                  "2026Q4",
                ],
              },
              detail: { enum: ["1", "2", "3"] },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["topic", "areas", "year", "detail"],
            properties: {
              topic: { enum: ["arrivals", "birth-municipalities"] },
              areas: {
                type: "array",
                minItems: 1,
                maxItems: 4,
                items: { type: "string" },
              },
              year: {
                enum: [
                  "latest",
                  "2020",
                  "2021",
                  "2022",
                  "2023",
                  "2024",
                  "2025",
                  "2026",
                ],
              },
              detail: { type: "string", pattern: "^(SSS|[0-9]{3})$" },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["topic", "areas", "year", "detail"],
            properties: {
              topic: { enum: ["services"] },
              areas: {
                type: "array",
                minItems: 1,
                maxItems: 1,
                items: { type: "string" },
              },
              year: { enum: ["latest"] },
              detail: {
                type: "array",
                minItems: 1,
                maxItems: 3,
                items: { type: "string", minLength: 3, maxLength: 60 },
              },
            },
          },
        ],
      },
    },
  },
};
export function validateDecision(raw: unknown): AgentDecision {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("INVALID_DECISION");
  const p = raw as Record<string, unknown>;
  if (
    !["action,calls", "action,calls,intent"].includes(
      Object.keys(p).sort().join(),
    ) ||
    (p.intent !== undefined &&
      (typeof p.intent !== "string" ||
        !p.intent.length ||
        p.intent.length > 160)) ||
    !["tools", "answer", "clarify", "unsupported"].includes(String(p.action)) ||
    !Array.isArray(p.calls) ||
    p.calls.length > 2 ||
    (p.action === "tools"
      ? !p.calls.length
      : p.action === "answer"
        ? false
        : p.calls.length !== 0)
  )
    throw Error("INVALID_DECISION");
  const calls = p.calls.map((call) => {
    const input =
      call &&
      typeof call === "object" &&
      !Array.isArray(call) &&
      call.topic === "overview"
        ? { ...call, topic: "population" }
        : call && typeof call === "object" && !Array.isArray(call)
          ? { ...call }
          : call;
    if (
      input &&
      typeof input === "object" &&
      !Array.isArray(input) &&
      input.topic === "services" &&
      Array.isArray(input.detail)
    ) {
      if (
        !input.detail.length ||
        input.detail.length > 3 ||
        input.detail.some(
          (t: unknown) => typeof t !== "string" || t.includes("|"),
        )
      )
        throw Error("INVALID_DECISION");
      input.detail = input.detail.join("|");
    }
    const checked = chatPlan(input);
    if (checked.topic === "clarify" || checked.topic === "unsupported")
      throw Error("INVALID_DECISION");
    return {
      topic: checked.topic,
      areas: [...checked.areas!],
      year: checked.year!,
      ...("detail" in checked ? { detail: checked.detail } : {}),
      ...("comparison" in checked ? { comparison: checked.comparison } : {}),
      ...("rankBy" in checked ? { rankBy: checked.rankBy } : {}),
    };
  });
  // Avoid duplicate same-place service searches when one literal substring query
  // already covers every alternative in another. Distinct needs/places stay separate.
  const nonredundant = calls.filter(
    (call, index) =>
      !calls.some((other, otherIndex) => {
        if (
          index === otherIndex ||
          call.topic !== "services" ||
          other.topic !== "services" ||
          call.areas.join() !== other.areas.join()
        )
          return false;
        const terms = (call.detail ?? "").toLowerCase().split("|");
        const otherTerms = (other.detail ?? "").toLowerCase().split("|");
        const covered = terms.every((term) =>
          otherTerms.some((broader) => term.includes(broader)),
        );
        const equal = otherTerms.every((term) =>
          terms.some((broader) => term.includes(broader)),
        );
        return covered && (!equal || otherIndex < index);
      }),
  );
  return { action: p.action as AgentDecision["action"], calls: nonredundant };
}
export type AgentEvidence = {
  call: AgentDecision["calls"][number];
  result: ChatResult;
};
export function combineEvidence(evidence: AgentEvidence[]): ChatResult {
  const sources: ChatResult["sources"] = [];
  const parts = evidence.map(({ result }) => {
    const offset = sources.length;
    sources.push(...result.sources);
    return result.markdown.replace(
      /#source-(\d+)/g,
      (_, n: string) => `#source-${Number(n) + offset}`,
    );
  });
  const markdown = parts.join("\n\n");
  if (markdown.length > 24000 || sources.length > 4)
    throw Error("INVALID_EVIDENCE");
  return {
    markdown,
    sources,
    ...(evidence.some((e) => e.result.tables?.length)
      ? { tables: evidence.flatMap((e) => e.result.tables ?? []) }
      : {}),
    ...(evidence.some((e) => e.result.directoryCoverage)
      ? { directoryCoverage: "non-exhaustive-service-records" as const }
      : {}),
    memory: {
      version: 1,
      summary: "",
      selections: evidence
        .filter(
          (e) =>
            !["population-definition", "weather-definition"].includes(
              e.call.topic,
            ),
        )
        .map((e) => ({
          ...e.call,
          year:
            e.call.year === "latest" && e.call.topic !== "services"
              ? (e.result.sources.find((s) =>
                  /^20\d{2}(Q[1-4])?$/.test(s.period),
                )?.period ?? e.call.year)
              : e.call.year,
        })),
    },
  };
}
// Maximum 3 model decisions, 4 unique bounded reads and one corrective tool batch.
// An exhausted or unsatisfied run never pretends that unrelated evidence answered it.
export async function runToolAgent(
  language: BrainLanguage,
  signal: AbortSignal,
  decide: (
    evidence: AgentEvidence[],
    remainingTools: number,
  ) => Promise<unknown>,
  read: Parameters<typeof runBrainPlan>[3],
) {
  const cache = new Map<string, AgentEvidence>();
  let evidence: AgentEvidence[] = [];
  for (let step = 0; step < 3; step++) {
    signal.throwIfAborted();
    let decision: AgentDecision;
    try {
      decision = validateDecision(
        await decide(evidence, step < 2 ? 4 - cache.size : 0),
      );
    } catch (error) {
      if (signal.aborted) throw error;
      if (
        error instanceof Error &&
        [
          "INVALID_DECISION",
          "INVALID_INPUT",
          "PLAN",
          "UNSUPPORTED_TOOL",
        ].includes(error.message)
      )
        return { kind: "insufficient" } as const;
      throw error;
    }
    signal.throwIfAborted();
    if (decision.action === "clarify" || decision.action === "unsupported")
      return { kind: decision.action } as const;
    if (decision.action === "answer" && decision.calls.length) {
      const key = (c: AgentDecision["calls"][number]) =>
        JSON.stringify({ ...c, areas: [...c.areas].sort() });
      // Some providers echo the approved calls with their completion decision.
      // Accept only exact evidence selections; a changed selection requires a read.
      if (
        decision.calls.every((c) =>
          evidence.some((e) => key(e.call) === key(c)),
        )
      ) {
        evidence = evidence.filter((e) =>
          decision.calls.some((c) => key(e.call) === key(c)),
        );
      } else decision = { ...decision, action: "tools" };
    }
    if (decision.action === "answer")
      return evidence.length
        ? ({
            kind: "answer",
            result: combineEvidence(evidence),
            calls: evidence.map((e) => e.call),
          } as const)
        : ({ kind: "insufficient" } as const);
    if (step === 2) return { kind: "insufficient" } as const;
    const next: AgentEvidence[] = [];
    for (const call of decision.calls) {
      signal.throwIfAborted();
      const key = JSON.stringify({ ...call, areas: [...call.areas].sort() });
      let item = cache.get(key);
      if (!item) {
        if (cache.size >= 4) return { kind: "insufficient" } as const;
        const answer = await runBrainPlan(call, language, signal, read);
        if (answer.kind !== "answer") return { kind: "insufficient" } as const;
        item = { call, result: answer.result };
        cache.set(key, item);
      }
      if (
        !next.some((e) => JSON.stringify(e.call) === JSON.stringify(item!.call))
      )
        next.push(item);
    }
    if (evidence.length && next.every((e) => evidence.includes(e)))
      return { kind: "insufficient" } as const;
    evidence = next;
  }
  return { kind: "insufficient" } as const;
}
