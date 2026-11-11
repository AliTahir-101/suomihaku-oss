export const ptvResponseBytes = 2 * 1024 * 1024;
export const ptvInvocationBytes = 12 * 1024 * 1024;
export const ptvInvocationRequests = 24;
export const ptvInvocationOperations = 8;

/** Normal checkpoint yield, not an upstream or integrity failure. */
export class PtvWorkYield extends Error {
  constructor() {
    super("PTV_WORK_YIELD");
  }
}

/** Shared by every transport in a national-import invocation. The headroom
 * covers one 15s fetch, a 30s transaction and 5s of finalization. */
export function ptvWorkBudget(
  deadline: number,
  maxOperations = ptvInvocationOperations,
  now: () => number = Date.now,
) {
  if (
    !Number.isInteger(maxOperations) ||
    maxOperations < 1 ||
    maxOperations > ptvInvocationOperations
  )
    throw Error("PTV_WORK_POLICY");
  let operations = 0,
    requests = 0,
    bytes = 0;
  const room = () =>
    requests < ptvInvocationRequests &&
    bytes <= ptvInvocationBytes - ptvResponseBytes;
  return {
    startOperation() {
      if (operations >= maxOperations || deadline - now() < 50000 || !room())
        return false;
      operations++;
      return true;
    },
    beforeRequest() {
      if (deadline - now() < 50000 || !room()) throw new PtvWorkYield();
      requests++;
    },
    received(size: number) {
      if (!Number.isSafeInteger(size) || size < 0 || size > ptvResponseBytes)
        throw Error("PTV_BYTE_BUDGET");
      bytes += size;
      if (bytes > ptvInvocationBytes) throw Error("PTV_BYTE_BUDGET");
    },
    canPublish: () => deadline - now() >= 45000,
  };
}
export type PtvWorkBudget = ReturnType<typeof ptvWorkBudget>;
