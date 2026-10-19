import { readFileSync } from "node:fs";
import { loadLocalDatabase } from "./local-env";
import { answerWithTools } from "../src/lib/brain/agent-provider";
import { localBrainAnswer } from "../src/lib/brain/local";
import { citedAnswer } from "../src/lib/brain/chat-result";
import type { ChatMessage } from "../src/lib/brain/chat-contract";
loadLocalDatabase();
process.env.BRAIN_CHAT_PROVIDER = "ollama";
const rows = JSON.parse(
  readFileSync("artifacts/brain-long-conversation-review.json", "utf8"),
) as { language: string; turn: number; question: string; response: string }[];
let messages: ChatMessage[] = rows
  .filter((r) => r.language === "en" && r.turn >= 2 && r.turn <= 5)
  .flatMap((r) => [
    { role: "user" as const, content: r.question },
    { role: "assistant" as const, content: r.response },
  ]);
messages.push({ role: "user", content: "What do frost days actually mean?" });
while (
  messages.length > 1 &&
  new TextEncoder().encode(JSON.stringify(messages)).length > 9000
)
  messages = messages.slice(2);
console.log(
  await answerWithTools(
    messages,
    "en",
    AbortSignal.timeout(25000),
    true,
    async (x) => citedAnswer(await localBrainAnswer(x)),
    (d) => console.log("decision", JSON.stringify(d)),
  ),
);
