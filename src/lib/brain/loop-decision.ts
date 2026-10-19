import "server-only";
import { structuredChat } from "./chat-provider";
import { loopPrompt, loopSchema } from "./bounded-loop";
export async function decideResearch(
  input: string,
  signal: AbortSignal,
  admin: boolean,
) {
  const state = JSON.parse(input) as {
    newestQuestion?: string;
    observations?: unknown[];
    correction?: string;
  };
  const reviewing = !!state.observations?.length;
  return structuredChat(
    loopPrompt +
      (reviewing
        ? "\nCURRENT PHASE: Review tool results. If the only search was empty, try a DIFFERENT narrower search phrase before finishing. Do not repeat a previous task. If evidence covers only one part of a broad question, research another part within the remaining budget."
        : "\nCURRENT PHASE: Choose the first tool for the newest question, not the prior topic."),
    [
      { role: "user", content: input },
      ...(reviewing
        ? []
        : [
            {
              role: "user" as const,
              content:
                "CURRENT question: " +
                state.newestQuestion +
                (state.correction
                  ? "\nCorrect the prior decision: " + state.correction
                  : ""),
            },
          ]),
    ],
    loopSchema,
    signal,
    admin,
  );
}
