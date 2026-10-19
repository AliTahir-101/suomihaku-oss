import { maybeResearchLoop, loopEnabled } from "@/lib/brain/loop-pilot";
import { maybeOfficialWeb } from "@/lib/brain/web-pilot";
import { webEnabled } from "@/lib/brain/web-policy";
import {
  nonTaxAuthority,
  authorityCoverageCopy,
} from "@/lib/brain/vero-router";
import { maybeVero } from "@/lib/brain/vero-pilot";
import { createRequestGate } from "@/lib/brain/request-gate";
import { modelProvider } from "@/lib/brain/model-provider";
import { answerWithTools } from "@/lib/brain/agent-provider";
import { currentIdentity } from "@/lib/auth";
import { boundedBody, requireSameOrigin } from "@/lib/auth-policy";
import { chatInput, chatEnabled } from "@/lib/brain/chat-contract";
import { readSearchSettings } from "@/lib/brain/chat-settings";
import { SearchLimit } from "@/lib/brain/chat-limits";
import { localChatRead } from "@/lib/brain/local";
import { greetingReply, hasQuestionHistory } from "@/lib/brain/chat-greetings";
import { chatCopy } from "@/lib/brain/chat-copy";
const acquire = createRequestGate();
export async function POST(request: Request) {
  if (!chatEnabled(process.env)) return new Response(null, { status: 404 });
  const release = acquire();
  if (!release)
    return new Response(null, {
      status: 429,
      headers: { "Retry-After": "3", "Cache-Control": "no-store" },
    });
  try {
    return await search(request, release);
  } catch (error) {
    release();
    throw error;
  }
}
async function search(request: Request, release: () => void) {
  const headers = { "Cache-Control": "no-store" };
  let input;
  let admin = false;
  try {
    requireSameOrigin(request);
    admin = !!(await currentIdentity())?.admin;
    if (
      !admin &&
      (modelProvider(process.env) === "ollama" ||
        !(await readSearchSettings()).live)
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
  if (greeting) {
    release();
    return new Response(
      JSON.stringify({ type: "result", markdown: greeting, sources: [] }) +
        "\n",
      {
        headers: {
          ...headers,
          "Content-Type": "application/x-ndjson; charset=utf-8",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  }
  const c = chatCopy[input.language];
  const controller = new AbortController();
  const signal = AbortSignal.any([
    request.signal,
    controller.signal,
    AbortSignal.timeout(loopEnabled(process.env, admin) ? 45000 : 25000),
  ]);
  const stream = new ReadableStream({
    async start(out) {
      const emit = (data: unknown) => {
        if (!controller.signal.aborted)
          out.enqueue(new TextEncoder().encode(JSON.stringify(data) + "\n"));
      };
      try {
        emit({ type: "progress", stage: "understand" });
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
        );
        if (web) {
          emit({ type: "result", ...web });
          return;
        }
        const vero = webEnabled(process.env, admin)
          ? null
          : await maybeVero(input.messages, input.language, signal, admin);
        if (vero) {
          emit({ type: "result", ...vero });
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
        if (answer.kind === "answer")
          emit({ type: "result", ...answer.result });
        else
          emit({
            type: "result",
            markdown: changedAuthority
              ? authorityCoverageCopy[input.language]
              : c[answer.kind],
            sources: [],
          });
      } catch (error) {
        if (!controller.signal.aborted)
          emit(
            error instanceof SearchLimit
              ? { type: "limit", kind: error.kind, reset: error.reset }
              : error instanceof Error && error.message === "INVALID_INPUT"
                ? { type: "result", markdown: c.clarify, sources: [] }
                : { type: "error", code: signal.aborted && signal.reason?.name === "TimeoutError" ? "timeout" : "request" },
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
    },
  });
}
