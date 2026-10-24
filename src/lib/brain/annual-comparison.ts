import type { AnnualComparison } from "./public-chat-contract";

// Reusable analytical projection over a normalized, already scope-checked pair.
// Both operands must be observed, comparable numeric values; absence stays NULL.
// No model-provided SQL identifiers or expressions are interpolated.
export const annualChangeProjection = `current_value - previous_value AS change,
  100.0 * (current_value - previous_value) / NULLIF(previous_value, 0) AS percent_change`;
export function annualRankingColumn(rankBy: AnnualComparison["rankBy"]) {
  switch (rankBy) {
    case "change":
      return "change";
    case "percent-change":
      return "percent_change";
    case undefined:
    case "value":
      return "current_value";
    default:
      throw Error("PLAN");
  }
}
