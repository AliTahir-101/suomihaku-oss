import { boundedModelJson, type ModelEnv } from "./model-provider";

export const JEV_MODEL = "typesafeai-jev-1-14-0";
export type DecisionTask = {
  purpose: "source-selection" | "ranking-order" | "preference-order";
  instructions: string;
  state: unknown;
  options: Record<string, string>;
};
export type DecisionResult = {
  choice: string;
  confidence: number;
  probabilities: Record<string, number>;
};
export type DecisionModel = (
  task: DecisionTask,
  signal: AbortSignal,
) => Promise<DecisionResult | null>;
export type DecisionEvent = {
  purpose: DecisionTask["purpose"];
  outcome: "accepted" | "uncertain" | "unavailable";
  elapsedMs: number;
  httpStatus?: number;
  inputTokens?: number;
  outputTokens?: number;
  assessment?: DecisionResult;
};
// These conservative review thresholds are NOT calibrated factual-accuracy guarantees.
export const DECISION_CONFIDENCE = 0.8,
  DECISION_MARGIN = 0.25;
export function decisionRequest(env: ModelEnv, task: DecisionTask, purpose: "decision" | "security" = "decision") {
  if (!((env.APP_ENV === "local") || (purpose === "security" && env.APP_ENV === "production" && env.BRAIN_ADMIN_CHAT_ENABLED === "true")) || env.BRAIN_DECISION_PROVIDER !== "neon-jev")
    throw Error("DECISION_REVIEW_ONLY");
  const url = new URL(env.NEON_AI_GATEWAY_BASE_URL ?? "");
  if (
    url.protocol !== "https:" ||
    !url.hostname.endsWith(".neon.tech") ||
    !url.hostname.startsWith("br-") ||
    url.port ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    url.username ||
    url.password ||
    !env.NEON_AI_GATEWAY_TOKEN
  )
    throw Error("DECISION_CONFIG");
  const keys = Object.keys(task.options);
  if (
    keys.length < 2 ||
    keys.length > 137 ||
    keys.some((k) => !/^[a-zA-Z0-9_-]{1,40}$/.test(k)) ||
    Object.values(task.options).some(
      (v) => typeof v !== "string" || !v.trim() || v.length > 1000,
    ) ||
    !task.instructions.trim() ||
    task.instructions.length > 5000
  )
    throw Error("DECISION_CONTRACT");
  const body = JSON.stringify({
    model: JEV_MODEL,
    state: task.state,
    questions: {
      decision: {
        type: "choice",
        instructions: task.instructions,
        criteria: task.options,
      },
    },
  });
  const bytes = new TextEncoder().encode(body).length;
  if (bytes > 24000) throw Error("DECISION_CONTEXT_LIMIT");
  return {
    url: url.origin + "/typesafe/v1/systemone",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + env.NEON_AI_GATEWAY_TOKEN,
    },
    body,
    bytes,
  };
}
export function checkedDecision(raw: unknown, options: Record<string, string>) {
  const r = raw as {
    model?: string;
    answers?: { decision?: DecisionResult & { type?: string } };
    usage?: { input_tokens?: number; output_tokens?: number };
  };
  if (
    !r ||
    ![JEV_MODEL, "jev-1.14.0"].includes(r.model ?? "") ||
    !r.answers ||
    Object.keys(r.answers).join() !== "decision"
  )
    throw Error("DECISION_RESPONSE");
  const a = r.answers.decision,
    keys = Object.keys(options);
  const probability = (n: unknown): n is number =>
    typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1;
  if (
    !a ||
    a.type !== "choice" ||
    !keys.includes(a.choice) ||
    !probability(a.confidence) ||
    !a.probabilities ||
    Array.isArray(a.probabilities) ||
    Object.keys(a.probabilities).sort().join() !== keys.sort().join() ||
    Object.values(a.probabilities).some((p) => !probability(p)) ||
    Math.abs(
      Object.values(a.probabilities).reduce((sum, p) => sum + p, 0) - 1,
    ) > 0.02
  )
    throw Error("DECISION_RESPONSE");
  const inputTokens = r.usage?.input_tokens,
    outputTokens = r.usage?.output_tokens;
  if (
    !Number.isSafeInteger(inputTokens) ||
    inputTokens! < 0 ||
    inputTokens! > 65536 ||
    !Number.isSafeInteger(outputTokens) ||
    outputTokens! < 0 ||
    outputTokens! > 65536
  )
    throw Error("DECISION_USAGE");
  const bestOther = Math.max(
    ...keys.filter((k) => k !== a.choice).map((k) => a.probabilities[k]),
  );
  if (a.probabilities[a.choice] < bestOther) throw Error("DECISION_RESPONSE");
  const accepted =
    a.confidence >= DECISION_CONFIDENCE &&
    a.probabilities[a.choice] >= DECISION_CONFIDENCE &&
    a.probabilities[a.choice] - bestOther >= DECISION_MARGIN;
  const assessment = {
    choice: a.choice,
    confidence: a.confidence,
    probabilities: a.probabilities,
  };
  return {
    assessment,
    result: accepted
      ? {
          choice: a.choice,
          confidence: a.confidence,
          probabilities: a.probabilities,
        }
      : null,
    inputTokens: inputTokens!,
    outputTokens: outputTokens!,
  };
}
export function createJevDecisionModel(
  env: ModelEnv,
  deps: {
    // Mandatory shared durable reservation; failure must propagate without any HTTP call.
    reserve: (bytes: number, signal: AbortSignal) => Promise<void>;
    fetch?: typeof fetch;
    trace?: (event: DecisionEvent) => void;
  },
): DecisionModel {
  return async (task, parent) => {
    parent.throwIfAborted();
    const request = decisionRequest(env, task);
    await deps.reserve(request.bytes, parent);
    parent.throwIfAborted();
    let httpStatus: number | undefined;
    const started = Date.now(),
      signal = AbortSignal.any([parent, AbortSignal.timeout(8000)]);
    try {
      const response = await (deps.fetch ?? fetch)(request.url, {
        method: "POST",
        headers: request.headers,
        body: request.body,
        redirect: "manual",
        signal,
      });
      httpStatus = response.status;
      const checked = checkedDecision(
        await boundedModelJson(response),
        task.options,
      );
      deps.trace?.({
        purpose: task.purpose,
        outcome: checked.result ? "accepted" : "uncertain",
        elapsedMs: Date.now() - started,
        inputTokens: checked.inputTokens,
        outputTokens: checked.outputTokens,
        assessment: checked.assessment,
      });
      return checked.result;
    } catch {
      // One bounded fallback to the existing LLM; never retry Jev or log provider bodies.
      parent.throwIfAborted();
      deps.trace?.({
        purpose: task.purpose,
        outcome: "unavailable",
        httpStatus,
        elapsedMs: Date.now() - started,
      });
      return null;
    }
  };
}
