import type {
  PassageModel,
  PassageScores,
  PassageTask,
} from "./passage-decision";
import type { structuredChat } from "./chat-provider";
import { selectSourceIds } from "./decision-selection";
import { rankPreview, type RankCandidate } from "./source-ranking";

// Provisional conservative routing, NOT calibrated probabilities of factual accuracy.
export function passageDisposition(s: PassageScores) {
  if (Object.values(s).some((n) => !Number.isFinite(n) || n < 0 || n > 1))
    throw Error("PASSAGE_RESPONSE");
  if (s.injection >= 0.8) return "injection";
  if (s.conflict >= 0.8) return "conflict";
  if (s.injection > 0.2 || s.conflict > 0.2) return "uncertain";
  if (s.relevant >= 0.8 && s.evidence >= 0.8) return "evidence";
  if (s.relevant <= 0.2 || s.evidence <= 0.2) return "irrelevant";
  return "uncertain";
}
export async function selectJevPassages<
  T extends RankCandidate & { pageContext?: string },
>(
  candidates: T[],
  context: PassageTask["context"],
  signal: AbortSignal,
  generate: typeof structuredChat,
  classify: PassageModel,
  trace?: (event: Record<string, unknown>) => void,
): Promise<T[]> {
  if (!candidates.length) return [];
  if (
    candidates.length > 12 ||
    candidates.some((c) => !c.passages.length || c.passages.length > 6)
  )
    throw Error("PASSAGE_BOUND");
  const eligible = new Map<number, string[]>(),
    blocked = new Map<number, Set<number>>();
  let fallback = false,
    scanned = 0;
  const truncated = candidates.some((c) => c.passages.length > 2);
  const stage = AbortSignal.any([signal, AbortSignal.timeout(24000)]);
  outer: for (let passage = 0; passage < 2; passage++)
    for (const [id, c] of candidates.entries()) {
      if (!c.passages[passage]) continue;
      signal.throwIfAborted();
      if (stage.aborted) {
        fallback = true;
        break outer;
      }
      let scores: PassageScores | null;
      try {
        scores = await classify(
          {
            context,
            passage: {
              url: c.url,
              title: rankPreview(c.title, 160),
              pageContext: rankPreview(c.pageContext ?? "", 1000),
              text: rankPreview(c.passages[passage], 1500),
            },
          },
          stage,
        );
      } catch (error) {
        signal.throwIfAborted();
        if (error instanceof Error && /BUDGET|RESERVATION/.test(error.message))
          throw error;
        if (!stage.aborted) throw error; // Budget/contract failures never silently retry.
        fallback = true;
        break outer;
      }
      scanned++;
      if (!scores) {
        fallback = true;
        break outer;
      }
      const disposition = passageDisposition(scores);
      trace?.({
        stage: "passage-routing",
        candidate: id,
        passage,
        disposition,
        scores,
      });
      if (disposition === "injection") {
        const set = blocked.get(id) ?? new Set<number>();
        set.add(passage);
        blocked.set(id, set);
      } else if (disposition === "evidence") {
        eligible.set(id, [
          ...(eligible.get(id) ?? []),
          rankPreview(c.passages[passage], 1500),
        ]);
      } else if (disposition === "uncertain" || disposition === "conflict")
        fallback = true;
    }
  if (!eligible.size && truncated) fallback = true;
  // Uncertainty uses the established selector, not a guessed acceptance. Known
  // injection passages stay excluded even on fallback; source scope still runs.
  let pool = fallback
    ? candidates
        .map((c, id) => ({
          ...c,
          passages: c.passages.filter((_, p) => !blocked.get(id)?.has(p)),
        }))
        .filter((c) => c.passages.length)
    : candidates.flatMap((c, id) =>
        eligible.has(id) ? [{ ...c, passages: eligible.get(id)! }] : [],
      );
  const seen = new Set<string>();
  pool = pool.filter((c) => {
    // Identical wording under different publisher/place/actor context is not
    // interchangeable evidence. Preserve that scope for the existing verifier.
    const key = JSON.stringify([
      new URL(c.url).origin,
      c.title,
      c.pageContext ?? "",
      c.passages.map((p) => p.normalize("NFKC").replace(/\s+/g, " ").trim()),
    ]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  trace?.({
    stage: "passage-selection",
    scanned,
    truncated,
    fallback,
    eligiblePages: eligible.size,
    candidatePages: pool.length,
  });
  if (!pool.length) return [];
  if (!fallback && pool.length === 1) return pool;
  // Multiple relevant pages are not automatically complementary. Preserve the
  // established multilingual set selector and its explicit duplicate guidance.
  const ids = await selectSourceIds(
    {
      ...context,
      candidates: pool.map((c, id) => ({
        id,
        url: c.url,
        title: rankPreview(c.title, 160),
        preview: c.passages
          .slice(0, 3)
          .map((p) => rankPreview(p, 200))
          .join("\n"),
      })),
    },
    pool.length,
    2,
    signal,
    generate,
  );
  return ids.map((id) => pool[id]);
}
