import { createSearchProfile } from "@/lib/brain/search-profile";
import { requestErrorFrame } from "@/lib/brain/search-failure";
import { logSafeSearchError } from "@/lib/brain/safe-search-error";
import { preparedChat } from "@/lib/brain/prepared-chat";
import { createJevSecurityObserver } from "@/lib/brain/security-observer";
import { screenQuestion, SecurityScreeningError, securityCopy } from "@/lib/brain/security-gate";
import { reserveQuestion, admitModelCall, searchAvailability } from "@/lib/brain/chat-settings";
import {
  answerWithCriteria,
  criteriaPilotEnabled,
} from "@/lib/brain/criteria-pilot";
import { writeEvidenceAnswer } from "@/lib/brain/evidence-writer";
import { maybeResearchLoop } from "@/lib/brain/loop-pilot";
import { maybeOfficialWeb } from "@/lib/brain/web-pilot";
import { webEnabled } from "@/lib/brain/web-policy";
import {
  nonTaxAuthority,
  authorityCoverageCopy,
} from "@/lib/brain/official-search-router";
import { maybeOfficialSearch } from "@/lib/brain/official-search-pilot";
import { createRequestGate } from "@/lib/brain/request-gate";
import { assertBrainRuntimeConfig } from "@/lib/brain/embedding-contract";
import { answerWithTools } from "@/lib/brain/agent-provider";
import { currentIdentity } from "@/lib/auth";
import { boundedBody, requireSameOrigin } from "@/lib/auth-policy";
import { chatInput, chatEnabled } from "@/lib/brain/chat-contract";
import { readSearchSettings } from "@/lib/brain/chat-settings";
import { SearchLimit } from "@/lib/brain/chat-limits";
import { localChatRead } from "@/lib/brain/local";
import { greetingReply, hasQuestionHistory } from "@/lib/brain/chat-greetings";
import { chatCopy } from "@/lib/brain/chat-copy";
import { searchTimeouts, remainingSearchTime } from "@/lib/brain/search-timeouts";
const acquire = createRequestGate();
export async function POST(request: Request) {
  const startedAt = performance.now();
  if (!chatEnabled(process.env)) return new Response(null, { status: 404 });
  const release = acquire();
  if (!release)
    return new Response(null, {
      status: 429,
      headers: { "Retry-After": "3", "Cache-Control": "no-store" },
    });
  try {
    return await search(request, release, startedAt);
  } catch (error) {
    release();
    throw error;
  }
}
async function search(request: Request, release: () => void, startedAt: number) {
  // Fail loudly on a missing or non-production model profile.
  assertBrainRuntimeConfig(process.env);
  const headers = { "Cache-Control": "no-store" };
  const requestId = crypto.randomUUID();
  const profile = createSearchProfile(requestId);
  let input;
  let admin = false;
  try {
    requireSameOrigin(request);
    admin = !!(await currentIdentity())?.admin;
    if (
      !admin &&
      (!(await readSearchSettings()).live || process.env.BRAIN_PUBLIC_CHAT_ENABLED !== "true")
    ) {
      release();
      return new Response(null, { status: 403, headers });
    }
    input = chatInput(
      JSON.parse(
        await boundedBody(
          request,
          24000,
          AbortSignal.any([request.signal, AbortSignal.timeout(5000)]),
        ),
      ),
    );
  } catch {
    release();
    return Response.json({ error: "invalid" }, { status: 400, headers });
  }
  let admittedSettings;
  try { admittedSettings = await profile.measure("admission",()=>reserveQuestion(admin)); }
  catch(error) {
    release();
    if(error instanceof SearchLimit) return Response.json({type:"limit",kind:error.kind,reset:error.reset},{status:error.kind==="draft"?403:429,headers});
    return Response.json({error:"unavailable"},{status:503,headers});
  }
  const timeouts = searchTimeouts(process.env, admin, admittedSettings.maxQuestionSeconds);
  const c = chatCopy[input.language];
  const controller = new AbortController();
  const signal = AbortSignal.any([
    request.signal,
    controller.signal,
    AbortSignal.timeout(remainingSearchTime(timeouts.processingMs, startedAt)),
  ]);
  const stream = new ReadableStream({
    async start(out) {
      const emit = (data: unknown) => {
        if (!controller.signal.aborted)
          out.enqueue(new TextEncoder().encode(JSON.stringify(data) + "\n"));
      };
      try {
        emit({ type: "progress", stage: "understand" });
        await profile.measure("security",()=>screenQuestion(input.messages,input.memory,signal,createJevSecurityObserver(process.env,{
          reserve: async(_bytes,childSignal)=>{childSignal.throwIfAborted();await admitModelCall(admin);},
          trace: event=>console.info(JSON.stringify({event:"brain-security",...event})),
        })));
  const greeting = greetingReply(
    input.messages.at(-1)!.content,
    input.language,
    hasQuestionHistory(
      input.messages
        .slice(0, -1)
        .filter((message) => message.role === "user")
        .map((message) => message.content),
    ),
  );
        if(greeting) {emit({type:"result",markdown:greeting,sources:[]});return;}
        if(process.env.APP_ENV==="production") {
          emit({type:"result",...await preparedChat(input.messages,input.language,signal,admin,input.memory,profile,(stage)=>emit({type:"progress",stage}))});return;
        }
        if (criteriaPilotEnabled(process.env, admin)) {
          const pilot = await answerWithCriteria(
            input.messages,
            input.language,
            signal,
            admin,
            input.memory,
            (stage) => emit({ type: "progress", stage }),
          );
          emit({ type: "result", ...pilot.result });
          return;
        }
        const research = await maybeResearchLoop(
          input.messages,
          input.language,
          signal,
          admin,
          (stage) => emit({ type: "progress", stage }),
        );
        if (research) {
          emit({ type: "result", ...research });
          return;
        }
        const web = await maybeOfficialWeb(
          input.messages,
          input.language,
          signal,
          admin,
          undefined,
          (stage) => emit({ type: "progress", stage }),
        );
        if (web) {
          emit({ type: "result", ...web });
          return;
        }
        const officialSearch = webEnabled(process.env, admin)
          ? null
          : await maybeOfficialSearch(input.messages, input.language, signal, admin);
        if (officialSearch) {
          emit({ type: "result", ...officialSearch });
          return;
        }
        const changedAuthority = nonTaxAuthority(
          input.messages.at(-1)?.content ?? "",
        );
        const answer = await answerWithTools(
          changedAuthority ? input.messages.slice(-1) : input.messages,
          input.language,
          signal,
          admin,
          localChatRead,
          undefined,
          (stage) => emit({ type: "progress", stage }),
          changedAuthority ? undefined : input.memory,
        );
        signal.throwIfAborted();
        emit({ type: "progress", stage: "format" });
        if (answer.kind === "answer") {
          // Structured database comparisons need the same grounded narration as
          // mixed web/database evidence. Preserve exact selections for follow-ups.
          const result =
            answer.result.tables?.length &&
            process.env.BRAIN_WEB_NARRATION_ENABLED === "true"
              ? await writeEvidenceAnswer(
                  [answer.result],
                  [],
                  input.messages,
                  input.language,
                  signal,
                  admin,
                  undefined,
                  (stage) => emit({ type: "progress", stage }),
                )
              : answer.result;
          emit({ type: "result", ...result, memory: answer.result.memory });
        } else
          emit({
            type: "result",
            markdown: changedAuthority
              ? authorityCoverageCopy[input.language]
              : c[answer.kind],
            sources: [],
          });
      } catch (error) {
        logSafeSearchError(error, requestId, profile.modelFailure(error));
        if (!controller.signal.aborted)
          emit(
            error instanceof SecurityScreeningError
              ? {type:"result",markdown:securityCopy[input.language][error.kind],sources:[]}
              : error instanceof SearchLimit
              ? { type: "limit", kind: error.kind, reset: error.reset }
              : error instanceof Error && error.message === "INVALID_INPUT"
                ? { type: "result", markdown: c.clarify, sources: [] }
                : requestErrorFrame(admin,
                    signal.aborted && signal.reason?.name === "TimeoutError",
                    profile.modelFailure(error)),
          );
      } finally {
        release();
        if (!controller.signal.aborted) out.close();
      }
    },
    cancel() {
      controller.abort();
      release();
    },
  });
  return new Response(stream, {
    headers: {
      ...headers,
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "X-Search-Timeout-Ms": String(timeouts.deliveryMs),
    },
  });
}

export async function GET() {
 if(!chatEnabled(process.env)) return new Response(null,{status:404});
 const admin=!!(await currentIdentity())?.admin;
 try {
  const state=await searchAvailability(admin);
  return Response.json(state,{status:state.kind==="draft"?403:200,headers:{"Cache-Control":"no-store"}});
 } catch {return Response.json({available:false,kind:"unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});}
}
