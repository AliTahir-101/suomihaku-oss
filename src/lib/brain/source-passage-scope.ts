import { checkedSourcePassages, sourceRankPrompt, sourceRankSchema, type RankCandidate } from "./source-ranking";

// Every retained passage receives the original actor/applicability checks.
// This replaces the one-passage bottleneck without treating a whole page as approved.
export const passageScopePrompt = sourceRankPrompt + `
Classify requestedTask as procedure, conditions or fact from the newest user request. A procedure asks how to do something; conditions asks whether someone qualifies or what prerequisites apply. conditional-answer is accepted only for a conditions request.
Each candidate below is ONE passage from the same page, with its own ID. Return exactly one judgement for every candidate, including rejected passages. Do not select only the shortest answer. Independently retain relevant steps, alternatives and necessary conditions that help the current task. Reject navigation, unrelated sections and specialized workflows whose prerequisites are unestablished. supportingPassage is 0 for an accepted candidate and -1 otherwise. A short sentence that actually instructs an action or specifies its channel is substantive even if a link accompanies it. A title or link label alone is still navigation. For a procedure request, an explicitly offered alternative channel for that same procedure and same actor is directly relevant when stated with its access condition (for example, inability to use the online channel); the answer must retain that condition. This is not permission to include a different application process or a process for a different personal situation. A limiting heading applies to every instruction underneath it: do not generalize a specialized workflow by reading its first instruction in isolation. Assess the full passage; never assume that approval of another passage approves this one.`;

export function passageScopeSchema(count: number) {
  if (!Number.isInteger(count) || count < 1 || count > 6) throw Error("SOURCE_PASSAGE_BOUND");
  return {
    ...sourceRankSchema,
    required: [...sourceRankSchema.required, "requestedTask"],
    properties: {
      ...sourceRankSchema.properties,
      requestedTask: {type:"string",enum:["procedure","conditions","fact"]},
      sources: {
        ...sourceRankSchema.properties.sources,
        minItems: count, maxItems: count,
        items: {
          ...sourceRankSchema.properties.sources.items,
          properties: {
            ...sourceRankSchema.properties.sources.items.properties,
            id: { type: "integer", minimum: 0, maximum: count - 1 },
            supportingPassage: { type: "integer", minimum: -1, maximum: 0 },
          },
        },
      },
    },
  };
}
export function passageScopeCandidates(candidate: RankCandidate) {
  passageScopeSchema(candidate.passages.length);
  if (candidate.passages.some(p => !p.trim()) ||
      candidate.passages.reduce((n, p) => n + Buffer.byteLength(p), 0) > 12000)
    throw Error("SOURCE_PASSAGE_BOUND");
  return candidate.passages.map((text, id) => ({
    id, url: candidate.url, title: candidate.title, passages: [{ id: 0, text }],
  }));
}
export function checkedPassageBundle<T extends RankCandidate>(raw: unknown, candidate: T): T | null {
  passageScopeCandidates(candidate);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw Error("SOURCE_RANK_INVALID");
  const value = raw as Record<string, unknown>;
  if (Object.keys(value).some(k => !["requestedAudience", "requestedScope", "requestedTask", "sources"].includes(k)) ||
      !["procedure","conditions","fact"].includes(String(value.requestedTask)) ||
      !Array.isArray(value.sources) || value.sources.length !== candidate.passages.length)
    throw Error("SOURCE_RANK_INVALID");
  const seen = new Set<number>(), accepted = new Set<number>();
  for (const entry of value.sources) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) throw Error("SOURCE_RANK_INVALID");
    const s = entry as Record<string, unknown>, id = s.id;
    if (!Number.isInteger(id) || Number(id) < 0 || Number(id) >= candidate.passages.length ||
        seen.has(Number(id)) || ![-1, 0].includes(Number(s.supportingPassage)))
      throw Error("SOURCE_RANK_INVALID");
    seen.add(Number(id));
    const checked = checkedSourcePassages({
      requestedAudience: value.requestedAudience, requestedScope: value.requestedScope,
      sources: [{ ...s, id: 0 }],
    }, [{ passages: [candidate.passages[Number(id)]] }]);
    if (checked.length && (s.applicability !== "conditional-answer" || value.requestedTask === "conditions")) accepted.add(Number(id));
  }
  const passages = candidate.passages.filter((_, id) => accepted.has(id));
  return passages.length ? { ...candidate, passages } : null;
}
