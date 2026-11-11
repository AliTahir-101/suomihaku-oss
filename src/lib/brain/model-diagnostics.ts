import {
  boundedModelJson, chatContent, checkedModelOutput, type ModelProvider,
} from "./model-provider";
import { modelCallBudget, type ModelCallPurpose } from "./model-call-budget";

export const modelFailureProviders = ["openai", "cloudflare", "ollama"] as const;
export const modelFailurePhases = ["reservation", "fetch", "body", "completion", "model-json", "schema"] as const;
export const modelFailures = ["reservation", "http", "network", "abort", "body", "provider-json", "incomplete", "refusal", "content", "model-json", "schema"] as const;
export const modelFinishReasons = ["stop", "length", "content_filter", "tool_calls", "function_call"] as const;
export type ModelFailureDiagnostic = {
  provider: typeof modelFailureProviders[number];
  phase: typeof modelFailurePhases[number];
  failure: typeof modelFailures[number];
  httpStatus: number | null;
  finishReason: typeof modelFinishReasons[number] | null;
  refusal: boolean;
};
const fields = ["provider", "phase", "failure", "httpStatus", "finishReason", "refusal"];

/** Closed primitive-only projection. Never coerce arbitrary values or evaluate
 * accessors. Rejected values carry no diagnostic rather than partial raw data. */
export function checkedModelFailureDiagnostic(input: unknown): ModelFailureDiagnostic | undefined {
  try {
    if (!input || typeof input !== "object" || ![Object.prototype, null].includes(Object.getPrototypeOf(input))) return;
    const own = Reflect.ownKeys(input);
    if (own.length !== fields.length || own.some(k => typeof k !== "string" || !fields.includes(k))) return;
    const descriptors = Object.getOwnPropertyDescriptors(input);
    if (fields.some(k => !Object.hasOwn(descriptors[k], "value"))) return;
    const values = Object.fromEntries(fields.map(k => [k, descriptors[k].value]));
    if (!modelFailureProviders.includes(values.provider)
      || !modelFailurePhases.includes(values.phase)
      || !modelFailures.includes(values.failure)
      || !(values.httpStatus === null || Number.isInteger(values.httpStatus) && values.httpStatus >= 100 && values.httpStatus <= 599)
      || !(values.finishReason === null || modelFinishReasons.includes(values.finishReason))
      || typeof values.refusal !== "boolean") return;
    return Object.freeze({
      provider: values.provider, phase: values.phase, failure: values.failure,
      httpStatus: values.httpStatus, finishReason: values.finishReason, refusal: values.refusal,
    });
  } catch { return; }
}

function completionMetadata(provider: ModelProvider, raw: unknown) {
  const value = raw as { done?: unknown; done_reason?: unknown; choices?: { finish_reason?: unknown; message?: { refusal?: unknown } }[] } | null;
  const choice = value?.choices?.[0];
  const reason = provider === "ollama" ? value?.done_reason : choice?.finish_reason;
  return {
    finishReason: modelFinishReasons.includes(reason as typeof modelFinishReasons[number]) ? reason as typeof modelFinishReasons[number] : null,
    refusal: provider !== "ollama" && !!choice?.message?.refusal,
    incomplete: provider === "ollama" ? value?.done !== true || value?.done_reason === "length" : choice?.finish_reason !== "stop",
  };
}

/** Injected server callbacks keep this executor independent of environment,
 * credentials, database access and logging. Existing parser/guard errors are
 * rethrown by identity; the observer is never allowed to change execution. */
export async function runStructuredModelPipeline(options: {
  provider: ModelProvider; schema: object; signal: AbortSignal;
  purpose?: ModelCallPurpose;
  reserve?: () => Promise<unknown>;
  dispatch: () => Promise<Response>;
  measureProvider?: <T>(work: () => Promise<T>) => Promise<T>;
  onFailure?: (error: unknown, diagnostic: ModelFailureDiagnostic) => void;
}): Promise<unknown> {
  const budget = modelCallBudget(options.provider, options.purpose);
  let phase: ModelFailureDiagnostic["phase"] = "reservation";
  let httpStatus: number | null = null, httpFailure = false;
  let completion: ReturnType<typeof completionMetadata> = { finishReason: null, refusal: false, incomplete: false };
  try {
    if (options.reserve) await options.reserve();
    phase = "fetch";
    options.signal.throwIfAborted();
    const work = async () => {
      const response = await options.dispatch();
      httpStatus = Number.isInteger(response.status) && response.status >= 100 && response.status <= 599 ? response.status : null;
      httpFailure = !response.ok;
      phase = "body";
      const raw = await boundedModelJson(response, budget.maxResponseBytes);
      phase = "completion";
      completion = completionMetadata(options.provider, raw);
      const content = chatContent(options.provider, raw, options.purpose);
      phase = "model-json";
      const parsed: unknown = JSON.parse(content);
      phase = "schema";
      return checkedModelOutput(options.schema, parsed, options.provider);
    };
    return await (options.measureProvider ? options.measureProvider(work) : work());
  } catch (error) {
    let failure: ModelFailureDiagnostic["failure"];
    if (phase === "reservation") failure = "reservation";
    else if (phase === "fetch") failure = options.signal.aborted ? "abort" : "network";
    else if (phase === "body") failure = httpFailure ? "http" : options.signal.aborted ? "abort" : error instanceof SyntaxError ? "provider-json" : "body";
    else if (phase === "completion") failure = completion.refusal ? "refusal" : completion.incomplete ? "incomplete" : "content";
    else failure = phase;
    const diagnostic = checkedModelFailureDiagnostic({ provider: options.provider, phase, failure, httpStatus,
      finishReason: completion.finishReason, refusal: completion.refusal });
    try { if (diagnostic) options.onFailure?.(error, diagnostic); } catch { /* Observation cannot change an error, retry or release. */ }
    throw error;
  }
}
