import { searchTimeouts } from "./search-timeouts";
import { meterBrowser } from "./ingestion/budget";
import { facilityCoverageGap } from "./facility-policy";
import { writeEvidenceAnswer } from "./evidence-writer";
import type { WebEvidence } from "./web-search";
import { chatCopy } from "./chat-copy";
import { savedWebDependencies } from "./web-cache";
import { narratedWebAnswer } from "./web-narrator";
import { cloudflareBrowserRead } from "./web-browser";
import "server-only";
import { webEnabled } from "./web-policy";
import { planOfficialWeb } from "./web-planner";
import { braveSearch, runWebSearch } from "./web-search";
import { createFallbackSearch, serperSearch } from "./web-fallback";
import { webAnswer, webCopy, combineAnswers } from "./web-answer";
import { reserveWebSearch } from "./web-budget";
import { answerWithTools } from "./agent-provider";
import { localChatRead } from "./local";
import type { BrainLanguage } from "./answer";
import type { ChatMessage } from "./chat-contract";
export async function maybeOfficialWeb(
  messages: ChatMessage[],
  language: BrainLanguage,
  signal: AbortSignal,
  admin: boolean,
  planRequest: typeof planOfficialWeb = planOfficialWeb,
  progress?: (stage: "retrieve" | "format" | "verify") => void,
) {
  if (!webEnabled(process.env, admin)) return null;
  const plan = await planRequest(messages, signal, admin);
  if (plan.route === "database") return null;
  if (plan.route === "unsupported")
    return { markdown: chatCopy[language].unsupported, sources: [] };
  const c = webCopy[language];
  if (plan.route === "clarify") return { markdown: c.clarify, sources: [] };
  progress?.("retrieve");
  const narrate = (data: Parameters<typeof writeEvidenceAnswer>[0], web: WebEvidence[]) =>
    writeEvidenceAnswer(data, web, messages, language, signal, admin, undefined, progress);
  let result;
  let rawWeb: WebEvidence[] = [];
  if (
    !process.env.SERPER_API_KEY ||
    !process.env.CLOUDFLARE_BROWSER_API_TOKEN ||
    !process.env.CLOUDFLARE_BROWSER_ACCOUNT_ID
  )
    result = { markdown: c.config, sources: [] };
  else {
    try {
      result = await (async (...args: Parameters<typeof narratedWebAnswer>) => {
        rawWeb = args[0];
        if (
          plan.route === "both" &&
          process.env.BRAIN_WEB_NARRATION_ENABLED === "true"
        )
          return { markdown: "", sources: [] };
        return process.env.BRAIN_WEB_NARRATION_ENABLED === "true"
          ? narrate([], rawWeb)
          : webAnswer(rawWeb, language, plan.overview);
      })(
        await runWebSearch(
          plan,
          signal,
          savedWebDependencies({
            reserve: reserveWebSearch,
            search: createFallbackSearch(
              (q, s) => serperSearch(q, process.env.SERPER_API_KEY!, s),
              process.env.BRAVE_SEARCH_API_KEY
                ? (q, s) => braveSearch(q, process.env.BRAVE_SEARCH_API_KEY!, s)
                : undefined,
              reserveWebSearch,
            ),
            read: (url, s) =>
              cloudflareBrowserRead(
                url,
                process.env.CLOUDFLARE_BROWSER_ACCOUNT_ID!,
                process.env.CLOUDFLARE_BROWSER_API_TOKEN!,
                s,
                async () => { await reserveWebSearch("browser"); return meterBrowser(process.env.CLOUDFLARE_BROWSER_ACCOUNT_ID!, "interactive"); },
              ),
          }),
          searchTimeouts(process.env, admin).retrievalMs,
        ),
        messages,
        plan,
        language,
        signal,
        admin,
      );
    } catch (error) {
      signal.throwIfAborted();
      const code = error instanceof Error ? error.message : "";
      result = {
        markdown:
          code === "WEB_BUDGET"
            ? c.budget
            : code === "WEB_PROVIDER_429" || code === "WEB_BUSY"
              ? c.throttled
              : c.provider,
        sources: [],
      };
    }
  }
  // No directory lookup can establish an inventory when web coverage is absent.
  // Stop before another model/database round consumes the remaining request budget.
  if (plan.facilityInventory && !rawWeb.some((row) => row.quote || row.passages?.length))
    return { markdown: facilityCoverageGap[language], sources: [] };
  if (plan.route === "both") {
    try {
      const data = await answerWithTools(
        [
          ...messages.slice(0, -1),
          { role: "user", content: plan.statisticsQuestion },
        ],
        language,
        signal,
        admin,
        localChatRead,
      );
      if (plan.facilityInventory && !rawWeb.some((row) => row.quote || row.passages?.length))
        return { markdown: facilityCoverageGap[language], sources: [] };
      if (data.kind === "answer")
        return process.env.BRAIN_WEB_NARRATION_ENABLED === "true"
          ? narrate([data.result], rawWeb)
          : combineAnswers(data.result, result);
    } catch {
      signal.throwIfAborted();
    }
    if (plan.facilityInventory && !rawWeb.some((row) => row.quote || row.passages?.length))
      return { markdown: facilityCoverageGap[language], sources: [] };
    if (rawWeb.length)
      result = await narrate([], rawWeb);
    return {
      ...result,
      markdown: c.databaseMissing + "\n\n" + result.markdown,
    };
  }
  return result;
}
