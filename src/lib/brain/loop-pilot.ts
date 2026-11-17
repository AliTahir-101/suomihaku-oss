import { searchTimeouts } from "./search-timeouts";
import { meterBrowser } from "./ingestion/budget";
import { writeEvidenceAnswer } from "./evidence-writer";
import { savedWebDependencies } from "./web-cache";
import "server-only";
import { runBoundedLoop } from "./bounded-loop";
import { decideResearch } from "./loop-decision";
import { modelProvider } from "./model-provider";
import { publicQuery } from "./web-policy";
import { runWebSearch, braveSearch, type WebEvidence } from "./web-search";
import { createFallbackSearch, serperSearch } from "./web-fallback";
import { reserveWebSearch } from "./web-budget";
import { cloudflareBrowserRead } from "./web-browser";
import { answerWithTools } from "./agent-provider";
import { localChatRead } from "./local";
import { narratedWebAnswer } from "./web-narrator";
import { canNarrate } from "./web-narration";
import { webAnswer, webCopy, combineAnswers } from "./web-answer";
import type { ChatMessage } from "./chat-contract";
import type { BrainLanguage } from "./answer";
import type { ChatResult } from "./chat-result";
import type { WebPlan } from "./web-plan";
export function loopEnabled(
  env: Record<string, string | undefined>,
  admin: boolean,
) {
  return (
    admin &&
    env.APP_ENV === "local" &&
    env.BRAIN_PREVIEW_ENABLED === "true" &&
    env.BRAIN_LOOP_ENABLED === "true" &&
    env.BRAIN_CHAT_PROVIDER === "ollama"
  );
}
// Provider-neutral engine; this pilot gate deliberately authorizes local inference only.
export async function maybeResearchLoop(
  messages: ChatMessage[],
  language: BrainLanguage,
  parent: AbortSignal,
  admin: boolean,
  progress?: (stage: "retrieve" | "verify" | "format") => void,
): Promise<ChatResult | null> {
  if (!loopEnabled(process.env, admin)) return null;
  // Local-model pilot: unreachable while every environment uses the
  // production OpenAI profile (modelProvider never returns a local model).
  if ((modelProvider(process.env) as string) !== "ollama") throw Error("LOOP_LOCAL_ONLY");
  const signal = AbortSignal.any([parent, AbortSignal.timeout(searchTimeouts(process.env, admin).processingMs)]);
  const evidence: WebEvidence[] = [];
  const data: ChatResult[] = [];
  let searches = 0,
    pages = 0;
  const reserve = async (kind: "search" | "browser" = "search") => {
    if (kind === "search" ? ++searches > 4 : ++pages > 4)
      throw Error("LOOP_BUDGET");
    await reserveWebSearch(kind);
  };
  const cache = new Map<
    string,
    Awaited<ReturnType<typeof cloudflareBrowserRead>>
  >();
  const state = await runBoundedLoop(
    messages,
    language,
    AbortSignal.any([signal, AbortSignal.timeout(30000)]),
    {
      decide: (input, s) => decideResearch(input, s, admin),
      execute: async (a, s) => {
        progress?.("retrieve");
        if (a.action === "database") {
          const result = await answerWithTools(
            messages,
            language,
            s,
            admin,
            localChatRead,
          );
          if (result.kind !== "answer" || !result.result.sources.length)
            return {
              tool: "database",
              task: a.task,
              status: "empty",
              evidence:
                result.kind === "answer"
                  ? result.result.markdown
                  : "Required database selection unresolved. Do not impose it on web guidance.",
            };
          data.push(result.result);
          return {
            tool: "database",
            task: a.task,
            status: "evidence",
            evidence: result.result.markdown,
          };
        }
        if (
          process.env.BRAIN_WEB_ENABLED !== "true" ||
          !process.env.SERPER_API_KEY ||
          !process.env.CLOUDFLARE_BROWSER_API_TOKEN ||
          !process.env.CLOUDFLARE_BROWSER_ACCOUNT_ID
        )
          throw Error("WEB_CONFIG");
        const query = publicQuery(a.task);
        const terms = [
          ...new Set(query.toLowerCase().match(/[a-z]{3,}/g) ?? []),
        ]
          .filter(
            (t) =>
              ![
                "how",
                "can",
                "the",
                "for",
                "and",
                "finland",
                "official",
                "instructions",
              ].includes(t),
          )
          .slice(0, 5);
        if (!terms.length) throw Error("WEB_QUERY");
        const plan: WebPlan = {
          route: "web",
          query,
          terms,
          action: false,
          statisticsQuestion: "",
          authority: "any",
          overview: true,
        };
        const rows = await runWebSearch(
          plan,
          s,
          savedWebDependencies({
            reserve,
            search: createFallbackSearch(
              (q, ss) => serperSearch(q, process.env.SERPER_API_KEY!, ss),
              process.env.BRAVE_SEARCH_API_KEY
                ? (q, ss) =>
                    braveSearch(q, process.env.BRAVE_SEARCH_API_KEY!, ss)
                : undefined,
              reserve,
            ),
            read: async (url, ss) => {
              const saved = cache.get(url);
              if (saved) return saved;
              const page = await cloudflareBrowserRead(
                url,
                process.env.CLOUDFLARE_BROWSER_ACCOUNT_ID!,
                process.env.CLOUDFLARE_BROWSER_API_TOKEN!,
                ss,
                async () => { await reserve("browser"); return meterBrowser(process.env.CLOUDFLARE_BROWSER_ACCOUNT_ID!, "interactive"); },
              );
              cache.set(url, page);
              return page;
            },
          }),
        );
        for (const row of rows)
          if (evidence.length < 4 && !evidence.some((e) => e.url === row.url))
            evidence.push(row);
        return {
          tool: "web",
          task: a.task,
          status: rows.length ? "evidence" : "empty",
          evidence: JSON.stringify(
            rows.map((r) => ({ title: r.title, passage: r.quote })),
          ),
        };
      },
    },
  ).catch(() => {
    signal.throwIfAborted();
    return {
      stop: "limit" as const,
      clarification: "",
      gaps: ["Research did not complete"],
      observations: [],
    };
  });
  progress?.("verify");
  const mixed = data.length > 0 && evidence.length > 0;
  const parts: ChatResult[] = mixed
    ? [
        await writeEvidenceAnswer(
          data,
          evidence,
          messages,
          language,
          signal,
          admin,
        ),
      ]
    : [...data];
  const adapted = evidence.filter((e) => canNarrate(e.url));
  const quoted = evidence.filter((e) => !canNarrate(e.url));
  if (!mixed && adapted.length)
    parts.push(
      await narratedWebAnswer(
        adapted,
        messages,
        {
          route: "web",
          query: messages.at(-1)!.content.slice(0, 160),
          terms: [],
          action: true,
          statisticsQuestion: "",
          overview: true,
        },
        language,
        signal,
        admin,
      ),
    );
  if (!mixed && quoted.length) parts.push(webAnswer(quoted, language, true));
  progress?.("format");
  if (!parts.length)
    return {
      markdown:
        state.stop === "clarify"
          ? state.clarification.replace(/[<>\[\]#*_`]/g, "")
          : webCopy[language].empty,
      sources: [],
    };
  const answer = parts.reduce(combineAnswers);
  // Coverage is never silently asserted by stopping, exhausting limits or a partial source.
  if (
    state.gaps.length ||
    state.stop !== "finished" ||
    state.observations.some((o) => o.status !== "evidence")
  )
    answer.markdown = webCopy[language].partial + "\n\n" + answer.markdown;
  return answer;
}
