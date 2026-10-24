import type { AnnualComparison } from "./public-chat-contract";
import { isPublicTopic, type PublicTopic } from "./public-chat-contract";
import type { BrainLanguage } from "./answer";
import type { ChatResult } from "./chat-result";
import { chatPlan } from "./chat-contract";
import { retrieveKnowledge } from "./knowledge";
import { safeSource } from "./chat-sources";
export function validateEvidence(result: ChatResult): ChatResult {
  if (
    !result.markdown.trim() ||
    result.markdown.length > 24000 ||
    result.sources.length > 4 ||
    result.sources.some((s) => !safeSource(s.url))
  )
    throw Error("INVALID_EVIDENCE");
  const citations = [
    ...result.markdown.matchAll(/\[[^\]]+\]\(#source-(\d+)\)/g),
  ];
  if (
    !citations.length ||
    citations.some((m) => !result.sources[Number(m[1]) - 1])
  )
    throw Error("INVALID_CITATION");
  return result;
}
// No autonomous loop: one validated plan, at most one SQL read and one context
// retrieval, then deterministic formatting and citation checks. No model retries.
export async function runBrainPlan(
  raw: unknown,
  language: BrainLanguage,
  signal: AbortSignal,
  read: (
    input: AnnualComparison & {
      topic: "population" | "weather" | PublicTopic;
      detail?: string;
      areas: string[];
      year: string;
      language: BrainLanguage;
    },
  ) => Promise<ChatResult>,
) {
  signal.throwIfAborted();
  const candidate =
    raw && typeof raw === "object" && Object.keys(raw).join() === "topic"
      ? { ...raw, areas: [], year: "" }
      : raw;
  const plan = chatPlan(candidate);
  if (plan.topic === "clarify" || plan.topic === "unsupported")
    return { kind: plan.topic } as const;
  if (
    plan.topic === "population-definition" ||
    plan.topic === "weather-definition"
  )
    return {
      kind: "answer",
      result: validateEvidence(retrieveKnowledge(plan.topic, language)),
    } as const;
  if (isPublicTopic(plan.topic)) {
    const result = await read({
      topic: plan.topic,
      detail: "detail" in plan ? plan.detail : undefined,
      ...("comparison" in plan ? { comparison: plan.comparison } : {}),
      ...("rankBy" in plan ? { rankBy: plan.rankBy } : {}),
      areas: [...plan.areas!],
      year: plan.year!,
      language,
    });
    signal.throwIfAborted();
    return {
      kind: "answer",
      result: result.sources.length ? validateEvidence(result) : result,
    } as const;
  }
  if (plan.topic !== "population" && plan.topic !== "weather")
    throw Error("PLAN");
  const result = await read({
    topic: plan.topic,
    areas: [...plan.areas!],
    year: plan.year!,
    language,
  });
  signal.throwIfAborted();
  // Missing data may correctly have no evidence; do not attach a source to invented figures.
  if (!result.sources.length) return { kind: "answer", result } as const;
  validateEvidence(result);
  const context = retrieveKnowledge(
    plan.topic === "population"
      ? "population-definition"
      : "weather-definition",
    language,
  );
  const offset = result.sources.length;
  const explanation = context.markdown.replace(
    /#source-(\d+)/g,
    (_, n: string) => `#source-${Number(n) + offset}`,
  );
  return {
    kind: "answer",
    result: validateEvidence({
      markdown: result.markdown + "\n\n" + explanation,
      sources: [...result.sources, ...context.sources],
    }),
  } as const;
}
