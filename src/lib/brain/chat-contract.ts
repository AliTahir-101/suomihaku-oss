import { readChatMemory } from "./chat-memory";
import { isPublicTopic, publicSelection } from "./public-chat-contract";
import type { BrainLanguage } from "./answer";
import { validateTool } from "./tools";
export type ChatMessage = { role: "user" | "assistant"; content: string };
export function chatInput(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("INPUT");
  const v = raw as Record<string, unknown>;
  if (
    !["language,messages", "language,memory,messages"].includes(
      Object.keys(v).sort().join(),
    ) ||
    !["fi", "sv", "en", "ru"].includes(String(v.language)) ||
    !Array.isArray(v.messages) ||
    !v.messages.length ||
    v.messages.length > 9
  )
    throw Error("INPUT");
  let size = 0;
  const messages: ChatMessage[] = v.messages.map((item: unknown, i: number) => {
    if (!item || typeof item !== "object") throw Error("INPUT");
    const m = item as Record<string, unknown>;
    if (
      Object.keys(m).sort().join() !== "content,role" ||
      m.role !== (i % 2 === 0 ? "user" : "assistant") ||
      typeof m.content !== "string" ||
      !m.content.trim() ||
      m.content.length > (m.role === "user" ? 1500 : 6000)
    )
      throw Error("INPUT");
    size += m.content.length;
    return { role: m.role as "user" | "assistant", content: m.content };
  });
  if (messages.at(-1)?.role !== "user" || size > 16000) throw Error("INPUT");
  return {
    language: v.language as BrainLanguage,
    messages,
    ...(v.memory !== undefined ? { memory: readChatMemory(v.memory) } : {}),
  };
}
export function chatPlan(raw: unknown) {
  if (!raw || typeof raw !== "object") throw Error("PLAN");
  const p = { ...raw } as Record<string, unknown>;
  if (isPublicTopic(p.topic)) return publicSelection(p);
  if (p.detail === "") delete p.detail;
  if (Object.keys(p).sort().join() !== "areas,topic,year") throw Error("PLAN");
  if (p.topic === "clarify" || p.topic === "unsupported")
    return { topic: p.topic } as const;
  if (p.topic === "population-definition" || p.topic === "weather-definition") {
    if (!Array.isArray(p.areas) || p.areas.length || p.year !== "")
      throw Error("PLAN");
    return { topic: p.topic, areas: [], year: "" } as const;
  }
  if (p.topic !== "population" && p.topic !== "weather") throw Error("PLAN");
  if (p.year === "" || (Array.isArray(p.areas) && p.areas.length === 0))
    return { topic: "clarify" } as const;
  const call = validateTool(
    p.topic === "population" ? "compare_population" : "compare_weather",
    { areas: p.areas, year: p.year },
  );
  return { topic: p.topic, areas: call.input.areas, year: call.input.year };
}
export const chatEnabled = (env: Record<string, string | undefined>) =>
  (env.APP_ENV === "local" && env.BRAIN_PREVIEW_ENABLED === "true" && env.BRAIN_CHAT_ENABLED === "true") ||
  (env.APP_ENV === "production" && env.BRAIN_ADMIN_CHAT_ENABLED === "true");
export { safeSource } from "./chat-sources";
