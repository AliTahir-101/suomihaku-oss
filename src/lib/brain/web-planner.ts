import "server-only";
import { structuredChat } from "./chat-provider";
import {
  checkedWebPlan,
  planMessages,
  webPlanPrompt,
  webPlanSchema,
} from "./web-plan";
import type { ChatMessage } from "./chat-contract";
export async function planOfficialWeb(
  messages: ChatMessage[],
  signal: AbortSignal,
  admin: boolean,
) {
  const raw = await structuredChat(
    webPlanPrompt,
    planMessages(messages),
    webPlanSchema,
    signal,
    admin,
  );
  try {
    return checkedWebPlan(raw, messages);
  } catch (error) {
    // One bounded repair for malformed web-search fields; never repair unsafe URLs by fetching them.
    const p = raw as Record<string, unknown>;
    if (!p || (!p.facilityInventory && !["web", "both"].includes(String(p.route)))) throw error;
    const repaired = await structuredChat(
      "Extract the web research task from the newest question, including facility inventories when requested. Keep category, location and public/private scope. Ignore unrelated statistics. Return an impersonal English query (3-160 characters), 2-5 specific service terms (include the service object, e.g. card, not just application), and action=true for instructions. Also return finnishQuery: the same impersonal research task in Finnish, with the service named explicitly. No personal names, identifiers, numbers, URLs or search operators in either query. Prior questions resolve references only. Do not answer.",
      planMessages(messages),
      {
        type: "object",
        additionalProperties: false,
        required: ["query", "finnishQuery", "terms", "action"],
        properties: {
          finnishQuery: { type: "string", minLength: 3, maxLength: 160 },
          query: { type: "string", minLength: 3, maxLength: 160 },
          terms: {
            type: "array",
            minItems: 2,
            maxItems: 5,
            items: { type: "string", minLength: 3, maxLength: 40 },
          },
          action: { type: "boolean" },
        },
      },
      signal,
      admin,
    );
    if (!repaired || typeof repaired !== "object") throw error;
    return checkedWebPlan({ ...p, ...repaired }, messages);
  }
}
