import type { ChatMessage } from "./chat-contract";
import { planMessages, publicSourceContext } from "./web-plan";
import { publicQuery } from "./web-policy";

const scopeByteLimit = 2048;
// Same whole-text privacy policy as publicQuery. Its 160-character search
// limit remains external-only; source-scope context has a separate byte bound.
const privateScope = /[\d@:/\\<>\[\]{}"`=]|\b(?:password|token|secret)\b/iu;
const normalize = (text: string) => text.replace(/[,;:]/g, " ").replace(/\s+/g, " ").trim();
const safeScope = (text: string) => text.length >= 3 && !privateScope.test(text);

export type PreparedSourceContext = {
  retrieval: ReturnType<typeof publicSourceContext>;
  scope: { originalQuery?: string; scopeQuestions: string[] };
  scopeStatus: "original" | "unavailable";
};

/** Input is the server's scopedRequestMessages, never raw history or model prose.
 * Keep external query limits intact while preserving a safe original request
 * for local source selection. No truncation, new actors or inferred context.
 */
export function preparedSourceContext(messages: ChatMessage[], fallback: string): PreparedSourceContext {
  if (!Array.isArray(messages) || !messages.length || messages.length > 9 ||
      messages.at(-1)?.role !== "user" || messages.some(message =>
        !message || !["user", "assistant"].includes(message.role) || typeof message.content !== "string"))
    throw Error("PREPARED_SOURCE_CONTEXT");
  const retrieval = publicSourceContext(messages, fallback);
  // Callers supply a validated task query, never a display caption. Validate the
  // selected result here too, including direct callers that supplied a fallback.
  retrieval.originalQuery = publicQuery(retrieval.originalQuery);
  // planMessages keeps the existing agency/topic-switch and user-only history
  // rules; these earlier messages are exact server-retained user anchors.
  const planned = JSON.parse(planMessages(messages)[0].content) as {
    previousQuestions: string[]; newestQuestion: string;
  };
  const originalQuery = normalize(planned.newestQuestion);
  if (!safeScope(originalQuery))
    return { retrieval, scope: { scopeQuestions: [] }, scopeStatus: "unavailable" };
  const previous = planned.previousQuestions.map(normalize);
  // Retained anchors were needed to resolve this request. Silently dropping a
  // private one could change the actor or circumstances of a follow-up.
  if (previous.some(question => !safeScope(question))) throw Error("PREPARED_SOURCE_CONTEXT_PRIVATE");
  const scope = { originalQuery, scopeQuestions: [...previous, originalQuery] };
  // Bound the serialized local context, including its repeated newest question,
  // so its use cannot bypass the existing complete provider-payload guard.
  if (scope.scopeQuestions.length > 4 || new TextEncoder().encode(JSON.stringify(scope)).length > scopeByteLimit)
    throw Error("PREPARED_SOURCE_CONTEXT_LIMIT");
  return { retrieval, scope, scopeStatus: "original" };
}
