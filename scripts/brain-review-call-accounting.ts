/** Count cheap decision attempts separately; durable money/deadline guards remain mandatory. */
export function reviewCallAccounting(nonDecisionLimit = 12) {
  if (!Number.isSafeInteger(nonDecisionLimit) || nonDecisionLimit < 1)
    throw Error("REVIEW_CALL_CONFIG");
  let calls = 0,
    countedCalls = 0,
    decisionCalls = 0;
  return {
    attempt(kind: "chat" | "query" | "decision", signal: AbortSignal) {
      signal.throwIfAborted();
      calls++;
      if (kind === "decision") decisionCalls++;
      else if (++countedCalls > nonDecisionLimit)
        throw Error("REVIEW_TURN_CALL_LIMIT");
    },
    snapshot() {
      return { calls, countedCalls, decisionCalls };
    },
  };
}
