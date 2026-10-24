import { MeasureClarification, measureClarificationText } from "./measure-selection";
import "server-only";
import { planCriteriaTurn } from "./criteria-planner";
import { executeCriteria, renderCriteriaCoverage } from "./criteria-executor";
import { readCriteriaCorpus } from "./criteria-corpus";
import { localChatRead } from "./local";
import { runBrainPlan } from "./orchestrator";
import { writeEvidenceAnswer } from "./evidence-writer";
import { readChatMemory, type ChatMemory } from "./chat-memory";
import type { ChatMessage } from "./chat-contract";
import type { BrainLanguage } from "./answer";
export function criteriaPilotEnabled(
  env: Record<string, string | undefined>,
  admin: boolean,
) {
  return (
    admin &&
    env.APP_ENV === "local" &&
    env.BRAIN_CHAT_PROVIDER === "ollama" &&
    (env.BRAIN_EMBEDDING_PROVIDER ?? "ollama") === "ollama" &&
    env.BRAIN_CRITERIA_PILOT_ENABLED === "true"
  );
}
export async function answerWithCriteria(
  messages: ChatMessage[],
  language: BrainLanguage,
  signal: AbortSignal,
  admin: boolean,
  memory?: ChatMemory,
  progress?: (stage: "retrieve" | "format" | "verify") => void,
) {
  if (!criteriaPilotEnabled(process.env, admin))
    throw Error("CRITERIA_LOCAL_ONLY");
  const previous = readChatMemory(memory)?.criteria;
  let turn;
  try { turn = await planCriteriaTurn(messages, language, signal, admin, previous); }
  catch (error) {
    if (!(error instanceof MeasureClarification)) throw error;
    return {
      plan: undefined, outcomes: [],
      result: { markdown: measureClarificationText(error.options, language), sources: [], ...(memory ? {memory} : {}) },
    };
  }
  const {plan,messages:scopedMessages} = turn;
  progress?.("retrieve");
  const execution = await executeCriteria(plan, language, signal, {
    read: async (call) => {
      const result = await runBrainPlan(call, language, signal, localChatRead);
      if (result.kind !== "answer") throw Error("CRITERIA_READ");
      return result.result;
    },
    corpus: (c, childSignal) => readCriteriaCorpus(c, childSignal, undefined, scopedMessages),
  });
  const answer =
    execution.data.length || execution.web.length
      ? await writeEvidenceAnswer(
          execution.data,
          execution.web,
          scopedMessages,
          language,
          signal,
          admin,
          undefined,
          progress,
          execution.outcomes,
        )
      : { markdown: "", sources: [] };
  return {
    plan,
    outcomes: execution.outcomes,
    result: {
      ...answer,
      markdown: [
        answer.markdown,
        renderCriteriaCoverage(execution.outcomes, language),
      ]
        .filter(Boolean)
        .join("\n\n"),
      memory: {
        version: 1 as const,
        summary: "",
        selections: [],
        criteria: plan,
      },
    },
  };
}
