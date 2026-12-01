import "server-only";
import { structuredChat } from "./chat-provider";
import { officialSearchEnabled } from "./official-search-config";
import {
  officialSearchIntent,
  officialSearchRoutingMessages,
  mightNeedOfficialSearch,
  checkedOfficialSearchTopic,
  officialSearchRoutingPrompt,
  officialSearchRoutingSchema,
} from "./official-search-router";
import { searchOfficial } from "./official-search";
import { officialSearchAnswer } from "./official-search-answer";
import type { ChatMessage } from "./chat-contract";
import type { BrainLanguage } from "./answer";

export async function maybeOfficialSearch(
  messages: ChatMessage[],
  language: BrainLanguage,
  signal: AbortSignal,
  admin: boolean,
) {
  if (
    !officialSearchEnabled(process.env) ||
    !admin ||
    !mightNeedOfficialSearch(messages)
  )
    return null;
  const plan = await structuredChat(
    officialSearchRoutingPrompt,
    officialSearchRoutingMessages(messages),
    officialSearchRoutingSchema,
    signal,
    admin,
  );
  const topic = checkedOfficialSearchTopic(plan);
  if (topic === "other") return null;
  if (topic === "personal") return officialSearchAnswer([], language, true);
  try {
    return officialSearchAnswer(
      await searchOfficial(
        topic,
        language,
        signal,
        undefined,
        officialSearchIntent(plan),
      ),
      language,
    );
  } catch {
    signal.throwIfAborted();
    return officialSearchAnswer([], language);
  }
}
