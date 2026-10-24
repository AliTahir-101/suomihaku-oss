import { capability } from "./semantic-catalogue";
import type { Criterion } from "./criteria-plan";
import { chatPlan } from "./chat-contract";
export type BlockReason =
  | "unmapped"
  | "not-modelled"
  | "needs-place"
  | "needs-detail"
  | "unsupported-operation";
export function compileCriterion(
  c: Criterion,
):
  | { reason: BlockReason; call?: never }
  | { reason?: never; call: ReturnType<typeof chatPlan> } {
  const card = capability(c.concept);
  if (!card) return { reason: "unmapped" };
  if (card.scope === "unavailable") return { reason: "not-modelled" };
  if (card.scope === "text") return { reason: "unsupported-operation" };
  if (card.scope === "named" && !c.areas.length)
    return { reason: "needs-place" };
  if (card.scope === "nationwide" && c.areas.length)
    return { reason: "unsupported-operation" };
  if (c.operation === "rank" && c.areas.length === 1) return {reason: "unsupported-operation"};
  if (
    c.operation === "explain" ||
    (c.operation === "rank" && card.scope === "named")
  )
    return { reason: "unsupported-operation" };
  if (c.timeComparison !== "same-period" && card.id !== "migration.origins")
    return { reason: "unsupported-operation" };
  if (
    c.rankBy !== "value" &&
    (card.id !== "migration.origins" || c.timeComparison !== "previous-year")
  )
    return { reason: "unsupported-operation" };
  let detail = c.detail;
  if (card.metric) {
    // A named comparison needs no preference. The shared ranking reader still
    // requires a stable row order; this does not turn comparison into a recommendation.
    if (c.direction === "none" && (c.operation !== "compare" || !c.areas.length)) return { reason: "needs-detail" };
    detail = [card.metric, c.direction === "none" ? "lowest" : c.direction, c.limit].join(":");
  } else if (card.id === "migration.origins") {
    if (c.direction === "none") return { reason: "needs-detail" };
    detail = [c.direction === "highest" ? "top" : "bottom", c.limit].join(":");
  } else if (card.id.startsWith("housing.")) {
    // The source's raw code 3 is an aggregate, not exactly three rooms.
    // Keep the semantic plan explicit and translate only at the SQL boundary.
    if (detail === "3") return { reason: "not-modelled" };
    if (!["1", "2", "3+"].includes(detail)) return { reason: "needs-detail" };
    if (detail === "3+") detail = "3";
  } else detail = "";
  try {
    return {
      call: chatPlan({
        topic: card.topic,
        areas: c.areas,
        year: c.year,
        detail,
        ...(card.id === "migration.origins"
          ? {
              comparison:
                c.timeComparison === "same-period" ? "none" : "previous-year",
              rankBy: c.rankBy,
            }
          : {}),
      }),
    };
  } catch {
    return { reason: "unsupported-operation" };
  }
}
